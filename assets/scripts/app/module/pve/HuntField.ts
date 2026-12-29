import {box} from "./BrushUi"
import {InkScene,ease,clamp} from "./HuntInk"
import {fieldSheet} from "./HuntPaper"
import HuntCastFx,{releasePoint} from "./HuntCastFx"
import {skillFx} from "./SkillFx"
import {fields,exposure,strips} from "./HuntSheets"
import {pixelFrame,sheet} from "../../model/PixelClips"
import {clips} from "../../model/SmithFrames"

const grid=[0,314,627,941,1254]

type Point={x:number,y:number}

// A tower-style cast leaves its footprint on the board. The launcher and
// guard keep their own drawings. The footprint, flight and small accents
// are sampled from one clock, including during replays and skipped frames.
export default class HuntField {
    readonly back:cc.Sprite
    readonly front:cc.Sprite
    readonly spirit:cc.Sprite
    private readonly frames=new Map<cc.Texture2D,cc.SpriteFrame[]>()
    private readonly accents:cc.Sprite[]=[]
    private readonly strokes:HuntCastFx
    private count=0
    x=0;y=0;frame=-1
    constructor(private board:cc.Node,private z:number,private duel=false){
        this.back=this.layer("fieldBehind",z-2)
        this.front=this.layer("fieldStrike",z+1)
        this.spirit=this.layer("vow",z-3)
        this.strokes=new HuntCastFx(board,z)
    }

    private layer(name:string,depth:number){
        const node=box(this.board,name,0,0,1,1)
        node.zIndex=depth
        node.active=false
        const image=node.addComponent(cc.Sprite)
        image.sizeMode=cc.Sprite.SizeMode.CUSTOM
        return image
    }

    private place(sp:cc.Sprite,page:cc.Texture2D,tile:number,dir:number,x:number,y:number,
                  size:number,alpha:number,ax=.5,ay=.5,angle=0){
        if(alpha<.005)return
        let frames=this.frames.get(page)
        if(!frames)this.frames.set(page,frames=[])
        if(!frames[tile]){
            const col=tile%4,row=Math.floor(tile/4)
            frames[tile]=new cc.SpriteFrame(page,cc.rect(grid[col]+2,grid[row]+2,
                grid[col+1]-grid[col]-4,grid[row+1]-grid[row]-4))
        }
        if(sp.spriteFrame!==frames[tile])sp.spriteFrame=frames[tile]
        const n=sp.node
        n.setPosition(x,y)
        n.setAnchorPoint(ax,ay)
        n.setContentSize(size,size)
        n.setScale(dir,1)
        n.angle=angle
        n.opacity=Math.round(255*alpha)
        n.active=true
    }

