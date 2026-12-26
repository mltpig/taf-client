// node test/shanhai-rules.cjs          tests the frozen migration fixture.
// node test/shanhai-rules.cjs --go     also compares whole games with Go.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const ts=require('typescript')
function load(name,dependencies={}){
    const source=fs.readFileSync('test/fixtures/shanhai/'+name+'.ts','utf8')
    const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES5,module:ts.ModuleKind.CommonJS}}).outputText
    const exports={}
    new Function('exports','require',js)(exports,id=>{
        assert(dependencies[id],'unexpected dependency '+id)
        return dependencies[id]
    })
    return exports
}
const generated=load('ShanhaiPvpConfig')
const {config,formation,art}=generated
const untouched=structuredClone(generated)
const engine=stages=>load('ShanhaiRules',{'./ShanhaiPvpConfig':generated,'./ShanhaiStages':stages})
const pass={skill:0,target:0}
const team=(b,side)=>b.units.filter(u=>u.hp>0&&(u.id>0?0:1)===side)
const battle=p=>p.room.battle

// Mirror the Go roster in place of the stage bosses to isolate and check
// all PvP mechanics independently of the 30 scenario-specific modifiers.
const duel={
    stages:[{name:'校验',spirit:formation.spirit}],
    enemies(){
        return duel.right.team.map((id,i)=>{
            const hero=config.heroes.find(h=>h.id===id),cell=duel.right.cells[i]
            return {...hero,...art[id],id:-id,cell,guard:hero.guard&&config.numbers[cell]===config.guardSeat}
        })
    },
    prepare(){},cast(){},aim:(_s,_b,_a,target)=>target,scale:()=>1,
    right:formation
}
const base=engine(duel)
assert.deepEqual(base.starters,formation.team)
assert.deepEqual(base.defaultCells,formation.cells)
assert.equal(config.heroes.length,19)
assert.equal(config.heroes.filter(h=>h.passive).length,19)
assert.deepEqual(config.skills.map(s=>s.mode),['focus','ward','drain','charge'])
for(const invalid of [{team:[1,2,3,4,5]},{team:[...formation.team.slice(1),formation.team.at(-1)]},
    {cells:[0,1,2,3,3]},{cells:[0,1,2,3,9]},{cells:[0,1,2,3,4.5]},{spirit:100}]){
    assert.throws(()=>base.start(0,{...formation,...invalid}))
}
const fresh=base.start(0,formation)
const saved=structuredClone(fresh)
for(const order of [{skill:0,target:1},{skill:5,target:0},{skill:1,target:10001},{skill:2,target:-10001}]){
    assert.throws(()=>base.round(fresh,order))
    assert.deepEqual(fresh,saved)
}
function first(order){
    const p=base.start(0,formation)
    base.round(p,order)
    return battle(p).rounds[0]
}
const held=first(pass)
const focus=first({skill:1,target:-10010})
assert.deepEqual(focus.orders[1],held.orders[1])
assert.deepEqual(focus.events.filter(e=>e.hero>0).slice(0,4).map(e=>e.target),[-10010,-10010,-10002,-10002])
assert(held.events[0].guard&&held.events[0].block)
assert.equal(held.events[0].targetMeter,0)
assert.equal(held.events[0].targetBonus,20)
assert.equal(held.events[0].hits[0].damage,Math.round(196*.70*.60))
const ward=first({skill:2,target:10002})
assert.equal(ward.start.find(h=>h.id===10002).shield,500)
assert(ward.events.some(e=>e.hits.some(h=>h.absorbed>0)))
assert.equal(first({skill:3,target:-10001}).start.find(u=>u.id===-10001).rage,0)
assert.equal(first({skill:4,target:10001}).start.find(u=>u.id===10001).rage,65)
const limit=base.start(0,formation)
for(const unit of battle(limit).units)unit.maxHp=unit.hp=100000
for(let i=0;i<config.roundLimit;i++)base.round(limit,pass)
const capped=battle(limit)
assert.equal(capped.reason,'limit')
assert.equal(capped.round,config.roundLimit)
const sum=i=>team(capped,i).reduce((a,u)=>a+u.hp,0)
assert.equal(capped.winner,sum(0)>sum(1)?0:sum(0)<sum(1)?1:-1)

