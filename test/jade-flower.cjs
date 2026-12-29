// A real local account against Kui. All five heroes act after the boss. Lu
// guards the centre until the third round, leaving Tang next in that lane.
const {loginPage}=require('./account-login.cjs')
const {chromium}=require('./jade-roster.cjs')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18282/'
const out=process.env.BRUSH_OUT||'/tmp/brush-flower'
const tang=10025,guard=10002,region=2,tier=0
const formation={team:[guard,tang,10004,10011,10006],cells:[5,4,2,6,8]}

function observe(id){
    const ui=window.flower
    const labels=name=>ui.find(name)?.getComponentsInChildren(cc.Label).map(l=>l.string)||[]
    const draw=()=>{
        const s=ui.scene(),p=s?.playback,e=p?.current,f=p?.fighters[id]
        if(!f||!e)return
        try{
            // Observe the width drawn by the real health gauge, preserving
            // its CCGraphics implementation and all meter and rage draws.
            if(!ui.watching){
                const gauge=f.gauge,rect=gauge.rect
                ui.watching=true
                gauge.rect=function(x,y,w,h){
                    if(y===-1&&h===7)ui.bar=w/this.node.width
                    return rect.call(this,x,y,w,h)
                }
                ui.restore=()=>{gauge.rect=rect}
            }
            if(!ui.bloom&&e.hero===id&&e.kind==='ultimate'&&s.time*1000>=e.hits[0].at){
                ui.bloom={round:p.round,notice:p.meterNotice,meter:f.meter,ms:Math.round(s.time*1000)}
            }
            if(!e.immune||e.target!==id||e.hero!==-1){
                if(!s.ended)return
                throw Error('No rendered Flower Field immunity')
            }
            const at=e.hits[0].at,now=s.time*1000,g=f.gauge.node
            const sample={round:p.round,ms:Math.round(now),hp:f.hp,rage:f.rage,meter:f.meter,
                bar:ui.bar,visible:g.activeInHierarchy&&g.opacity>0,
                trait:ui.find('huntMeter'+id)?.getComponent(cc.Label).string}
            if(now<at){
                if(sample.visible)ui.before=sample
                return
            }
            const notice=labels('huntMeterNotice').join(' '),tally=f.tally
            // The floating word and the slower HUD refresh share a frame.
            if(!sample.visible||!tally.node.activeInHierarchy||!tally.node.opacity||
                !tally.string.includes('免疫')||!notice.includes('花界')||!notice.includes('免疫'))return
            ui.after={...sample,tally:tally.string,notice,clock:labels('turnOrder').find(v=>v.includes('/'))}
            ui.png=cc.game.canvas.toDataURL('image/png')
        }catch(e){ui.error=String(e)}
        ui.restore?.()
        cc.director.off(cc.Director.EVENT_AFTER_DRAW,draw)
    }
    cc.director.on(cc.Director.EVENT_AFTER_DRAW,draw)
}

function verify(b){
    assert.deepEqual([b.team,b.cells,b.region,b.tier],[formation.team,formation.cells,region,tier])
    assert.equal(b.units.length,6)
    const u=b.units.find(v=>v.id===tang),p=u.passive
    assert.deepEqual([u.name,u.ultimate,p.name,p.condition,p.effect],['唐小满','彼岸花海','花界','afterBloom','immune'])
    assert.deepEqual([u.meter,p.initial,p.gain,b.spiritMax],[40,40,60,100])
    const attacks=b.events.filter(e=>e.hero===-1)
    assert(attacks.slice(0,3).every(e=>e.target===guard&&e.guard))
    assert.equal(attacks[2].hits.at(-1).hp,0)
    const cast=b.events.find(e=>e.hero===tang&&e.kind==='ultimate')
    assert(cast&&cast.target===-1&&cast.hits.some(h=>h.damage>0),'Missing landed 彼岸花海')
    const incoming=attacks.filter(e=>e.target===tang)
    const hit=incoming[0]
    assert(hit?.immune&&hit.at>=cast.end,'First attack after the bloom must be immune')
    assert.deepEqual([cast.round,hit.round],[3,4])
    assert.equal(hit.targetMeter,(p.initial+p.gain)%b.spiritMax)
    assert(hit.hits.length&&hit.hits.every(h=>h.damage===0&&!h.absorbed&&h.hp===u.hp&&h.rage===cast.rage))
    const next=incoming[1]
    assert(next&&!next.immune&&next.targetMeter==null&&next.hits.some(h=>h.damage>0),'Immunity must be consumed once')
    return {u,cast,hit,next}
}

