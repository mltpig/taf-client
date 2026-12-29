import {box} from "./BrushUi"
import {InkScene,ease} from "./HuntInk"
import {originalSheet,guardSheet,fieldSheet} from "./HuntPaper"
import {strips,exposure,crop,cell,layout,guardIndex,fields,weaponPin} from "./HuntSheets"
import HuntField from "./HuntField"
import {PaperMesh} from "./PaperMesh"
import {CastJoints} from "./CastJoints"

// The launcher and weapon are one drawing. A ranged caster keeps the
// original foot, while a melee swing closes on the registered contact.
export default class HuntPigment {
    readonly node:cc.Node
    readonly receiver:cc.Node
    private readonly counter:cc.Sprite
    private readonly guardJoints=new PaperMesh(10)
    private readonly reactions=new Map<number,cc.SpriteFrame[]>()
    reaction=-1
    private readonly sprite:cc.Sprite
    private readonly joints=new CastJoints()
    private readonly bank=new Map<number,cc.SpriteFrame[]>()
    ready=true
    frame=-1
    revision=0
    readonly field:HuntField
    contact=false
    x=0;y=0;ground=0;tipX=0;tipY=0
    constructor(parent:cc.Node,z:number,duel=false){
        this.field=new HuntField(parent,z,duel)
        const n=this.node=box(parent,"paintedAction",0,0,1,1)
        const target=this.receiver=box(parent,"paintedGuard",0,0,1,1)
        target.zIndex=z-1
        target.active=false
        this.counter=target.addComponent(cc.Sprite)
        this.counter.sizeMode=cc.Sprite.SizeMode.CUSTOM
        n.zIndex=z
        n.active=false
        this.sprite=n.addComponent(cc.Sprite)
        this.sprite.sizeMode=cc.Sprite.SizeMode.CUSTOM
    }

