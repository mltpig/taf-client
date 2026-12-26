// Two touch clients with separate guest keys. Optional --detour plays the six
// prerequisites via the real story service before touching the referral.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {chromium}=require(require.resolve('playwright-core',{paths:[
    __dirname,path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
]}))
const base=Number(process.env.PVP_BASE_PORT||19105)
assert(Number.isInteger(base)&&base>=1024&&base<=65533)
const out=path.resolve('build','pvp-preview-'+base,'arena')
fs.mkdirSync(out,{recursive:true})
const errors=[],players=[]
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const both=fn=>Promise.all(players.map(fn))

function observe(){
    window.find=(key,n=cc.find('Canvas'))=>{
        if(!n?.activeInHierarchy)return
        if(n.name===key)return n
        for(const child of n.children){const hit=find(key,child);if(hit)return hit}
    }
}
async function client(browser,i){
    const viewport=i?{width:844,height:390}:{width:667,height:375}
    const p=await browser.newPage({viewport,hasTouch:true,isMobile:true})
    p.setDefaultTimeout(36000)
    const url='http://127.0.0.1:'+(base+i+1)+'/'
    const origins=[url.slice(0,-1),'http://127.0.0.1:'+base]
    await p.route('**/*',r=>origins.includes(new URL(r.request().url()).origin)?r.continue():r.abort())
    const u={p,viewport}
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack.slice(0,380))})
    let observed=Promise.resolve()
    p.on('response',r=>{
        if(!r.url().includes('/api/v1/pvp/')||r.request().method()!=='POST')return
        if(!r.ok())errors.push('HTTP '+r.status()+' '+r.url())
        const body=r.json().catch(()=>null)
        observed=observed.then(async()=>{
            const d=(await body)?.data
            if(d&&!d.unchanged)u.data=d
        })
    })
    u.wait=async key=>{
        try{await p.waitForFunction(k=>!!find(k),key)}
        catch(e){console.error(i,'missing',key);throw e}
        await observed
    }
    u.labels=key=>p.evaluate(k=>find(k).getComponentsInChildren(cc.Label).map(v=>v.string).join(' '),key)
    u.tap=async key=>{
        await u.wait(key)
        const [x,y]=await p.evaluate(k=>{
            const n=find(k),q=n.convertToWorldSpaceAR(cc.v2())
            return [innerWidth*q.x/cc.winSize.width,innerHeight*(1-q.y/cc.winSize.height)]
        },key)
        assert(x>=0&&x<viewport.width&&y>=0&&y<viewport.height,key+' out of bounds')
        await p.touchscreen.tap(x,y)
        await pause(128)
    }
    u.shot=async name=>{
        await pause(200)
        await p.screenshot({path:path.join(out,name+'-'+viewport.width+'.png')})
    }
    u.start=async(story=false)=>{
        await p.goto(url)
        await p.waitForFunction(()=>window.__require&&window.cc&&cc.find&&cc.find('Canvas/lineBtn')?.activeInHierarchy&&__require('AssetManager').default.getPrefab('awardPanel'))
        await p.evaluate(observe)
        await p.waitForFunction(()=>find('loginBtn')&&__require('InkEvolution').onlineJade())
        const id=await p.evaluate(()=>__require('PlayerManager').default.uid)
        assert(id)
        if(u.id)assert.equal(u.id,id)
        u.id=id
        await u.tap('loginBtn')
        if(!story)await u.tap('duelMenu')
    }
    u.drill=async(skill,target)=>{
        await u.wait('drillOrders')
        const d=u.data.drill
        if(d.stage===3){
            assert.equal(d.history.length,2)
            for(const k of ['hint','enemy','previous','result'])assert(!(k in d))
        }
        assert.equal(d.battle.rounds.length,0)
        await u.shot('opening'+d.stage)
        await u.tap('drillSkill'+skill)
        await u.tap('duelUnit'+target)
        await u.tap('drillLock')
        await u.wait('drillReveal')
        await u.wait('drillResult')
        const result=u.data.drill.result
        assert.equal(u.data.drill.battle.rounds.length,1)
        for(const [j,h] of result.hits.entries()){
            const line=await u.labels('drillHit'+j)
            const name=id=>d.battle.units.find(v=>v.id===id).name
            for(const part of [name(h.hero),name(h.target),String(h.damage)])assert(line.includes(part))
        }
        await u.shot((u.data.drill.previous?'retry':'result')+d.stage)
        return result
    }
    return u
}

