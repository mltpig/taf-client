import {box} from "./BrushUi"
import {InkScene,ease,clamp} from "./HuntInk"
import {fieldSheet} from "./HuntPaper"
import {fields,exposure} from "./HuntSheets"
import {pixelFrame,sheet} from "../../model/PixelClips"
import {Clip,clips} from "../../model/SmithFrames"

const grid=[0,314,627,941,1254]
const cuts:Clip[]=["sickle","sickle2","sickle3","sickle4","sickle5"]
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
    private count=0
    x=0;y=0;frame=-1
    constructor(private board:cc.Node,private z:number,private duel=false){
        this.back=this.layer("fieldBehind",z-2)
        this.front=this.layer("fieldStrike",z+1)
        this.spirit=this.layer("vow",z-3)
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

    draw(s:InkScene,total:number,dir:number,opacity:number,hand:Point,target:Point,unit:number){
        const {id,age,end}=s,design=fields[id],page=fieldSheet(id)
        const i=this.frame=exposure(s,total,design)
        this.spirit.node.active=this.front.node.active=this.back.node.active=false
        this.count=0
        // Keep the spell at the last delivered blow on a knockout. There
        // is no second wind-up or last-hit flourish if a chain was cut.
        const full=s.hits.length>=total
        const alpha=opacity*(1-ease((end-(full?162:35))/(full?75:92)))
        let t=1,arc=0
        if(design.flight){
            t=clamp(1+age/design.flight[0])
            arc=4*t*(1-t)*design.flight[1]*unit/160
        }
        this.x=target.x+(hand.x-target.x)*(1-t)
        this.y=target.y+(hand.y-target.y-unit*.46)*(1-t)+arc
        if(page&&alpha>0){
            const scale=unit*design.size
            const x=this.x,y=this.y
            // The guardian's hands close over the home seat while the
            // eight winds converge at the enemy. They have different keys.
            if(id===10002){
                const gesture=age< -315?0:age< -242?1:age< -150?2:age< -32?3:
                    s.index<2?4:s.index<3||end<38?5:end<121?6:7
                this.place(this.spirit,page,gesture,dir,hand.x-dir*unit*.16,hand.y-unit*.48,
                    unit*2.16,alpha*.84,.5,.1)
            }
            if(i>=0){
                let ax=.5,ay=.5,dy=.47,angle=0
                const size=scale*(.65+.35*t)
                let a=alpha
                const ground=design.back
                switch(id){
                    case 10002:if(i>=5){ay=.22;dy=.02}break
                    case 10003:case 10017:ax=.77;break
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
                // Wide cuts and the lute's crossing waves share the same
                // space as a smaller PvP defender. Leave the recoil readable.
                if(this.duel&&age>=0&&(id===10004||id===10007||id===10023||id===10027||id===10030))a*=.72
                this.place(ground?this.back:this.front,page,design.offset+i,dir,x,y+unit*dy,size,a,ax,ay,angle)
            }
            const atlas=sheet()
            if(atlas)this.accentsAt(atlas,s,hand,target,dir,unit,alpha)
        }
        for(let j=this.count;j<this.accents.length;j++)this.accents[j].node.active=false
    }

    // Use the tower game's own painted arrows, frost, falling blades and
    // small flares. A flurry borrows the actual hit times, never a timer.
    private accentsAt(atlas:cc.Texture2D,s:InkScene,hand:Point,to:Point,dir:number,u:number,alpha:number){
        const {id,age}=s
        const mark=(key:Clip,p:number,x:number,y:number,w:number,angle=0,a=1,h=w*clips[key].h/clips[key].w)=>{
            const frame=pixelFrame(atlas,key,p)
            if(!frame)return
            const sp=this.accents[this.count]||(this.accents[this.count]=this.layer("towerAccent",this.z+2))
            this.count++
            if(sp.trim)sp.trim=false
            if(sp.spriteFrame!==frame)sp.spriteFrame=frame
            const n=sp.node
            n.setContentSize(w,h)
            n.setPosition(x,y)
            n.setScale(dir,1)
            n.angle=angle*dir
            const cover=this.duel&&(key==="barrage"||key==="delayCut"||cuts.indexOf(key)>=0)?.66:1
            n.opacity=Math.round(255*a*alpha*cover)
            n.active=true
        }
        const x=to.x,y=to.y+u*.47
        const dx=x-hand.x,dy=y-hand.y
        if(id===10021&&age>=-139&&s.end<73){
            // Lay silk along the actual diagonal between the mirror and
            // the moving knot. The last threads draw back into the hand.
            const reach=clamp(1+age/139)*(1-ease(s.end/73))
            const angle=Math.atan2(dy,dx*dir)*180/Math.PI
            for(const side of [-1,0,1]){
                const split=side*u*(.045+.125*(1-clamp(s.dt/105)))
                mark("laserCore",.25+.45*clamp(s.dt/100),hand.x+dx*.5*reach,
                    hand.y+(dy*.5+split)*reach,Math.hypot(dx,dy)*reach,angle+side*2,.84,u*.17)
            }
        }
        if(id===10025&&age>=-130){
            // Flowers rise behind the feet first. Petals at three depths
            // cross in front of the feet, leaving the face unobscured.
            const open=clamp((age+130)/252),close=clamp(s.end/189)
            const p=.38*open+.31*clamp(age/290)+.3*close
            mark("higan",p,x-dir*u*.61,to.y+u*.22,u*1.32,0,open*.92)
            mark("higan",p-.09,x+dir*u*.56,to.y+u*.18,u*1.18,0,open*.95)
            mark("higan",p-.16,x,to.y,u*(this.duel?.76:.98),0,open*(this.duel?.7:1))
        }
        for(let j=0;j<s.hits.length;j++){
            const dt=age-s.hits[j]
            if(dt< -210||dt>165)continue
            const side=j%2?1:-1
            if(id===10003||id===10017){
                const bow=id===10017,travel=bow?196:156
                if(dt<0&&dt>=-travel){
                    const q=1+dt/travel
                    const bend=(bow?.71:.47)*u*side*(1-j%3*.24)
                    const angle=Math.atan2(dy+bend*4*(1-2*q),dir*dx)*180/Math.PI
                    mark(bow?"fletch":"needleJet",q,hand.x+dx*q,hand.y+dy*q+4*bend*q*(1-q),
                        u*(bow?.68:.43),angle)
                }else if(dt>=0&&dt<87)mark(bow?"strike_amber":"strike_blue",dt/87,x,y,u*.45,side*29)
            }else if(id===10019||id===10010){
                const sword=id===10019,fall=sword?102:148
                if(dt< -fall||dt>52)continue
                const q=clamp(-dt/fall),off=((j*7)%11-5)*.072*u
                mark(sword?"smite":"hail",(dt+fall)/(fall+52),x+dir*off,y+u*(1.21*q-.22),
                    u*(sword?.29:.57),sword?0:side*14,1-clamp(dt/52))
            }else if(dt<0){
                // A separate moving stroke accompanies each sweep. The
                // large silhouette at the target does not restart on hit.
                const q=1+dt/185
                if(q<=0)continue
                const px=hand.x+dx*q,py=hand.y+dy*q
                const arc=4*q*(1-q)*u
                const a=clamp(q*5)*clamp((1-q)*5)
                if(id===10004)mark("roar",.23+.48*q,px,py+side*arc*.19,u*1.03,0,a*.79)
                if(id===10006)mark("fire",.2+.5*q,px,py+arc*(j===1?-.34:.62),u*.75,0,a*.86)
                if(id===10007)mark(cuts[j%5],.27+.39*q,px,py+side*arc*.12,u,side*12,a)
                if(id===10024)mark("rift",.35+.36*q,px,py-arc*.46,u*.71,side*53,a*.73)
                if(id===10025&&j%2===0)mark("pistil",q,px,py+arc*.51,u*.56,0,a)
                if(id===10027&&j%2===1)mark("delayCut",.26+.35*q,px,py+arc*.21*side,u*.72,-19,a)
                if(id===10030)mark("cross",.18+.47*q,px,py,u*.96,48*q,a)
            }else{
                const p=dt/165
                if(id===10025)mark("pistil",p,x+dir*side*u*(.28+j*.08),to.y+u*(.21+j%3*.11),u*.68)
                if(id===10007)mark(cuts[j%5],p,x,y,u*1.45,0,.86)
                if(id===10027)mark("delayCut",p,x+dir*side*u*.29,y+u*(j%3-1)*.26,u*1.12,side*11,.83)
                if(id===10021)mark("flare",p,x,y,u*.68,0)
                if(id===10023)mark("barrage",p,x,y,u*1.73)
                if(id===10011)mark("claw",p,x,y,u*1.12)
            }
        }
    }

    hide(){
        this.spirit.node.active=this.front.node.active=this.back.node.active=false
        for(const sp of this.accents)sp.node.active=false
        this.frame=-1
    }
    dispose(){
        for(const sp of [this.front,this.back,this.spirit,...this.accents]){
            if(cc.isValid(sp,true))sp.spriteFrame=null
            if(cc.isValid(sp.node,true))sp.node.destroy()
        }
        this.frames.forEach(row=>row.forEach(frame=>frame.destroy()))
        this.frames.clear()
        this.accents.length=0
    }
}
