// Run from the checkout. An optional first argument supplies the isolated
// project's generated SmithFrames.ts while exercising this checkout's code.
'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const ts=require('typescript')
const root=path.resolve(__dirname,'../../../..'),artRoot=path.resolve(process.argv[2]||root)
const skills=require(root+'/assets/resources/json/static_skill.json')
const heroes=require(root+'/assets/resources/json/static_hero.json')

// Only the Creator node/texture API and unrelated game services are mocked.
// Sample actual SpriteFrames, launch timing, harm dispatch and effects pools.
class Node {
    constructor(){this.x=this.y=0; this.scaleX=this.scaleY=1; this.activeInHierarchy=true; this.events=0}
    addChild(node){node.parent=this}
    addComponent(C){const c=new C(); c.node=this; return c}
    setAnchorPoint(x,y){this.anchorX=x; this.anchorY=y}
    setContentSize(w,h){this.width=w; this.height=h}
    setScale(x,y){this.scaleX=x; this.scaleY=y}
    setPosition(x,y){this.x=x; this.y=y}
    removeFromParent(){this.parent=null}
    destroy(){this.destroyed=true}
    emit(name,...args){assert.equal(name,'ink-hit'); assert.deepEqual(args,[]); this.events++}
}
const sheet={setFilters(){}},extra={setFilters(){}}
class Sprite {static SizeMode={CUSTOM:0}; trim=true}
const cc={Node,Sprite,isValid:o=>o&&!o.destroyed,Color:{WHITE:{}},Texture2D:{Filter:{LINEAR:1}},
    resources:{get:()=>sheet},rect:(...r)=>r,size:(w,h)=>[w,h],v2:(x,y)=>[x,y],
    SpriteFrame:class {constructor(texture,rect,rotated,offset,size){
        assert(!rotated);Object.assign(this,{texture,rect,offset,size})
    }}}
const modules={
    CCAnimation:{},GameManager:{},
    Enumer:{UI_ZORDER:{hitUpZoder:1,hitDownZoder:-1}},
    Global:{DS:Number,random2:()=>100},PlayerManager:{default:{isForbidNumber:true}},
    FightEnum:{SKILLTYPE:{normal:1,major:2},CAMPTYPE:{monster:1,hero:0},ATTRTYPE:{hp:1}},
    Enum:{COMMONLOGICTYPE:{}},EventDispatcher:{default:{dispatchEvent(){}}},Events:{default:{}}
}
function load(key){
    const name=path.basename(key)
    if(modules[name])return modules[name]
    const base=name==='SmithFrames'?artRoot:root
    const file=base+'/assets/scripts/app/model/'+(name==='HurtDeal'?'states/':'')+name+'.ts'
    const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{
        module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2018}}).outputText
    const out=modules[name]={}
    new Function('exports','require','cc',js)(out,load,cc)
    return out
}
const {autoClips,clips}=load('SmithFrames'),{released}=load('SmithRoster')
const {default:Tide,TideKind}=load('InkTide'),{default:Theatre}=load('InkTheatre')
const {repertoire,swift}=load('InkRepertoire'),HurtDeal=load('HurtDeal').default
const {waveFrame}=load('SmithWave')
const tide=new Tide(),theatre=new Theatre()
tide.install(extra);tide.installBreath(sheet)
const stage={visible:true,atlas:true,node:new Node(),hit(){},assist(){}}
const advance=dt=>theatre.tick(stage.node,dt,stage.visible)
advance(0)
const caster={node:new Node(),uid:'caster'}
function unit(friend=false){
    const target={node:new Node(),uid:'live',fm:{ink:stage,getHeroByid(){}},campType:friend?0:1,
        _buffs:{addBuffs(){}},_realValue:{getGrowHurt:h=>h},refreshBlood(){},uable:()=>false,hp:1e6}
    target.node.setPosition(-121,85)
    const deal=new HurtDeal(target)
    deal.init({getUseAttr:()=>target.hp,changeHp:h=>target.hp=h})
    target.receive=(skill,atk=100)=>deal.addHurt(skill,{attack:atk,crit:0},145)
    return target
}

