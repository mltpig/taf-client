// Run shipping TypeScript against an in-memory localStorage, a deterministic
// random stream and a headless battlefield. No user profile or JSON is edited.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')
const {createRuntime,readAssets} = require('../scripts/load-modu.cjs')
const raw = readAssets()
const api = createRuntime(raw)
const {jade:j,martial:m,progression:p} = api.tables
const [hero,other] = p.starters
const old = 'modu.ink.1', key = 'modu.jade.1'
const preserved = new Map([
    ['modu.brush.1.1',JSON.stringify({ticket:true,wins:7})],
    ['modu.lamp.team',JSON.stringify({team:p.starters,pact:'none'})],
    ['modu.lamp.chapter','2']
])
const saves = new Map(preserved)
saves.set(old, JSON.stringify({ink:999,first:true,heroes:{[hero]:4}}))
let seed = 97
const rng = Object.create(Math)
rng.random = () => (seed=seed*16807%2147483647)/2147483647
const localStorage = {
    getItem:k=>saves.get(k)??null,
    setItem(k,v){saves.set(k,v)},
    removeItem:k=>saves.delete(k)
}
const cc = {_decorator:{ccclass:t=>t},v2:(x,y)=>({x,y}),sys:{localStorage}}
const loaded = {ModuTables:api}
function load(name,prefix='module/pve/'){
    const source=fs.readFileSync('assets/scripts/app/'+prefix+name+'.ts','utf8')
    const js=ts.transpileModule(source,{compilerOptions:{
        module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES5,experimentalDecorators:true
    }}).outputText
    const out=loaded[name]={}
    new Function('cc','exports','require','Math',js)(cc,out,id=>loaded[id.split('/').pop()]||{},rng)
    return out
}
const ink=load('InkEvolution'),kit=load('MartialKit')
const {Voyage}=load('Voyage')
load('BrushField')
const MartialBattle=load('MartialBattle').default
const sum=ns=>ns.reduce((a,b)=>a+b,0)
// A forged pre-migration ledger must never supply UI state or combat bonuses.
// Actual crafting, ownership, upgrades and refunds run in Go (ledger_test.go).
const forged=JSON.stringify({next:91,dust:99999,bag:[],plans:{},best:{0:3}})
saves.set(key,forged)
const unchanged=()=>{
    for(const [k,v] of preserved)assert.equal(saves.get(k),v)
    assert.equal(saves.get(key),forged)
}
assert(!saves.has(old))
unchanged()
assert(!ink.onlineJade())
assert.equal(ink.ledger().bag.length,0)
assert.equal(ink.ledger().dust,0)
assert.equal(kit.rankOf(hero),m.baseKit)
assert.equal(kit.pathOf(hero),0)
for(const op of ['deposit','roll','manage','craft','outfit'])assert.equal(ink[op],undefined)

function serverProfile(owner=0,count=j.starter){
    const bag=Array.from({length:count},(_,slot)=>({
        uid:slot+1,set:j.starterSet,slot,owner,grade:0,level:0,sub:[0],roll:[j.boost]
    }))
    return {next:count+1,dust:0,plans:{},best:{},bag}
}
const starter=serverProfile()
ink.setRemote({profile:starter,bonuses:{}})
assert(ink.onlineJade())
assert.equal(ink.ledger().bag.length,j.starter)
assert.throws(()=>ink.setRemote({profile:{...starter,bag:[starter.bag[0],starter.bag[0]]},bonuses:{}}))
assert.deepEqual(ink.ledger(),starter)

// Turn bonuses distinguish base hits, ultimates, dormant chase rolls and
// equal-damage echoes. A try-on never writes or transfers another hero's gear.
{
    const set=j.starterSet,base=saves.get(key)
    const items=ink.ledger().bag
    assert.equal(ink.growthSet(hero),set)
    const first=ink.growthGoal(hero,set)
    assert.equal(first.op,'wear')
    assert(items.includes(first.item))
    const trial=ink.turnBonuses(hero,first.item)
    assert(trial.basic>0&&trial.ultimate>=trial.basic)
    assert.equal(trial.bonus,0)
    assert.equal(saves.get(key),base)
    const profile={next:1,dust:0,plans:{},best:{},bag:[]}
    const stats={attack:.11,skill:.07,proc:.04}
    const effects=[{mode:'echo'}]
    ink.setRemote({profile,bonuses:{[hero]:{stats,counts:j.sets.map(()=>0),effects}}})
    assert.equal(ink.growthGoal(hero,set).op,'shop')
    assert.equal(ink.turnBonuses(hero).basic,11)
    assert.equal(ink.turnBonuses(hero).ultimate,18)
    assert.equal(ink.turnBonuses(hero).echo,true)
    assert.equal(ink.turnBonuses(hero).bonus,0)
    assert.equal(ink.turnBonuses(hero).potential,4)
    effects.push({mode:'burst'})
    assert.equal(ink.turnBonuses(hero).bonus,4)
    ink.setRemote(undefined)
    assert.equal(saves.get(key),base)
}

