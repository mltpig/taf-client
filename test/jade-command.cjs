// The retired four-hero strategy flow may only resume historical reports.
// Use one fresh local account and let the game start and settle a real hunt.
const {chromium}=require('./jade-roster.cjs'),fs=require('node:fs'),assert=require('node:assert/strict')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18480/'
const out=process.env.BRUSH_OUT||'/tmp/brush-flow'

function observe(){
    window.find=(key,n=cc.find('Canvas'))=>{
        if(!n?.activeInHierarchy)return
        if(n.name===key)return n
        for(const c of n.children){const v=find(key,c);if(v)return v}
    }
    window.scene=()=>__require('GameManager').default.getFM()?.brush
    window.jade=__require('JadeService')
    window.balance=()=>{
        const {bag,dust}=__require('InkEvolution').ledger()
        return {items:bag.length,dust}
    }
}

// Use the game's authenticated transport. Each request changes just one
// feature of an otherwise valid starter request, with a fresh receipt ID.
async function rejectLegacy(){
    const {request}=__require('CloudCommand')
    const {profile,battle}=await request('jade/profile')
    if(battle)throw Error('Expected a fresh guest before the first hunt')
    const saved=profile.loadout||jade.huntRules()
    const {team,cells,rev}=saved
    const party=rev?{loadoutRev:rev}:{team,cells}
    const strategy=mode=>({strategy:{mode,skills:[7,4,8],rules:['always','open','ultimate']}})
    const cases={
        manual:{...party,...strategy('manual')},
        auto:{...party,...strategy('auto')},
        spirit:{...party,spirit:1},
        four:{team:team.slice(0,4),cells:cells.slice(0,4)}
    }
    const rejected={}
    for(const [name,body] of Object.entries(cases)){
        try{
            await request('jade/start',{requestId:'jade_retired_'+Date.now()+'_'+name,region:0,tier:0,...body})
        }catch(err){
            rejected[name]=err.status
            continue
        }
        throw Error('Unexpectedly accepted '+name)
    }
    const after=await request('jade/profile')
    if(after.battle)throw Error('Rejected start created a pending battle')
    return {rejected,saved:{team,cells,rev},unchanged:JSON.stringify(profile.loadout)===JSON.stringify(after.profile.loadout)}
}

// Playwright passes a copy of the successful HTTP response. Never alter the
// response, the pending battle, the scene or the validation function itself.
function checkCopies(report){
    const {checkBattle}=jade
    const copy=()=>structuredClone(report)
    checkBattle(copy())
    const malformed={
        duplicateCell:b=>{b.cells[1]=b.cells[0]},
        missingHero:b=>{b.units=b.units.filter(u=>u.id!==b.team[4])},
        missingPassive:(_,u)=>{delete u.passive},
        wrongInitial:(_,u)=>{u.meter=u.passive.initial+1},
        zeroGain:(_,u)=>{u.passive.gain=0},
        bossPassive:(b,u)=>{b.units.find(v=>v.id===-1).passive=u.passive},
        wrongMeter:(b,u,e)=>{e.heroMeter=b.spiritMax},
        falseCritical:(_,u,e)=>{e.crit=!e.crit},
        falseDodge:(_,u,e)=>{e.dodge=!e.dodge},
        badHealth:(_,u,e)=>{e.hits[0].damage++},
        absorbed:(_,u,e)=>{e.hits[0].absorbed=1},
        bonus:(_,u,e)=>{e.heroBonus=1},
        tactic:(_,u,e)=>{e.tactic={}},
        channel:(_,u,e)=>{e.channel={}},
        spirit:b=>{b.spirit=1},
        decision:b=>{b.decision={}},
        badDuration:b=>{b.durationMs++},
        wrongResult:b=>{b.win=!b.win;b.reason=b.win?'kill':'wipe'}
    }
    const rejected={}
    for(const [name,change] of Object.entries(malformed)){
        const b=copy()
        change(b,b.units.find(u=>u.id>0),b.events[0])
        try{checkBattle(b)}catch(err){
            if(err.name!=='Error')throw err
            rejected[name]=err.message
            continue
        }
        throw Error('checkBattle accepted '+name)
    }
    return rejected
}