// An actor's meter can reach exactly zero. Play the hit timeline into a copy
// to catch accidentally shared mutable start rows and per-beat rage gains.
function replay(log){
    const copy=structuredClone(log.start)
    const find=id=>copy.find(u=>u.id===id)
    let cursor=0,hold=0
    for(const e of log.events){
        assert.equal(e.at,cursor)
        const actor=find(e.hero),t=find(e.target)
        assert(actor.hp&&t.hp&&e.hits.length)
        assert.equal(e.kind==='ultimate',actor.rage===config.rageMax)
        if(e.kind==='ultimate')hold+=config.ultimateHoldMs
        actor.rage=e.rage
        if(e.heroMeter!=null)actor.meter=e.heroMeter
        if(e.targetMeter!=null)t.meter=e.targetMeter
        for(const h of e.hits){
            assert(h.at>=cursor&&h.at<=e.end)
            cursor=h.at
            assert.equal(h.target,t.id)
            assert.equal(h.kind,e.kind)
            assert.equal(t.hp-h.damage,h.hp)
            assert.equal(e.hits[0].rage,h.rage)
            t.hp=h.hp
            t.rage=h.rage
            t.shield-=h.absorbed||0
            assert(t.shield>=0)
        }
        cursor=e.end
    }
    assert.equal(log.durationMs,cursor)
    assert.equal(log.playbackMs,cursor+hold)
    return copy
}
function compare(){
    let seed=47
    const next=n=>(seed=seed*16807%2147483647)%n
    const draw=items=>{
        const pool=items.slice()
        return Array.from({length:5},()=>pool.splice(next(pool.length),1)[0])
    }
    const make=()=>({team:draw(config.heroes.map(u=>u.id)),cells:draw(config.numbers.map((_,i)=>i)),spirit:next(4)+1})
    const cases=[],games=[]
    for(let i=0;i<48;i++){
        const left=i?make():formation,right=i?make():formation
        duel.right=right
        duel.stages[0].spirit=right.spirit
        const p=base.start(0,left),b=battle(p)
        while(b.reason==='pending'){
            const legal=b.skills.filter(s=>s.cost<=b.mana[0])
            const skill=legal[next(legal.length+1)]
            const targets=team(b,skill?.aim==='ally'?0:1)
            base.round(p,skill?{skill:skill.id,target:targets[next(targets.length)].id}:pass)
        }
        // The Go wire snapshot omits zero meters and private damage data.
        for(const list of [b.units,...b.rounds.map(r=>r.start)])for(const u of list){
            for(const key of ['beats','fx','normalDamage','ultimateDamage'])delete u[key]
            if(!u.meter)delete u.meter
        }
        games.push(b)
        cases.push({teams:[left,right],orders:b.rounds.map(r=>r.orders)})
    }
    const server=require('../scripts/shanhai-pvp.cjs').server(cases)
    assert.deepEqual(server.rules,config)
    server.games.forEach((b,i)=>assert.deepEqual(games[i],b,'PvP history diverged at match '+i))
    console.log('Go PvP parity:',games.length,'games,',games.reduce((n,b)=>n+b.rounds.length,0),'rounds')
}
if(process.argv.includes('--go'))compare()

// Campaign runs use the same public formation and four orders as PvP.
// No upgrade, inventory or random rerolls are required to clear all stages.
const levels=load('ShanhaiStages'),story=engine(levels)
assert.equal(levels.stages.length,30)
assert.equal(new Set(levels.stages.map(l=>l.mechanic)).size,30)
assert.equal(new Set(levels.beasts).size,30)
assert.throws(()=>story.start(-1,formation))
assert.throws(()=>story.start(levels.stages.length,formation))

