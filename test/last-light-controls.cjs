// BRUSH_URL=http://127.0.0.1:18622/ node test/last-light-controls.cjs
// Exercise the shipped Web Mobile HUD. Only the battle and collision clocks
// are advanced between touches. No button emits, forced drops or stat edits.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18473/'
const out=process.env.BRUSH_OUT||'/tmp/modu-controls'
fs.mkdirSync(out,{recursive:true})

async function run(browser,width,height,trial=false){
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.stack.slice(0,650)))
    page.on('console',m=>{
        if(m.type()==='error'&&!m.text().includes('ERR_FAILED'))errors.push(m.text().slice(0,220))
    })
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    page.setDefaultTimeout(16000)
    const shot=id=>page.screenshot({path:path.join(out,'controls-'+width+'-'+id+'.png')})
    const state=()=>page.evaluate(()=>stats())
    const labels=key=>page.evaluate(k=>find(k).getComponentsInChildren(cc.Label).filter(l=>l.node.activeInHierarchy).map(l=>l.string).join(' '),key)
    const tap=async key=>{
        await page.waitForFunction(k=>!!find(k),key)
        await page.touchscreen.tap(...await page.evaluate(k=>loc(k),key))
        await page.waitForTimeout(80)
    }
    const retired=/(借招|三选一|选一招武学|选一份奖励|全队绝招升级|格挡|精防|收线|拉线|影线|牵线|笔术|笔力|画牢|画墙|架势)/
    async function checkHud(){
        const old=await page.evaluate(()=>{
            const ids=['brushLearn0','brushStyle0','brushOffer0','brushDraft','brushReroll','brushGuest','brushParry','brushLine','brushAssist','brushDrill','brushShade0',
                ...['wall','prison','summon','river','erase','seal','reverse'].map(id=>'use-'+id)]
            return ids.filter(k=>!!find(k))
        })
        assert.deepEqual(old,[],'retired combat controls')
        assert.doesNotMatch(await labels('BrushHud'),retired)
    }
    async function openingTrial(){
        const trial=await page.evaluate(()=>__require('BrushTypes').trials.find(t=>t.id===10007))
        await tap('brushTrials')
        await tap('trial'+trial.id)
        await tap('brushStart')
        await page.waitForFunction(id=>scene()?.plan?.trial===id&&!!find('brushGo'),trial.id)
        await page.waitForTimeout(300)
        await checkHud()
        const hud=await labels('BrushHud')
        assert(hud.includes(trial.name)&&hud.includes(trial.hint))
        assert.equal((await state()).life,4)
        await tap('brushRules')
        const rules=await labels('brushModal')
        assert(rules.includes(trial.name)&&rules.includes(trial.hint))
        assert.doesNotMatch(rules,retired)
        await shot('trial-rules')
        await tap('brushResume')
        await tap('brushGo')
        await page.waitForFunction(()=>scene().started&&scene().enemies.length)
        await checkHud()
        assert.deepEqual(errors.slice(0,3),[])
        console.log(JSON.stringify({width,trial:trial.name,life:(await state()).life}))
    }
    try{
        await page.goto(url)
        await page.waitForFunction(()=>window.__require&&window.cc&&cc.find&&
            cc.find('Canvas/lineBtn')?.activeInHierarchy&&__require('AssetManager').default.getPrefab('awardPanel'))
        await page.evaluate(()=>{
            window.find=(key,n=cc.find('Canvas'))=>{
                if(!n?.activeInHierarchy)return
                if(n.name===key)return n
                for(const c of n.children){const x=find(key,c);if(x)return x}
            }
            window.loc=key=>{
                const n=Array.isArray(key)?scene().canvas:find(key)
                const p=n.convertToWorldSpaceAR(Array.isArray(key)?cc.v2(...key):cc.v2())
                const x=innerWidth*p.x/cc.winSize.width,y=innerHeight*(1-p.y/cc.winSize.height)
                if(x<0||x>=innerWidth||y<0||y>=innerHeight)throw Error('Offscreen '+key)
                return [x,y]
            }
            window.scene=()=>__require('GameManager').default.getFM()?.brush
            window.stats=()=>{
                const s=scene()
                return {wave:s.wave,time:+s.time.toFixed(2),life:s.life,paused:s.fm.isPause,ended:s.ended,
                    speed:s.speed,scale:cc.director.getScheduler().getTimeScale(),
                    safe:s.safeSpeed,casts:s.casts,kills:s.kills,
                    automatic:s.automatic,
                    team:s.plan.team,heroes:s.heroes.map(h=>+h.pid),ready:s.plan.team.map((_,i)=>!!find('brushReady'+i)),
                    modal:!!find('brushModal')}
            }
        })
        await tap('lineBtn')
        for(const key of ['okBtn','towerMenu','brushBtn']){
            await page.waitForFunction(k=>!!find(k),key)
            await page.waitForTimeout(330)
            await tap(key)
        }
        if(trial)return await openingTrial()
        // Pick the water/thunder pair through the same seats as a player.
        // The default party has its own unattended opening and retry check.
        await tap('brushTeam')
        await tap('hero10004')
        await tap('hero10029')
        assert.match(await labels('BrushBook'),/水雷惊蛰/)
        await tap('brushDone')
        await tap('brushStart')
        await page.waitForFunction(()=>scene()?.hud&&!!find('brushGo'))
        await page.waitForTimeout(350)
        const start=await state()
        assert.deepEqual(start.team,[10004,10029,10006,10007])
        assert.deepEqual(start.heroes,start.team.slice(0,2))
        assert.deepEqual(start.ready,[true,true,false,false])
        assert.deepEqual([start.wave,start.life,start.safe],[0,6,true])
        assert.match(await labels('brushLamp'),/归灯 6 \/ 6/)
        assert.match(await labels('chapterStatus'),/芦灯渡.*布\s*阵/)
        assert.match(await labels('BrushHud'),/十八波.*清场才胜.*灯灭即败/)
        await checkHud()
        assert(!await page.evaluate(()=>find('brushTally')),'battle counters should be in the report')
        await tap('brushInfo')
        assert.match(await labels('brushTally'),/^0\s+0$/)
        assert(await page.evaluate(()=>['glyph-flag','glyph-swords'].every(k=>find('brushTally').getChildByName(k))))
        await tap('brushResume')
        assert.match(await labels('brushReady0'),/蓄气 [0-9]+%/)
        assert.doesNotMatch(await labels('BrushHud'),/分身|落影/)
        await shot('ready')
        const rangeVisible=()=>page.evaluate(()=>!!scene().heroes[0].node.getChildByName('attackRange')?.activeInHierarchy)
        assert(!await rangeVisible())
        await tap('brushSkill0')
        assert(await rangeVisible(),'portrait did not show attack range')
        await tap('brushGo')
        await page.waitForFunction(()=>scene().started)
        await checkHud()
        assert(!await rangeVisible(),'range survived the battle start')
        for(const automatic of [false,true]){
            await tap('brushGo')
            assert.equal((await state()).automatic,automatic,'automatic skills toggle')
        }
        await tap('brushPause')
        const paused=await state()
        assert(paused.paused)
        assert.match(await labels('brushModal'),/守完 18 波.*清场获胜.*灯灭即败/)
        await tap('brushHelp')
        const help=await labels('brushModal')
        assert.match(help,/十八波.*熄灭即失守/)
        assert.match(help,/定身或集火.*朱印.*扑灯.*6%.*断锚/)
        assert.doesNotMatch(help,retired)
        await checkHud()
        await tap('brushSafeSpeed')
        await shot('paused')
        assert.deepEqual(await state(),{...paused,safe:false})
        await tap('brushResume')
        for(const speed of [2,3,1]){
            await tap('brushSpeed')
            const s=await state()
            assert.deepEqual([s.speed,s.scale],[speed,speed])
        }
        const seen=[],waves=new Set()
        for(let i=0;i<220;i++){
            const s=await page.evaluate(()=>{
                const s=scene(),wave=s.wave
                for(let j=0;j<90&&!s.ended&&!s.fm.isPause&&s.wave===wave;j++){
                    s.update(.05)
                    cc.director.getCollisionManager().update(.05)
                }
                return stats()
            })
            assert(!s.ended,JSON.stringify(s))
            assert.deepEqual(errors.slice(0,3),[])
            assert(!s.paused&&!s.modal,'unexpected interruption on wave '+s.wave)
            waves.add(s.wave)
            const size=s.wave>=6?4:s.wave>=3?3:2
            assert.deepEqual(s.heroes,start.team.slice(0,size))
            if(!seen.includes(size)){
                await page.waitForFunction(n=>!!find('brushReady'+(n-1)),size)
                assert.deepEqual((await state()).ready,start.team.map((_,i)=>i<size))
                if(size>2)await shot('party'+size)
                seen.push(size)
            }
            if(size===4)break
        }
        const result=await state()
        assert.deepEqual(seen,[2,3,4])
        assert.deepEqual([...waves],[1,2,3,4,5,6])
        assert(result.casts>0&&result.kills>0)
        assert(await page.evaluate(()=>!scene().pickStyle&&!scene().learn&&!scene().arts.choices))
        await checkHud()
        assert.deepEqual(errors.slice(0,3),[])
        console.log(JSON.stringify({width,height,seen,result}))
    }catch(e){
        await shot('error').catch(()=>{})
        console.error(errors.slice(0,3),await state().catch(()=>null))
        throw e
    }finally{await page.close()}
}
async function main(){
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
    try{
        await run(browser,844,390)
        await run(browser,667,375)
        await run(browser,1280,720)
        await run(browser,667,375,true)
    }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
