// Presentation only. A scene can be changed even during a paused replay.
// Nothing here reads/writes the battle clock, party or saved game.
import {canWarm} from "./TurnTexture"
import PlayerManager from "../../manager/PlayerManager"
import {box,button,surface,text,theme} from "./BrushUi"
import {glyph} from "./BrushGlyph"
import {uiCopy} from "./ModuTables"
import {mountLandscape,prepareAtmosphere} from "./BattleAtmosphere"

const views=["mist","snow","bamboo","ochre","moon"]
export const assetPath=(index:number)=>"inkStage/battle_"+views[index%views.length]
export const arenaView=2
export const huntViewIndex=(region:number)=>[1,3,0,2,4][region]??1
export const cutArt=["inkStage/cutWash","inkStage/finalCut","inkStage/cutWriting"]

const warming=new Map<number,Promise<void>>()
export function warmView(index:number){
    if(!canWarm())return
    const key=index%views.length
    if(warming.has(key))return
    const clear=()=>warming.delete(key)
    warming.set(key,prepareView(key))
    warming.get(key).then(clear,clear)
}

// Decode alongside actor art so the first attack has a floor even on
// a cold cache. A missing optional backdrop must never block combat.
export async function prepareView(index:number):Promise<void>{
    const pending=warming.get(index%views.length)
    if(pending)return pending
    if(cc.Material)prepareAtmosphere()
    await Promise.all([assetPath(index),...cutArt].map(path=>{
        if(cc.resources.get(path,cc.SpriteFrame))return
        return new Promise<void>(resolve=>cc.resources.load<cc.SpriteFrame>(path,cc.SpriteFrame,()=>resolve()))
    }))
}

export function battleButton(p:cc.Node,key:string,x:number,y:number,width:number,run:()=>void){
    const b=button(p,key,x,y,width,76,()=>{if(b.activeInHierarchy)run()})
    const g=box(b,"lacquer",0,0,width,60).addComponent(cc.Graphics)
    g.fillColor=cc.color(7,21,31,200)
    g.roundRect(-width/2,-30,width,60,30);g.fill()
    g.strokeColor=cc.color(255,226,164,150)
    g.lineWidth=1.6
    g.roundRect(-width/2+1,-29,width-2,58,29);g.stroke()
    return b
}

export class BattleView {
    readonly node:cc.Node
    paused=false
    private readonly image:cc.Sprite
    private readonly wash:cc.Graphics
    private readonly air:cc.Graphics
    private caption:cc.Label
    private dots:cc.Node[]=[]
    private index=-1
    private requested=-1
    private age=0
    private w=0
    private h=0

    constructor(parent:cc.Node,initial=0,private design=1280){
        const root=this.node=box(parent,"battleView",0,0,1,1)
        surface(root,0,0,5400,3600,"#273F4C",0)
        this.image=box(root,"landscape",0,0,1440,720).addComponent(cc.Sprite)
        this.image.sizeMode=cc.Sprite.SizeMode.CUSTOM
        mountLandscape(root,this.image)
        this.wash=box(root,"distance",0,0,1,1).addComponent(cc.Graphics)
        this.air=box(root,"breeze",0,0,1,1).addComponent(cc.Graphics)
        this.load(initial%views.length)
        this.resize()
        this.air.schedule((dt:number)=>{
            if(cc.winSize.width!==this.w||cc.winSize.height!==this.h)this.resize()
            if(this.paused||this.index<0||this.index>2)return
            if(PlayerManager.isForbidEffect){
                if(this.age){this.air.clear();this.age=0}
                return
            }
            this.age+=Math.min(.1,dt)
            this.wind()
        },1/30)
    }

    resize(){
        this.w=cc.winSize.width
        this.h=cc.winSize.height
        const scale=Math.min(this.w/this.design,this.h/720)
        // Both the 1280-wide arena and the 1440-wide hunt need full bleed.
        const w=this.w/scale,h=this.h/scale
        const moon=this.index===views.indexOf("moon")
        // On the ink painting place the moon in the gap beside the round
        // counter. Overscan keeps the edges covered without stretching it.
        const width=Math.ceil(Math.max(w,2*h,moon?(w/2-190)/.28:0))
        const x=moon?Math.min(0,190-.22*width):0
        const y=moon?Math.max((h-width/2)/2,Math.min(0,303-.21*width)):0
        this.image.node.setPosition(x,y)
        this.image.node.setContentSize(width,width/2)
        this.shade()
    }

