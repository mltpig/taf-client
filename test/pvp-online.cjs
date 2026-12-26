// Exercise the two real Cocos clients through touch input. Only observe network
// responses and the stage. No injected sessions, combat choices or fake clocks.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {chromium}=require(require.resolve('playwright-core',{paths:[
    __dirname,path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
]}))
const base=Number(process.env.PVP_BASE_PORT||18191)
assert(Number.isInteger(base)&&base>=1024&&base<=65533)
const preview='pvp-preview'+(process.env.PVP_BASE_PORT?'-'+base:'')
const out=process.env.PVP_OUT||path.resolve('build',preview,'test')
const effects=['immune','dodge','crit','block']
const counter=!!process.env.PVP_COUNTER
const seven=!!process.env.PVP_SEVEN
const spirits=seven?[4,1]:counter?[2,3]:[1,4]
const newHeroes=[10004,10011,10017,10021,10024,10025,10029]
const teams=[[10021,10017,10024,10023,10001],[10019,10004,10011,10025,10029]]
const cells=[2,3,6,8,5]
fs.mkdirSync(out,{recursive:true})
const errors=[]
const report={clients:[],rounds:[]}
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const both=(players,fn)=>Promise.all(players.map(fn))
function observe(){
    window.find=(key,n=cc.find('Canvas'))=>{
        if(!n?.activeInHierarchy)return
        if(n.name===key)return n
        for(const c of n.children){const v=find(key,c);if(v)return v}
    }
    window.point=key=>{
        const n=find(key)
        if(!n)throw Error('Missing '+key)
        const p=n.convertToWorldSpaceAR(cc.v2())
        return [innerWidth*p.x/cc.winSize.width,innerHeight*(1-p.y/cc.winSize.height)]
    }
    // Pass through the real renderer and record its HP and rage before the
    // next snapshot is applied. A missing hit cannot be masked by sync().
    const proto=__require('DuelStage').default.prototype,play=proto.play
    window.shown=[]
    // Observe visible keyframes without altering the animation clock or input.
    const paint=proto.paint,seen=new Set()
    const capture=name=>{
        if(!name||seen.has(name))return
        seen.add(name)
        // A subsequent Playwright screenshot can land several hits late.
        // Read the final canvas in the same director frame as the cue.
        cc.director.once(cc.Director.EVENT_AFTER_DRAW,()=>{
            window.captureOutcome(name,cc.game.canvas.toDataURL('image/png'))
        })
    }
    proto.paint=function(){
        paint.call(this)
        const e=this.active
        if(this.portrait?.root.active&&this.now-e.at>=230)capture('portrait')
        if(!e||this.now<e.hits[0].at||this.now>e.hits.at(-1).at+135)return
        const victim=this.fighters[e.target],words=__require('ModuTables').uiCopy.Duel
        if(e.kind==='ultimate'&&Math.abs(e.hero)===10025&&!e.immune&&!e.dodge&&
            this.fighters[e.hero].unit.passive?.condition==='afterBloom'){
            const banner=find('duelProc'+(e.hero>0?0:1))?.getComponent(cc.Label)
            if(banner?.string!==words.bloomOpen)throw Error('Missing flower banner')
            capture('bloom')
        }
        const flags=['immune','dodge','crit','block'].filter(k=>e[k])
        const art=this.rift?.root.active?'rift':this.pigment.node.active?'ink':''
        for(const [id,value,bonus] of [[e.hero,e.heroMeter,e.heroBonus],[e.target,e.targetMeter,e.targetBonus]]){
            if(value==null)continue
            const f=this.fighters[id],label=find('duelProc'+(id>0?0:1))
            if(f.unit.meter!==value||!label?.getComponent(cc.Label).string.includes(f.unit.passive.name))
                throw Error('Missing committed meter '+id+' / '+value)
            if(e[f.unit.passive.effect]&&[10004,10011,10017,10021,10024,10025,10029].includes(Math.abs(id)))capture('proc'+Math.abs(id))
            if(bonus&&this.now<e.hits[0].at+100)capture('bonus')
        }
        if(!victim.tally.node.active||!flags.every(k=>victim.tally.string.includes(words[k])))return
        for(const part of [...flags,art])capture(part)
    }
    proto.play=function(t,done,...args){
        play.call(this,t,()=>{
            shown.push({round:t.round,units:this.seats.map(f=>[f.unit.id,f.unit.hp,f.unit.rage,f.unit.shield,f.unit.meter??0]),
                seen:Array.from(seen)})
            done()
        },...args)
    }
}

