// Only run on an isolated same-origin release. Each context creates a fresh
// account. Report click-to-ready; do not add menu dwell to the measured wait.
const assert=require('node:assert/strict')
const {chromium}=require('../scripts/medium-roster/deps.cjs')('playwright-core')
const {loginPage}=require('./account-login.cjs')
const {checkFresh}=require('./turn-starters.cjs')
const site=process.env.BRUSH_URL,errors=[]
assert.match(site||"",/^http:\/\/127\.0\.0\.1:\d+\/$/)
const dwell=Number(process.env.TURN_WARM_MS||0)
assert(Number.isSafeInteger(dwell)&&dwell>=0)
console.log("Menu dwell (ms)",dwell)
const mode=process.argv[2]||'all'
assert(['story','drill','pvp','hunt','retry','all'].includes(mode)&&process.argv.length<=3)
async function client(browser){
    const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,serviceWorkers:'block'})
    p.setDefaultTimeout(120000)
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,280))})
    p.on('response',r=>{if(r.status()>=400)console.warn('HTTP',r.status(),new URL(r.url()).pathname)})
    await p.addInitScript(()=>{
        performance.setResourceTimingBufferSize(6000)
        window.find=function find(k,n=window.cc?.find?.('Canvas')){
            if(!n?.activeInHierarchy)return
            if(n.name===k)return n
            for(const c of n.children){const hit=find(k,c);if(hit)return hit}
        }
    })
    await p.goto(site)
    assert.equal(p.url(),site)
    await p.waitForFunction(()=>window.__require&&!!find('lineBtn'))
    assert.equal(await p.evaluate(()=>__require('CloudCommand').apiBase),site+'api/v1')
    const uid=await loginPage(p)
    await checkFresh(p)
    const wait=k=>p.waitForFunction(k=>!!find(k),k)
    async function tap(k){
        await wait(k)
        if(dwell&&['storyDeploy','duelPractice','duelEnter','huntStart'].includes(k))await p.waitForTimeout(dwell)
        const [x,y]=await p.evaluate(k=>{
            const q=find(k).convertToWorldSpaceAR(cc.v2())
            return [innerWidth*q.x/cc.winSize.width,innerHeight*(1-q.y/cc.winSize.height)]
        },k)
        assert.equal(p.url(),site)
        const start=Date.now()
        await p.touchscreen.tap(x,y)
        return start
    }
    async function ready(name,hud,start){
        const detail=await p.waitForFunction(({hud,start})=>{
            if(!find(hud))return
            const actors=find('duelStage')?.children.filter(n=>/^duelist-?\d+$/.test(n.name))
            if(actors?.length!==10||actors.some(n=>!n.activeInHierarchy||
                !(n.getComponent(cc.Sprite)||n.getComponentInChildren(cc.Sprite))?.spriteFrame?.textureLoaded()))return
            const bytes=performance.getEntriesByType('resource').filter(x=>performance.timeOrigin+x.responseEnd>=start)
                .reduce((s,x)=>s+x.transferSize,0)
            return {ms:Date.now()-start,actors:actors.length,finishedKB:Math.round(bytes/1000)}
        },{hud,start})
        console.log(name,await detail.jsonValue())
        assert.deepEqual(errors,[])
    }
    return {uid,p,tap,wait,ready}
}
async function run(browser){
    if(['hunt','all'].includes(mode)){
        const a=await client(browser)
        await a.tap("turnHome")
        await a.tap("huntMenu")
        const start=await a.tap("huntStart")
        const detail=await a.p.waitForFunction(start=>{
            const s=__require('GameManager').default.getFM()?.brush
            if(!s?.hud||s.playback?.lineup?.length!==6)return
            const bytes=performance.getEntriesByType('resource').filter(x=>performance.timeOrigin+x.responseEnd>=start)
                .reduce((sum,x)=>sum+x.transferSize,0)
            return {ms:Date.now()-start,actors:6,finishedKB:Math.round(bytes/1000)}
        },start)
        console.log('hunt',await detail.jsonValue())
        await a.p.waitForFunction(()=>__require('GameManager').default.getFM()?.brush?.playback?.hits>=2)
        assert.deepEqual(errors,[])
        await a.p.close()
    }
    if(['story','retry','all'].includes(mode)){
        const a=await client(browser)
        await a.ready('story','storySpeed',await a.tap('storyDeploy'))
        if(mode==='retry'){
            await a.tap('storySpeed');await a.tap('storySpeed')
            await a.ready('story retry','storySpeed',await a.tap('storyRetry'))
        }
        await a.p.close()
    }
    if(['drill','all'].includes(mode)){
        const a=await client(browser)
        await a.tap('duelMenu')
        await a.ready('drill','drillPass',await a.tap('duelPractice'))
        await a.ready('order','drillReveal',await a.tap('drillPass'))
        await a.ready('replay','drillReveal',await a.tap('drillReplay'))
        await a.p.close()
    }
    if(['pvp','all'].includes(mode)){
        const [a,b]=await Promise.all([client(browser),client(browser)])
        assert.notEqual(a.uid,b.uid)
        await Promise.all([a.tap('duelMenu'),b.tap('duelMenu')])
        await a.tap('duelCreate');await a.wait('duelCode')
        const code=await a.p.evaluate(()=>find('duelCode').getComponent(cc.Label).string)
        assert.match(code,/^\d{6}$/)
        await b.tap('duelJoin')
        for(const d of code)await b.tap('duelDigit'+d)
        const start=await b.tap('duelEnter')
        await Promise.all([a.ready('host (includes polling)','duelPass',start),b.ready('guest','duelPass',start)])
        await Promise.all([a.tap('duelPass'),b.tap('duelPass')])
        await Promise.all([a.wait('duelReveal'),b.wait('duelReveal')])
        console.log('Both sides revealed orders')
    }
    assert.deepEqual(errors,[])
}
chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']}).then(async browser=>{
    try{await run(browser)}finally{await browser.close()}
}).catch(e=>{console.error(e);process.exitCode=1})
