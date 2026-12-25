import {clips} from './SmithFrames'
import {flightPlayback} from './SmithWave'
import {releasePigment,showPixel,sheet} from './PixelClips'

// The spearhead tracks the original leading edge of the piercing collider.
export default class InkBlade {
    effect:cc.EffectAsset
    private live=new Map<cc.Node,{sp:cc.Sprite,tex:cc.Texture2D,age:number,contact:number,trim:boolean}>()
    get pending(){return !!this.live.size}
    bind(node:cc.Node,frame:cc.SpriteFrame,lead:number){
        if(!frame)return false
        const sp=node.getComponent(cc.Sprite)
        const w=lead>10?151:88
        node.setAnchorPoint(.96,.5)
        node.x=-lead
        node.setContentSize(w,w*clips.spearJet.h/clips.spearJet.w)
        node.angle=180
        this.live.set(node,{sp,tex:sheet()||frame.getTexture(),age:0,contact:-1,trim:sp.trim})
        return this.move(node,0)
    }
    move(node:cc.Node,elapsed:number){
        const a=this.live.get(node)
        if(!a)return false
        a.age=elapsed
        const t=elapsed-a.contact<.075?.55:elapsed*3.2*flightPlayback%1
        showPixel(a.sp,a.tex,'spearJet',t)
        return true
    }
    touch(source:{x:number,y:number}){
        this.live.forEach((a,n)=>{if(n.parent&&n.parent.x===source.x&&n.parent.y===source.y)a.contact=a.age})
    }
    release(n:cc.Node){
        const a=this.live.get(n)
        if(a&&cc.isValid(a.sp,true)){n.setAnchorPoint(.5,.5);a.sp.trim=a.trim;releasePigment(a.sp)}
        this.live.delete(n)
    }
    clear(){this.live.forEach((_,node)=>this.release(node))}
}
