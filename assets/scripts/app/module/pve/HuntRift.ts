import HuntHalo from "./HuntHalo"
import {UI_ZORDER} from "../../../framework/utils/Enumer"
import HuntBlade from "./HuntBlade"
import {box} from "./BrushUi"
import type HuntFighter from "./HuntFighter"

type BladeTarget={foot:cc.Vec2,node:{x:number,y:number},height:number,miss?:boolean}

const white=0xfffbe7,gold=0xffb045,red=0xf32112,rose=0xff3770,plum=0x93135c
const unit=(n:number)=>Math.max(0,Math.min(1,n))
const smooth=(n:number)=>{const t=unit(n);return t*t*(3-2*t)}
const ink=(rgb:number,a:number)=>cc.color(rgb>>16,(rgb>>8)&255,rgb&255,Math.round(255*unit(a)))

// A tapered wash. Width is measured perpendicular to the chord, so even
// nearly-vertical tongues of flame retain the same brush weight.
export function brush(g:cc.Graphics,x:number,y:number,u:number,v:number,dx:number,dy:number,w:number,rgb:number,a:number){
    if(a<.003||w<.12)return
    const t=w/Math.max(1,Math.hypot(u-x,v-y)),nx=(y-v)*t,ny=(u-x)*t
    const cx=(x+u)*.5+dx,cy=(y+v)*.5+dy
    g.fillColor=ink(rgb,a)
    g.moveTo(x,y)
    g.quadraticCurveTo(cx+nx,cy+ny,u,v)
    g.quadraticCurveTo(cx-nx,cy-ny,x,y)
    g.close();g.fill()
}

// One small falloff texture for every pool of light, including the ink
// shadow separating the two figures. Avoid concentric bands on black.
export function falloff(){
    const n=96,data=new Uint8Array(n*n*4).fill(255)
    for(let i=0;i<n*n;i++){
        const x=2*(i%n)/(n-1)-1,y=2*Math.floor(i/n)/(n-1)-1
        data[4*i+3]=Math.round(255*unit(1-x*x-y*y)**3)
    }
    const texture=new cc.Texture2D()
    texture.initWithData(data,cc.Texture2D.PixelFormat.RGBA8888,n,n)
    return new cc.SpriteFrame(texture)
}

// Shen's staged ultimate. Only the two actors and the committed beats drive
// this painting. The illustration, hit stops and a paused replay freeze it.
export default class HuntRift {
    readonly root:cc.Node
    readonly halo:HuntHalo
    readonly blade:HuntBlade
    private readonly soft=falloff()
    private readonly lights:cc.Sprite[]=[]
    readonly flare:cc.Node
    private count=0
    private disposed=false

    constructor(private board:cc.Node){
        this.root=box(board,"swordSpirit",0,0,1,1)
        this.root.zIndex=UI_ZORDER.hitDownZoder
        this.halo=new HuntHalo(this.root)
        this.root.active=false
        this.blade=new HuntBlade(box(this.root,"swordswoman",0,0,1,1),this.soft)
        this.flare=box(board,"swordFlash",0,0,1,1)
        this.flare.zIndex=UI_ZORDER.hitUpZoder+3
        this.flare.active=false
        this.detail=box(this.flare,"edgeCloseup",0,0,1,1)
        const backing=this.detail.addComponent(cc.Graphics)
        backing.fillColor=cc.Color.BLACK
        backing.rect(-4096,-2048,8192,4096);backing.fill()
        this.tip=box(this.detail,"edge",0,0,1,1).addComponent(cc.Sprite)
        this.tip.sizeMode=cc.Sprite.SizeMode.CUSTOM
        this.detail.active=false
        this.loadArt()
    }

    // Register the four paintings on separate planes. Their lifetime is the
    // replay's, even when two different events share the same set of cuts.
    private readonly plates:cc.Sprite[]=[]
    private readonly detail:cc.Node
    private readonly tip:cc.Sprite
    private readonly frames:cc.SpriteFrame[]=[]