    draw(s:InkScene,total:number,dir:number,opacity:number,hand:Point,target:Point,unit:number,home:Point,k:number){
        const {id,age,end}=s,design=fields[id],page=fieldSheet(id)
        const i=this.frame=exposure(s,total,design)
        this.spirit.node.active=this.front.node.active=this.back.node.active=false
        this.count=0
        // Keep the spell at the last delivered blow on a knockout. There
        // is no second wind-up or last-hit flourish if a chain was cut.
        const full=s.hits.length>=total
        const fx=skillFx(id)
        const avoided=s.avoided?1-ease((age+60)/60):1
        const alpha=opacity*avoided*(1-ease((end-(full?162:35))/(full?75:92)))
        let t=1,arc=0,origin=hand
        if(design.flight){
            const span=design.flight[0]
            t=Math.pow(clamp(1+age/span),id>0?fx.flightPower:1)
            if(id>0&&id!==10021)origin=releasePoint(s,total,-span,home,dir,k)
            arc=4*t*(1-t)*design.flight[1]*unit/160
        }
        this.x=target.x+(origin.x-target.x)*(1-t)
        this.y=target.y+(origin.y-target.y-unit*.47)*(1-t)+arc
        if(page&&alpha>0){
            const scale=unit*design.size
            const x=this.x,y=this.y
            // The guardian's hands close over the home seat while the
            // eight winds converge at the enemy. They have different keys.
            if(id===10002){
                const gesture=age< -315?0:age< -242?1:age< -150?2:age< -32?3:
                    s.index<2?4:s.index<3||end<38?5:end<121?6:7
                this.place(this.spirit,page,gesture,dir,home.x+dir*(strips[id].height*k*.32-unit*.16),
                    home.y+strips[id].height*k*.62-unit*.48,
                    unit*2.16,alpha*.84,.5,.1)
            }
            if(i>=0){
                let ax=.5,ay=.5,dy=.47,angle=0
                const pulse=id>0&&age>=0?(1-ease(s.dt/fx.impactMs))*(s.blocked?.38:1):0
                const finish=full&&end>=0
                const size=scale*(.65+.35*t)*(1+pulse*(finish?.065:.026))
                let a=alpha
                const ground=design.back
                switch(id){
                    case 10002:if(i>=5){ay=.22;dy=.02}break
                    case 10003:case 10017:
                        // The fan frames are a cobalt wash under individually
                        // timed silver needles. Keep the defender visible.
                        ax=.77
                        a*=age<0?.34+.27*t:fx.auxAlpha+(finish?.39:.19)*pulse
                        break
                    case 10004:ax=.72;break
                    case 10006:ay=.08;dy=0;break
                    case 10007:if(i>=6){ay=.14;dy=0}break
                    case 10009:dy=.09;break
                    case 10010:ay=.09;dy=0;break
                    case 10011:ay=.16;dy=0;break
                    case 10018:ay=.13;dy=0;break
                    case 10019:ay=.12;dy=0;break
                    case 10021:ax=i===3?.86:.78;break
                    case 10023:angle=dir*4;break
                    case 10024:angle=-dir*(s.age+90)*.31;break
                    case 10025:ay=.16;dy=0;break
                    case 10029:ay=.05;dy=0;break
                    case -1:ay=.14;dy=0;break
                    case -4:ay=.1;dy=0;ax=.63;break
                    case -5:ay=.13;dy=.06;ax=i<5?.8:.51;break
                    case -6:ay=i<4?.43:.19;dy=.04;break
                }
                if(!ground&&s.dt>45&&id!==10029)a*=1-.31*ease((s.dt-45)/86)
                if(s.blocked)a*=1-.35*ease((age+55)/55)
                // Wide cuts and the lute's crossing waves share the same
                // space as a smaller PvP defender. Leave the recoil readable.
                if(this.duel&&age>=0&&(id===10004||id===10007||id===10023||id===10027||id===10030))a*=.72
                this.place(ground?this.back:this.front,page,design.offset+i,dir,x,y+unit*dy,size,a,ax,ay,angle)
            }
        }
        if(id>0&&page&&alpha>.005){
            const atlas=sheet(),scale=unit*.01
            this.strokes.draw(s,total,dir,home,hand,target,k,unit,alpha,fx,(key,t,x,y,width,angle,a,behind,height)=>{
                if(!atlas||a*alpha<.005||width<=0)return
                const frame=pixelFrame(atlas,key,t)
                if(!frame)return
                const sp=this.accents[this.count]||(this.accents[this.count]=this.layer("towerAccent",this.z+2))
                this.count++
                if(sp.trim)sp.trim=false
                if(sp.spriteFrame!==frame)sp.spriteFrame=frame
                const n=sp.node,w=width*scale
                n.zIndex=this.z+(behind?-2:2)
                n.setContentSize(w,height==null?w*clips[key].h/clips[key].w:height*scale)
                n.setPosition(target.x+dir*x*scale,target.y+y*scale)
                n.setScale(dir,1)
                n.angle=dir*angle
                n.opacity=Math.round(255*clamp(a*alpha))
                n.active=true
            })
        }else this.strokes.hide()
        for(let j=this.count;j<this.accents.length;j++)this.accents[j].node.active=false
    }

    hide(){
        this.strokes.hide()
        this.spirit.node.active=this.front.node.active=this.back.node.active=false
        for(const sp of this.accents)sp.node.active=false
        this.frame=-1
    }
    dispose(){
        this.strokes.dispose()
        for(const sp of [this.front,this.back,this.spirit,...this.accents]){
            if(cc.isValid(sp,true))sp.spriteFrame=null
            if(cc.isValid(sp.node,true))sp.node.destroy()
        }
        this.frames.forEach(row=>row.forEach(frame=>frame.destroy()))
        this.frames.clear()
        this.accents.length=0
    }
}
