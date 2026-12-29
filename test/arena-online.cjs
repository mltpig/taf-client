// Two touch clients with separate accounts. Optional --detour follows the
// campaign through six victories and checks drill/duel save isolation.
const {loginPage}=require('./account-login.cjs')
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {chromium}=require(require.resolve('playwright-core',{paths:[
    __dirname,path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
]}))
const recruitArenaParty=require('./arena-recruit.cjs')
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
        const firstLogin=!u.id
        u.id=await loginPage(p)
        if(!story){
            if(firstLogin){
                await u.wait('storyDeploy')
                await recruitArenaParty(p,base)
            }
            await u.tap('duelMenu')
        }
    }
    u.drill=async(skill,target)=>{
        await u.wait('drillOrders')
        const {drill:d,rules}=u.data,b=d.battle
        const name=id=>b.units.find(v=>v.id===id).name
        const skillName=id=>b.skills.find(s=>s.id===id).name
        assert(rules.automatic)
        assert.deepEqual(b.tactics,rules.tactics)
        assert.deepEqual(b.skills,rules.tacticSkills)
        assert.deepEqual(d.allowed,[0,1,2,3,4])
        assert.equal(b.rounds.length,0)
        for(const s of b.skills)assert((await u.labels('drillSkill'+s.id)).includes(s.name))
        await u.wait('drillPass')
        assert.match(await u.labels('drillOrders'),/不限时/)
        if(d.stage===1){
            await u.tap('drillHelp')
            await u.wait('duelTacticGuide')
            const guide=await u.labels('duelTacticGuide')
            assert.match(guide,/不限时/)
            for(const s of b.skills)assert(guide.includes(s.hint))
            await u.shot('drill-guide')
            await u.tap('duelTacticBack')
        }
        if(d.stage===3){
            assert.equal(d.history.length,2)
            for(const k of ['hint','enemy','previous','result'])assert(!(k in d))
            assert.deepEqual(d.candidates,[-10010,-10034])
            assert.equal(d.tieFirst.length,d.candidates.length)
            const brief=(await u.labels('drillOrders')).replace(/\s+/g,' ')
            for(const [i,id] of d.candidates.entries()){
                const first=d.tieFirst[i],speed=b.units.find(v=>v.id===id).speed
                assert.equal(Math.abs(first),Math.abs(id))
                assert.equal(speed,b.units.find(v=>v.id===-id).speed)
                assert(brief.includes(name(id)+' 速 '+speed+' '+(first===id?'对方':'我方')+'先手'),brief)
                for(const unit of [id,-id])assert.equal(b.units.find(v=>v.id===unit).rage,70)
            }
            await u.tap('drillSkill'+skill)
        }else{
            assert.deepEqual(d.hint,{skill,target})
        }
        const tag=d.stage+(d.stage===3?'-'+skill+'-'+Math.abs(target):'')
        await u.shot('opening'+tag)
        await u.tap('duelUnit'+target)
        const draft=await u.labels('drillLock')
        assert(draft.includes(name(target))&&draft.includes(skillName(skill)),draft)
        await u.tap('drillLock')
        await u.wait('drillReveal')
        const reveal=await u.labels('drillReveal')
        await u.wait('drillResult')
        const {result,previous,battle}=u.data.drill,turn=battle.rounds[0]
        assert.equal(battle.rounds.length,1)
        assert.deepEqual(result.orders[d.side],{skill,target})
        assert.deepEqual(result.orders,turn.orders)
        assert.deepEqual(result.tactic,turn.tactic)
        assert.equal(result.first,turn.queue[0])
        assert.equal(result.blocked,turn.tactic.blocked[result.attacker])
        if(d.stage===3){
            assert(!('tieFirst' in u.data.drill))
            if(result.blocked){
                // With the rush cancelled, the ordinary queue exposes both speed ties.
                for(const [i,id] of d.candidates.entries())
                    assert.equal(turn.queue.find(v=>v===id||v===-id),d.tieFirst[i])
            }else if(skill===4&&target===-result.orders[1].target){
                const first=d.tieFirst[d.candidates.indexOf(-target)]
                assert.equal(turn.queue[0],first)
                assert.equal(turn.actions[0].actor,first)
            }
        }
        const summary=await u.labels('drillResult')
        for(const [i,o] of turn.orders.entries()){
            const order=o.skill?skillName(o.skill)+' → '+name(o.target):'留手'
            const mana='灵 '+turn.tactic.before[i]+' → '+turn.tactic.after[i]
            for(const report of [reveal,summary])assert(report.includes(order)&&report.includes(mana),report)
        }
        assert(summary.includes(name(result.first)+'先出手'),summary)
        if(previous){
            const old=previous.orders[d.side]
            assert(summary.includes(skillName(old.skill)+' · '+name(old.target)),summary)
        }
        assert.equal(result.hits.length,2)
        for(const [j,h] of result.hits.entries()){
            const line=await u.labels('drillHit'+j)
            for(const part of [name(h.hero),name(h.target),String(h.damage)])assert(line.includes(part))
        }
        await u.shot((previous?'retry':'result')+tag)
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
        if(s.data.best.length||s.data.room)throw Error('Expected a fresh test account')
        for(let stage=0;stage<6;stage++){
            await s.send('start',{stage})
            while(s.data.room.phase==='playing'){
                const {id,battle}=s.data.room
                await s.send('order',{id,round:battle.round,skill:0,target:0})
            }
            if(s.data.best.length!==stage+1)throw Error('Lost stage '+(stage+1))
            if(s.data.room.battle.tactics)throw Error('PvP orders leaked into the story')
            await s.send('leave',{id:s.data.room.id})
        }
        return {best:s.data.best,formation:s.data.formation,stage:s.data.stage,room:!!s.data.room}
    },base)
    assert.equal(completed.stage,6)
    assert.equal(completed.room,false)
    // Automatic campaigns have no timed tutorial or detour offer.
    await u.start(true)
    await u.tap('duelMenu')
    await u.shot('story6')
    await u.tap('duelPractice')
    await u.wait('drillOrders')
    assert.equal(u.data.drill.stage,1)
    assert.deepEqual(u.data.drill.battle.tactics,u.data.rules.tactics)
    await u.shot('detour')
    await u.tap('drillSkip')
    await u.tap('duelBack')
    await u.wait('storyDeploy')
    await u.shot('story7')
    const returned=await u.p.evaluate(async()=>{
        const s=__require('ShanhaiService').currentStory()
        await s.send('profile')
        return {best:s.data.best,formation:s.data.formation,stage:s.data.stage,room:!!s.data.room}
    })
    assert.deepEqual(returned,completed)
    assert.deepEqual(errors,[])
    console.log('Story 6 → drill → story 7 with six results preserved')
}
async function runback(){
    const [a,b]=players
    await both(u=>u.start())
    assert.notEqual(a.id,b.id)
    await both(async u=>{
        await u.tap('duelEdit')
        await u.tap('duelJade')
        await u.wait('duelJadePanel')
        await u.shot('duelJadePanel')
        await u.tap('duelJadeBack')
        await u.tap('duelSave')
        await u.wait('duelMatch')
    })
    await a.tap('duelMatch')
    await a.wait('duelQueueCancel')
    assert.deepEqual(a.data.queue.buildGapPct,[5,8,12])
    await a.shot('tier')
    await b.tap('duelMatch')
    await both(u=>u.wait('duelOrders'))
    const first=a.data.room,side=first.side
    assert.equal(first.id,b.data.room.id)
    console.log('Duel gear panels and quick pairing OK')
    for(let i=1;i<=20;i++){
        await both(u=>u.tap('duelPass'))
        await both(u=>u.wait('duelReveal'))
        await both(u=>u.p.waitForFunction(()=>!!find('duelOrders')||!!find('duelDone')))
        const battle=a.data.room.battle
        assert.equal(battle.rounds.length,i)
        assert.deepEqual(battle,b.data.room.battle)
        if(battle.reason!=='pending')break
    }
    const old=a.data.room.battle
    const seats=first.battle.units.filter(u=>side?u.id<0:u.id>0)
    const guardian=first.battle.spirits[side]
    await both(async u=>{await u.wait('duelAgain');await u.shot('again')})
    await both(u=>u.tap('duelAgain'))
    await both(u=>u.wait('duelAdjustLock'))
    await a.tap('duelAdjustCell'+seats[0].cell)
    await a.tap('duelAdjustCell'+seats[1].cell)
    await a.wait('duelAdjustGuide')
    await both(u=>u.shot('blind'))
    await a.tap('duelAdjustLock')
    await b.p.waitForFunction(()=>find('duelBlind')?.getComponentsInChildren(cc.Label).some(v=>v.string.includes('对方已锁定')))
    assert(!b.data.room.again.mine)
    assert.deepEqual(b.data.room.battle,old)
    assert.equal(a.data.room.again.mine.spirit,guardian)
    await b.tap('duelAdjustLock')
    await both(u=>u.wait('duelOrders'))
    const next=a.data.room
    assert.equal(next.id,b.data.room.id)
    assert.notEqual(next.id,first.id)
    assert.equal(next.battle.priority,1-first.battle.priority)
    assert.deepEqual(next.growth,first.growth)
    assert.equal(next.battle.spirits[side],guardian)
    assert.deepEqual(next.battle.tactics,first.battle.tactics)
    assert.deepEqual(next.battle.mana,first.battle.mana)
    assert.deepEqual(next.battle.rounds,[])
    assert.deepEqual(next.locked,[false,false])
    assert.equal(next.battle.units.find(v=>v.id===seats[0].id).cell,seats[1].cell)
    assert.equal(next.battle.units.find(v=>v.id===seats[1].id).cell,seats[0].cell)
    await both(u=>u.shot('runback'))
    await b.tap('duelResign')
    await b.tap('duelSurrender')
    await both(async u=>{
        await u.tap('duelFinish')
        await u.tap('duelRecord')
        await u.wait('duelReview')
        assert.deepEqual(u.data.room.battle,old)
        assert(u.data.archive&&!u.data.room.again)
        await u.tap('duelFinish')
        await u.wait('duelMatch')
    })
    assert.deepEqual(errors,[])
    console.log('Both consents, hidden adjustments, preserved spirit, fresh orders, reversed priority, original replay OK')
}