    private shade(){
        const g=this.wash,w=this.image.node.width
        g.clear()
        // Keep the horizon visible behind the fighters. Darken the two
        // outer bands gradually so light scenery never washes out lettering.
        const base=[46,25,20,48,12][this.index]||15
        for(let i=0;i<180;i++){
            const v=(i+.5)/90-1
            g.fillColor=cc.color(7,22,36,Math.round(base+(v<0?119:73)*v**4))
            g.rect(-w/2,(i-90)*w/360,w,w/360);g.fill()
        }
    }

    private load(index:number){
        this.requested=index
        const name=views[index],path=assetPath(index)
        const apply=(frame:cc.SpriteFrame)=>{
            if(!cc.isValid(this.image,true)||this.requested!==index)return
            if(!frame){
                this.requested=this.index
                if(this.index<0&&index!==0)this.load(0)
                return
            }
            this.index=index
            this.image.spriteFrame=frame
            this.image.node.name="scene_"+name
            this.air.clear()
            this.resize()
            this.label()
        }
        const cached=cc.resources.get(path,cc.SpriteFrame) as cc.SpriteFrame
        if(cached)apply(cached)
        else cc.resources.load<cc.SpriteFrame>(path,cc.SpriteFrame,(err,frame)=>apply(err?null:frame))
    }

    private label(){
        if(!cc.isValid(this.caption,true))return
        const i=this.index<0?this.requested:this.index
        this.caption.string=uiCopy.BattleView[views[i]]||""
        this.dots.forEach((d,k)=>{d.opacity=i===k?255:85;d.scaleX=i===k?2.2:1})
    }

    switcher(parent:cc.Node,x:number,y:number){
        const b=battleButton(parent,"battleScenery",x,y,166,()=>this.load((this.requested+1)%views.length))
        glyph(b,"map",-48,0,34,theme.gold)
        this.caption=text(b,"",14,5,87,23,theme.white,true)
        glyph(b,"arrow",64,1,17,theme.gold)
        this.dots=views.map((_,i)=>surface(b,14+13*(i-2),-15,5,4,theme.gold,2))
        this.label()
        return b
    }

    // Project sparse motes at separate distances, well outside the focus
    // of the two formations. Closer leaves travel farther and fall faster.
    // The two graphic ink paintings deliberately stay still.
    private wind(){
        const g=this.air,t=this.age,snow=this.index===1
        g.clear()
        const width=this.image.node.width
        for(let i=0;i<(snow?37:14);i++){
            const z=1+((i*29)%41)*.038
            const drift=1/z
            const a=t*(.6+drift)+i*2.37
            const u=(i*.618+t*(snow?.065:.047)*drift)%1
            const x=((i*.357+.13)%1-.5)*width+drift*(45*Math.sin(a*.35)+80*(u-.5))
            const y=width*(.25-.5*u)+8*Math.cos(a)
            const intensity=(Math.abs(x)<445&&Math.abs(y)<198?.27:1)*Math.sin(Math.PI*u)
            if(snow){
                g.fillColor=cc.color(228,242,255,Math.round(154*intensity))
                g.circle(x,y,2.6*drift);g.fill()
            }else{
                const l=drift*(this.index===2?17:10),dx=l*Math.cos(a),dy=l*.74*Math.sin(a)
                g.fillColor=this.index===2?cc.color(116,159,126,Math.round(154*intensity)):
                    cc.color(246,218,185,Math.round(165*intensity))
                g.moveTo(x-dx,y-dy)
                g.quadraticCurveTo(x+dy*.4,y-dx*.4,x+dx,y+dy)
                g.quadraticCurveTo(x-dy*.4,y+dx*.4,x-dx,y-dy)
                g.fill()
            }
        }
    }
}
