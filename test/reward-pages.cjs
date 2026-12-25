// Web Mobile reward and results regression. Run with BRUSH_URL and optional BRUSH_OUT.
// Accelerate spawning, kills or boarding between real touches. Only deployment,
// martial upgrades, the two captain breaks and the result may interrupt combat.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18473/'
const out=process.env.BRUSH_OUT||'/tmp/modu-reward-pages'
fs.mkdirSync(out,{recursive:true})

async function check(browser,width,height,trial,win){
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.stack.slice(0,600)))
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    const shot=async name=>{
        await page.waitForTimeout(240)
        await page.screenshot({path:path.join(out,'rewards-'+width+'-'+name+'.png')})
    }
    const tap=async key=>{
        const xy=await page.evaluate(key=>{
            // Only the active modal should receive a tap when combat is paused.
            const n=find(key,scene().hud.sheet||cc.find('Canvas'))
            if(!n)throw Error('Missing '+key+' on wave '+scene().wave)
            const p=n.convertToWorldSpaceAR(cc.v2())
            return [innerWidth*p.x/cc.winSize.width,innerHeight*(1-p.y/cc.winSize.height)]
        },key)
        await page.touchscreen.tap(...xy)
        await page.waitForTimeout(105)
    }
    const inspect=async (key,name,canTake=true)=>{
        const status=()=>page.evaluate(()=>{
            const s=scene()
            return [s.wave,s.time,s.fm.isPause,s.workshop.silver,s.life,s.shield,
                s.prize.gifts,s.prize.chase,s.inkEarned,s.schools.branches]
        })
        const before=await status()
        await tap(key)
        assert(await page.evaluate(()=>!!find('brushCardInfo')&&scene().fm.isPause))
        assert.equal(await page.evaluate(()=>!!find('brushDetailTake')),canTake)
        if(!canTake){
            const pose=await page.evaluate(()=>{
                const actor=find('inkFoe',find('brushCardInfo'))
                return [actor.x,actor.y,actor.angle]
            })
            await page.waitForFunction(([x,y,a])=>{
                const actor=find('inkFoe',find('brushCardInfo'))
                return actor&&(actor.x!==x||actor.y!==y||actor.angle!==a)
            },pose,{timeout:3000})
        }
        await shot('detail-'+name)
        await tap('brushDetailBack')
        assert.deepEqual(await status(),before,'reading a detail changed combat or its rewards')
        assert(!(await page.evaluate(()=>!!find('brushCardInfo'))))
    }
    await page.goto(url)
    await page.waitForFunction(()=>window.__require&&window.cc&&cc.director.getScene()?.name==='login'&&
        __require('HeroManager').default.heroData.length===__require('SmithRoster').released?.length&&__require('AssetManager').default.getPrefab('awardPanel'))
    await page.evaluate(trial=>{
        const mod=k=>__require(k).default
        mod('PlayerManager').initOutLine()
        window.scene=()=>mod('GameManager').getFM()?.brush
        cc.sys.localStorage.setItem('modu.river.paper','plain')
        cc.sys.localStorage.setItem('modu.brush.1.9',JSON.stringify({wave:18,ticket:true,wins:1,kills:200}))
        const book=__require('BrushTypes').books[0]
        const brush={chapter:1,team:[10001,10010,10006,10007],pact:'none',rivers:true,trial}
        mod('GameUtils').loadScene({name:'pve',type:1,mapId:String(book.mapId),waveId:String(book.waveId),customData:{brush}})
    },trial)
    await page.waitForFunction(()=>scene()?.workshop?.open)
    await page.evaluate(()=>{
        window.find=(key,n=cc.find('Canvas'))=>{
            if(!n?.activeInHierarchy)return
            if(n.name===key)return n
            for(const child of n.children){
                const match=find(key,child)
                if(match)return match
            }
        }
        const s=scene(),w=s.workshop
        let seed=innerWidth
        Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
        window.rewards=()=>__require('InkEvolution').ledger().bag.length-__require('ModuTables').tables.jade.starter
        window.labels=()=>find('brushModal').getComponentsInChildren(cc.Label).map(l=>l.string).join(' ')
        window.advance=(key,board=false)=>{
            for(let i=0;i<1100;i++){
                if(s.hud.sheet&&['brushLearn0','brushOffer0','brushStyle0','brushGuest','brushReroll','brushDraft']
                    .some(name=>find(name,s.hud.sheet)))throw Error('Card controls on wave '+s.wave)
                if(typeof key==='number'?s.wave>=key:key?find(key):s.ended)return s.wave
                if(w.open){
                    const err=w.go()
                    if(err)throw Error(err)
                    continue
                }
                if(s.fm.isPause)throw Error('Unexpected popup on wave '+s.wave+' before '+key)
                s.since=60
                s.progress(.05)
                if(s.wave===key)continue
                for(const m of s.enemies.slice()){
                    if(m.isDead)continue
                    if(board)s.field.move(m,1e8,.05)
                    else s.hit(s.heroes[0],m,1e8,'cross')
                }
            }
            throw Error('No '+(key||'result')+' on wave '+s.wave)
        }
        w.recommend()
    })
    const study=async wave=>{
        assert.equal(await page.evaluate(()=>advance('study0')),wave)
        const count=()=>page.evaluate(()=>Object.values(scene().voyage.study).reduce((n,l)=>n+l,0))
        const before=await count()
        assert.equal(await page.evaluate(()=>scene().fm.isPause),true)
        if(wave===3){
            await shot('martial')
            const left=await page.evaluate(()=>scene().voyage.refresh)
            await tap('studyRefresh')
            assert.equal(await page.evaluate(()=>scene().voyage.refresh),left-1)
            assert.equal(await count(),before)
        }
        await tap('learn0')
        assert.equal(await count(),before+1)
        assert.equal(await page.evaluate(()=>!!find('study0')),false)
    }
    await study(3)
    await study(6)
    assert.equal(await page.evaluate(()=>advance('brushRest')),6)
    await shot('risk')
    await inspect('brushChaseInfo','risk')
    await tap('brushChaseInfo')
    await tap('brushDetailTake')
    assert.equal(await page.evaluate(()=>advance(8)),8)
    assert.deepEqual(await page.evaluate(()=>[scene().prize.gifts,scene().fm.isPause,!!find('brushModal')]),[1,false,false])
    await tap('brushInfo')
    assert(await page.evaluate(()=>scene().challengeInfo&&labels().includes(scene().challengeInfo)))
    await shot('info')
    await tap('brushResume')
    await tap('brushRules')
    await shot('pause')
    assert.equal(await page.evaluate(()=>!!find('brushPaper')),false)
    assert.doesNotMatch(await page.evaluate(()=>labels()),/换素宣|换山水|换背景/)
    assert.equal(await page.evaluate(()=>scene().painting.activeInHierarchy&&scene().scroll.grid.activeInHierarchy),true)
    await tap('brushSkills')
    await shot('skills')
    assert.doesNotMatch(await page.evaluate(()=>labels()),/三选一|借招|换卡/)
    await inspect('brushMember0','member',false)
    await tap('brushOverview')
    assert(await page.evaluate(()=>labels().includes(scene().challengeInfo)))
    await tap('brushResume')
    if(win){
        await study(9)
        await study(12)
        assert.equal(await page.evaluate(()=>advance('brushRest')),12)
        const life=await page.evaluate(()=>scene().life)
        await tap('brushRest')
        assert.deepEqual(await page.evaluate(()=>[scene().life,scene().shield,scene().fm.isPause]),
            [Math.min(6,life+1),life===6,false])
        await study(15)
    }
    assert.equal(await page.evaluate(board=>advance(null,board),!win),win?18:8)
    await page.waitForFunction(()=>find('brushRetry'))
    await shot(win?'win':'loss')
    const result=await page.evaluate(()=>{
        const s=scene(),text=labels(),stamps=s.hud.sheet.getChildByName('paper').children
            .filter(n=>n.name==='sealRed'||n.name==='dragonDisc')
        return [s.won,!!s.cause&&text.includes(s.cause),!!s.advice&&text.includes(s.advice),
            stamps.length===3&&s.merits.every((m,i)=>text.includes(m.name)&&text.includes(m.desc)&&
                m.earned===(stamps[i].name==='sealRed')),!!find('brushNext')]
    })
    assert.deepEqual(result,[win,true,true,true,win])
    const amount=await page.evaluate(()=>__require('ModuTables').tables.jade.dropWaves.filter(w=>w<=scene().wave).length)
    assert.deepEqual(await page.evaluate(()=>[scene().inkEarned,rewards()]),[amount,amount])
    assert((await page.evaluate(()=>labels())).includes('魂玉 +'+amount))
    await tap('brushEvolution')
    assert(await page.evaluate(()=>!!find('inkPanel')&&scene().ended&&scene().fm.isPause))
    await tap('inkBack')
    assert(await page.evaluate(()=>!find('inkPanel')&&!!find('brushRetry')&&scene().ended))
    assert.equal(await page.evaluate(()=>rewards()),amount)
    if(!win){
        const state=()=>page.evaluate(()=>{
            const ink=__require('InkEvolution')
            return ink.ledger().bag.filter(x=>x.owner===10010).map(x=>x.uid)
        })
        assert.match(await page.evaluate(()=>scene().inkHint),/获得 .*位/)
        await tap('brushEvolution')
        await tap('inkHero10010')
        await tap('jadeAuto')
        const equipped=await state()
        assert(equipped.length>0)
        await tap('inkBack')
        await tap('brushRetry')
        await page.waitForFunction(()=>scene()?.workshop?.open)
        assert.equal(await page.evaluate(()=>scene().wave),0)
        const status=await page.evaluate(()=>{
            const s=scene()
            s.workshop.recommend()
            const h=s.heroes.find(h=>+h.pid===10010)
            const m=s.spawn({id:50001,path:s.paths[0],tag:'normal',hp:50000,at:0})
            for(let i=0;i<3;i++)s.hit(h,m,30,'cross')
            const e=s.field.get(m).effects
            return [e.slow.value,Math.round((e.slow.until-s.time)*100),s.has(m,'freeze')]
        })
        assert.deepEqual(status,[.25,150,true])
        assert.deepEqual(await page.evaluate(()=>scene().voyage.study),{})
        await page.reload()
        await page.waitForFunction(()=>window.__require&&window.cc&&cc.director.getScene()?.name==='login'&&__require('ModuTables').tables?.jade)
        assert.deepEqual(await state(),equipped)
    }
    assert.deepEqual(errors,[])
    console.log('Reward pages passed',width,height,trial||'campaign',win?'win':'loss and retry')
    await page.close()
}
async function main(){
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
    try{
        await check(browser,1280,720,undefined,true)
        await check(browser,844,390,undefined,false)
        await check(browser,1024,768,10007,true)
    }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
