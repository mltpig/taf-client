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
let quota = false, seed = 97
const rng = Object.create(Math)
rng.random = () => (seed=seed*16807%2147483647)/2147483647
const localStorage = {
    getItem:k=>saves.get(k)??null,
    setItem(k,v){if(quota)throw Error('quota');saves.set(k,v)},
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
const ink=load('InkEvolution')
const {Voyage}=load('Voyage')
load('BrushField')
const MartialBattle=load('MartialBattle').default
const sum=ns=>ns.reduce((a,b)=>a+b,0)
const item=uid=>ink.ledger().bag.find(x=>x.uid===uid)
const owned=id=>ink.ledger().bag.filter(x=>x.owner===id)
const unchanged=()=>{for(const [k,v] of preserved)assert.equal(saves.get(k),v)}
assert(!saves.has(old))
unchanged()
assert.equal(ink.ledger().bag.length,j.starter)
assert.equal(ink.ledger().bag.filter(x=>x.owner).length,0)
assert.equal(ink.ledger().dust,0)
assert.equal(ink.rankOf(hero),j.baseKit)
assert.equal(ink.pathOf(hero),0)
assert.equal(ink.craft(0,0,0),false)
assert.equal(ink.outfit(hero,'load'),false)
assert.equal(ink.manage(-1,hero,'equip'),false)

// Per-slot ownership, free transfers, loadout isolation, set thresholds,
// upgrade rolls, exact crafting costs, shelving and recycling.
{
    const set=j.starterSet, grade=j.grades.length-1, g=j.grades[grade]
    const full=j.slots.map((_,slot)=>ink.roll(set,slot,grade))
    const first=ink.ledger().next
    assert(ink.deposit(full,sum(j.cost)+g.price))
    for(let i=0;i<full.length;i++){
        assert(ink.manage(first+i,hero,'equip'))
        assert.equal(owned(hero).length,i+1)
        assert.equal(ink.bonuses(hero).effects.length,j.thresholds.slice(1).filter(n=>n<=i+1).length)
        const attack=owned(hero).reduce((v,x)=>v+g.main+x.sub.reduce((n,s,k)=>n+(j.stats[s].id==='attack'?x.roll[k]:0),0),0)
        const bonus=i+1>=j.thresholds[0]?j.sets[set].bonus:0
        assert(Math.abs(ink.bonuses(hero).stats.attack-(attack/100+bonus))<1e-10)
    }
    assert(ink.outfit(hero,'save'))
    assert(!ink.manage(first,hero,'recycle'))
    assert(!ink.manage(first,other,'remove'))
    assert(ink.manage(first,other,'equip'))
    assert(ink.outfit(hero,'auto'))
    assert.equal(item(first).owner,other)
    assert(!ink.outfit(hero,'load'),'do not take items equipped by another hero')
    assert(ink.manage(first,other,'remove'))
    assert(ink.outfit(hero,'load'))
    assert.equal(owned(hero).length,j.slots.length)
    const sub=sum(item(first).roll)
    for(let n=0;n<j.cost.length;n++){
        const start=ink.ledger().dust
        assert(ink.manage(first,hero,'upgrade'))
        assert.equal(ink.ledger().dust,start-j.cost[n])
        assert.equal(item(first).level,n+1)
        assert.equal(sum(item(first).roll),sub+j.boost*Math.floor((n+1)/j.boostEvery))
    }
    assert(!ink.manage(first,hero,'upgrade'))
    const uid=ink.ledger().next
    assert(ink.craft(set,0,grade))
    assert.equal(ink.ledger().dust,0)
    assert.deepEqual([item(uid).set,item(uid).slot,item(uid).grade],[set,0,grade])
    assert(ink.manage(uid,hero,'equip'))
    assert.equal(item(first).owner,0)
    assert.equal(owned(hero).length,j.slots.length)
    assert(ink.outfit(hero,'load'))
    assert(ink.manage(uid,hero,'recycle'))
    assert.equal(ink.ledger().dust,g.dust)
    assert(!item(uid))
    // Replacing two slots keeps the four-piece effect and activates a second pair.
    const alt=(set+1)%j.sets.length
    const next=ink.ledger().next
    assert(ink.deposit([ink.roll(alt,0,0),ink.roll(alt,1,0)],0))
    assert(ink.manage(next,hero,'equip'))
    assert(ink.manage(next+1,hero,'equip'))
    const mixed=ink.bonuses(hero)
    assert.deepEqual([mixed.counts[set],mixed.counts[alt]],[4,2])
    assert.deepEqual(mixed.effects,[j.sets[set].effects[0]])
    assert(ink.outfit(hero,'load'))
    const saved=structuredClone(ink.ledger())
    quota=true
    assert(!ink.manage(first,hero,'remove'))
    assert.deepEqual(ink.ledger(),saved)
    quota=false
    api.installTables(raw)
    assert.deepEqual(ink.ledger(),saved)
    assert.deepEqual(JSON.parse(saves.get(key)),saved)
}

// Confirm the actual attack pipeline uses both set and study effects. Run it
// once against a single nearby target, then again in the same cooldown window.
function strike(id,v,moves){
    const h={pid:String(id),node:cc.v2(-1,0)}, target={node:cc.v2(0,0)}
    const hits=[],freeze=[]
    const s={heroes:[h],enemies:[target],voyage:v,time:0,power:()=>100,fx(){},
        status:(e,k,d)=>freeze.push([e,k,d]),
        hit:(src,e,power,kind)=>{assert.equal(kind,'martial');assert.equal(e,target);hits.push(power)}}
    const battle=new MartialBattle(s), {stats}=ink.bonuses(id)
    assert.equal(battle.factor(id),1+stats.attack)
    assert.equal(battle.factor(id,true),1+stats.attack+stats.skill)
    battle.contact(h,target)
    battle.contact(h,target)
    moves=moves.filter(x=>x.mode!=="echo")
    assert.equal(hits.length,moves.length)
    assert.equal(freeze.length,moves.filter(x=>x.freeze).length)
    s.time=Math.max(0,...moves.map(x=>x.interval*x.beats))
    battle.tick()
    assert.equal(hits.length,sum(moves.map(x=>x.beats)))
    const damage=sum(moves.map(x=>100*x.damage*(1+stats.proc)*x.beats))
    assert(Math.abs(sum(hits)-damage)<1e-7)
}
strike(hero,new Voyage(),j.sets[j.starterSet].effects)
for(const skill of m.skills){
    const v=new Voyage()
    assert.equal(v.refresh,m.refresh)
    const first=v.options()
    assert.equal(new Set(first.map(x=>x.id)).size,Math.min(m.choices,m.skills.length))
    for(let level=1;level<=skill.steps.length;level++){
        v.study[skill.id]=level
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
    const start=ink.ledger().bag.length, v=new Voyage()
    for(let wave=1;wave<=api.tables.waves.length;wave++){
        v.clear(wave)
        v.clear(wave)
    }
    assert.equal(v.earned,j.dropWaves.length)
    assert.equal(ink.ledger().bag.length,start+j.dropWaves.length)
    assert(v.loot.every(x=>x.grade===0))
}

// Switching to an online profile cannot spend, earn or overwrite offline jade.
{
    const local=structuredClone(ink.ledger()),before=saves.get(key)
    const profile={next:1,dust:80,bag:[],plans:{},best:{}}
    ink.setRemote({profile,bonuses:{}})
    const online=new Voyage()
    for(const wave of j.dropWaves)online.clear(wave)
    assert.equal(online.earned,0)
    assert.equal(ink.ledger().bag.length,0)
    assert.equal(ink.ledger().dust,80)
    assert.equal(ink.bonuses(hero).stats.attack,0)
    assert(!ink.deposit([],1))
    assert(!ink.craft(0,0,0))
    ink.setRemote(undefined)
    assert.deepEqual(ink.ledger(),local)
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
    data.modu_jade.dropWaves=[4]
    api.installTables(data)
    checkFusion(data.modu_martial.fusions[0],data.modu_martial.fusionLevel)
    const trial=api.tables.trials[0]
    for(const plan of [{chapter:1,pact:'none'},{chapter:trial.chapter,pact:'none',trial:trial.id}]){
        const s=stage(plan), studied=[]
        s.hud.study=()=>studied.push(s.wave)
        for(let wave=1;wave<=6;wave++){
            s.wave=wave
            s.countdown=0
            s.progress(.05)
        }
        assert.deepEqual(studied,data.modu_martial.waves)
        assert.equal(s.voyage.earned,1)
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
console.log('Jade and voyage passed: profile isolation, save migration, loadouts, crafting, upgrades,',
    m.fusions.length,'gated fusions, chapter and trial drops, practice, failed writes and table overrides')
