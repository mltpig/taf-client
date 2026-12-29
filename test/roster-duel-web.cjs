// Two fresh accounts. Preparation uses the production client services and its
// normal rewards. All duels, handoffs and record views use touch controls.
const {loginPage}=require('./account-login.cjs')
const starters=require("./turn-starters.cjs")
const assert=require("node:assert/strict")
const fs=require("node:fs"),os=require("node:os"),path=require("node:path")
const {chromium}=require(require.resolve("playwright-core",{paths:[
    __dirname,path.join(os.homedir(),".cache/codex-runtimes/codex-primary-runtime/dependencies/node")
]}))
const base=Number(process.env.PVP_BASE_PORT||19521)
assert(Number.isInteger(base)&&base>1023&&base<65534)
const out=path.resolve(process.env.BRUSH_OUT||path.join(os.tmpdir(),"roster-duel-web"))
fs.mkdirSync(out,{recursive:true})
const errors=[],clients=[]
const both=fn=>Promise.all(clients.map(fn))
const summary={guests:[],matches:[]}
const started=Date.now()
const log=(...m)=>console.log("["+((Date.now()-started)/1000).toFixed(1)+"s]",...m)

async function client(browser,i) {
    const viewport=i?{width:844,height:390}:{width:667,height:375}
    const p=await browser.newPage({serviceWorkers:"block",viewport,isMobile:true,hasTouch:true})
    p.setDefaultTimeout(35000)
    const origin="http://127.0.0.1:"+(base+i+1)
    const api="http://127.0.0.1:"+base
    const u={p,i,step:"login"}
    await p.route("**/*",r=>[origin,api].includes(new URL(r.request().url()).origin)?r.continue():r.abort())
    p.on("pageerror",e=>{errors.push(e.message);console.error(e.stack.slice(0,400))})
    p.on("response",r=>{
        if(r.url().startsWith(api+"/api/v1/")&&r.request().method()==="POST"&&!r.ok())
            errors.push(new URL(r.url()).pathname+" HTTP "+r.status())
    })
    await p.addInitScript(()=>{
        window.findActive=function findActive(k,n=window.cc?.find?.("Canvas")){
            if(!n?.activeInHierarchy)return
            if(n.name===k)return n
            for(const c of n.children){const x=findActive(k,c);if(x)return x}
        }
        window.reveals=0
        let previous
        function observe(){
            if(window.cc?.find&&cc.find("Canvas")){
                const next=findActive("duelReveal")
                if(next&&next!==previous)reveals++
                previous=next
            }
            requestAnimationFrame(observe)
        }
        requestAnimationFrame(observe)
    })
    u.wait=async key=>{
        u.step="waiting "+key
        await p.waitForFunction(k=>!!findActive(k),key)
    }
    u.tap=async key=>{
        await u.wait(key)
        u.step="touch "+key
        const [x,y]=await p.evaluate(k=>{
            const v=findActive(k).convertToWorldSpaceAR(cc.v2())
            return [innerWidth*v.x/cc.winSize.width,innerHeight*(1-v.y/cc.winSize.height)]
        },key)
        assert(x>0&&x<viewport.width&&y>0&&y<viewport.height,key+" outside screen")
        await p.touchscreen.tap(x,y)
        await p.waitForTimeout(145)
    }
    u.labels=key=>p.evaluate(k=>findActive(k).getComponentsInChildren(cc.Label).map(v=>v.string).join(" "),key)
    u.shot=async k=>{
        await p.waitForTimeout(150)
        await p.screenshot({path:path.join(out,k+"-"+viewport.width+".png")})
    }
    u.read=()=>p.evaluate(()=>window.duelSnapshot)
    u.draft=async ({skill,target})=>{
        await u.tap("duelSkill"+skill)
        await u.tap("duelTarget"+target)
        assert(await p.evaluate(()=>findActive("duelLock").getComponent(cc.Button).interactable),
            "Could not select signed target "+target+" for skill "+skill)
    }
    u.lock=async order=>{
        if(!order.skill)return u.tap("duelPass")
        await u.draft(order)
        await u.tap("duelLock")
    }
    u.open=async()=>{
        await p.goto(origin)
        await p.waitForFunction(()=>findActive("loginBtn")&&window.__require)
        await p.evaluate(api=>{
            if(__require("CloudCommand").apiBase!==api+"/api/v1")throw Error("Unexpected server")
            // Observe only data accepted by the production DuelService. Never
            // modify command input, responses, formations, timers or snapshots.
            const proto=__require("DuelService").DuelService.prototype
            const send=proto.send
            window.duelErrors=[]
            proto.send=async function(op,...args){
                try{
                    const changed=await send.call(this,op,...args)
                    if(changed)window.duelSnapshot=this.data
                    return changed
                }catch(e){
                    duelErrors.push(op+" "+e.message)
                    throw e
                }
            }
        },api)
        u.uid=await loginPage(p)
        await u.wait("storyDeploy")
    }
    u.prepare=async()=>{
        await u.open()
        await starters.checkFresh(p)
        await u.tap("duelMenu")
        await u.wait("duelMatch")
        const original=await u.read()
        assert.equal(original.canDuel,true)
        assert.equal(original.owned.length,5)
        assert(original.formation.team.every(id=>original.owned.includes(id)))
        starters.checkParty(original.formation)
        await u.shot("initial-lobby")
        await u.tap("duelBack")
        await u.wait("storyDeploy")
        u.step="sign in, earn story and weekly tickets, recruit, wish, train and fit starter jade"
        await starters.signin(p)
        await starters.opening(p)
        const drawn=await starters.drawFirst(p)
        const ready=await p.evaluate(async i=>{
            const r=__require("RosterService")
            const j=__require("JadeService"),ink=__require("InkEvolution")
            const profile=r.rosterProfile,rules=r.rosterRules()
            const choice=[...rules.storySupport,...rules.pool].find(id=>!profile().heroes[id].stars&&profile().heroes[id].shards<rules.compose)
            await r.rosterAction({op:"choose",id:choice})
            const hero=i?10001:10010
            await r.rosterAction({op:"wish",id:hero})
            await r.rosterAction({op:"train",id:hero,count:0})
            const trained=profile().heroes[hero]
            if(trained.stars<2||profile().choices||profile().wishes||!r.ownsHero(choice))throw Error("roster not ready")
            await j.refreshJade()
            const {rule}=j.firstReward()
            if(!await j.action({op:"fit",id:rule.hero,set:rule.set}))throw Error("missing three starter pieces")
            const pieces=()=>ink.ledger().bag.filter(x=>x.owner===rule.hero&&x.set===rule.set).length
            if(pieces()!==3)throw Error("unexpected starter set")
            let durationMs
            if(i){
                const b=await j.startHunt(rule.region,rule.tier)
                durationMs=b.durationMs
                if(!b.win)throw Error("first hunt lost with "+JSON.stringify(b.team))
                await new Promise(resolve=>setTimeout(resolve,durationMs+180))
                const result=await j.finishHunt(b)
                if(!result.win||!result.review?.extra?.item)throw Error("first supplement missing")
                if(!await j.action({op:"fit",id:rule.hero,set:rule.set})||pieces()<4)throw Error("four-piece set not obtained")
            }
            return {owned:profile().counted,signin:profile().signin,choice,hero,stars:trained.stars,bp:trained.bonusBP,pieces:pieces(),durationMs}
        },i)
        assert.equal(ready.owned,drawn.counted+1)
        summary.guests[i]=ready
        log("Guest",i+1,ready)
        await u.tap("duelMenu")
        await u.wait("duelMatch")
        const d=await u.read()
        assert(d.canDuel)
        assert.equal(d.bonusBP[ready.hero],ready.bp)
        assert.equal(d.owned.length,ready.owned)
        assert(d.formation.team.every(id=>d.owned.includes(id)))
        assert(d.formation.team.includes(10001)&&d.formation.team.includes(10010))
        await u.shot("lobby")
    }
    return u
}

