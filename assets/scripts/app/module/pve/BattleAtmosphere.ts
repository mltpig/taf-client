import type {BattleAction} from "./JadeService"
import {profiles} from "./SkillFxProfiles"

// Only the painted landscape receives the material. Never sample a camera
// texture containing fighters, ink planes, captions or UI.
const path="inkFx/atmosphere"
const landscapes=new WeakMap<cc.Node,cc.Sprite>()
const live=new WeakMap<cc.Node,Binding>()
type Binding={
    image:cc.Sprite,source:cc.Material,saved:cc.Material,applied:cc.Material,
    point:cc.Vec2,light:cc.Vec4,wash:cc.Vec2
}
type Seat={foot:cc.Vec2,height:number}
const gpu=()=>!!cc.Material?.create&&!!cc.EffectAsset&&!!cc.game&&cc.game.renderType!==cc.game.RENDER_TYPE_CANVAS

export function prepareAtmosphere(){
    // Loading a late asset must never put a completed cast back on screen.
    if(gpu()&&!cc.resources.get(path,cc.EffectAsset))cc.resources.load(path,cc.EffectAsset,()=>{})
}

export function mountLandscape(root:cc.Node,image:cc.Sprite){
    landscapes.set(root,image)
    prepareAtmosphere()
}

function restore(stage:cc.Node,b:Binding){
    live.delete(stage)
    if(cc.isValid(b.image,true)&&cc.isValid(b.image.node,true)&&b.image.getMaterial(0)===b.applied)
        b.image.setMaterial(0,b.saved)
    b.source.destroy()
}

function ease(t:number){
    t=Math.max(0,Math.min(1,t))
    return t*t*(3-2*t)
}

// Sample only the report clock, including on a skipped frame or a hit stop.
// The duel shares a page with its landscape. In the hunt the paper sits in
// the pitched handscroll and the caller supplies its root explicitly.
export function battleAtmosphere(stage:cc.Node,e:BattleAction,now:number,target?:Seat,view?:cc.Node){
    let b=live.get(stage)
    const id=e?.kind==="ultimate"?Math.abs(e.hero):0
    if(!id||!profiles[id]||!target||!e.hits.length||now<e.at||now>=e.end){
        if(b)restore(stage,b)
        return false
    }
    const image=landscapes.get(view||stage.parent?.getChildByName?.("battleView"))
    const effect=image&&gpu()&&cc.resources.get<cc.EffectAsset>(path,cc.EffectAsset)
    if(!effect||!cc.isValid(effect,true)||!cc.isValid(image,true)||!cc.isValid(image.node,true)||
        !cc.isValid(image.spriteFrame,true)){
        if(b)restore(stage,b)
        return false
    }
    if(b&&(b.image!==image||b.applied!==image.getMaterial(0))){restore(stage,b);b=null}
    const first=e.hits[0].at,last=e.hits[e.hits.length-1].at
    const wind=Math.max(1,first-e.at),tail=Math.max(1,Math.min(250,e.end-last))
    const rise=.24*ease((now-e.at)/wind)+.76*ease(1+(now-first)/Math.min(wind,220))
    const strength=rise*ease((last+tail-now)/(.86*tail))
    if(!strength){
        if(b)restore(stage,b)
        return true
    }
    if(!b){
        const saved=image.getMaterial(0),source=saved&&cc.Material.create(effect)
        if(!source)return false
        const applied=image.setMaterial(0,source)
        b={image,saved,source,applied,point:new cc.Vec2(),light:new cc.Vec4(),wash:new cc.Vec2()}
        live.set(stage,b)
    }
    const {point,light,wash}=b
    point.x=target.foot.x
    point.y=target.foot.y+target.height*.58
    stage.convertToWorldSpaceAR(point,point)
    image.node.convertToNodeSpaceAR(point,point)
    light.x=.5+point.x/image.node.width
    light.y=.5-point.y/image.node.height
    light.z=strength
    light.w=0
    // Coincident group hits share one reflection, never stacked flashes.
    for(const hit of e.hits){
        const age=now-hit.at
        if(age < -40)break
        if(age<140&&(hit.damage||hit.absorbed))light.w=Math.max(light.w,ease(1+age/40)*ease(1-age/140))
    }
    wash.x=ease((now-first+210)/(last-first+390))
    wash.y=image.node.width/1440
    b.applied.setProperty("keyLight",light)
    b.applied.setProperty("pigment",wash)
    return true
}