// Render a new server loadout without re-rolling it or inferring the live
// attack from the item table. Even a full outfit only affects turn combat.
{
    const profile=serverProfile(hero,j.slots.length)
    const stats={attack:.217,skill:.05,proc:.03}
    const effects=j.sets[j.starterSet].effects
    const counts=j.sets.map((_,index)=>index===j.starterSet?profile.bag.length:0)
    ink.setRemote({profile,bonuses:{[hero]:{stats,counts,effects}}})
    assert.equal(ink.bonuses(hero).stats.attack,.217)
    assert.equal(ink.growthGoal(hero,j.starterSet).op,'upgrade')
    assert.equal(ink.turnBonuses(hero).basic,22)
    assert.equal(ink.turnBonuses(hero).ultimate,27)
    unchanged()
}

// A full set must have no influence on tower damage, skills or cooldowns.
// Only the current run's studies contribute to the party's mastery.
function strike(id,v,moves){
    const h={pid:String(id),node:cc.v2(-1,0)}, target={node:cc.v2(0,0)}
    const hits=[],freeze=[]
    const s={heroes:[h],enemies:[target],voyage:v,time:0,power:()=>100,fx(){},
        status:(e,k,d)=>freeze.push([e,k,d]),
        hit:(src,e,power,kind)=>{assert.equal(kind,'martial');assert.equal(e,target);hits.push(power)}}
    const battle=new MartialBattle(s),stats=v.mastery
    assert.equal(battle.factor(id),1+stats.attack/100)
    assert.equal(battle.factor(id,true),1+(stats.attack+stats.skill)/100)
    battle.contact(h,target)
    battle.contact(h,target)
    moves=moves.filter(x=>x.mode!=="echo")
    assert.equal(hits.length,moves.length)
    assert.equal(freeze.length,moves.filter(x=>x.freeze).length)
    assert.deepEqual(freeze.map(x=>x[2]),moves.filter(x=>x.freeze).map(x=>x.freeze*(1+stats.control/100)))
    s.time=Math.max(0,...moves.map(x=>x.interval*x.beats))
    battle.tick()
    assert.equal(hits.length,sum(moves.map(x=>x.beats)))
    const damage=sum(moves.map(x=>100*x.damage*(1+stats.proc/100)*x.beats))
    assert(Math.abs(sum(hits)-damage)<1e-7)
}
assert(ink.bonuses(hero).stats.attack>0&&ink.bonuses(hero).effects.length>0)
strike(hero,new Voyage(),[])
for(const skill of m.skills){
    const v=new Voyage()
    assert.equal(v.refresh,m.refresh)
    const first=v.options()
    assert.equal(new Set(first.map(x=>x.id)).size,Math.min(m.choices,m.skills.length))
    for(let level=1;level<=skill.steps.length;level++){
        v.study[skill.id]=level
        assert.equal(v.mastery[skill.mastery.stat],skill.mastery.value*level)
        assert.deepEqual(v.talents,[v.bonus(skill.id,level)])
        assert(v.talents[0].includes(String(skill.mastery.value*level)))
        assert.deepEqual(v.learned,[skill.steps[level-1]])
        assert.equal(v.options().includes(skill),level<skill.steps.length)
        strike(other,v,v.learned)
    }
}
// Every prerequisite must be known. Any of them can meet the level gate.
function checkFusion(fusion,level){
    for(const focus of fusion.needs){
        if(m.skills.find(k=>k.id===focus).steps.length<level)continue
        const v=new Voyage()
        v.study[focus]=level
        assert(!v.fusions.includes(fusion))
        for(const id of fusion.needs)v.study[id]=1
        for(let n=1;n<level;n++){
            v.study[focus]=n
            assert(!v.fusions.includes(fusion))
        }
        v.study[focus]=level
        assert(v.fusions.includes(fusion))
        assert.equal(v.moves.filter(x=>x===fusion).length,1)
        strike(other,v,[...v.learned,...v.fusions])
    }
}
for(const fusion of m.fusions)checkFusion(fusion,m.fusionLevel)
assert.equal(new Voyage().moves.length,0,'no martial carryover')
{
    const v=new Voyage()
    assert.equal(v.options()[0].id,'echo')
    const h={pid:String(other),node:cc.v2(-30,0)}, e={node:cc.v2(0,0)}
    const origins=[]
    const s={heroes:[h],enemies:[e],voyage:v,time:0,power:()=>100,fx(){},
        hit:(src,target,n,kind,p)=>origins.push(p.x)}
    const battle=new MartialBattle(s)
    const d={node:cc.v2(35,0),dispose(){this.gone=true}}
    battle.doubles.set(h,d)
    v.study={echo:1}
    battle.enlist(h)
    assert(!v.options().some(k=>k.id==='echo'))
    battle.contact(h,e)
    assert.deepEqual(origins,[],'no periodic echo buff')
    v.study.blade=m.fusionLevel
    battle.contact(h,e)
    battle.contact(h,e)
    assert.deepEqual(origins,[-30,35],'paired blade fires once from each caster')
    battle.remove(h)
    assert(d.gone&&!battle.doubles.size)
}
{
    const before=saves.get(key),v=new Voyage()
    for(const k of m.skills)v.study[k.id]=1
    assert(Object.values(v.mastery).every(x=>x>0))
    strike(hero,v,v.moves)
    const retry=new Voyage()
    retry.study=structuredClone(v.study)
    assert.deepEqual(retry.mastery,v.mastery)
    assert.deepEqual(new Voyage().talents,[])
    assert(Object.values(new Voyage().mastery).every(x=>x===0))
    const haste=m.skills.find(k=>k.mastery.stat==='haste')
    const h={pid:String(hero),node:cc.v2(-1,0)},enemy={node:cc.v2(0,0)}
    const s={heroes:[h],enemies:[enemy],time:0,voyage:new Voyage(),power:()=>100,fx(){},hits:0,
        hit(){this.hits++}}
    s.voyage.study[haste.id]=1
    const battle=new MartialBattle(s)
    battle.contact(h,enemy)
    s.time=haste.steps[0].cooldown*(1-haste.mastery.value/100)-.001
    battle.contact(h,enemy)
    assert.equal(s.hits,1)
    s.time+=.002
    battle.contact(h,enemy)
    assert.equal(s.hits,2,'the current run reduces the next cast time')
    assert.equal(saves.get(key),before)
}