function tactic(b,focus){
    const own=team(b,0),foes=team(b,1).filter(u=>!u.shield)
    const fastest=(a,c)=>c.speed-a.speed
    const threat=foes.filter(u=>u.rage>=85).sort(fastest)[0]
    const ally=own.filter(u=>u.rage>=55&&u.rage<100).sort(fastest)[0]
    if(threat&&b.mana[0]>=1)return {skill:3,target:threat.id}
    if(b.mana[0]<2)return pass
    if(ally)return {skill:4,target:ally.id}
    if(focus&&foes.length)return {skill:1,target:foes.sort((a,c)=>a.hp-c.hp)[0].id}
    const guard=own.find(u=>u.guard)
    return guard?{skill:2,target:guard.id}:pass
}
const turns=[],needOrder=[],played=new Set()
for(const [index,level] of levels.stages.entries()){
    assert.equal(level.foes.length,5)
    assert.equal(new Set(level.foes).size,5)
    assert.equal(new Set(level.cells).size,5)
    assert.equal(level.foes[0],index)
    assert(level.hint&&level.tip&&level.mechanic)
    const wins=[]
    const strategies=[()=>pass,b=>tactic(b,false),b=>tactic(b,true)]
    for(const [strategy,pick] of strategies.entries()){
        const profile=story.start(index,formation),b=battle(profile)
        assert.deepEqual(profile.room.locked,[false,true])
        assert.deepEqual(b.units.slice(5).map(u=>u.id),level.foes.map(i=>-1-i))
        assert.deepEqual(b.units.slice(5).map(u=>u.name),level.foes.map(i=>levels.beasts[i]))
        assert.deepEqual(b.units.slice(5).map(u=>u.cell),level.cells)
        assert(b.units.every(u=>u.hp===u.maxHp&&u.hp>0&&u.passive&&u.meter===u.passive.initial))
        assert(b.units.every(u=>!u.guard||config.numbers[u.cell]===config.guardSeat))
        assert(b.spirits.every(id=>config.spirits.some(s=>s.id===id)))
        while(b.reason==='pending'){
            assert(b.round<=20&&b.priority===(b.round-1)%2)
            const order=pick(b),mana=b.mana.slice(),n=b.round
            played.add(order.skill)
            story.round(profile,order)
            const log=b.rounds.at(-1)
            assert.equal(n,log.round)
            assert.deepEqual(log.orders[0],order)
            const replayed=replay(log)
            log.orders.forEach((o,i)=>{
                if(!o.skill)return assert.equal(o.target,0)
                const s=config.skills.find(v=>v.id===o.skill)
                assert(s.cost<=mana[i])
                assert(team({units:log.start},s.aim==='ally'?i:1-i).some(t=>t.id===o.target))
            })
            for(const [i,u] of b.units.entries()){
                assert.equal(replayed[i].hp,u.hp)
                assert.equal(replayed[i].meter,u.meter)
                assert(u.rage>=0&&u.rage<=b.rageMax&&u.shield>=0)
            }
            assert(b.mana.every(v=>v>=0&&v<=b.manaMax))
        }
        assert.equal(profile.room.phase,'done')
        assert(['wipe','limit'].includes(b.reason))
        const revision=profile.room.rev
        story.round(profile,pass)
        assert.equal(profile.room.rev,revision)
        if(b.winner===0)wins.push(b.round)
        if(!strategy&&b.winner!==0)needOrder.push(index+1)
    }
    assert(wins.length,'unwinnable with starter tactics at stage '+(index+1))
    turns.push(Math.min(...wins))
}
assert.deepEqual([...played].sort(),[0,1,2,3,4])
assert(needOrder.length&&needOrder.length<levels.stages.length)
assert.deepEqual(generated,untouched)
console.log('Shanhai: all 30 stages cleared by default team in',Math.min(...turns),'to',Math.max(...turns),'rounds. Passing alone lost at',needOrder.join(', '))