// Deliberately seal the two orders in sequence, alternating who goes first.
// Snapshot only what DuelService has accepted, including on the waiting seat.
async function playRounds(type,x,y,rules){
    const {battle}=x
    const {focus,ward,drain,charge}=Object.fromEntries(battle.skills.map(s=>[s.mode,s.id]))
    const signed=(side,id)=>side?-id:id
    const pass={skill:0,target:0}
    const plans=[
        [{skill:focus,target:signed(y.side,10010)},{skill:ward,target:signed(y.side,10010)}],
        [{skill:drain,target:signed(y.side,10001)},{skill:charge,target:signed(y.side,10001)}],
        [{skill:charge,target:signed(x.side,10034)},pass]
    ]
    let current=battle
    for(let i=0;i<battle.roundLimit;i++){
        const first=i%2,other=1-first,orders=plans[i]||[pass,pass]
        const locked=clients[first],waiting=clients[other]
        const side=first?y.side:x.side
        if(i===0)await waiting.draft(orders[other])
        await locked.lock(orders[first])
        await locked.wait("duelLocked")
        const own=(await locked.read()).room
        assert.deepEqual(own.mine,orders[first])
        assert.deepEqual(own.battle,current)
        if(i===0){
            await waiting.p.waitForFunction(s=>window.duelSnapshot.room.locked[s],side)
            const opponent=(await waiting.read()).room
            assert(!opponent.mine)
            assert.deepEqual(opponent.battle,current)
            assert(await waiting.p.evaluate(()=>findActive("duelLock").getComponent(cc.Button).interactable),
                "Opponent lock discarded an unsubmitted order")
            await both(u=>u.shot(type+"-sealed"))
        }
        // The last turn can be a single cast at 4x. Start observing before
        // sealing it so a short but valid reveal cannot pass during tap().
        await Promise.all([both(u=>u.wait("duelReveal")),i===0?waiting.tap("duelLock"):waiting.lock(orders[other])])
        if(i===0){
            await both(async u=>{
                const report=await u.labels("duelTacticReport")
                for(const key of ["破阵","护心","反制成功","被化解"])assert(report.includes(key),report)
                await u.tap("storySpeed")
                await u.tap("storySpeed")
                await u.shot(type+"-reveal")
            })
        }
        await both(u=>u.p.waitForFunction(()=>!!findActive("duelOrders")||!!findActive("duelDone")))
        const [left,right]=await both(u=>u.read())
        const next=left.room.battle
        assert.deepEqual(next,right.room.battle)
        assert.equal(next.rounds.length,i+1)
        const t=next.rounds[i]
        assert.deepEqual(t.orders[x.side],orders[0])
        assert.deepEqual(t.orders[y.side],orders[1])
        assert.deepEqual(t.tactic.before,current.mana)
        assert.deepEqual(t.tactic.after,next.mana)
        assert.equal(t.tactic.blocked[x.side],i===0)
        assert.equal(t.tactic.blocked[y.side],i===1)
        if(i===0){
            const shield=battle.skills.find(s=>s.id===ward).value
            assert.equal(t.start.find(u=>u.id===orders[1].target).shield,shield)
            assert.equal(next.mana[y.side]-next.mana[x.side],battle.tactics.counterBonus)
            await both(async u=>{
                const card="duelSkill"+orders[u.i].skill
                assert.match(await u.labels(card),/冷却\s*1/)
                await u.tap(card)
                assert(!await u.p.evaluate(()=>findActive("duelLock").getComponent(cc.Button).interactable))
                await u.shot(type+"-cooldown")
            })
        }else if(i===1){
            assert(t.tactic.rage[x.side]<0)
            assert.equal(t.tactic.rage[y.side],0)
            assert.notEqual(t.queue[0],orders[1].target)
        }else if(i===2){
            assert.equal(t.queue[0],orders[0].target)
            assert.equal(next.mana[y.side],Math.min(next.manaMax,current.mana[y.side]+rules.manaGain+battle.tactics.restBonus))
        }
        current=next
        if(next.reason!=="pending")break
    }
    await both(u=>u.wait("duelDone"))
}

