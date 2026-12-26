// Real BrushScene, BrushField and BrushHarbor. Only the engine, actors and
// lamp rendering are stand-ins. The test clock is the scene's battle time.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const ts=require('typescript')
const point=(x=0,y=0)=>({x,y})
const cc={v2:point,color:(...c)=>c,isValid:Boolean,_decorator:{ccclass:t=>t}}
class Lamp{
    constructor(){this.flashes=[]}
    routes(paths){this.paths=paths}
    tick(dt,life,target,progress,cost,chains){
        assert(progress>=0&&progress<=1)
        this.display={life,target,progress,cost,chains}
    }
    strike(life){this.flashes.push(life)}
    heal(life){this.healed=life}
    finish(win){this.win=win}
    dispose(){this.released=true}
}
const modules={ModuTables:require('../scripts/load-modu.cjs'),PveScene:{default:function PveScene(){}},BrushLamp:{default:Lamp},
    PlayerManager:{default:{isForbidNumber:true}}}
function load(file){
    const src=fs.readFileSync(__dirname+'/../assets/scripts/app/'+file+'.ts','utf8')
    const js=ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES5,
        module:ts.ModuleKind.CommonJS,experimentalDecorators:true}}).outputText
    const out=modules[file.split('/').pop()]={}
    new Function('cc','require','exports',js)(cc,id=>modules[id.split('/').pop()]||{},out)
    return out
}
const {PVESTATE,STATETYPE,ATTRTYPE}=load('other/FightEnum')
load('module/pve/BrushTypes')
const Field=load('module/pve/BrushField').default
load('module/pve/BrushBalance')
load('module/pve/BrushGrowth')
load('module/pve/MartialKit')
load('module/pve/InkCombat')
load('module/pve/MartialBattle')
const Chapter=load('module/pve/BrushChapter').default
const Harbor=load('module/pve/BrushHarbor').default
const Workshop=load('module/pve/BrushWorkshop').default
const {Voyage}=load('module/pve/Voyage')
const Scene=load('module/pve/BrushScene').default
function battle(){
    const s=new Scene(),notes=[],speeds=[]
    const points=[point(-510,66),point(-70,66),point(215,-180),point(256,-40)]
    Object.assign(s,{voyage:new Voyage(),plan:{chapter:1},pveState:PVESTATE.battle,
        paths:[1,2],monsters:[],life:6,
        fm:{getCacheMap:id=>({data:id==='1'?'[0,1]':'[2,3]'}),
            getCachPos:i=>points[i],setTimeScale:v=>speeds.push(v)},
        fx(){},notice:t=>notes.push(t)})
    const field=s.field=new Field(s,(m,row)=>s.harbor.arrive(m,row))
    s.chapter=new Chapter(s)
    const h=s.harbor=new Harbor(s)
    h.setup()
    function move(m,amount){
        const p=s.travel(m,amount,1)
        if(p)m.node.setPosition(p)
    }
    function unit(tag='wolf',path=1,remaining=0){
        const node={opacity:255,setPosition(p){Object.assign(this,p)}}
        const m={node,hp:1000,data:{name:tag},isDead:false,
            _realValue:{getUseAttr:k=>k===ATTRTYPE.hp?m.hp:100}}
        s.monsters.push(m)
        field.bind(m,{path,tag,id:tag==='lamp'?50000:50001,hp:m.hp,at:0})
        move(m,field.remaining(m)-remaining)
        return m
    }
    function at(t){
        const dt=t-s.time
        assert(dt>=0)
        s.time=t
        h.tick(dt)
    }
    return {s,h,field,unit,move,at,notes,speeds,lamp:h.lamp}
}
// Wound two different normal enemies through the native skill and brush
// damage paths. Let the old 1.3s follow-up window pass without another attack.
for(const wave of [1,2,3]){
    const {s,unit}=battle()
    const hero={uid:1,node:point(),_realValue:{getUseAttr:()=>50}}
    const a=unit('normal',1,300),b=unit('normal',1,300)
    const effects=[],records=[]
    Object.assign(s,{wave,heros:[hero],arts:{tick(){}}})
    s.fx=(kind,from)=>{if(from.x===s.boat.x&&from.y===s.boat.y)effects.push(kind)}
    Object.assign(s.fm,{ink:{hit(){}},addRecord:(id,n)=>records.push([id,n])})
    for(const m of [a,b]){
        m.node.emit=()=>{}
        m.refreshBlood=()=>{}
        m._realValue.changeHp=hp=>m.hp=hp
    }
    a.hp-=s.modify(a,hero,{id:100011},50)
    s.hit(hero,b,40,'cross',hero.node)
    assert.deepEqual([a.hp,b.hp],[950,960])
    for(let i=0;i<40;i++)s.progress(.05)
    assert.deepEqual([a.hp,b.hp],[950,960],'uncommanded damage in wave '+wave)
    assert.deepEqual(records,[[hero.uid,40]])
    assert.deepEqual(effects,[],'defended lamp emitted attack effects')
}
// The siege trial restores one light at each captain-wave reward.
{
    const {s,lamp}=battle()
    s.plan.trial=10008
    s.life=3
    for(const [wave,life] of [[5,3],[6,4],[11,4],[12,5]]){
        s.wave=wave
        s.wavePrize()
        assert.equal(s.life,life)
    }
    assert.equal(lamp.healed,5)
}
// The resolve pact amplifies the hero's attack only against the active boarder.
{
    const {s,unit,at}=battle(),active=unit(),next=unit()
    s.plan.pact='resolve'
    const hero={node:point(),_realValue:{getUseAttr:()=>50}}
    const hit=m=>s.modify(m,hero,{id:100011},50)
    assert.equal(hit(active),50)
    at(0)
    assert.equal(hit(active),65)
    assert.equal(hit(next),50)
    at(1.5)
    at(1.51)
    assert.equal(hit(next),65)
}
// No hero saves a fatal landing. A real shield still blocks one strike.
{
    const {s,h,unit,at}=battle()
    s.heros=[{pid:'10025'}]
    s.life=1
    unit()
    at(0);at(1.5)
    assert.equal(s.life,0)
    assert.equal(h.hits.length,1)
}
// Two routes converge on one lamp. Every attacker must telegraph its own hit.
{
    const {s,h,unit,at,lamp}=battle()
    const wolf=unit(),hammer=unit('captain',2)
    at(0)
    assert.equal(h.active,wolf)
    assert.equal(h.damage,1)
    assert.match(h.warning,/左岸上游.*1\.5.*1/)
    at(.75)
    assert.deepEqual(lamp.display,{life:6,target:wolf.node,progress:.5,cost:1,chains:0})
    at(1.49)
    assert.equal(s.life,6)
    at(1.5)
    assert.equal(wolf.state,STATETYPE.finish)
    assert(wolf.isDead&&!hammer.isDead)
    assert.equal(s.life,5)
    assert.equal(h.hits.length,1)
    at(1.52)
    assert.equal(h.active,hammer)
    assert.equal(h.damage,2)
    assert.match(h.warning,/右岸下游.*2\.0.*2/)
    at(3.51)
    assert.equal(s.life,5)
    at(3.52)
    assert.equal(s.life,3)
    assert(hammer.isDead)
    assert.equal(s.kills,0)
    assert.deepEqual(lamp.flashes,[5,3])
    assert.deepEqual(h.hits,[
        {at:1.5,source:'wolf',gate:'左岸上游',cost:1,left:5},
        {at:3.52,source:'captain',gate:'右岸下游',cost:2,left:3}
    ])
    at(10)
    assert.equal(s.life,3)
    s.harm(-1)
    assert.equal(lamp.healed,4)
    h.finish(true)
    h.dispose()
    assert(lamp.win&&lamp.released)
}
// Select by expected impact time, not distance. A threat unsets fast-forward once.
{
    const {s,h,unit,move,at,speeds}=battle()
    s.speed=3
    unit('captain',1,72)
    const first=unit('wolf',2,100)
    at(0)
    assert.match(h.warning,/右岸下游/)
    assert.deepEqual(speeds,[1])
    assert.equal(s.speed,1)
    move(first,100)
    at(.2)
    assert.equal(h.active,first)
}
{
    const {s,h,unit,at,speeds}=battle()
    s.safeSpeed=false
    s.speed=3
    for(const k of ['skiff','letter','lamp'])assert(unit(k).isDead)
    const wolf=unit()
    at(0)
    assert.equal(h.active,wolf)
    assert.deepEqual(speeds,[])
    at(1.5)
    assert.equal(s.life,5)
    assert.equal(h.hits.length,1)
}
// A kill or control applied on the impact tick wins the tie.
for(const method of ['kill','freeze','remove']){
    const {s,h,field,unit,at,lamp}=battle()
    const m=unit()
    at(0)
    at(1.49)
    if(method==='kill')m.isDead=true
    else if(method==='remove')s.monsters.pop()
    else s.status(m,method,2)
    at(1.5)
    assert.equal(h.active,null)
    assert.equal(h.prevented,1)
    assert.equal(s.life,6)
    assert.equal(h.hits.length,0)
    assert.deepEqual(lamp.flashes,[])
    if(method==='freeze'){
        assert.equal(field.remaining(m),64)
        assert(s.has(m,'weak'))
        assert(!field.get(m).docked)
    }
    at(1.52)
    assert.equal(h.prevented,1)
}
{
    const {s,h,unit,at,lamp}=battle()
    s.shield=true
    unit('captain')
    unit()
    at(0);at(2)
    assert(!s.shield)
    assert.equal(s.life,6)
    assert.equal(h.hits.length,0)
    at(2.01);at(3.51)
    assert.equal(s.life,5)
    assert.deepEqual(lamp.flashes,[5])
    assert.equal(h.hits.length,1)
}
// An unopposed boss stays aboard and rests for two seconds between windups.
{
    const {s,h,unit,at}=battle()
    const boss=unit('boss')
    at(0)
    assert.equal(h.chains,2)
    assert.equal(h.damage,2)
    at(2.99)
    assert.equal(s.life,6)
    at(3)
    assert(!boss.isDead)
    assert.equal(s.life,4)
    at(4.99)
    assert.equal(h.active,null)
    at(5)
    assert.equal(h.active,boss)
    assert.equal(h.progress,0)
    at(8)
    assert.equal(s.life,2)
    assert.equal(h.hits.length,2)
}
// A crossing before the windup may pre-cut one anchor, never both.
for(const preCut of [false,true]){
    const {s,h,field,unit,at}=battle()
    const m=unit('boss')
    if(preCut){h.cut(m);h.cut(m)}
    at(0)
    if(!preCut){assert.equal(h.chains,2);h.cut(m)}
    assert.equal(h.chains,1)
    assert.equal(h.active,m)
    h.cut(m)
    assert.equal(h.chains,0)
    assert.equal(h.active,null)
    assert.equal(field.remaining(m),90)
    assert(s.has(m,'weak'))
    at(3)
    assert.equal(s.life,6)
    assert.equal(h.prevented,1)
}
{
    const {s,h,unit,at}=battle()
    const m=unit('boss')
    m.hp=749
    at(0)
    m.hp-=59
    at(2.99)
    assert.equal(h.chains,2)
    assert.match(h.warning,/断锚 98%/)
    m.hp--
    at(3)
    assert.equal(h.active,null)
    assert.equal(h.prevented,1)
    assert.equal(h.anchorProgress,0)
    assert.equal(s.life,6,'6% of maximum HP during the windup interrupts the strike')
}
// Status effects away from a docked boss must not cut a chain. A single
// successful rescue still severs just one chain over multiple frames.
{
    const {s,h,unit,at}=battle()
    const boss=unit('boss')
    at(0)
    s.status(boss,'weak',3,.6)
    at(1/60)
    assert.equal(h.chains,2)
    h.repel(boss)
    at(1)
    assert.equal(h.chains,1)
    h.cut(boss)
    assert.equal(h.active,null)
    assert.equal(h.prevented,1)
}
// A rescue on the windup spends a single shared charge. It repels normal
// attackers, cuts only one boss anchor, and can't be fired with an invalid drop.
for(const tag of ['wolf','captain','boss']){
    const {s,h,unit,at,field}=battle()
    const hero={node:{x:-300,y:90,setPosition(p){Object.assign(this,p)}}}
    let damage
    Object.assign(s,{heros:[hero],wave:1,signals:{shift(){}},
        closeHeroRangeShow(){},power:()=>100,hit:(_hero,m,n)=>damage=n})
    s.plan.rivers=true
    s.plan.team=[10001]
    const w=s.workshop=new Workshop(s)
    const target=unit(tag)
    at(0)
    assert.equal(h.active,target)
    assert(s.shift(hero,h.boat))
    assert(s.shiftReady)
    const p=point(218,-115)
    assert.equal(s.shift(hero,p),'')
    assert.equal(hero.node.x,p.x)
    assert.equal(hero.startPos.y,p.y)
    assert(Math.abs(damage-440)<1e-6)
    assert(!s.shiftReady)
    assert(s.shift(hero,point(-400,50)))
    if(tag==='boss'){
        assert.equal(h.chains,1)
        assert.equal(h.active,target)
    }else{
        assert.equal(h.active,null)
        assert.equal(field.remaining(target),64)
        assert.equal(h.prevented,1)
    }
    s.wave++
    assert(s.shiftReady)
    s.life=4
    w.open=true
    h.showCoverage=()=>{}
    assert.equal(w.repair(),'')
    assert.equal(s.life,5)
    assert.equal(w.silver,80)
    assert(w.repair())
    w.undo()
    assert.equal(s.life,4)
    assert.equal(w.silver,160)
    assert(!w.repaired)
}
console.log('Harbor passed: hero damage without lamp attacks, arrivals, warnings, impact timing, cargo, shields, interrupts and dual anchors.')