async function client(browser,i){
    const port=base+1+i,viewport=i?{width:844,height:390}:{width:1280,height:720}
    const p=await browser.newPage({viewport,hasTouch:true,isMobile:true})
    p.setDefaultTimeout(24000)
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack.slice(0,500))})
    p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_FAILED')){
        errors.push(m.text().slice(0,180));console.error(errors.at(-1))
    }})
    const allowed=[base,base+1,base+2].map(port=>'http://127.0.0.1:'+port)
    await p.route('**/*',r=>allowed.includes(new URL(r.request().url()).origin)?r.continue():r.abort())
    await p.exposeFunction('captureOutcome',(name,url)=>{
        assert([...effects,'bonus','bloom','ink','rift','portrait',...newHeroes.map(id=>'proc'+id)].includes(name))
        assert(url.startsWith('data:image/png;base64,'))
        fs.writeFileSync(path.join(out,name+'-'+i+'.png'),Buffer.from(url.split(',')[1],'base64'))
    })
    const user={p,port}
    // The Cocos result panel can be visible before Playwright finishes
    // reading that response. Publish snapshots in network order, then
    // wait for the corresponding observation before comparing both seats.
    let observed=Promise.resolve()
    p.on('response',r=>{
        if(!r.url().includes('/api/v1/pvp/')||r.request().method()!=='POST')return
        if(!r.ok()){console.error('http',i,r.status(),r.url());return}
        const body=r.json().then(x=>x.data).catch(()=>null)
        observed=observed.then(async()=>{
            const data=await body
            if(data&&!data.unchanged)user.data=data
        })
    })
    user.shot=async name=>{
        await pause(160)
        await p.screenshot({path:path.join(out,name+'-'+i+'.png')})
    }
    user.wait=async(key,timeout=24000)=>{
        await p.waitForFunction(k=>!!find(k),key,{timeout})
        await observed
    }
    user.tap=async key=>{
        await user.wait(key)
        const [x,y]=await p.evaluate(k=>point(k),key)
        await p.touchscreen.tap(x,y)
        await pause(105)
    }
    user.drag=async(from,to)=>{
        const [[x,y],[tx,ty]]=await p.evaluate(keys=>keys.map(k=>point(k)),[from,to])
        await p.mouse.move(x,y)
        await p.mouse.down()
        await p.mouse.move(tx,ty,{steps:10})
        await p.mouse.up()
        await pause(160)
    }
    user.start=async()=>{
        await p.goto('http://127.0.0.1:'+port+'/')
        await p.waitForFunction(()=>window.__require&&window.cc&&cc.find&&cc.find('Canvas/lineBtn')?.activeInHierarchy&&__require('AssetManager').default.getPrefab('awardPanel'))
        await p.evaluate(observe)
        await p.waitForFunction(()=>find('loginBtn')&&__require('InkEvolution').onlineJade())
        const id=await p.evaluate(()=>__require('PlayerManager').default.uid)
        assert(id)
        if(user.id)assert.equal(user.id,id)
        user.id=id
        await user.tap('loginBtn')
        await user.wait('duelMenu')
        assert(await p.evaluate(()=>!!find('storyRoute')&&!find('huntMenu')))
        await user.shot('home')
        await user.tap('duelMenu')
    }
    user.play=async(skill,target)=>{
        if(!skill)return user.tap('duelPass')
        await user.tap('duelSkill'+skill)
        await user.tap('duelUnit'+target)
        if(!i&&user.data.room.battle.round===1)await user.shot('selected')
        await user.tap('duelLock')
    }
    return user
}