async function fight(type){
    const [a,b]=clients
    const before=await both(u=>u.p.evaluate(()=>window.reveals))
    if(type==="invite"){
        await a.tap("duelCreate")
        await a.wait("duelCode")
        const code=await a.labels("duelCode")
        assert.match(code,/^\d{6}$/)
        await b.tap("duelJoin")
        for(const digit of code)await b.tap("duelDigit"+digit)
        await b.tap("duelEnter")
    }else{
        await a.tap("duelMatch")
        await a.wait("duelQueueCancel")
        await b.tap("duelMatch")
    }
    await both(u=>u.wait("duelOrders"))
    const [{room:x,rules},{room:y}]=await both(u=>u.read())
    assert.equal(x.id,y.id)
    assert.notEqual(x.side,y.side)
    assert.equal(rules.automatic,true)
    assert.deepEqual(x.battle.tactics,rules.tactics)
    assert.equal(x.battle.tactics.cooldown,1)
    assert.deepEqual(x.battle.skills,rules.tacticSkills)
    assert.deepEqual(x.battle.mana,[rules.startMana,rules.startMana])
    assert.equal(x.battle.rounds.length,0)
    await both(async u=>{
        await u.wait("duelClock")
        const label=await u.labels("duelOrders")
        for(const skill of x.battle.skills)assert(label.includes(skill.name),label)
    })
    assert.equal(x.battle.roundLimit,20)
    assert.deepEqual(x.growth,y.growth)
    assert.deepEqual(x.battle,y.battle)
    const attacker=y.side===1?-10001:10001
    const getHero=id=>x.battle.units.find(u=>u.id===id)
    const hp=rules.heroes.find(h=>h.id===10001).maxHp
    const bp=summary.guests[1].bp
    assert.equal(x.growth[attacker],bp)
    assert.equal(x.growth[-attacker],0)
    assert.equal(getHero(attacker).maxHp,Math.round(hp*(10000+bp)/10000))
    assert.equal(getHero(-attacker).maxHp,hp)
    log(type,"seats",x.side,y.side,"沈照红 HP",hp,getHero(attacker).maxHp,"BP",bp)
    await both(u=>u.shot(type+"-start"))
    if(type==="invite")await both(async u=>{
        await u.tap("duelTacticHelp")
        await u.wait("duelTacticGuide")
        const guide=await u.labels("duelTacticGuide")
        for(const skill of x.battle.skills)assert(guide.includes(skill.hint),guide)
        await u.shot("order-rules")
        await u.tap("duelTacticBack")
    })
    await playRounds(type,x,y,rules)
    const [l,r]=await both(u=>u.read())
    const battle=l.room.battle
    assert.deepEqual(battle,r.room.battle)
    assert.deepEqual(l.room.misses,[0,0],"unexpected timeouts")
    assert.deepEqual(r.room.misses,[0,0],"unexpected timeouts")
    assert(battle.rounds.length>3&&battle.rounds.length<=20)
    const after=await both(u=>u.p.evaluate(()=>window.reveals))
    for(const i of [0,1])assert.equal(after[i]-before[i],battle.rounds.length,"skipped a reveal")
    for(const [i,t] of battle.rounds.entries()){
        assert.equal(t.round,i+1)
        assert.deepEqual(t.auto,[false,false],"unexpected automatic pass")
        assert.equal(t.queue.length,t.start.filter(u=>u.hp>0).length)
        assert.equal(t.actions.length,t.events.length)
    }
    assert(["wipe","limit"].includes(battle.reason))
    const procs=battle.rounds.flatMap(t=>t.events.flatMap(e=>e.hits.filter(h=>h.kind==="jade").map(hit=>({hero:e.hero,damage:hit.damage,pieces:hit.pieces}))))
    assert(procs.length>0)
    assert(procs.every(h=>h.hero===attacker&&h.pieces===4))
    const tactics=battle.rounds.slice(0,3).map(t=>({orders:t.orders,...t.tactic}))
    const result={type,reason:battle.reason,rounds:battle.rounds.length,hp:[hp,getHero(attacker).maxHp],attacker,procs,tactics}
    summary.matches.push(result)
    log("Result",result)
    await both(async u=>{
        await u.shot(type+"-done")
        await u.tap("duelReview")
        await u.wait("duelReviewSheet")
        await u.tap("duelReportBack")
        await u.tap("duelFinish")
        await u.wait("duelRecord")
    })
    return {room:l.room,battle}
}