    private loadArt(){
        cc.resources.load<cc.Texture2D>("inkPortrait/shenTide",cc.Texture2D,(err,tex)=>{
            if(err||!tex||this.disposed||!cc.isValid(this.root,true))return
            tex.addRef()
            // Trim stray sparks on the seams of the hand-painted atlas.
            for(const [x,y,w,h] of [[0,0,620,608],[637,0,617,627],[0,635,623,612],[636,636,618,618]]){
                this.frames.push(new cc.SpriteFrame(tex,cc.rect(x,y,w,h)))
            }
        })
        cc.resources.load<cc.Texture2D>("inkPortrait/shenSpirit",cc.Texture2D,(err,tex)=>{
            if(err||!tex||this.disposed||!cc.isValid(this.root,true))return
            tex.addRef()
            this.tip.spriteFrame=new cc.SpriteFrame(tex,cc.rect(1024,155,512,355))
            this.tip.node.setAnchorPoint(499/512,1-64/355)
        })
    }

    private plate(id:number,x:number,y:number,w:number,h:number,opacity:number,angle=0){
        if(!this.frames[id]||opacity<.012)return
        let sprite=this.plates[id]
        if(!sprite){
            const n=box(id===3?this.flare:this.root,["moon","crescent","tide","spark"][id],0,0,1,1)
            n.zIndex=id===0?-2:1
            sprite=this.plates[id]=n.addComponent(cc.Sprite)
            sprite.sizeMode=cc.Sprite.SizeMode.CUSTOM
            sprite.spriteFrame=this.frames[id]
            if(id===0)n.setAnchorPoint(.5,.42)
            if(id===2)n.setAnchorPoint(.5,.064)
        }
        const n=sprite.node
        n.active=true
        n.setPosition(x,y)
        n.setContentSize(w,h)
        n.angle=angle
        n.opacity=Math.round(255*unit(opacity))
    }

    // Match cut from the drawn edge in the portrait to its tip. The
    // tip itself is the pivot; sparks are emitted only after it touches.
    private scrape(g:cc.Graphics,left:number,y:number,w:number,h:number,t:number){
        this.detail.active=true
        const k=1-(1-unit(t/.51))**2
        const x=left+w*(.03+.40*k+.13*t),floor=y+h*.012
        const v=floor+h*(.32*(1-k)+.004*Math.sin(t*38))
        const tip=this.tip.node
        tip.setPosition(x,v)
        tip.setContentSize(h*2.66,h*2.66*355/512)
        tip.angle=-151+51*k+14*t
        if(k<.75)return
        const burn=unit((k-.75)*4),size=(1.22-t*.76)*burn
        for(let i=0;i<5;i++){
            const r=h*[.29,.15,.066,.032,.008][i]*size
            const c=[red,rose,gold,white,white][i]
            brush(g,x-w*.65,floor+h*(.32-.27*t),x+h*.02,floor,0,-h*(.32-.27*t),r,c,[.32,.7,.86,1,1][i])
            brush(g,x-h*.59,v,x+h*.38,v,0,0,r*.55,c,.72*burn)
        }
        for(let i=0;i<31;i++){
            const u=(t*(2.1+i%4)+i*.618)%1,r=Math.sin(i*71)
            const dx=h*(i%4?-.65+.42*r:.23+.16*r),dy=h*(.23+.22*Math.cos(i*33))
            const b=x+dx*u,c=v+(dy-h*u*.21)*u
            brush(g,b,c,b+dx*.28,c+(dy-h*u*.42)*.28,0,0,h*(.007+.005*r),i%3?white:gold,burn*(1-u))
        }
        this.plate(3,x,v,h*.55*size,h*.42*size,.86*burn,-18)
    }

    private glow(x:number,y:number,rx:number,ry:number,rgb:number,a:number,front=false){
        if(rx<1||ry<1||a<.01)return
        let light=this.lights[this.count++]
        const parent=front?this.flare:this.root
        if(!light){
            light=box(parent,"wash",0,0,1,1).addComponent(cc.Sprite)
            light.sizeMode=cc.Sprite.SizeMode.CUSTOM
            light.spriteFrame=this.soft
            this.lights.push(light)
        }
        const n=light.node
        if(n.parent!==parent)n.parent=parent
        n.active=true
        n.setPosition(x,y)
        n.setContentSize(2*rx,2*ry)
        n.color=ink(rgb,1)
        n.opacity=Math.round(255*unit(a))
    }

    hide(){
        this.halo.hide()
        this.root.active=this.flare.active=false
    }