async function main(){
    assert.equal(new URL(url).hostname,'127.0.0.1')
    fs.mkdirSync(out,{recursive:true})
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
    const page=await browser.newPage({viewport:{width:1512,height:810},hasTouch:true,isMobile:true})
    const errors=[],calls=[],starts=[],finishes=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{
        if(m.type()!=='error'||m.text().includes('ERR_FAILED'))return
        // Chromium logs each intentional HTTP 400 as a resource error.
        if(m.location().url.endsWith('/jade/start')&&/\b400\b/.test(m.text()))return
        errors.push(m.text().slice(0,240))
    })
    page.on('response',r=>{
        if(!r.url().includes('/jade/')||r.request().method()!=='POST')return
        const op=new URL(r.url()).pathname.split('/').pop()
        calls.push([op,r.status()])
        if(r.ok()&&(op==='start'||op==='finish')){
            const rows=op==='start'?starts:finishes
            rows.push({body:r.request().postDataJSON(),data:r.json().then(x=>x.data)})
        }
    })
    page.setDefaultTimeout(55000)
    await page.route('**/*',r=>/^https?:\/\/127\.0\.0\.1:\d+\//.test(r.request().url())?r.continue():r.abort())
    const delay=ms=>page.waitForTimeout(ms)
    const shot=async id=>{await delay(180);await page.screenshot({path:out+'/'+id+'.png'})}
    const wait=key=>page.waitForFunction(k=>!!find(k),key)
    const tap=async key=>{
        await wait(key)
        const [x,y]=await page.evaluate(k=>{
            const p=find(k).convertToWorldSpaceAR(cc.v2())
            return [innerWidth*p.x/cc.winSize.width,innerHeight*(1-p.y/cc.winSize.height)]
        },key)
        await page.touchscreen.tap(x,y)
        await delay(130)
    }
    const home=async()=>{
        await page.goto(url)
        await page.waitForFunction(()=>window.__require&&window.cc&&cc.find&&cc.find('Canvas/lineBtn')?.activeInHierarchy&&
            __require('AssetManager').default.getPrefab('awardPanel'))
        await page.evaluate(observe)
        await page.waitForFunction(()=>find('loginBtn')&&__require('InkEvolution').onlineJade())
        await tap('loginBtn')
        await tap('turnHome')
        await wait('huntMenu')
        return page.evaluate(()=>__require('PlayerManager').default.uid)
    }
    const enter=async()=>{
        await tap('huntMenu')
        await wait('huntStart')
        assert(await page.evaluate(()=>!find('huntStrategy')&&!find('formationTactics')))
        await tap('huntStart')
        await page.waitForFunction(()=>scene()?.playback&&find('brushPause'))
    }
    try{
        const guest=await home()
        assert(guest)
        await tap('inkMenuBtn')
        await tap('jadeAuto')
        await page.waitForFunction(()=>!find('sync'))
        await tap('jadeGrowth')
        await wait('growthAction')
        const growth=await page.evaluate(()=>{
            const ink=__require('InkEvolution'),hero=ink.ledger().bag.find(x=>x.owner)?.owner
            const set=ink.growthSet(hero)
            return {next:ink.growthGoal(hero,set).op,count:ink.turnBonuses(hero).counts[set]}
        })
        assert.deepEqual(growth,{next:'shop',count:3})
        await shot('growth')
        await tap('growthAction')
        await wait('buyJade')
        await tap('inkBack')
        await tap('inkBack')
        assert(await page.evaluate(()=>!!find('huntMenu')&&!find('inkPanel')))
        const before=await page.evaluate(()=>balance())
        const {rejected,saved,unchanged}=await page.evaluate(rejectLegacy)
        assert.deepEqual(rejected,{manual:400,auto:400,spirit:400,four:400})
        assert(unchanged)
        assert.equal(saved.team.length,5)
        assert.equal(calls.filter(([op,s])=>op==='start'&&s===400).length,4)

        await enter()
        await tap('brushPause')
        await wait('brushResume')
        assert.equal(starts.length,1)
        const {battle}=await starts[0].data
        assert.deepEqual([battle.team,battle.cells],[saved.team,saved.cells])
        assert.equal(battle.units.length,6)
        assert.equal(battle.roundLimit,20)
        assert(['kill','limit','wipe'].includes(battle.reason))
        assert(!('strategy' in battle||'spirit' in battle||'decision' in battle))
        assert(battle.events.every(e=>!('channel' in e||'tactic' in e)))
        const paused=await page.evaluate(()=>[scene().fm.isPause,scene().time,scene().playback.hits])
        assert(paused[0])
        const invalidCopies=await page.evaluate(checkCopies,battle)
        await shot('paused')
        assert.deepEqual(await page.evaluate(()=>[scene().fm.isPause,scene().time,scene().playback.hits]),paused)
        assert.deepEqual(await page.evaluate(()=>scene().plan.hunt),battle)
        assert.deepEqual(await page.evaluate(()=>jade.pendingBattle()),battle)
        await tap('huntExit')
        await wait('huntMenu')
        assert(!calls.some(([op])=>op==='finish'))
        assert.deepEqual(await page.evaluate(()=>balance()),before)

        // A cold login invalidates the in-memory playback cursor. The same
        // guest must recover the immutable report from jade/profile.
        assert.equal(await home(),guest)
        assert.deepEqual(await page.evaluate(()=>jade.pendingBattle()),battle)
        await enter()
        assert.equal(starts.length,1)
        assert.deepEqual(await page.evaluate(()=>scene().plan.hunt),battle)
        assert(await page.evaluate(()=>!find('channelWindow')&&!find('huntOrders')))
        await shot('resumed')
        await page.waitForFunction(()=>!!find('huntAgain')||!!find('huntSave'),null,
            {timeout:Math.max(55000,3*battle.durationMs+15000)})
        assert(await page.evaluate(()=>scene().voyage.saved&&!!find('huntAgain')&&!!find('turnImpact')&&!jade.pendingBattle()))
        assert.deepEqual(await page.evaluate(()=>scene().plan.hunt),battle)
        assert.equal(finishes.length,1)
        assert.deepEqual(finishes[0].body,{battleId:battle.id})
        const {win,loot,dust,review}=await finishes[0].data
        assert.equal(win,battle.win)
        const extra=review?.deferred?null:review?.extra
        assert.deepEqual(await page.evaluate(()=>balance()),{items:before.items+loot.length+Number(!!extra?.item),dust:before.dust+dust+(extra?.dust||0)})
        const impact=await page.evaluate(()=>jade.turnImpact(scene().plan.hunt))
        assert.equal(impact.casts,0)
        assert.equal(impact.echo+impact.chase,battle.events.flatMap(e=>e.hits)
            .filter(h=>h.kind==='jade').reduce((n,h)=>n+h.damage,0))
        await shot('result')
        assert.deepEqual(calls.filter(([op])=>['start','finish','command'].includes(op)),[
            ['start',400],['start',400],['start',400],['start',400],['start',200],['finish',200]
        ])
        assert.deepEqual(errors,[])
        const report={growth,rejected,invalidCopies,team:battle.team,cells:battle.cells,reason:battle.reason,
            actions:battle.events.length,resumedSameReport:true,impact,loot:loot.length,dust,calls}
        fs.writeFileSync(out+'/command.json',JSON.stringify(report,null,2)+'\n')
        console.log('Five-hero hunt, rejected legacy requests, cold resume and single settlement passed',report)
    }catch(err){
        await shot('failed').catch(()=>{})
        console.error({errors,calls})
        throw err
    }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
