import {peekPage} from "../module/pve/TurnTexture"
import {clips,Clip} from './SmithFrames'

const other=new WeakMap<cc.Texture2D,cc.Texture2D>()
const sheets=new WeakMap<cc.Texture2D,Map<Clip,cc.SpriteFrame[]>>()
export function installSheets(main:cc.Texture2D,extra:cc.Texture2D){
    if(main&&extra)other.set(main,extra)
}
export function sheet(){return cc.resources.get<cc.Texture2D>('inkFx/riverArts',cc.Texture2D)||peekPage('inkFx/riverArts')}

// Each frame carries its offset inside one stable canvas. In particular, a
// fading crumb at the edge must not move the centre of an entire attack.
export function pixelFrame(main:cc.Texture2D,key:Clip,phase=0):cc.SpriteFrame{
    if(!main)return null
    const clip=clips[key]
    const i=Math.max(0,Math.min(clip.frames.length-1,Math.floor(phase*clip.frames.length)))
    const [page,x,y,w,h,left,top]=clip.frames[i]
    const tex=page?(other.get(main)||cc.resources.get<cc.Texture2D>('inkFx/current',cc.Texture2D)||peekPage('inkFx/current')):main
    if(!tex)return null
    let cache=sheets.get(tex)
    if(!cache){
        sheets.set(tex,cache=new Map())
        // Native texels at 1:1. Linear sampling keeps fractional camera
        // scales and diagonal strikes from turning into blocky steps.
        tex.setFilters(cc.Texture2D.Filter.LINEAR,cc.Texture2D.Filter.LINEAR)
    }
    let frames=cache.get(key)
    if(!frames)cache.set(key,frames=[])
    if(!frames[i]){
        const offset=cc.v2(left+(w-clip.w)*.5,(clip.h-h)*.5-top)
        frames[i]=new cc.SpriteFrame(tex,cc.rect(x,y,w,h),false,offset,cc.size(clip.w,clip.h))
    }
    return frames[i]
}
export function showPixel(sp:cc.Sprite,main:cc.Texture2D,key:Clip,t:number){
    const f=pixelFrame(main,key,t)
    if(sp.trim)sp.trim=false
    if(sp.spriteFrame!==f)sp.spriteFrame=f
    if(f)usePigment(sp)
}

// One shared renderer for fields, actor-bound contacts, projectile children
// and the Brush scene. Keep the original material when a bullet is recycled.
type Binding={old:cc.Material, applied:cc.Material}
const bindings=new WeakMap<cc.Sprite,Binding>()
const brushes=new WeakMap<cc.EffectAsset,cc.Material>()
function usePigment(sp:cc.Sprite){
    if(!cc.Material||!cc.game||cc.game.renderType===cc.game.RENDER_TYPE_CANVAS||
       !sp.getMaterial||!sp.setMaterial||bindings.has(sp))return
    const effect=cc.resources.get<cc.EffectAsset>('inkFx/river',cc.EffectAsset)
    if(!effect)return
    let material=brushes.get(effect)
    if(!material){
        material=cc.Material.create(effect)
        const page=sp.spriteFrame.getTexture()
        // Two sheets have a common width and balanced shelf heights.
        material.setProperty('texel',cc.v2(.82/page.width,.82/page.height))
        brushes.set(effect,material)
    }
    const old=sp.getMaterial(0)
    const applied=sp.setMaterial(0,material)
    bindings.set(sp,{old,applied})
}
export function releasePigment(sp:cc.Sprite){
    const binding=bindings.get(sp)
    if(!binding)return
    if(sp.getMaterial(0)===binding.applied&&binding.old)sp.setMaterial(0,binding.old)
    bindings.delete(sp)
}