// Logout clears the online profile without restoring a forged offline ledger.
{
    const before=saves.get(key)
    const profile={next:1,dust:80,bag:[],plans:{},best:{}}
    ink.setRemote({profile,bonuses:{[other]:ink.bonuses(hero)}})
    strike(other,new Voyage(),[])
    assert.equal(ink.ledger().bag.length,0)
    assert.equal(ink.ledger().dust,80)
    assert.equal(ink.bonuses(hero).stats.attack,0)
    ink.setRemote(undefined)
    assert.equal(ink.ledger().dust,0)
    assert.equal(ink.onlineJade(),false)
    assert.equal(saves.get(key),before)
}

// Exercise the real chapter and trial progression with modified milestones.
loaded.PveScene={default:function(){}}
load('FightEnum','other/')
load('BrushTypes')
const Scene=load('BrushScene').default
function stage(plan){
    const s=new Scene()
    return Object.assign(s,{
        plan,voyage:new Voyage(),monsters:[],
        fm:{pauseGame(){this.isPause=true},setTimeScale(){}},
        chapter:{tick(){}},arts:{tick(){}},harbor:{tick(){},finish(){}},
        diary:{record(){}},hud:{notice(){}}
    })
}
{
    const data=structuredClone(raw)
    data.modu_martial.waves=[2,4]
    data.modu_martial.fusionLevel=3
    api.installTables(data)
    checkFusion(data.modu_martial.fusions[0],data.modu_martial.fusionLevel)
    const trial=api.tables.trials[0]
    for(const plan of [{chapter:1,pact:'none'},{chapter:trial.chapter,pact:'none',trial:trial.id}]){
        const s=stage(plan), studied=[]
        const before=saves.get(key)
        s.hud.study=()=>studied.push(s.wave)
        for(let wave=1;wave<=6;wave++){
            s.wave=wave
            s.countdown=0
            s.progress(.05)
        }
        assert.deepEqual(studied,data.modu_martial.waves)
        assert.deepEqual(s.voyage.loot,[])
        assert.equal(saves.get(key),before,'tower waves never modify the jade ledger')
    }
    const practice=stage({chapter:1,pact:'none',checkpoint:{}})
    practice.wave=4
    const before=saves.get(key)
    practice.progress(.05)
    assert(practice.ended)
    assert.equal(saves.get(key),before,'no rewards in practice')
    api.installTables(raw)
}
unchanged()
assert.equal(new Set(ink.ledger().bag.map(x=>x.uid)).size,ink.ledger().bag.length)
console.log('Jade and voyage passed: server profile isolation, preview and logout,',
    m.fusions.length,'gated fusions, tower mastery, turn bonuses, no tower jade, practice and table overrides')
