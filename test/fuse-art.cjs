// Node-only checks for the two independently pooled render layers.
const fs = require('node:fs')
const assert = require('node:assert/strict')
const ts = require('typescript')
class Node {
    constructor(name) {
        Object.assign(this, { name, active:true, children:[], x:0, y:0, opacity:255 })
    }
    set parent(p) {
        if (this.owner) this.owner.children.splice(this.owner.children.indexOf(this), 1)
        this.owner = p
        if (p) p.children.push(this)
    }
    get parent() { return this.owner }
    addChild(n,zIndex) { n.parent=this; n.zIndex=zIndex }
    removeFromParent() { this.parent=null }
    getChildByName(name) { return this.children.find(n=>n.name===name) }
    addComponent() { return {node:this} }
    setPosition(x,y) { this.x=x; this.y=y }
    setContentSize(w,h) { this.width=w; this.height=h }
    setScale(x,y) { this.scaleX=x; this.scaleY=y }
    setAnchorPoint() {}
    destroy() { this.dead=true; this.parent=null }
}
const cc = {
    Node, Component:class {}, color:(...channels)=>channels, Sprite:{ SizeMode:{CUSTOM:1} },
    _decorator:{ccclass:ctor=>ctor,property:()=>()=>{}},
    director:{getScheduler:()=>({getTimeScale:()=>1})}, isValid:n=>!!n&&!n.dead
}
class Fx {
    tick() {}
    mask() {}
    clear() {}
}
const player = { isForbidEffect:false }
const deps = {
    PlayerManager:{default:player}, Global:{DS:Number}, FightEnum:{PVESTATE:{battle:1,ended:2}},
    Enumer:{UI_ZORDER:{hitDownZoder:16000,heroZoder:18000,hitUpZoder:19000}},
    InkBones:{inkBones:{}}
}
function load(name) {
    const src=fs.readFileSync('assets/scripts/app/model/'+name+'.ts','utf8')
    const js=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,
        target:ts.ScriptTarget.ES2017,experimentalDecorators:true}}).outputText
    const out={}
    new Function('require','exports','cc',js)(id=>deps[id.split('/').pop()]||{default:Fx},out,cc)
    return new out.default()
}
const residue=load('InkResidue')
const ground=new Node('Canvas')
let draws=0
residue.wash={clear(){draws=0},moveTo(){},lineTo(){},close(){},ellipse(){},fill(){draws++}}
for(let i=0;i<100;i++) {
    residue.trail(i,i,14,0,false)
    residue.burst({x:i,y:i},false)
}
assert.equal(residue.tracks.length,56)
assert.equal(residue.scraps.length,10)
residue.tick(ground,.03,true)
assert(draws>0)
const time=residue.scraps[0].age
residue.tick(ground,0,true)
assert.equal(residue.scraps[0].age,time)
residue.tick(ground,.5,true)
assert(!draws && !residue.pending)
residue.burst({x:0,y:0},true)
residue.tick(ground,.48,true)
assert(draws>0)
residue.tick(ground,0,false)
assert(!draws && !residue.pending)
const canvas=new Node('Canvas')
const fx=load('InkStage')
fx.node=canvas
fx.atlas={getSpriteFrame:name=>name}
fx.fm={pveState:1,gameSpeed:1,pveScene:{bullets:[],hurtRects:[]},getHeros:()=>[],getMonsters:()=>[]}
const tick=()=>fx.lateUpdate(1/60)
const ids=()=>fx.active.map(a=>a.node.name)
// Interleaved retirements must retain the original draw order for survivors.
for (let i=0;i<96;i++) fx.stroke(String(i),1,2,3,4,i%3?.1:.01,0,0,0,0,1,255,{essential:true})
const original=fx.active.slice()
const expected=ids().filter((_,i)=>i%3)
tick()
assert.deepEqual(ids(),expected)
assert.equal(fx.pool.size(),32)
fx.fm.isPause=true
const age=fx.active[0].age
tick()
assert.equal(fx.active[0].age,age)
fx.fm.isPause=false
fx.stroke('mark',3,4,5,6,.5,0,0,0,0,.5,222,{delay:.01,essential:true})
const reused=fx.active.at(-1)
assert.equal(reused,original[0])
assert.equal(reused.sprite.spriteFrame,'mark')
assert.equal(reused.node.opacity,0)
tick()
assert.equal(reused.node.opacity,222)
player.isForbidEffect=true
tick()
assert.equal(fx.active.length,0)
assert.equal(fx.pool.size(),96)
fx.flush()
assert.equal(fx.pool.size(),0)
assert(original.every(a=>a.node.dead))

const shadow=load('hero/InkFootprint')
const actor=shadow.node=new Node('monsterItem')
const head=new Node('headIcon'), rig=new Node('inkRig'), blood=new Node('bloodItem'), hp=new Node('hpLoad')
actor.parent=canvas
head.parent=blood.parent=actor
hp.parent=blood
rig.parent=head
head.setContentSize(55,55)
blood.y=32.5
hp.y=-1.5
hp.opacity=158
shadow.getComponent=()=>({pid:'50001',fm:{ink:{residue}}})
shadow.onLoad()
shadow.onEnable()
actor.setPosition(37,42)
shadow.lateUpdate()
const gauge=hp.parent
assert.equal(gauge.parent.name,'inkHealth')
assert.equal(gauge.parent.zIndex,17999)
assert.deepEqual([gauge.x,gauge.y+hp.y,hp.opacity],[37,73,158])
actor.setPosition(52,42)
shadow.lateUpdate()
assert.equal(residue.tracks.length,1)
assert.equal(residue.tracks[0].x,37)
actor.setPosition(292,42)
shadow.lateUpdate()
assert.equal(residue.tracks.length,1)
shadow.onDisable()
assert(!gauge.active)
actor.setPosition(-300,5)
blood.y=52
hp.opacity=249
shadow.onEnable()
shadow.lateUpdate()
assert.equal(residue.tracks.length,1)
assert(gauge.active && hp.parent===gauge)
assert.deepEqual([gauge.x,gauge.y+hp.y,hp.opacity],[-300,55.5,249])
rig.parent=null
shadow.lateUpdate()
assert(!gauge.active)
shadow.onDestroy()
assert(gauge.dead)
console.log('96 strokes, ordered recovery, pause, FX toggle, health layer and reuse passed')