// Walk the immutable attack log from pre-hit state. This check only observes
// the two clients and never feeds an outcome or decision to the service.
function verifyPassives(t,b,rules){
    const state=new Map(t.start.map(u=>[u.id,{...u}]))
    const updates=[],current=[],prior=b.rounds[t.round-2]?.events||[]
    const landed=event=>!event.immune&&!event.dodge
    for(const e of t.events){
        const a=state.get(e.hero),v=state.get(e.target)
        const acted=current.find(x=>x.hero===v.id),last=acted||prior.find(x=>x.hero===v.id)
        const sameLane=Math.floor(a.cell/3)===Math.floor(v.cell/3)
        const charge=(u,attacking)=>{
            const p=u.passive,guardian=rules.spirits.find(s=>s.id===b.spirits[u.id>0?0:1])
            const after=attacking?e.heroMeter:e.targetMeter
            const bonus=attacking?e.heroBonus:e.targetBonus
            const fired=attacking?e.crit:e.immune||e.block||e.dodge
            const applies=p&&attacking===(p.effect==='crit')&&!(attacking&&(e.immune||e.dodge))&&({
                guard:e.guard,incomingNormal:e.kind==='normal',incomingUltimate:e.kind==='ultimate',
                incomingMelee:!a.ranged,incomingRanged:a.ranged,castUltimate:e.kind==='ultimate',
                selfHp:v.hp*100<=v.maxHp*p.threshold,targetHp:v.hp*100<=v.maxHp*p.threshold,
                selfRage:v.rage>=p.threshold,faster:a.speed>v.speed,
                afterUltimate:last?.kind==='ultimate',
                beforeTurnUltimate:e.kind==='ultimate'&&!acted,
                sameLane,frontOrLane:v.cell%3===2||sameLane,
                allyUltimate:[...prior,...current].some(x=>x.hero!==a.id&&x.hero*a.id>0&&x.target===v.id&&
                    x.kind==='ultimate'&&x.hits.some(h=>h.damage>0)),
                repeatTarget:prior.some(x=>x.hero===a.id&&x.target===v.id&&landed(x)),
                afterBloom:[...prior,...current].reduce((open,x)=>
                    x.target===v.id?false:x.hero===v.id&&x.kind==='ultimate'?landed(x):open,false),
                repeatHit:current.some(x=>x.target===v.id&&landed(x))
            })[p.condition]
            if(!applies){
                assert.equal(after,undefined);assert(!bonus&&!fired)
                return
            }
            const expected=p.effect===guardian.effect?guardian.bonus:0
            assert.equal(bonus||0,expected)
            const before=u.meter??0,sum=before+p.gain+expected
            assert.equal(after,sum%rules.spiritMax)
            assert.equal(!!fired,sum>=rules.spiritMax)
            if(fired)assert(e[p.effect])
            updates.push({hero:u.id,passive:p.name,before,gain:p.gain,bonus:expected,after,trigger:fired?p.effect:undefined})
            u.meter=after
        }
        charge(v,false);charge(a,true);current.push(e)
        a.rage=e.rage;v.hp=e.hits.at(-1).hp;v.rage=e.hits.at(-1).rage
    }
    for(const u of b.units)assert.equal(state.get(u.id).meter??0,u.meter??0)
    return updates
}

async function checkRoster(u){
    const heroes=u.data.rules.heroes
    assert.equal(heroes.length,19)
    assert.equal(new Set(heroes.map(h=>h.passive.name)).size,19)
    const rows=await u.p.evaluate(ids=>ids.map(id=>['duelSpiritUnit','duelSpiritHint'].map(k=>
        find(k+id).getComponent(cc.Label).string)),heroes.map(h=>h.id))
    assert.deepEqual(rows,heroes.map(h=>[h.name+' · '+h.passive.name,h.passive.hint]))
}