    paint(g:cc.Graphics,front:cc.Graphics,actor:Pick<HuntFighter,"action"|"beats">,
          target:BladeTarget,now:number,fade:number,portraitLeft=0,view?:{height:number,width:number}){
        const alpha=fade*fade
        if(alpha<=.005)return this.hide()
        this.root.active=this.flare.active=true
        this.root.opacity=this.flare.opacity=Math.round(alpha*255)
        this.count=0
        this.detail.active=false
        for(const sprite of this.plates)if(sprite)sprite.node.active=false
        const h=view?.height||cc.winSize.height/this.board.scaleY,w=view?.width||cc.winSize.width/this.board.scaleX
        const pose=this.blade.sample(actor,target,now,h,w)
        // The portrait opens onto the sword tip 82 ms before its clock runs out.
        this.effects(g,front,pose,target,h,w,now-actor.beats[0].at-portraitLeft,alpha)
        for(let i=this.count;i<this.lights.length;i++)this.lights[i].node.active=false
    }

    private effects(g:cc.Graphics,front:cc.Graphics,p:HuntBlade["pose"],target:BladeTarget,h:number,w:number,age:number,alpha:number){
        const x=target.foot.x,y=target.foot.y,left=x-w*.765
        if(this.blade.ready){
            if(age< -215&&this.tip.spriteFrame){
                this.halo.hide()
                this.scrape(front,left,y,w,h,unit((age+512)/297))
                return
            }
            const heat=smooth((age+215)/112)*(1-smooth((age+25)/192))
            const d=Math.min(h,w*.54)*(.632+heat*.075)
            this.plate(0,p.cx,p.cy+h*.012,d,d,.76+.22*heat)
            this.halo.paint(10001,p.cx,p.cy+h*.012,d*.39,age)
            // Light leaves the stationary sword and joins the rising cut.
            if(age<100)this.sweep(g,p,left,y,w,h,age,alpha)
            const bounce=this.blade.reflected.node
            bounce.active=true
            bounce.opacity=138+Math.round(heat*72)
            for(let i=0;i<18;i++){
                const f=(i*.618+age/860+2)%1,k=Math.sin(i*203.1)
                const u=p.cx+h*(.27+.07*f)*k,v=p.cy+h*(.68*f-.33)
                brush(g,u,v,u+h*.023*k,v+h*.042,h*.003,0,h*.005,i%2?gold:rose,alpha*Math.sin(Math.PI*f)*.89)
            }
        }
        if(age<0)return
        const {index,age:dt}=p
        const pulse=1-smooth(dt/74)
        const rise=.33+.67*smooth(age/37)
        this.glow(x,y,h*.81,h*.15,red,.62+.38*pulse)
        for(let i=0;i<4;i++){
            brush(g,x-w*.6,y,x+w*.32,y,0,0,h*[.051,.018,.007,.002][i],
                [red,rose,gold,white][i],alpha*[.25,.52,.97,1][i])
        }
        this.curtain(g,x,y,Math.min(h,w*.52),age,rise,pulse,alpha,index)
        if(pulse>0&&!target.miss)this.flash(front,target,h,index,pulse,alpha)
        if(index===3&&dt<153)this.reap(front,x-w*.265,y,w,h,dt/153,alpha)
        this.shale(front,x,y,h,age,alpha*rise)
    }

