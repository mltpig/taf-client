import PlayerManager from "../../manager/PlayerManager"
import {cutArt} from "./BattleView"
import {box,text} from "./BrushUi"
import {clamp,ease,InkPen} from "./HuntInk"
import type {BattleAction} from "./JadeService"

const duration=1540,contact=920,sweep=230
const angle=-41 // Local +X runs from the upper left to the lower right.

// Sampled by the stage, without a scheduler or a change to global time.
export default class FinalCut {
    private readonly root:cc.Node
    private readonly blade:cc.Graphics
    private readonly pen=new InkPen()
    private readonly halves:cc.Node[]=[]
    private readonly washes:cc.Node[]=[]
    private readonly letters:cc.Node[]=[]
    private readonly writing:cc.Mask[]=[]
    private age=-1

    static create(parent:cc.Node,events:BattleAction[],hunt=false){
        const last=events[events.length-1]
        if(!last||PlayerManager.isForbidEffect)return
        const frames=cutArt.map(path=>cc.resources.get<cc.SpriteFrame>(path,cc.SpriteFrame))
        if(!frames[0]||!frames[1])return
        // Field damage can finish a fight in the post-action snapshot.
        const hit=last.hits[last.hits.length-1]
        const at=hit&&hit.hp===0?hit.at:last.end
        return new FinalCut(parent,frames,at,hunt)
    }

    private constructor(parent:cc.Node,frames:cc.SpriteFrame[],private at:number,private hunt:boolean){
        const root=this.root=box(parent,"finalCut",0,0,1,1)
        root.active=false
        root.zIndex=3
        root.angle=angle
        const shade=box(root,"cutShade",0,0,1,1).addComponent(cc.Graphics)
        shade.fillColor=cc.color(3,5,7,130)
        shade.rect(-3000,-3000,6000,6000);shade.fill()
        const stencil=(n:cc.Node,frame:cc.SpriteFrame)=>{
            const mask=n.addComponent(cc.Mask)
            mask.type=cc.Mask.Type.IMAGE_STENCIL
            mask.spriteFrame=frame
            return mask
        }
        // Two opposite clips share the blade's axis. Keep the wash and
        // lettering upright inside them, so both tear along the same seam.
        for(const side of [1,-1]){
            const half=box(root,side>0?"cutUpper":"cutLower",0,0,6000,3000)
            half.setAnchorPoint(.5,side>0?0:1)
            half.addComponent(cc.Mask)
            this.halves.push(half)
            const art=box(half,"cutInk",0,0,1,1)
            art.angle=-angle
            const wash=box(art,"cutWash",0,0,1440,720)
            const sp=wash.addComponent(cc.Sprite)
            sp.sizeMode=cc.Sprite.SizeMode.CUSTOM
            sp.spriteFrame=frames[0]
            wash.opacity=193
            wash.color=cc.color(110,110,110)
            this.washes.push(wash)
            const letter=box(art,"cutWriting",0,12,484,484)
            this.letters.push(letter)
            if(cc.game.renderType===cc.game.RENDER_TYPE_CANVAS){
                text(letter,"斩",0,0,490,436,"#F7F7F7",true)
            }else{
                if(frames[2])this.writing.push(stencil(letter,frames[2]))
                // Use the calligraphy's alpha as a stencil for white ink.
                const glyph=box(letter,"斩",0,0,484,484)
                stencil(glyph,frames[1]).alphaThreshold=.44
                const white=box(glyph,"ink",0,0,1,1).addComponent(cc.Graphics)
                white.fillColor=cc.color(247,247,245)
                white.rect(-242,-242,484,484);white.fill()
            }
        }
        this.blade=box(root,"cutBlade",0,0,1,1).addComponent(cc.Graphics)
    }

    get active(){return this.age>=0&&this.age<duration}

    // Pin a skipped contact to its actual frame. Hold the recoil, then
    // release it into the original recovery as the paper opens.
    sample(report:number,dt:number){
        if(report<this.at||this.age>=duration)return report
        this.age=this.age<0?0:this.age+dt*1000
        if(PlayerManager.isForbidEffect)this.age=duration
        this.root.active=this.active
        if(!this.active)return report
        this.paint(this.age)
        const pose=Math.min(report,this.at+.16*Math.max(0,this.age-60))
        return pose+(report-pose)*ease((this.age-contact)/(duration-contact))
    }

    private paint(ms:number){
        const {width,height}=cc.winSize
        if(this.hunt)this.root.scale=Math.min(width/1440,height/720)
        const stroke=clamp((ms-230)/432)
        const strike=ms-contact,open=clamp((strike-20)/600)
        const split=1-(1-clamp((strike-20)/193))**3
        this.root.opacity=Math.round(255*ease((ms-60)/218)*(1-ease((open-.52)/.48)))
        for(let i=0;i<2;i++){
            const side=i===0?1:-1
            this.washes[i].scale=.61+.4*ease(ms/475)+.11*ease(ms/duration)
            this.letters[i].scale=.96+.065*ease(ms/contact)
            this.letters[i].opacity=this.writing.length?(stroke>0?255:0):Math.round(ease(stroke)*255)
            const mask=this.writing[i]
            if(mask)mask.alphaThreshold=1-stroke
            this.halves[i].setPosition(side*(17*split+83*open**3),side*(27*split+302*open**3))
        }
        this.slash(strike)
    }

    private slash(ms:number){
        const g=this.blade,pen=this.pen
        const tip=clamp(.5+ms/sweep)
        g.node.active=tip>0&&ms<410
        if(!g.node.active)return
        g.clear()
        pen.bind(g,0,0,1,1,1-ease((ms-160)/250))
        const front=-680+1360*tip
        const tail=-680+1360*ease((ms-5)/240)
        // The cutting edge and the dry hairs travel as a single straight
        // stroke. The tip outruns the widening gap between the two sheets.
        if(tail<front){
            const w=(1-ease((ms-22)/206))*Math.min(1,tip*3)
            pen.stroke(tail,0,(front+tail)/2,0,front,0,48*w,0x030303)
            for(let i=0;i<12;i++){
                const y=(i%2?1:-1)*(8+i*1.55)*w
                if(front-tail>19*i)pen.line(tail+i*7,y,front-i*12,y*.13,1+i%3,0x050505,.8)
            }
            pen.line(tail,0,front,0,13*w,0xffffff,.25)
            pen.line(tail,0,front,0,5*w,0xffffff)
        }
        for(let i=0;i<94;i++){
            const x=i*137%673-336,t=clamp((ms-x*sweep/1360)/410)
            if(!t||t===1)continue
            const a=1-(1-t)**3,side=i%2?1:-1
            const y=side*a*(12+i*71%167)-48*t*t
            const px=x+a*(i*37%136-26),r=(1+i%7)*(1-t),ink=i%7?0x020202:0xffffff
            pen.dot(px,y,r,ink,.94)
            pen.line(px-r,y,px+6*r,y+side*4*r,r,ink,.8)
        }
    }

    dispose(){
        if(cc.isValid(this.root,true)){
            this.root.active=false
            this.root.destroy()
        }
    }
}
