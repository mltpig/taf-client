// Install an isolated set of *modified* JSON rows and exercise actual client
// code. This catches a regression where the UI reads a price but gameplay
// still charges a literal. No source, asset, user save or built file is edited.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')
const {readAssets,createRuntime,tables} = require('../scripts/load-modu.cjs')
require('../scripts/check-modu.cjs')(tables)
const raw=readAssets()
const api=createRuntime(raw)
const cache={ModuTables:api,LocalDataManager:{progressPrefix:""},MartialKit:{rankOf:()=>2,pathOf:()=>0},FightEnum:{},BrushField:{}}
function load(name){
    if(cache[name])return cache[name]
    const src=fs.readFileSync('assets/scripts/app/module/pve/'+name+'.ts','utf8')
    const js=ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES2018,module:ts.ModuleKind.CommonJS}}).outputText
    const out=cache[name]={}
    new Function('exports','require',js)(out,id=>load(id.split('/').pop()))
    return out
}
const balance=load('BrushBalance')
const combat=load('InkCombat')
const Workshop=load('BrushWorkshop').default
const {formation}=balance
const paths=[1,2,3,4], plan={chapter:1,pact:'none'}
const first=formation(plan,paths,1)[0]
function crescentDamage(){
    const damage=[]
    const scene={heros:[],monsters:[],power:()=>100,hit:(_h,_m,n)=>damage.push(n)}
    const fm={pveScene:scene,brush:scene}
    const hero={pid:'10002',fm,node:{}},m={node:{},fm}
    scene.heros.push(hero)
    scene.monsters.push(m)
    for(let i=0;i<3;i++)combat.evolutionContact(hero,m,100,false)
    assert.equal(damage.length,1)
    return damage[0]
}
const before=crescentDamage()
function teamFactor(pid){
    const source={pid, fm:{pveScene:{heros:[{pid}]}}}
    return combat.evolutionFactor(source,{})
}
assert.equal(teamFactor(10025),1)
assert.equal(raw.modu_roster[10025].effect,null)
assert(!('lantern' in raw.modu_effects.skills))
assert.equal(raw.modu_native.hero[10025].normalSkill,100253)
assert.equal(raw.static_hero[10025].extraStates,'[]')
assert.equal(raw.static_skill[100253].buff,'[]')
assert.equal(raw.static_skill[100252].atkBuff,'[]')
assert.equal(raw.static_skill[100252].name,'彼岸花海')
assert(!raw.static_buff[30041]&&!raw.static_buff[30042]&&!raw.static_state[91008])
assert.equal(teamFactor(10001),1)
const changed={...raw}
for(const k of Object.keys(raw))if(k.startsWith('modu_'))changed[k]=JSON.parse(JSON.stringify(raw[k]))
changed.modu_progression.silver=213
changed.modu_progression.recruit[0]=37
changed.modu_progression.train=49
changed.modu_progression.repair=64
changed.modu_progression.trained=1.33
changed.modu_text.BrushWorkshop.recruit3='还需 {0} 两'
changed.modu_chapters[0].replace[1][0].at=.25
changed.modu_chapters[0].cast[0]=50012
changed.modu_effects.skills.crescent.damage=2.75
changed.modu_roster[10001].effect=null
api.installTables(changed)
assert.equal(api.tables.roster[10001].effect,null)
assert.equal(teamFactor(10025),1)
assert.equal(crescentDamage(),275)
assert.equal(before,100*raw.modu_effects.skills.crescent.damage)
assert.notEqual(crescentDamage(),before)
const next=formation(plan,paths,1)[0]
assert.notEqual(first.id,next.id)
assert.equal(next.id,50012)
assert.equal(next.at,.25)
assert.equal(load('BrushGrowth').TRAINED,1.33)
const scene={wave:0,life:3,heroes:[],plan:{team:[10001]},schools:{branches:[0]},harbor:{showCoverage(){},redraw(){}},
    harm(n){this.life-=n}}
const shop=new Workshop(scene)
shop.open=true
assert.equal(shop.silver,213)
assert.equal(shop.fee(0),37)
shop.silver=32
assert.equal(shop.recruit(0,null),'还需 5 两')
scene.heroes.push({pid:10001})
shop.silver=213
assert.equal(shop.train(0,1),'')
assert.equal(shop.silver,164)
assert.equal(shop.repair(),'')
assert.equal(shop.silver,100)
assert.equal(scene.life,4)
shop.undo()
shop.undo()
assert.equal(scene.life,3)
assert.equal(shop.silver,213)
const installed=api.tables
for(const edit of [
    data=>delete data.modu_balance,
    data=>data.modu_jadeprocs[0].cooldownRounds=-1,
    data=>data.modu_jadeprocs[0].mode="unknown",
    data=>data.modu_martial.skills[0].mastery.value=-1,
    data=>data.modu_martial.baseKit=0,
    data=>data.modu_jade.cost[0]=-1,
    data=>data.modu_jade.thresholds[1]=data.modu_jade.thresholds[0],
    data=>data.modu_martial.skills[0].steps[0].cooldown=0,
    data=>data.modu_martial.fusions[0].needs[0]='no-such-technique',
    data=>data.modu_abyss.seconds=0,
    data=>data.modu_abyss.regions[0].sets[0]=-1,
    data=>data.modu_abyss.tiers[0].weights.fill(0),
    data=>data.modu_progression.recruit[0]=-1,
    data=>data.modu_waves[0].groups[0].enemy=99999999,
    data=>data.modu_chapters[0].phases[0].spawn[0].id=-1,
    data=>data.modu_roster[10001].school='invalid',
    data=>delete data.modu_roster[10025].effect,
    data=>data.modu_roster[10025].effect='invalid',
    data=>data.modu_roster[10001].onCast='invalid',
    data=>data.modu_balance.classic.keepOpeningSpread=[-1],
    data=>data.modu_trials[0].chapter=-1,
    data=>data.modu_chapters[0].lanes[0][0]=100
]){
    const broken={...changed}
    for(const k of Object.keys(broken))if(k.startsWith('modu_'))broken[k]=JSON.parse(JSON.stringify(broken[k]))
    edit(broken)
    assert.throws(()=>api.installTables(broken),/配置错误/)
    assert.equal(api.tables,installed)
    assert.equal(crescentDamage(),275)
}
api.installTables(raw)
assert.equal(teamFactor(10025),1)
assert.equal(teamFactor(10001),1)
assert.equal(crescentDamage(),before)
assert.deepEqual(formation(plan,paths,1)[0],first)
console.log('Modified data and rejected invalid rows passed: schedule, UI, costs, undo, growth, damage',before,'→ 275 →',before)