async function run(){
    const [a,b]=players
    await both(u=>u.start())
    assert.notEqual(a.id,b.id)
    await both(async u=>{await u.wait('duelMatch');assert(u.data.canDuel);await u.shot('lobby')})
    console.log('Two independent accounts, both lobbies')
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
    const third=await a.drill(3,-10010)
    await a.tap('drillRetry')
    const retry=await a.drill(3,-10034)
    assert.deepEqual(retry.orders[1],third.orders[1])
    assert.notEqual(retry.blocked,third.blocked)
    assert.deepEqual(a.data.drill.previous,third)
    for(const s of [third,retry]){
        const [mine,enemy]=s.orders
        assert.equal(enemy.skill,4)
        assert.equal(s.blocked,mine.target===enemy.target)
        assert.deepEqual(s.tactic.rage,[-40,s.blocked?0:30])
        assert.equal(s.first,s.blocked?-10007:enemy.target)
    }
    await a.tap('drillRetry')
    const charged=await a.drill(4,10034)
    assert.deepEqual(charged.orders[1],third.orders[1])
    assert.deepEqual(charged.tactic.rage,[30,30])
    assert.deepEqual(a.data.drill.previous,retry)
    const turn=a.data.drill.battle.rounds[0]
    assert.deepEqual(turn.queue.slice(0,2),[charged.orders[1].target,10034])
    const group=turn.actions.find(v=>v.actor===10034)
    assert.equal(group.kind,'ultimate')
    assert.deepEqual(group.events.map(v=>v.target).sort((a,b)=>a-b),[-10034,-10010,-10007,-10002,-10001])
    const summary=await a.labels('drillResult')
    await a.tap('drillReplay')
    await a.wait('drillReveal')
    await a.tap('drillSkipReplay')
    await a.wait('drillResult')
    assert.equal(await a.labels('drillResult'),summary)
    assert.deepEqual(a.data.drill.result,charged)
    if(charged.orders[1].target!==-10034){
        await a.tap('drillRetry')
        const mirror=await a.drill(4,-charged.orders[1].target)
        assert.deepEqual(mirror.orders[1],charged.orders[1])
        assert.deepEqual(a.data.drill.previous,charged)
    }
    console.log('Three lessons, blind rush retry, group ultimate, replay and opt-in queue exit')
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
    await a.tap('duelTarget'+target)
    await a.tap('duelLock')
    await a.wait('duelLocked')
    await a.start()
    await a.wait('duelLocked')
    assert.deepEqual(a.data.room.mine,{skill:1,target})
    assert(!b.data.room.mine&&!b.data.room.battle.rounds.length)
    assert.equal(b.data.room.locked[a.data.room.side],true)
    await b.tap('duelSkill2')
    await b.tap('duelTarget'+target)
    await b.tap('duelLock')
    for(let i=1;i<=20;i++){
        await both(u=>u.wait('duelReveal'))
        if(i===1)await both(u=>u.tap('duelSkip'))
        await both(u=>u.p.waitForFunction(()=>!!find('duelOrders')||!!find('duelDone')))
        const battle=a.data.room.battle
        assert.equal(battle.rounds.length,i)
        assert.deepEqual(battle,b.data.room.battle)
        const turn=battle.rounds[i-1]
        assert.deepEqual(turn.auto,[false,false])
        if(i===1){
            assert.equal(turn.tactic.blocked[a.data.room.side],true)
            assert.equal(turn.tactic.blocked[b.data.room.side],false)
            assert.deepEqual(turn.orders[a.data.room.side],{skill:1,target})
            assert.deepEqual(turn.orders[b.data.room.side],{skill:2,target})
        }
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
            if(process.argv.includes("--runback"))await runback()
            else await run()
        }
    }catch(e){
        await both(u=>u.shot('failure').catch(()=>{}))
        throw e
    }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