async function run(players){
    const [a,b]=players
    await both(players,u=>u.start())
    assert.notEqual(a.id,b.id)
    console.log('Two authenticated guests',a.id.slice(-6),b.id.slice(-6))
    await both(players,async(u,i)=>{
        await u.wait('duelEdit')
        if(!i)await u.tap('duelPortraits')
        await u.shot('lobby')
        await u.tap('duelHelp');await u.shot('guide')
        await u.tap('duelPassiveHelp');await checkRoster(u);await u.shot('list');await u.tap('duelSpiritBack')
        await u.tap('duelUnderstood')
        await u.tap('duelEdit')
        if(!i){
            await u.drag('duelCell2','duelCell5')
            assert(await u.p.evaluate(()=>find('duelCell5').getComponentsInChildren(cc.Label).some(v=>v.string==='沈照红')))
            await u.drag('duelCell5','duelCell2')
        }
        if(seven){
            for(const [j,id] of teams[i].entries()){
                await u.tap('duelCell'+cells[j])
                await u.tap('duelHero'+id)
            }
        }else{
            await u.tap(i?'duelCell8':'duelCell6')
            await u.tap(i?'duelCell7':'duelCell0')
            await u.tap(i?'duelHero10003':'duelHero10009')
        }
        await u.wait('duelPassive')
        await u.tap('duelSpiritMenu')
        await checkRoster(u)
        await u.shot('spirits')
        await u.tap('duelSpirit'+spirits[i])
        await u.tap('duelCell'+(seven?(i?5:2):counter?(i?3:8):(i?7:5)))
        await u.shot('formation')
        await u.tap('duelSave')
        await u.wait('duelCreate')
        const f=u.data.formation
        assert.deepEqual(f,seven?{team:teams[i],cells,spirit:spirits[i]}:i?{team:[10001,10010,10006,10003,10002],cells:[2,3,6,7,5],spirit:spirits[i]}:
            {team:[10001,10010,10009,10007,10002],cells:[2,3,0,8,5],spirit:spirits[i]})
        report.clients[i]={port:u.port,guestSuffix:u.id.slice(-6),formation:f}
        await u.tap('duelBack')
        await u.tap('duelMenu')
        await u.wait('duelCreate')
        assert.deepEqual(u.data.formation,f)
    })
    console.log('Independent saved formations',report.clients)
    await a.tap('duelCreate')
    await a.tap('duelCancel')
    await a.wait('duelCreate')
    const open=async()=>{
        await a.tap('duelCreate')
        await a.wait('duelCode')
        const code=await a.p.evaluate(()=>find('duelCode').getComponent(cc.Label).string)
        assert.match(code,/^\d{6}$/)
        await a.shot('waiting')
        await b.tap('duelJoin')
        for(const d of code)await b.tap('duelDigit'+d)
        await b.shot('join')
        await b.tap('duelEnter')
        await both(players,u=>u.wait('duelOrders'))
        await both(players,u=>u.shot('opening'))
    }
    await open()
    console.log('Room ready')
    assert.equal(a.data.room.side,0)
    assert.equal(b.data.room.side,1)
    assert.deepEqual(a.data.room.battle,b.data.room.battle)
    assert.deepEqual(a.data.room.battle.spirits,spirits)
    assert.equal(a.data.rules.heroes.filter(v=>v.passive).length,19)
    assert(a.data.rules.heroes.every(v=>effects.every(k=>!(k+'Pct' in v))))
    const initial=a.data.room.battle.units.map(u=>u.id)
    if(seven)assert(newHeroes.every(id=>initial.some(u=>Math.abs(u)===id)))
    else assert(initial.includes(10010)&&initial.includes(-10010))
    assert(a.data.rules.critDamagePct>100&&a.data.rules.blockReductionPct>0)
    for(const u of players){
        const id=seven?(u===a?10021:-10029):counter?(u===a?10007:-10010):(u===a?10002:-10003)
        await u.tap('duelUnit'+id)
        await u.wait('duelPassive')
        const hint=await u.p.evaluate(()=>find('duelPassive').getComponent(cc.Label).string)
        assert(hint.includes(u.data.room.battle.units.find(v=>v.id===id).passive.name)&&hint.includes('+20'))
        await u.shot('passive')
        await u.tap('duelUnit'+id)
    }
    if(process.env.PVP_TIMEOUT){
        const start=a.data.room.deadline-a.data.rules.firstSeconds*1000
        await a.tap('duelPass')
        await both(players,u=>u.wait('duelReveal',65000))
        await both(players,u=>u.wait('duelOrders'))
        await a.tap('duelPass')
        await both(players,u=>u.wait('duelDone',50000))
        const t=a.data.room.battle
        assert.deepEqual(t,b.data.room.battle)
        assert.deepEqual(t.rounds[0].auto,[false,true])
        assert.equal(t.reason,'timeout')
        assert.equal(t.winner,0)
        const expected=(a.data.rules.firstSeconds+a.data.rules.turnSeconds)*1000+t.rounds[0].playbackMs
        report.timeout={expectedMs:expected,elapsedMs:a.data.time-start,misses:a.data.room.misses,auto:t.rounds[0].auto,winner:t.winner,reason:t.reason}
        assert(report.timeout.elapsedMs>=expected)
        await both(players,u=>u.shot('timeout'))
        await both(players,u=>u.tap('duelFinish'))
        console.log('Real timers verified, one automatic hold then timeout loss')
        return
    }
    for(let n=1;n<=20;n++){
        const battle=a.data.room.battle
        assert.equal(battle.round,n)
        assert.deepEqual(battle,b.data.room.battle)
        if(n===1){
            const firstTarget=seven?-10004:-10010
            await a.play(1,firstTarget)
            await a.wait('duelLocked')
            await b.p.waitForFunction(()=>find('duelOrders').getComponentsInChildren(cc.Label).some(l=>l.string===__require('ModuTables').uiCopy.Duel.locked))
            assert(!b.data.room.mine&&b.data.room.battle.rounds.length===0)
            await a.start()
            await a.wait('duelLocked')
            assert.deepEqual(a.data.room.mine,{skill:1,target:firstTarget})
            await a.shot('restored')
            if(counter&&!seven)await b.play(1,10007)
            else await b.play(2,firstTarget)
        }else if(seven){
            await both(players,(u,i)=>n===3&&i?u.play(2,-10025):n===4&&!i?u.play(3,-10019):u.play(0))
        }else if(n===2){
            await both(players,(u,i)=>i?u.play(3,10001):counter?u.play(0):u.play(4,10001))
        }else if(n===3&&counter){
            await both(players,(u,i)=>i?u.play(0):u.play(1,-10010))
        }else{
            await both(players,(u,i)=>{
                const skill=n%3===0?0:n%3===1?1:3
                const enemies=battle.units.filter(v=>v.hp>0&&(i?v.id>0:v.id<0))
                const selected=enemies.sort((x,y)=>skill===3?y.rage-x.rage:x.hp-y.hp)[0]
                return u.play(skill,selected.id)
            })
        }
        await both(players,u=>u.wait('duelReveal'))
        if(n<=3)await both(players,u=>u.shot('turn'+n))
        await both(players,u=>u.p.waitForFunction(()=>!!(find('duelOrders')||find('duelDone'))))
        const next=a.data.room.battle
        assert.deepEqual(next,b.data.room.battle)
        const t=next.rounds[n-1]
        assert(t&&!t.auto[0]&&!t.auto[1])
        for(const u of players){
            const frame=await u.p.evaluate(()=>shown.at(-1))
            assert.equal(frame.round,n)
            const left=new Map(t.start.map(v=>[v.id,v.shield]))
            for(const e of t.events)for(const h of e.hits)left.set(h.target,left.get(h.target)-(h.absorbed||0))
            assert.deepEqual(frame.units,next.units.map(v=>[v.id,v.hp,v.rage,left.get(v.id),v.meter??0]))
            report.clients[players.indexOf(u)].visible=frame.seen
        }
        const casts=t.events.filter(e=>e.kind==='ultimate')
        assert.equal(t.playbackMs,t.durationMs+casts.length*a.data.rules.ultimateHoldMs)
        const updates=verifyPassives(t,next,a.data.rules)
        report.rounds.push({round:n,priority:battle.priority,orders:t.orders,actions:t.events.length,updates,
            hits:t.events.reduce((sum,e)=>sum+e.hits.length,0),durationMs:t.durationMs,playbackMs:t.playbackMs,
            casts:casts.map(e=>e.hero),effects:t.events.filter(e=>effects.some(k=>e[k])).map(e=>({
                hero:e.hero,target:e.target,flags:effects.filter(k=>e[k]),damage:e.hits.reduce((s,h)=>s+h.damage,0)
            }))})
        console.log(n,t.orders,next.reason)
        if(next.reason!=='pending')break
    }
    const last=a.data.room.battle
    assert(['wipe','limit'].includes(last.reason))
    assert(report.clients[0].visible.includes('portrait'))
    assert(!report.clients[1].visible.includes('portrait'))
    assert(last.rounds.flatMap(t=>t.events).some(e=>e.kind==='ultimate'))
    report.result={reason:last.reason,winner:last.winner,units:last.units.map(v=>[v.id,v.hp,v.rage])}
    const events=last.rounds.flatMap(t=>t.events)
    report.counts=Object.fromEntries(effects.map(key=>[key,events.filter(e=>e[key]).length]))
    for(const seat of [0,1]){
        const expected=['block','dodge','immune','crit'].map(key=>events.filter(e=>
            e[key]&&((key==='crit'?e.hero:e.target)>0)===(seat===0)).length)
        for(const u of players){
            const label=await u.p.evaluate(i=>find('duelTotals'+i).getComponent(cc.Label).string,seat)
            assert.deepEqual(label.match(/\d+/g).map(Number),expected)
        }
    }
    await both(players,u=>u.shot('result'))
    if(seven){
        const flower=events.findIndex(e=>e.target===-10025&&e.immune)
        const cast=events.slice(0,flower).reverse().find(e=>e.hero===-10025&&e.kind==='ultimate')
        assert(cast&&!cast.immune&&!cast.dodge&&flower>=0)
        assert.equal(events[flower].targetMeter,0)
        assert(events[flower].hits.every(h=>!h.damage&&!h.absorbed))
        report.bloom={castRound:cast.round,castHits:cast.hits.length,immuneRound:events[flower].round,
            enemy:events[flower].hero,immuneHits:events[flower].hits.length,remaining:events[flower].targetMeter}
        for(const u of report.clients)assert(u.visible.includes('bloom'))
        const triggered=report.rounds.flatMap(t=>t.updates.filter(x=>x.trigger).map(x=>Math.abs(x.hero)))
        for(const id of newHeroes){
            assert(triggered.includes(id),'no trigger for '+id)
            for(const u of report.clients)assert(u.visible.includes('proc'+id),'no visible cue for '+id)
        }
    }
    const round=seven?last.rounds.find(t=>t.events.some(e=>e.crit&&e.hero===10021)).round:counter?3:1
    await a.tap('duelReview')
    for(let n=last.rounds.length;n>round;n--)await a.tap('duelPrevious')
    await a.shot('review')
    const chosen=last.rounds[round-1].events.findIndex(e=>seven?e.crit&&e.hero===10021:counter?e.immune&&e.targetBonus:e.block&&e.targetBonus)
    assert(chosen>=0,'no expected guardian effect')
    await a.tap('duelEvent'+chosen);await a.wait('duelDetail')
    const side=counter&&!seven?1:0
    const source=await a.p.evaluate(i=>find('duelMeter'+i).getComponent(cc.Label).string,side)
    assert(source.includes(a.data.rules.spirits.find(s=>s.id===spirits[side]).name))
    await a.shot('detail');await a.tap('duelDetailBack')
    const live=await a.p.evaluate(n=>shown.find(v=>v.round===n),round)
    await a.tap('duelReplay');await a.wait('duelReveal')
    await a.wait('duelReportBack')
    assert.deepEqual(await a.p.evaluate(()=>shown.at(-1).units),live.units)
    await a.tap('duelReportBack')
    await a.tap('duelFinish');await a.wait('duelCreate')
    await b.start();await b.wait('duelDone')
    assert.deepEqual(b.data.room.battle,last)
    await b.tap('duelFinish');await b.wait('duelCreate')
    await open()
    await b.tap('duelResign');await b.tap('duelSurrender')
    await both(players,u=>u.wait('duelDone'))
    assert.deepEqual(a.data.room.battle,b.data.room.battle)
    assert.equal(a.data.room.battle.reason,'resign')
    assert.equal(a.data.room.battle.winner,0)
    await both(players,async(u,i)=>{
        await u.tap('duelFinish');await u.wait('duelCreate')
        assert.deepEqual(u.data.formation,report.clients[i].formation)
        await u.tap('duelBack')
        await u.tap('towerMenu')
        // The duel lobby is a primary destination from every online mode.
        assert(await u.p.evaluate(()=>!!find('ferryDeploy')&&!!find('duelMenu')&&!find('huntMenu')))
        await u.tap('duelMenu')
        await u.wait('duelCreate')
        await u.tap('duelBack')
        await u.wait('ferryDeploy')
        await u.tap('turnHome')
        await u.tap('huntMenu')
        await u.tap('huntFormation')
        assert.equal(await u.p.evaluate(()=>__require('HuntFormation').loadFormation([]).team.length),5)
        assert(await u.p.evaluate(()=>!!find('formationPanel')&&!find('duelFormation')))
    })
}
async function main(){
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
    const players=await Promise.all([client(browser,0),client(browser,1)])
    try{
        await run(players)
        assert.deepEqual(errors,[])
        fs.writeFileSync(path.join(out,process.env.PVP_TIMEOUT?'timeout.json':'summary.json'),JSON.stringify(report,null,2)+'\n')
        console.log('Passed',report.result||'timeout')
    }catch(e){
        await both(players,u=>u.shot('failed').catch(()=>{}))
        throw e
    }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
