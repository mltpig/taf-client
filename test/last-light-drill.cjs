// Run the built Web Mobile client, not an injected version of the combat code.
// BRUSH_URL=http://127.0.0.1:18473/ node test/last-light-drill.cjs
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18473/'
const out=process.env.BRUSH_OUT||'/tmp/modu-drill'
fs.mkdirSync(out,{recursive:true})

async function defend(page){
    const errors=[]
    page.on('pageerror',e=>errors.push(e.stack.slice(0,650)))
    page.on('console',m=>{
        if(m.type()==='error'&&!m.text().includes('ERR_FAILED'))errors.push(m.text().slice(0,220))
    })
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    page.setDefaultTimeout(16000)
    await page.goto(url)
    await page.waitForFunction(()=>window.__require&&window.cc&&cc.find&&
        cc.find('Canvas/lineBtn')?.activeInHierarchy&&__require('AssetManager').default.getPrefab('awardPanel'))
    const before=await page.evaluate(()=>{
        window.find=(key,n=cc.find('Canvas'))=>{
            if(!n?.activeInHierarchy)return
            if(n.name===key)return n
            for(const c of n.children){const x=find(key,c);if(x)return x}
        }
        window.loc=key=>{
            const n=find(key)
            if(!n)throw Error('Missing '+key)
            const p=n.convertToWorldSpaceAR(cc.v2())
            const x=innerWidth*p.x/cc.winSize.width,y=innerHeight*(1-p.y/cc.winSize.height)
            if(x<0||x>=innerWidth||y<0||y>=innerHeight)throw Error('Offscreen '+key)
            return [x,y]
        }
        window.scene=()=>__require('GameManager').default.getFM()?.brush
        window.historyOfRuns=()=>Array.from({length:9},(_,i)=>({
            raw:cc.sys.localStorage.getItem('modu.brush.1.'+(i+1)),
            score:__require('BrushTypes').best(i+1)
        }))
        window.state=()=>{
            const s=scene()
            return s?.hud?{time:+s.time.toFixed(2),life:s.life,kills:s.kills,ended:s.ended,
                practice:s.practice,hits:s.harbor.hits.length,cause:s.cause}:null
        }
        return historyOfRuns()
    })
    const shot=key=>page.screenshot({path:path.join(out,'lamp-'+key+'.png')})
    const tap=async key=>{
        await page.waitForFunction(k=>!!find(k),key)
        await page.touchscreen.tap(...await page.evaluate(k=>loc(k),key))
    }
    try{
        await tap('lineBtn')
        await page.waitForFunction(()=>!!find('okBtn'))
        await page.waitForTimeout(360)
        await tap('okBtn')
        await tap('towerMenu')
        await page.waitForFunction(()=>!!find('brushBtn'))
        await page.waitForTimeout(350)
        await tap('brushBtn')
        await page.waitForFunction(()=>!!find('brushStart'))
        assert.equal(await page.evaluate(()=>!!find('brushDrill')),false)
        await tap('brushStart')
        await page.waitForFunction(()=>scene()?.hud&&!!find('brushGo'))
        await page.waitForTimeout(250)
        await shot('start')
        assert.equal((await page.evaluate(()=>state())).life,6)
        await tap('brushGo')
        // The scene runs on its own until a real hero scores a kill.
        await page.waitForFunction(()=>scene().kills>0)
        const attack=await page.evaluate(()=>{
            const s=scene(),h=s.heroes[0],hp=__require('FightEnum').ATTRTYPE.hp
            const target=s.spawn({id:50001,path:s.paths[0],hp:10000,at:0,tag:'normal'})
            const life=()=>target._realValue.getUseAttr(hp)
            const before=life()
            s.hit(h,target,50,'cross',h.node)
            const wounded=life()
            // Advance the real scene clock without another hero attack.
            for(let i=0;i<40;i++)s.progress(.05)
            const after=life()
            // Route one surviving attacker to the hull with a single light left.
            s.harm(s.life-1)
            target.node.setPosition(s.travel(target,s.field.remaining(target)+1,1))
            s.progress(.05)
            if(s.harbor.active!==target)throw Error('no boarding attacker')
            for(let i=0;i<29;i++)s.progress(.05)
            if(s.life!==1||s.ended)throw Error('lamp extinguished before impact')
            s.progress(.05)
            return {before,wounded,after,...state(),last:s.harbor.hits.at(-1)}
        })
        assert(attack.wounded<attack.before&&attack.after===attack.wounded,'uncommanded lamp damage')
        assert(attack.ended&&attack.life===0&&attack.last.cost===1&&attack.last.left===0)
        assert(!attack.practice&&attack.kills>0)
        await page.waitForFunction(()=>!!find('brushRetryWave'))
        const failed=await page.evaluate(()=>historyOfRuns())
        assert.deepEqual(failed.slice(1),before.slice(1))
        assert.equal(failed[0].score.wave,1)
        assert.equal(failed[0].score.wins,0)
        assert(!failed[0].score.ticket)
        for(const practice of [false,true]){
            if(practice){
                await tap('brushRetryWave')
                await page.waitForFunction(()=>scene()?.practice&&!!find('brushGo'))
                await tap('brushGo')
                await page.waitForFunction(()=>{
                    const s=scene()
                    for(let i=0;i<15&&!s.ended;i++){
                        s.update(.05)
                        cc.director.getCollisionManager().update(.05)
                    }
                    return s.ended&&!!find('brushRetry')
                })
            }
            const result=await page.evaluate(()=>state())
            assert.equal(result.practice,practice)
            if(practice)assert(result.life>0&&result.kills>0,'hero-only wave retry failed')
            const text=await page.evaluate(()=>find('brushModal').getComponentsInChildren(cc.Label).map(l=>l.string).join(' '))
            assert.match(text,practice?/渡船靠岸.*不记战绩/:/归舟失守/)
            assert.doesNotMatch(text,/格挡|精防|收线|拉线|影线|笔力/)
            await shot(practice?'practice':'lost')
            await tap('brushReplay')
            await page.waitForFunction(()=>!!find('brushReplayClose'))
            await page.waitForTimeout(350)
            const labels=await page.evaluate(()=>find('brushReplayView').getComponentsInChildren(cc.Label).map(l=>l.string).join(' '))
            assert.match(labels,/归灯/)
            assert.doesNotMatch(labels,/精防|格挡|影线|收线|笔力/)
            await shot(practice?'practice-replay':'lost-replay')
            await tap('brushReplayClose')
            await page.waitForFunction(()=>!find('brushReplayClose')&&!!find('brushRetry'))
            assert.deepEqual(await page.evaluate(()=>state()),result,'battle advanced during replay')
            assert.deepEqual(await page.evaluate(()=>historyOfRuns()),failed,'practice or replay changed scores')
        }
        await tap('brushLeave')
        await tap('towerMenu')
        await page.waitForFunction(()=>!!find('brushBtn'))
        assert.deepEqual(errors.slice(0,4),[])
        console.log('Lamp passed: autonomous hero attack, no follow-up, fatal boarding, wave retry, replay and score isolation.')
    }catch(e){
        await shot('error').catch(()=>{})
        console.error(errors.slice(0,3),await page.evaluate(()=>[cc.director.getScene()?.name,state()]).catch(()=>null))
        throw e
    }
}
async function main(){
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
    try{
        const page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true,isMobile:true})
        await defend(page)
    }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
