import {box} from "./BrushUi"
import {clamp,InkScene} from "./HuntInk"
import {beats,cels,strikes} from "./ShanhaiCels"
import {moves,path,sample} from "./ShanhaiMoves"
import {CastJoints} from "./CastJoints"

// The body and the spell occupy separate depths but share one facing and
// one report clock. Extra pairs interrupt the main strip on five long casts.
export default class ShanhaiCast {
    private readonly actor:cc.Sprite
    private readonly joints=new CastJoints()
    private readonly effect:cc.Sprite
    private readonly bank=new Map<cc.Texture2D,cc.SpriteFrame[]>()
    readonly node:cc.Node
    frame=-1
    spell=-1
    x=0
    ground=0

    constructor(root:cc.Node,private depth:number){
        this.node=box(root,"beastAction",0,0,1,1)
        this.node.zIndex=depth
        this.actor=this.node.addComponent(cc.Sprite)
        this.effect=box(root,"beastSpell",0,0,1,1).addComponent(cc.Sprite)
        this.actor.sizeMode=this.effect.sizeMode=cc.Sprite.SizeMode.CUSTOM
        this.node.setAnchorPoint(.5,0)
        this.hide()
    }

    private show(rect:number[],page:cc.Texture2D,sp:cc.Sprite,i:number,dir:number,k:number,x:number,y:number){
        let frames=this.bank.get(page)
        if(!frames)this.bank.set(page,frames=[])
        const [a,b,w,h]=rect
        if(!frames[i])frames[i]=new cc.SpriteFrame(page,cc.rect(a,b,w,h))
        if(sp.spriteFrame!==frames[i])sp.spriteFrame=frames[i]
        const n=sp.node
        n.setContentSize(w*k,h*k)
        n.setScale(-dir,1)
        n.setPosition(x,y)
        n.active=true
    }

    normal(id:number,page:cc.Texture2D,dir:number,origin:cc.Node,target:cc.Vec2,h:number,flight:number,age:number,miss:boolean){
        if(!flight||age>=132||miss&&age>=0)return
        const rect=strikes[id],fx=this.effect.node
        const x=origin.x+dir*h*.38
        fx.setAnchorPoint(.5,.5)
        fx.zIndex=this.depth+1
        fx.opacity=Math.round(255*(1-clamp(age/132)))
        this.show(rect,page,this.effect,id,dir,h*.78/Math.max(rect[2],rect[3]),
            x+(target.x-x)*flight,origin.y+(target.y-origin.y)*flight+h*(.54+.6*flight*(1-flight)))
    }

    draw(s:InkScene,page:cc.Texture2D,dir:number,opacity:number,home:cc.Vec2,target:cc.Vec2,h:number,extra?:cc.Texture2D){
        const {id}=s,{pose,spell,beat,fade}=sample(s)
        const {step,reach,lift,dx,trail,curve,width,base,offset,anchor,behind,vertical}=path(s,beat)
        this.frame=pose
        this.spell=spell
        this.ground=home.y+(target.y-home.y)*step
        // Preserve the painted proportions even in the longest leap.
        const pair=2*(pose-8)
        const rect=pose>=8?beats[pair]:cels[id][pose]
        const pageScale=h/(pose>=8?344:cels[id][0][3])
        const limit=Math.max(Math.abs(home.x),628-rect[2]*pageScale*.5)
        const xBody=home.x+(target.x-home.x-dir*h*reach)*step+dir*h*dx
        this.x=Math.max(-limit,Math.min(limit,xBody))
        const top=Math.max(0,229-this.ground-h)
        this.show(rect,pose>=8?extra:page,this.actor,pose>=8?pair:pose,dir,pageScale,
            this.x,this.ground+Math.min(top,h*lift))
        this.joints.draw(this.actor,s,pose,rect[2]/rect[3])

        const fx=this.effect.node
        fx.active=false
        if(spell<0||fade*opacity<.01)return
        // The crest never restarts on a hit. A travelling wave reaches the
        // exact lane of the hero at the first recorded point of contact.
        const sx=home.x+dir*h*.4,sy=home.y+h*.54
        const x=sx+(target.x-sx)*trail+dir*h*offset
        const y=sy+(target.y-sy+h*(vertical+base))*trail+4*trail*(1-trail)*h*curve
        fx.setAnchorPoint(anchor,clamp(vertical))
        fx.zIndex=this.depth+(behind?-2:1)
        fx.opacity=Math.round(255*opacity*fade*(behind?1:id>=31?.63:.82))
        if(spell>=8){
            const i=2*(spell-8)+1
            this.show(beats[i],extra,this.effect,i,dir,h*width/468,x,y)
        }else this.show(cels[id][8+spell],page,this.effect,8+spell,dir,h*width/370,x,y)
    }

    // Catch a rising blow high, double over a pull and sink after a slam.
    reaction(s:InkScene,dead:boolean,blocked=false){
        if(s.index<0)return 0
        if(dead&&s.dt>80)return 3
        if(s.end>176)return 0
        if(s.end>107)return 3
        if(blocked)return 1
        const [x,y]=moves[s.id].force[s.index]
        if(y<=-12)return s.dt<42?1:3
        if(x<0)return 1
        return y>=12||s.dt>27?2:1
    }
    hide(){
        this.node.active=this.effect.node.active=false
        this.frame=this.spell=-1
    }
    dispose(){
        this.joints.clear(this.actor)
        for(const sp of [this.actor,this.effect])if(cc.isValid(sp,true))sp.spriteFrame=null
        this.bank.forEach(frames=>frames.forEach(f=>f.destroy()))
        this.bank.clear()
    }
}