async function main(){
    assert.equal(new URL(url).hostname,'127.0.0.1')
    fs.mkdirSync(out,{recursive:true})
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
    const page=await browser.newPage({viewport:{width:1512,height:810},hasTouch:true,isMobile:true})
    page.setDefaultTimeout(60000)
    const errors=[],calls=[]
    let finish
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_FAILED'))errors.push(m.text().slice(0,180))})
    page.on('response',r=>{
        if(r.request().method()==='POST'&&r.url().includes('/jade/')){
            const op=r.url().split('/').pop()
            calls.push([op,r.status()])
            if(op==='finish')finish=r
        }
    })
    await page.route('**/*',r=>/^https?:\/\/127\.0\.0\.1:\d+\//.test(r.request().url())?r.continue():r.abort())
    const tap=async name=>{
        await page.waitForFunction(k=>!!flower.find(k),name)
        const [x,y]=await page.evaluate(k=>{
            const p=flower.find(k).convertToWorldSpaceAR(cc.v2())
            return [p.x*innerWidth/cc.winSize.width,(1-p.y/cc.winSize.height)*innerHeight]
        },name)
        await page.touchscreen.tap(x,y)
        await page.waitForTimeout(130)
    }
    const response=op=>page.waitForResponse(r=>r.request().method()==='POST'&&
        new URL(r.url()).pathname.endsWith('/jade/'+op),{timeout:150000})
    try{
        await page.goto(url)
        await page.waitForFunction(()=>window.__require&&window.cc&&cc.find&&cc.find('Canvas/lineBtn')?.activeInHierarchy&&
            __require('AssetManager').default.getPrefab('awardPanel'))
        await page.evaluate(()=>{
            function find(key,n=cc.find('Canvas')){
                if(!n?.activeInHierarchy)return
                if(n.name===key)return n
                for(const child of n.children){const f=find(key,child);if(f)return f}
            }
            window.flower={find,scene:()=>__require('GameManager').default.getFM()?.brush}
        })
        await loginPage(page)
        await tap('turnHome')
        await page.waitForFunction(()=>!!flower.find('huntMenu'))
        const saved=await page.evaluate(async f=>{
            const jade=__require('JadeService')
            if(jade.pendingBattle()||__require('InkEvolution').ledger().bag.some(x=>x.owner))throw Error('Expected a fresh account')
            return jade.saveHunt({...f,rev:jade.savedHunt().rev})
        },formation)
        assert.deepEqual(saved,{...formation,rev:2})
        await tap('huntMenu')
        await tap('region'+region)
        await tap('tier'+tier)
        await page.evaluate(observe,tang)
        const [start]=await Promise.all([response('start'),tap('huntStart')])
        assert(start.ok())
        assert.equal(start.request().postDataJSON().loadoutRev,saved.rev)
        const b=(await start.json()).data.battle
        const {u,cast,hit,next}=verify(b)
        await tap('huntReport')
        await page.waitForFunction(id=>!!flower.find('huntMeter'+id),tang)
        await page.waitForFunction(()=>flower.after||flower.error||flower.scene()?.ended,null,{timeout:90000})
        const {bloom,before,after,error,png}=await page.evaluate(()=>{
            const {bloom,before,after,error,png}=flower
            return {bloom,before,after,error,png}
        })
        assert.ifError(error&&new Error(error))
        assert(before&&after,'Expected the gauge before contact and the first visible immunity frame')
        fs.writeFileSync(path.join(out,'flower-immune.png'),Buffer.from(png.split(',')[1],'base64'))
        assert.deepEqual([bloom.round,bloom.meter,bloom.notice],[cast.round,u.meter,'花界展开 · 至下轮末'])
        assert(bloom.ms>=cast.hits[0].at&&bloom.ms<cast.end)
        assert(before.ms<=hit.hits[0].at&&after.ms>=hit.hits[0].at&&after.ms<hit.end)
        for(const sample of [before,after]){
            assert(sample.visible&&Math.abs(sample.bar-sample.hp/u.hp)<.001,'Health bar disagrees with fighter HP')
            assert.deepEqual([sample.hp,sample.rage,sample.round],[u.hp,cast.rage,hit.round])
            assert.equal(sample.trait.replace(/\s/g,''),'花界'+sample.meter+'/'+b.spiritMax)
        }
        assert.deepEqual([before.meter,after.meter],[u.meter,hit.targetMeter])
        assert.equal(after.tally,'免疫')
        assert.equal(after.clock,hit.round+'/'+b.roundLimit)
        assert(after.notice.includes('唐小满'))
        await page.waitForFunction(()=>!!flower.find('huntAgain')||!!flower.find('huntSave'),null,{timeout:150000})
        assert(finish?.ok())
        assert.equal(finish.request().postDataJSON().battleId,b.id)
        const {win,loot,dust}=(await finish.json()).data
        assert.equal(win,b.win)
        await page.waitForFunction(()=>!!flower.find('huntAgain'))
        const result=await page.evaluate(()=>{
            const s=flower.scene(),p=s.playback
            return {report:s.plan.hunt,win:s.won,saved:s.voyage.saved,round:p.round,hits:p.hits,bossHp:p.hp,
                pending:!!__require('JadeService').pendingBattle(),traits:flower.find('huntTraits').getComponent(cc.Label).string}
        })
        assert.deepEqual(result.report,b)
        assert(result.saved&&!result.pending&&result.win===win)
        assert.equal(result.round,b.events.at(-1).round)
        assert.equal(result.hits,b.events.reduce((sum,e)=>sum+e.hits.length,0))
        assert.equal(result.bossHp===0,win)
        assert.deepEqual(result.traits.match(/\d+/g).map(Number),
            ['guard','block','dodge','immune','crit'].map(k=>b.events.filter(e=>e[k]).length))
        assert.deepEqual(calls.filter(([op])=>op!=='profile'),[['loadout',200],['start',200],['finish',200]])
        await page.screenshot({path:path.join(out,'flower-result.png')})
        assert.deepEqual(errors,[])
        const report={...formation,region,tier,passive:u.passive,boss:b.units.find(v=>v.id===-1).name,
            cast:{name:u.ultimate,beats:cast.hits.length,...bloom},
            firstIncoming:{at:hit.hits[0].at,damage:hit.hits.map(h=>h.damage),before,after},
            nextIncoming:{round:next.round,hp:next.hits.at(-1).hp},
            result:{win,reason:b.reason,round:result.round,hits:result.hits,traits:result.traits,loot:loot.length,dust}}
        fs.writeFileSync(path.join(out,'flower.json'),JSON.stringify(report,null,2)+'\n')
        console.log('Flower Field passed',report)
    }catch(e){
        await page.screenshot({path:path.join(out,'flower-failed.png')}).catch(()=>{})
        console.error({calls,errors})
        throw e
    }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