async function archive({room,battle}){
    const round=battle.rounds.find(t=>t.events.some(e=>e.hits.some(h=>h.kind==="jade")))
    const eventIndex=round.events.findIndex(e=>e.hits.some(h=>h.kind==="jade"))
    const damage=round.events[eventIndex].hits.reduce((n,h)=>n+h.damage,0)
    await both(async u=>{
        await u.tap("duelRecord")
        await u.tap("duelReview")
        await u.wait("duelReviewSheet")
        const d=await u.read()
        assert(d.archive)
        assert.equal(d.room.id,room.id)
        assert.deepEqual(d.room.growth,room.growth)
        assert.deepEqual(d.room.battle,battle)
        for(let n=battle.rounds.length;n>round.round;n--)await u.tap("duelPrevious")
        const text=await u.labels("duelEvent"+eventIndex)
        assert(text.includes("沈照红")&&text.includes(String(damage)),text)
        await u.shot("record")
        await u.tap("duelReplay")
        await u.wait("duelReveal")
        await u.shot("archive-replay")
        await u.wait("duelReviewSheet")
        for(let n=round.round;n>1;n--)await u.tap("duelPrevious")
        const review=await u.labels("duelReviewSheet")
        for(const order of battle.rounds[0].orders)assert(review.includes(battle.skills.find(s=>s.id===order.skill).name),review)
        await u.shot("archive-counter")
        await u.tap("duelReportBack")
        await u.tap("duelFinish")
        await u.wait("duelMatch")
        assert(!(await u.read()).room)
    })
    log("Replayed jade turn on both clients; displayed damage including chase",damage)
    summary.archiveDamage=damage
}

async function main(){
    const browser=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader","--autoplay-policy=no-user-gesture-required"]})
    try{
        clients.push(...await Promise.all([client(browser,0),client(browser,1)]))
        await both(u=>u.prepare())
        assert.notEqual(clients[0].uid,clients[1].uid)
        const first=await fight("invite")
        await archive(first)
        await fight("match")
        const checks=await both(u=>u.p.evaluate(()=>window.duelErrors))
        assert.deepEqual(checks,[[],[]])
        assert.deepEqual(errors,[])
        fs.writeFileSync(path.join(out,"results.json"),JSON.stringify(summary,null,2))
        log("PASS",out)
    }catch(e){
        await both(async u=>{
            console.error("Client",u.i,u.step,await u.p.evaluate(()=>window.duelErrors).catch(()=>{}))
            await u.shot("failed").catch(()=>{})
        })
        console.error(errors)
        throw e
    }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