    private sweep(g:cc.Graphics,p:HuntBlade["pose"],left:number,y:number,w:number,h:number,age:number,a:number){
        const t=p.release,fade=1-smooth(age/100)
        if(p.cel<3){
            // A short fan lights the blade before spilling from its tip.
            const k=p.cel===0?.07+t*.33:p.cel===1?.36:.26
            const dx=p.tipX-p.x,dy=p.tipY-p.y
            for(let i=0;i<4;i++){
                const r=k*[.66,.42,.24,.081][i]
                const reach=p.cel===0?1:1.25-.04*i
                const x=p.x+dx*reach,v=p.y+dy*reach
                g.fillColor=ink([rose,gold,0xffe687,white][i],a*[.35,.8,.96,1][i])
                g.moveTo(p.x,p.y)
                g.quadraticCurveTo(x-.32*dx-dy*r,v-.32*dy+dx*r,x,v)
                g.quadraticCurveTo(x-.04*dx+dy*r,v-.04*dy-dx*r,p.x,p.y)
                g.close();g.fill()
            }
            this.glow(p.tipX,p.tipY,h*.19,h*.18,gold,.34+t)
        }
        if(t<.25)return
        // Continuous brush tip on an elliptical path, starting low on the
        // left. The trailing edge catches up after the hand has stopped.
        const cx=left+.25*w,cy=y+h*.397
        const end=Math.min(2.08,-1.12+5.54*(t-.25))
        const tail=-2.46+3.48*smooth((t-.56)/.52)+1.1*smooth(age/92)
        const u=cx+w*.377*Math.cos(end),v=cy+h*.418*Math.sin(end)
        const k=unit((t-.12)*4)
        if(p.cel<3){
            // Bridge the departing light to the leading edge of the arc.
            const bend=p.cel===1?-h*.076:h*.13
            for(let i=0;i<3;i++)brush(g,p.tipX,p.tipY,u,v,h*.08,bend,h*[.116,.048,.019][i],
                [rose,gold,white][i],a*[.32,.62,.96][i])
            this.plate(3,u,v,h*.45,h*.42,.94,end*57)
        }
        this.glow(u,v,h*.36,h*.29,rose,fade*.88)
        this.glow(u,v,h*.25,h*.18,white,fade)
        // This cel has the only dry-brush crest. Its lower end clears
        // the floor as the rolling front continues onto the enemy.
        const lift=smooth((t-.44)/.56)
        if(t>.45)this.plate(1,left+w*(.284+.162*lift),y+h*(.278+.233*lift),w*.67,h*(.92+.19*lift),
            fade*smooth((t-.45)/.14),-22+26*lift)
        for(let j=0;j<7;j++){
            const size=h*[.132,.098,.061,.034,.009,.004,.003][j]*k
            const radius=h*[0,0,.008,0,.077,-.09,.11][j]
            g.fillColor=ink([red,rose,0xffaf65,white,white,gold,rose][j],a*fade*[.29,.48,.19,.85,.71,.78,.89][j]*(1-lift*.54))
            for(let i=0;i<=48;i++){
                const f=1-Math.abs(1-i/24),r=radius+size*(i>24?-1:1)*Math.sin(Math.PI*f)*(.34+f+.09*Math.sin(j*4+i))
                const theta=tail+(end-tail)*f
                const b=cx+(.377*w+r)*Math.cos(theta),c=cy+(.418*h+r)*Math.sin(theta)
                if(i===0)g.moveTo(b,c)
                else g.lineTo(b,c)
            }
            g.close();g.fill()
        }
        // White-hot scraping point travels along the ground before the
        // first committed impact. No flare is stamped on the victim yet.
        const floor=1-smooth(age/83),x=left+w*(.16+.46*smooth((t-.24)/.76))
        this.glow(x,y,h*.72,h*.136,rose,floor)
        this.glow(x,y,h*.48,h*.052,white,floor)
        for(let i=0;i<16;i++){
            const s=Math.sin(i*45.7),r=Math.cos(i*11)
            brush(g,x-h*.45,y+h*(.052+.077*s),x+h*(.16+.15*r),y+h*.01,0,-h*.108*s,
                h*(.025+.022*r),i%3?white:rose,floor*a*.79)
        }
    }

    private curtain(g:cc.Graphics,x:number,y:number,h:number,age:number,rise:number,pulse:number,a:number,index:number){
        const crest=1-smooth(age/158)
        const intensity=.32+.52*crest+.16*pulse
        const height=h*rise*(.42+.64*crest+.12*pulse)
        this.glow(x,y+height*.34,h*.85,height*.93,plum,intensity*1.7)
        this.glow(x,y+height*.32,h*.63,height*.84,rose,intensity)
        this.plate(2,x,y,h*(.93+age*.00058),height,intensity)
        this.glow(x,y+height*.14,h*.61,height*.39,white,intensity*.91)
        // Point-first blades fall through the updraft. Vary their phases
        // continuously, with one strong burst, instead of restarting it.
        for(let i=0;i<23;i++){
            const f=(i*.618+age/(153+13*(i%5)))%1,k=Math.sin(i*203.1)
            const b=x+h*(.48*k+.18*(1-f)),c=y+h*(1-f)
            const len=h*(.09+.12*(1+k))
            const opacity=a*Math.sin(Math.PI*f)*(.29+.47*smooth(age/89))
            brush(g,b,c,b+len*.18,c+len,0,0,len*.046,i%2?rose:red,opacity)
            brush(g,b,c,b+len*.18,c+len,0,0,len*.008,white,opacity)
            if(i%3)continue
            const px=b+len*.144,py=c+len*.80
            brush(g,px-len*.08,py+len*.014,px+len*.08,py-len*.014,0,0,len*.009,gold,opacity)
        }
        if(index===1)this.glow(x,y+h*.18,h*.77,h*.66,white,pulse*.76,true)
    }