const groups={moon:[1,4,7,17],brush:[2,3,11,29],voidCut:[18,23,27],arc:[6,9,10,19,24,30]}
const ids=released.map(id=>heroes[id].normalSkill).filter(Boolean).sort()
assert.equal(ids.length,17)
assert.deepEqual(ids,Object.keys(autoClips).map(Number).sort())
assert.deepEqual(released.filter(id=>!heroes[id].normalSkill).sort(),[10021,10025])
assert.equal(swift.size,9)
const jetNode=new Node(),sp=jetNode.addComponent(Sprite)
let frames=0,contacts=0,assists=0,maxDrift=0
for(const id of ids){
    const skill=skills[id],{jet,style,hit}=autoClips[id],c=clips[jet],impact=clips[hit]
    assert(groups[style]?.includes((id-100001)/10),String(id))
    const slash=style==='brush'||style==='voidCut',instant=swift.has(id),friendly=!skill.atk
    const target=unit(friendly),row=repertoire.get(id)
    assert.equal(row.length,1)
    assert.equal(row[0].key,hit)
    assert.equal(row[0].beat,friendly?'assist':'strike')
    assert.equal(row[0].move,slash?'slash':'centre')
    if(slash){
        assert.equal(hit,'seal_'+id)
        assert.deepEqual(impact.frames.map(f=>f.slice(3)),clips[style].frames.map(f=>f.slice(3)))
        assert.deepEqual([row[0].start,row[0].end],[0,1])
    }else assert.match(hit,/^contact_/)
    assert.equal(c.frames.length,c.tip.length);assert.equal(c.frames.length,c.lipY.length)
    if(!instant){
        assert(tide.bind(sp,TideKind.Jet,0,{skill:id}))
        assert(jetNode.x===(id===100031?-29:0))
    }
    for(let k=0;k<c.frames.length*2;k++){
        const time=(k+.1)/c.fps
        const i=slash?Math.min(k,c.frames.length-1):k%c.frames.length
        jetNode.scaleY=k%2?-1:1
        if(instant)waveFrame(sp,sheet,jet,time)
        else assert(tide.sample(jetNode,time))
        assert.equal(sp.trim,false)
        assert.equal(sp.spriteFrame.texture,c.frames[i][0]?extra:sheet)
        assert.deepEqual(sp.spriteFrame.rect,c.frames[i].slice(1,5))
        assert(Math.abs(jetNode.width/jetNode.height-c.w/c.h)<1e-9)
        assert.equal(jetNode.scaleX,jetNode.scaleY)
        // Reconstruct the tip from the actual trimmed quad and SpriteFrame
        // offset. This catches an offset sign error even with a good anchor.
        const {rect:[,,w,h],offset:[ox,oy],size:[W,H]}=sp.spriteFrame
        const x=c.tip[i]-c.frames[i][5],y=c.lipY[i]+.5-c.frames[i][6]
        assert(x>0&&x<=w&&y>0&&y<h)
        const dx=(ox+x-w/2+W*(.5-jetNode.anchorX))*jetNode.width/W
        const dy=(oy+h/2-y+H*(.5-jetNode.anchorY))*jetNode.height/H
        maxDrift=Math.max(maxDrift,Math.hypot(dx,dy))
        frames++
    }
    if(!instant){
        tide.release(jetNode)
        assert.deepEqual([jetNode.anchorX,jetNode.anchorY,sp.trim],[.5,.5,true])
        assert(!tide.sample(jetNode,.3))
    }else sp.trim=true

    // Run the release path without a hit. It can only make one flying layer.
    Theatre.prepare(stage,id,caster,target.node,skill.actTime/1000)
    advance(.1)
    Theatre.cue(stage,id,'release',caster.node,target.node)
    Theatre.launchWave(stage,{bAttr:skill,startPos:caster.node,attacker:caster},target.node)
    assert.deepEqual(theatre.active.map(a=>a.design.key),instant?[jet]:[])
    if(instant){
        const a=theatre.active[0]
        assert(Math.abs(a.node.angle-Math.atan2(85,-121)*180/Math.PI)<1e-6)
        advance(a.travel-a.age+.03)
        assert.deepEqual([a.node.x,a.node.y],[target.node.x,target.node.y])
        assert(a.node.scaleX<1&&a.node.scaleX===a.node.scaleY)
    }
    advance(2)
    assert.equal(theatre.active.length,0)
    if(!friendly){target.receive(skill,0);assert.equal(theatre.active.length,0)}
    const hp=target.hp
    target.receive(skill)
    assert.equal(hp-target.hp,Math.floor(100*skill.atk))
    assert.equal(target.node.events,friendly?0:1)
    assert.equal(theatre.active.length,1)
    const layer=theatre.active[0]
    assert.equal(layer.design.key,hit); assert.equal(layer.follow,target)
    assert.equal(layer.node.angle,slash?145:0)
    assert(Math.abs(layer.node.width/layer.node.height-impact.w/impact.h)<1e-9)
    const before=layer.sprite.spriteFrame
    advance(0)
    assert.equal(layer.age,0);assert.equal(layer.sprite.spriteFrame,before)
    target.node.x+=21
    advance(2/60)
    assert.equal(layer.node.x,target.node.x)
    const index=Math.floor(impact.frames.length*(2/60)/layer.life)
    assert.deepEqual(layer.sprite.spriteFrame.rect,impact.frames[index].slice(1,5))
    target.uid='reused';target.node.x+=80
    advance(1/60)
    assert.equal(layer.follow,null);assert.notEqual(layer.node.x,target.node.x)
    advance(2)
    assert.equal(theatre.active.length,0)
    if(friendly)assists++;else contacts++
}
assert(maxDrift<1e-6)
const crowd=unit(),hammer=skills[100291]
for(let i=0;i<350;i++)crowd.receive(hammer)
assert.equal(crowd.node.events,350)
assert.equal(theatre.active.length,46)
const nodes=new Set(theatre.active.map(a=>a.node))
stage.visible=false;advance(0)
assert.equal(theatre.active.length,0)
crowd.receive(hammer)
assert.equal(crowd.node.events,351);assert.equal(theatre.active.length,0)
stage.visible=true;crowd.receive(hammer)
assert(nodes.has(theatre.active[0].node));assert.equal(theatre.active[0].age,0)
theatre.clear();tide.close()
assert.equal(tide.live.size+theatre.free.length+theatre.active.length,0)
console.log(JSON.stringify({attacks:ids.length,swift:swift.size,frames,maxDrift,contacts,assists,denseHits:350,denseLayers:nodes.size,remaining:0}))
