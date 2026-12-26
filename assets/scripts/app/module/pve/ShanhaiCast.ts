import {box} from "./BrushUi"
import {clamp,InkScene} from "./HuntInk"
import {cels} from "./ShanhaiCels"
import {moves,path,sample} from "./ShanhaiMoves"

// The body and the spell occupy separate depths but always use one sheet,
// one facing and one report clock. No interpolation between painted poses.
export default class ShanhaiCast {
    private readonly actor:cc.Sprite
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

    private show(id:number,page:cc.Texture2D,sp:cc.Sprite,i:number,dir:number,k:number,x:number,y:number){
        let frames=this.bank.get(page)
        if(!frames)this.bank.set(page,frames=[])
        const [a,b,w,h]=cels[id][i]
        if(!frames[i])frames[i]=new cc.SpriteFrame(page,cc.rect(a,b,w,h))
        if(sp.spriteFrame!==frames[i])sp.spriteFrame=frames[i]
        const n=sp.node
        n.setContentSize(w*k,h*k)
        n.setScale(-dir,1)
        n.setPosition(x,y)
        n.active=true
    }

    draw(s:InkScene,page:cc.Texture2D,dir:number,opacity:number,home:cc.Vec2,target:cc.Vec2,h:number){
        const {id}=s,{pose,spell,beat,fade}=sample(s)
        const {step,reach,lift,dx,trail,curve,width,base,offset,anchor,behind,vertical}=path(s,beat)
        this.frame=pose
        this.spell=spell
        this.ground=home.y+(target.y-home.y)*step
        // Preserve the painted proportions even in the longest leap.
        const pageScale=h/cels[id][0][3]
        const limit=Math.max(Math.abs(home.x),628-cels[id][pose][2]*pageScale*.5)
        const xBody=home.x+(target.x-home.x-dir*h*reach)*step+dir*h*dx
        this.x=Math.max(-limit,Math.min(limit,xBody))
        const top=Math.max(0,229-this.ground-h)
        this.show(id,page,this.actor,pose,dir,pageScale,this.x,this.ground+Math.min(top,h*lift))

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
        fx.opacity=Math.round(255*opacity*fade*(behind?1:.82))
        this.show(id,page,this.effect,8+spell,dir,h*width/370,x,y)
    }

    // Catch a rising blow high, double over a pull and sink after a slam.
    reaction(s:InkScene,dead:boolean){
        if(s.index<0)return 0
        if(dead&&s.dt>80)return 3
        if(s.end>176)return 0
        if(s.end>107)return 3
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
        for(const sp of [this.actor,this.effect])if(cc.isValid(sp,true))sp.spriteFrame=null
        this.bank.forEach(frames=>frames.forEach(f=>f.destroy()))
        this.bank.clear()
    }
}