    private flash(g:cc.Graphics,target:BladeTarget,h:number,i:number,pulse:number,a:number){
        const x=target.node.x,y=target.node.y+target.height*[.1,.035,-.04,-.21][i]
        const hot=pulse*pulse,angle=[.12,-.97,.99,-.16][i]
        const r=h*(i===3?.4:i?.21:.29)*(1.42-.42*hot)
        this.plate(3,x,y,1.77*r,1.56*r,pulse,angle*57)
        this.glow(x,y,r,r*.79,rose,hot*.87,true)
        this.glow(x,y,r*.53,r*.49,white,hot,true)
        for(let j=0;j<9;j++){
            const k=Math.sin(j*71.1),theta=angle+k*.29
            const dx=r*Math.cos(theta),dy=r*Math.sin(theta)
            const length=.8+.48*k
            brush(g,x-dx*length,y-dy*length,x+dx*(1.42-length),y+dy*(1.42-length),
                0,0,h*hot*(j%2?.033:.006),j%2?0xff95c3:white,hot*a*(j%2?.39:.96))
        }
    }

    // Only a committed fourth stroke throws the seal-red wash to the
    // borders. A single lethal thrust never borrows the finale.
    private reap(g:cc.Graphics,cx:number,y:number,w:number,h:number,t:number,a:number){
        const fade=1-smooth(t)
        for(const side of [-1,1]){
            this.glow(cx,y+h*(.21+side*.57),w*1.1,h*.33,red,.83*fade,true)
            this.glow(cx+w*side*.56,y+h*.21,w*.2,h*1.2,red,.7*fade,true)
        }
        for(let i=0;i<16;i++){
            const k=Math.sin(i*41),s=h*(.11+.056*k)
            const x=cx+w*(.07+t*.57+.18*k),v=y+s-h*t*.29
            brush(g,x-w*.31,v-s*.57,x+w*.29,v+s*.49,0,-h*.08,h*(i%3?.003:.022),
                i%2?white:rose,a*fade*(i%3?.85:.31))
        }
    }

    private shale(g:cc.Graphics,x:number,y:number,h:number,age:number,a:number){
        // Chipped ink fragments are ballistic. Near chips grow as they
        // pass the lens, while the distant spray stays behind the cut.
        for(let i=0;i<31;i++){
            const r=Math.sin(27.4*i),k=Math.cos(63.48*i),side=i%2?1:-1
            const u=unit((age+68-48*k)/(423+74*r))
            if(!u||u===1)continue
            const dx=side*h*(.09+.087*r+(.32+.27*k)*u)
            const dy=h*u*(1.52+.86*r-1.35*u)
            const b=x+dx,c=y+dy,angle=side*(i+u*4.7)
            const scale=h*(i%4?.008:.036)*(1+.64*r)*(.53+u)
            const p=Math.cos(angle)*scale,q=Math.sin(angle)*scale
            const opacity=a*Math.sin(u*Math.PI)
            if(i%3===1){
                brush(g,b,c,b-dx*.16,c-h*.052,0,0,scale*.55,gold,opacity)
                continue
            }
            g.fillColor=ink(0x190b18,opacity)
            g.moveTo(b-p,c-q);g.lineTo(b+q*.41,c-p*.41);g.lineTo(b+p*1.52,c+q*1.52)
            g.lineTo(b+p*.16-q*.65,c+q*.16+p*.65);g.close();g.fill()
            brush(g,b-p,c-q,b+p*.16-q*.65,c+q*.16+p*.65,0,0,scale*.24,rose,opacity)
        }
    }

    dispose(){
        if(this.disposed)return
        this.disposed=true
        this.halo.dispose()
        for(const light of this.lights)if(cc.isValid(light.node,true))light.spriteFrame=null
        for(const sprite of this.plates)if(sprite&&cc.isValid(sprite.node,true))sprite.spriteFrame=null
        if(this.frames.length){
            const tex=this.frames[0].getTexture()
            for(const frame of this.frames)frame.destroy()
            tex.decRef()
        }
        const tip=this.tip.spriteFrame
        if(tip){
            const tex=tip.getTexture()
            if(cc.isValid(this.tip.node,true))this.tip.spriteFrame=null
            tip.destroy()
            tex.decRef()
        }
        if(cc.isValid(this.flare,true))this.flare.destroy()
        this.blade.dispose()
        const mask=this.soft.getTexture()
        this.soft.destroy()
        mask.destroy()
        if(cc.isValid(this.root,true))this.root.destroy()
    }
}