    available(id:number){return this.ready&&!!strips[id]&&!!originalSheet(id)&&!!fieldSheet(id)}
    draw(s:InkScene,total:number,dir:number,opacity:number,home:cc.Vec2,target:cc.Vec2,height:number,unit:number){
        const {id}=s,n=this.node
        if(!this.available(id))return this.hide()
        const strip=strips[id],index=exposure(s,total)
        const [u,v,w,h]=crop(id,index)
        let frames=this.bank.get(id)
        if(!frames)this.bank.set(id,frames=[])
        if(!frames[index])frames[index]=new cc.SpriteFrame(originalSheet(id),cc.rect(u,v,w,h))
        if(this.sprite.spriteFrame!==frames[index]){
            this.sprite.spriteFrame=frames[index]
            this.revision++
        }
        this.frame=index
        this.contact=!s.avoided&&s.dt<104
        const [mx,my]=strip.marks[Math.max(0,Math.min(4,index-5))]
        const [ex,base]=strip.feet[index],[cx,cy]=cell(id,index)
        const k=height/strip.height,dash=fields[id].dash
        // Hero sheets face right. Boss sheets face left. In PvP only the
        // projection changes, including the weapon and its release point.
        const flip=id<0?-dir:dir
        const [launch,jump,returnAt]=dash||[1,0,0]
        const inFlight=dash?ease(1+s.age/launch):0
        const advance=inFlight*(1-ease((s.end-returnAt)/135))
        // Plant at the reach of the first contact. Drawing the blade back
        // or lifting a hammer for the next blow must not slide the feet.
        const reach=(strip.marks[0][0]-strip.feet[5][0])*k
        this.x=home.x+(target.x-flip*reach-home.x)*advance
        this.ground=home.y+(target.y-home.y)*advance
        const lift=4*jump*k*inFlight*(1-inFlight)
        const left=this.x-flip*ex*k,top=this.ground+lift+base*k
        this.y=this.ground+lift+height*.55
        this.tipX=left+flip*mx*k
        this.tipY=top-my*k
        n.setAnchorPoint(0,1)
        n.setContentSize(w*k,h*k)
        n.setPosition(left+flip*(u-cx)*k,top-(v-cy)*k)
        n.setScale(flip,1)
        n.opacity=255
        n.active=true
        const pinned=index>=(id>0?2:5)&&index<=9
        const [px,py]=weaponPin(id,index)
        this.joints.draw(this.sprite,s,index,w/h,(ex+cx-u)/w,(base+cy-v)/h,
            pinned?(px+cx-u)/w:undefined,pinned?(py+cy-v)/h:undefined)
        const hand=id>0?{x:left+flip*px*k,y:top-py*k}:
            {x:home.x+dir*height*.32,y:home.y+height*.62}
        this.field.draw(s,total,dir,opacity,hand,target,unit,home,k)
    }
    respond(s:InkScene,id:number,dir:number,x:number,y:number,height:number,alpha:number,dead:boolean,
        actor=this.node,col=guardPose(s,dead)){
        const page=guardSheet(id),target=this.receiver
        if(!page||!actor.active||alpha<=0){target.active=false;return false}
        const index=guardIndex(id,col),sheet=layout(id)
        const [u,v,w,h]=crop(id,index),[cx,cy]=cell(id,index)
        let frames=this.reactions.get(id)
        if(!frames)this.reactions.set(id,frames=[])
        if(!frames[col])frames[col]=new cc.SpriteFrame(page,cc.rect(u,v,w,h))
        if(this.counter.spriteFrame!==frames[col])this.counter.spriteFrame=frames[col]
        this.reaction=col
        const [px,py]=sheet.feet[index],k=height/sheet.height
        target.setContentSize(w*k,h*k)
        target.setAnchorPoint((cx+px-u)/w,1-(cy+py-v)/h)
        // Transfer weight into the waist before the shoulders catch up.
        // The recovery drawing takes the weight low. Keep both feet on
        // their registered line, including for the taller Shen sheet.
        const hip=(cx+px-u)/w,ground=(cy+py-v)/h,body=sheet.height/h
        const brace=col===0?ease(1+s.age/138)*(1-ease((s.age+32)/32)):0
        const impact=(.36+.64*ease(s.dt/34))*(1-ease((s.dt-34)/84))
        const settle=ease((s.end-92)/30)*(1-ease((s.end-122)/44))
        const twist=brace*.035+(col===1?.072:col===2?-.086:0)*impact+.046*settle
        const fold=(col===1?.026:col===2?.009:0)*impact+.024*settle
        const sn=Math.sin(twist),cs=Math.cos(twist)
        this.guardJoints.apply(this.counter,(a,b,out)=>{
            const y=(b-ground)/body+.41,x=(a-hip)*w/sheet.height
            const spine=ease((.19-y)/.36)
            out.x=a+spine*((cs-1)*x-sn*y)*sheet.height/w
            out.y=b+spine*((cs-1)*y+sn*x+fold)*body
        })
        target.setScale(-dir,1)
        target.setPosition(x,y)
        target.opacity=Math.round(255*alpha)
        target.active=true
        return true
    }
    hide(){
        this.receiver.active=false
        this.node.active=false
        this.field.hide()
        this.contact=false
    }
    dispose(){
        if(!this.ready)return
        this.ready=false
        this.field.dispose()
        this.joints.clear(this.sprite)
        if(cc.isValid(this.sprite,true))this.sprite.spriteFrame=null
        this.bank.forEach(frames=>frames.forEach(frame=>frame.destroy()))
        this.bank.clear()
        this.guardJoints.clear(this.counter)
        if(cc.isValid(this.counter,true))this.counter.spriteFrame=null
        this.reactions.forEach(frames=>frames.forEach(frame=>frame.destroy()))
        this.reactions.clear()
        if(cc.isValid(this.receiver,true))this.receiver.destroy()
        if(cc.isValid(this.node,true))this.node.destroy()
    }
}

// Original reaction poses: standing guard, folding around a body blow,
// arching back, catching weight low. A flurry has one coherent reaction
// between accents. It must not switch poses on every tiny damage tick.
export function guardPose(s:InkScene,dead:boolean){
    if(s.index<0)return 0
    if(dead&&s.dt>85)return 3
    if(s.end>166)return 0
    if(s.end>104)return 3
    const down=s.art==="hammer"||s.art==="halberd"||s.art==="seal"||
        s.art==="thunder"||s.art==="needle"||s.art==="tide"&&s.index===1
    const span=s.hits[s.index]-s.hits[0]
    if(s.end<0&&s.hits.length>4)return Math.floor(span/92)%2?2:1
    if(s.dt>165)return 0
    if(down)return s.dt<54?1:3
    return s.dt<30?1:2
}
