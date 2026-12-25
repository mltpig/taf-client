// Run the battle's movement, status and wave queue code directly. The engine
// and actor shells below only record positions.
const assert = require("node:assert/strict")
const fs = require("node:fs")
const ts = require("typescript")
const roads = require("../assets/resources/json/static_map.json")
const monsters = require("../assets/resources/json/static_monster.json")
const v = (x=0,y=0)=>({x,y})
const cc = {v2:v, _decorator:{ccclass:ctor=>ctor}}
const modules = {ModuTables:require('../scripts/load-modu.cjs'),
    PveScene:{default:function PveScene(){}},
    Global:{DS:Number,ES:String},
    UnitManager:{default:{createMonster(scene,id){
        const node={setPosition(p){this.x=p.x;this.y=p.y}}
        return {node,data:monsters[id],setRate(){},setPath(path){node.setPosition(scene.point(+path,0))}}
    }}}
}
function load(path) {
    const src=fs.readFileSync(__dirname+"/../assets/scripts/"+path+".ts","utf8")
    const code=ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES5,
        module:ts.ModuleKind.CommonJS,experimentalDecorators:true}}).outputText
    const out=modules[path.split("/").pop()]={}
    new Function("cc","exports","require",code)(cc,out,id=>modules[id.split("/").pop()] || {})
    return out
}
const {PVESTATE}=load("app/other/FightEnum")
const types=load("app/module/pve/BrushTypes")
const Field=load("app/module/pve/BrushField").default
load("app/module/pve/BrushBalance")
load("app/module/pve/BrushGrowth")
load("app/module/pve/InkEvolution")
load("app/module/pve/InkCombat")
load("app/module/pve/MartialBattle")
const Scene=load("app/module/pve/BrushScene").default
const spec=(path,id=50001,at=0)=>({path,id,at,hp:100})
function run(chapter=1) {
    const s=new Scene()
    Object.assign(s,{
        plan:{chapter,pact:"none"},pveState:PVESTATE.battle,
        fm:{isPause:false},heros:[],monsters:[],monsterItem:s,
        arts:{tick(){}},chapter:{enter(){},tick(){},killed(){}},wave:3
    })
    const field=s.field=new Field(s,(m,row)=>{s.boarded=m})
    if(chapter===7) {
        for(let id=910001;id<=910009;id++) {
            s.paths.push(id)
            field.put(id,JSON.parse(roads[id].data).map(i=>v(75*Math.floor(i/16)-600,400-75*(i%16))))
        }
    } else {
        // Tracks 1 and 2 share a gate, but 2 is twice as long with a turn.
        s.paths=[1,2,3]
        field.put(1,[v(),v(400,0)])
        field.put(2,[v(),v(0,200),v(600,200)])
        field.put(3,[v(0,-220),v(400,-220)])
    }
    function move(m,pixels) {
        const point=s.travel(m,pixels,1)
        if(point)m.node.setPosition(point)
        return point
    }
    function unit(path=1,along=0,id=50001) {
        const m=s.spawn(spec(path,id))
        if(along)move(m,along)
        return m
    }
    function at(t) {s.time=t}
    return {s,field,unit,at,move}
}

{
    const {s,field,unit,at,move}=run()
    assert.equal(types.pens,undefined)
    assert.equal(s.paint,undefined)
    assert.equal(field.paint,undefined)
    const m=unit(1,80),other=unit(3,100)
    const rider=unit(2,40)
    s.status(rider,"slow",1,.75)
    s.status(rider,"slow",2,.25)
    const before=field.remaining(rider)
    move(rider,20)
    assert.equal(before-field.remaining(rider),5)
    s.status(m,"freeze",2)
    at(.5)
    s.status(m,"freeze",.3)
    at(1.99)
    move(rider,20)
    assert.equal(before-field.remaining(rider),20)
    assert.equal(move(m,10),null,"a shorter freeze cannot cancel an earlier one")
    assert.deepEqual(move(other,5),v(105,-220),"unaffected route can advance")
    at(2)
    assert(!s.has(m,"freeze"))
    assert.deepEqual(move(m,10),v(90,0))
    s.status(m,"slow",2,.4)
    assert.deepEqual(move(m,10),v(96,0))
    at(4)
    assert.deepEqual(move(m,10),v(106,0))
    m.isDead=true
    assert.equal(move(m,10),null)
}
{
    const {s,field,unit,at}=run()
    const near=unit(),far=unit(1,180)
    for(const m of [near,far])s.status(m,"armor",15)
    assert.equal(field.factor(near),.5)
    s.status(near,"armor",0)
    s.status(near,"weak",7,.6)
    assert.equal(field.factor(near),1.6)
    assert.equal(field.factor(far),.5)
    at(6.99)
    assert.equal(field.factor(near),1.6)
    at(7)
    assert.equal(field.factor(near),1)
}
{
    const {s,field,unit,move}=run()
    const m=unit(2,225)
    field.back(m,50)
    assert.deepEqual(move(m,0),v(0,175),"knockback through a bend")
    field.back(m,220)
    assert.deepEqual(move(m,0),v(),"no wrap at the source")
    assert.deepEqual(move(m,10),v(0,10))
    assert.deepEqual(move(m,790),v(600,200))
    assert.equal(s.boarded,m,"reaching the dock is not an immediate loss")
    assert(field.get(m).docked)
    assert(!m.isDead)
    assert.equal(s.life,6)
    assert.equal(s.kills,0)
    assert.equal(move(m,50),null)
    field.back(m,30)
    assert.equal(field.remaining(m),30)
    assert.equal(field.get(m).docked,false)
}
{
    const {s,unit,move}=run()
    const first=unit(1,100),second=unit(1,120),other=unit(1,330),lamp=unit(1,100,50000)
    s.redirect(first,2)
    s.redirect(second,2)
    assert.deepEqual([first,second,other,lamp].map(m=>s.origin(m)),[2,2,1,1])
    assert.deepEqual(move(first,0),v(0,200),"chapter flood preserves progress on a longer path")
    assert.deepEqual(move(second,10),v(50,200))
}
{
    const {s,unit,move}=run(7)
    for(const path of s.paths){
        const m=unit(path,0,path>=910005&&path<=910008?50001:50000)
        assert.deepEqual(move(m,0),s.point(path,0))
        assert.deepEqual(move(m,1e5),s.point(path,-1))
        assert.equal(s.origin(m),path,"night routes and cargo retain their own landings")
    }
}
{
    const {s}=run()
    s.since=24
    s.queue=[spec(1,50001,24),spec(3,50002,24),spec(2,50011,24.5),spec(1,50012,25)]
    s.progress(.1)
    assert.deepEqual(s.enemies.map(m=>m.data.id),[50001,50002])
    assert.equal(s.remaining,2)
    const twin=s.spawn({...spec(1,50003),tag:"twin"})
    assert(s.enemies.includes(twin),"phase reinforcements enter immediately")
    s.progress(.5)
    assert.equal(s.remaining,1)
    s.progress(.5)
    assert.deepEqual(s.enemies.map(m=>m.data.id),[50001,50002,50003,50011,50012])
    assert.equal(s.remaining,0)
    s.progress(.05)
    assert.equal(s.enemies.length,5,"each scheduled enemy enters only once")
}
{
    const {field}=run()
    assert.equal(field.summon,undefined)
    assert.equal(field.soldiers,undefined)
    assert.equal(field.length(1),400)
    field.dispose()
    assert.equal(field.length(1),0)
}
console.log("Brush field passed: timed movement, wave arrivals, night paths, hero control and disposal")