async function detour(u){
    await u.start(true)
    await u.wait('storyDeploy')
    const completed=await u.p.evaluate(async port=>{
        if(__require('CloudCommand').apiBase!=='http://127.0.0.1:'+port+'/api/v1')throw Error('Unexpected server')
        const s=__require('ShanhaiService').currentStory()
        if(s.data.best.length||s.data.room)throw Error('Expected a fresh test guest')
        for(let stage=0;stage<6;stage++){
            await s.send('start',{stage})
            while(s.data.room.phase==='playing'){
                const {id,battle}=s.data.room
                await s.send('order',{id,round:battle.round,skill:0,target:0})
            }
            if(s.data.best.length!==stage+1)throw Error('Lost stage '+(stage+1))
            if(stage!==5)await s.send('leave',{id:s.data.room.id})
        }
        return {best:s.data.best,entry:s.data.detour?.entry}
    },base)
    assert.equal(completed.entry,'arena')
    await u.tap('storyDeploy')
    await u.wait('storyDetour')
    await u.shot('story6')
    await u.tap('storyDetour')
    await u.wait('drillOrders')
    assert.equal(u.data.drill.stage,1)
    await u.shot('detour')
    await u.tap('drillSkip')
    await u.tap('duelBack')
    await u.wait('storyDeploy')
    await u.shot('story7')
    const returned=await u.p.evaluate(async()=>{
        const s=__require('ShanhaiService').currentStory()
        await s.send('profile')
        return {best:s.data.best,stage:s.data.stage,room:!!s.data.room}
    })
    assert.deepEqual(returned,{best:completed.best,stage:6,room:false})
    assert.deepEqual(errors,[])
    console.log('Story 6 → drill → story 7 with six results preserved')
}
async function run(){
    const [a,b]=players
    await both(u=>u.start())
    assert.notEqual(a.id,b.id)
    await both(async u=>{await u.wait('duelPractice');await u.shot('lobby')})
    console.log('Two independent guests, both lobbies')
    await b.tap('duelMatch')
    await b.wait('duelQueueCancel')
    const ticket=b.data.queue.id
    await b.start()
    await b.wait('duelQueueCancel')
    assert.equal(b.data.queue.id,ticket)
    await a.tap('duelPractice')
    await a.tap('drillSkip')
    await a.tap('duelPractice')
    const first=await a.drill(1,-10010)
    assert.deepEqual(first.hits.map(h=>h.target),[-10010,-10010])
    await b.wait('duelQueuePractice')
    await b.shot('queue')
    await b.tap('duelQueuePractice')
    await b.wait('drillOrders')
    assert(!b.data.room&&!b.data.queue&&b.data.drill.stage===1)
    await b.shot('opening1')
    await b.tap('drillSkip')
    await a.tap('drillNext')
    const second=await a.drill(2,-10010)
    assert(second.blocked&&second.hits.every(h=>h.guard&&h.target===-10002))
    await a.tap('drillNext')
    await a.wait('drillOrders')
    const blind=a.data.drill
    await a.start()
    await a.tap('duelPractice')
    await a.wait('drillOrders')
    assert.deepEqual(a.data.drill,blind)
    const third=await a.drill(1,-10010)
    await a.tap('drillRetry')
    const retry=await a.drill(1,-10006)
    assert.deepEqual(retry.orders[1],third.orders[1])
    assert.notEqual(retry.blocked,third.blocked)
    assert.deepEqual(a.data.drill.previous,third)
    console.log('Three lessons, same defense on retry, opt-in queue exit')
    await a.tap('drillCreate')
    await a.wait('duelCode')
    const code=await a.labels('duelCode')
    assert.match(code,/^\d{6}$/)
    await b.tap('duelJoin')
    for(const digit of code)await b.tap('duelDigit'+digit)
    await b.tap('duelEnter')
    await both(u=>u.wait('duelOrders'))
    assert.equal(a.data.room.id,b.data.room.id)
    await b.tap('duelResign')
    await b.tap('duelSurrender')
    await both(u=>u.tap('duelFinish'))
    await a.tap('duelPractice')
    await a.tap('drillMatch')
    await a.wait('duelQueueCancel')
    await b.tap('duelMatch')
    await both(u=>u.wait('duelOrders'))
    assert.equal(a.data.room.id,b.data.room.id)
    assert.notEqual(a.data.room.side,b.data.room.side)
    assert.equal(a.data.room.battle.roundLimit,20)
    console.log('Six-digit join and real quick match')
    const target=a.data.room.side?10010:-10010
    await a.tap('duelSkill1')
    await a.tap('duelUnit'+target)
    await a.tap('duelLock')
    await a.wait('duelLocked')
    await a.start()
    await a.wait('duelLocked')
    assert.deepEqual(a.data.room.mine,{skill:1,target})
    assert(!b.data.room.mine&&!b.data.room.battle.rounds.length)
    await b.tap('duelSkill2')
    await b.tap('duelUnit'+target)
    await b.tap('duelLock')
    for(let i=1;i<=20;i++){
        await both(u=>u.wait('duelReveal'))
        await both(u=>u.p.waitForFunction(()=>!!find('duelOrders')||!!find('duelDone')))
        const battle=a.data.room.battle
        assert.equal(battle.rounds.length,i)
        assert.deepEqual(battle,b.data.room.battle)
        if(battle.reason!=='pending')break
        await both(u=>u.tap('duelPass'))
    }
    const result=a.data.room.battle
    assert(['wipe','limit'].includes(result.reason))
    console.log('Natural finish',result.rounds.length,result.reason)
    await both(async u=>{
        await u.tap('duelFinish')
        await u.tap('duelRecord')
        await u.tap('duelReview')
        await u.wait('duelReviewSheet')
        assert(u.data.archive)
        assert.deepEqual(u.data.room.battle,result)
        await u.shot('record')
        await u.tap('duelReportBack')
        await u.tap('duelFinish')
        await u.wait('duelMatch')
        assert(!u.data.room)
    })
    assert.deepEqual(errors,[])
    console.log('Both records recovered, no client exceptions')
}
;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
    try{
        if(process.argv.includes('--detour')){
            players.push(await client(browser,0))
            await detour(players[0])
        }else{
            players.push(...await Promise.all([client(browser,0),client(browser,1)]))
            await run()
        }
    }catch(e){
        await both(u=>u.shot('failure').catch(()=>{}))
        throw e
    }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
