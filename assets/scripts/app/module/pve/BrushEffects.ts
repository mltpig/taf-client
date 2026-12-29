import PlayerManager from '../../manager/PlayerManager'
import {UI_ZORDER} from '../../../framework/utils/Enumer'
import {clipColors,shades,Clip,clips,registration} from '../../model/SmithFrames'
import {sheet,showPixel} from '../../model/PixelClips'

type Mark={kind:string,priority:number,age:number,life:number,x:number,y:number,
    dx:number,dy:number,r:number,length:number,angle:number}
const recipes:{[id:string]:Clip}={
    wall:'rain', prison:'rift', summon:'scroll', river:'snow', seal:'altar',
    echo:'contact_blue', cross:'shine', shatter:'contact_frost',
    storm:'storm', wildfire:'fire', venom:'venom', chord:'contact_blue', boss:'altar'
}
const fields=['wall','prison','summon','river','seal']
const directions=[0,1,2,3].map(i=>i*Math.PI*.5)

// Only the boss telegraph and the edges of a wall or river need a ground guide.
export default class BrushEffects{
    private pool:cc.Sprite[]=[]
    private next=0
    private marks:Mark[]=[]
    private free:Mark[]=[]
    private lower:cc.Node
    private upper:cc.Node
    private guide:cc.Graphics
    private texture:cc.Texture2D
    private closed=false
    private outline:{[name:string]:cc.Color}={}
    private warning=cc.color(255,189,194,245)
    constructor(private canvas:cc.Node,hunt=false){
        this.lower=new cc.Node('BrushGround')
        this.upper=new cc.Node('BrushLight')
        canvas.addChild(this.lower,UI_ZORDER.hitDownZoder+5)
        canvas.addChild(this.upper,UI_ZORDER.hitUpZoder+4)
        this.guide=this.lower.addComponent(cc.Graphics)
        this.texture=sheet()
        if(!this.texture&&!hunt)cc.resources.load<cc.Texture2D>('inkFx/riverArts',cc.Texture2D,(err,a)=>{
            if(!this.closed&&!err&&a)this.texture=a
        })
    }
    cast(kind:string,from:cc.Vec2,to:cc.Vec2,radius:number,seconds:number):void{
        if(this.closed||!recipes[kind]||!to||!Number.isFinite(seconds)||seconds<=0)return
        from=from||to
        if(!Number.isFinite(from.x+from.y+to.x+to.y))return
        // BrushArts.patch keeps a stationary combo area for 3.1 seconds.
        // Its original attack already has an impact. Do not replay a second
        // looping fire or water spell every time that area is refreshed.
        if((kind==='wildfire'||kind==='river')&&from===to&&seconds>1)return
        const priority=kind==='boss'?3:fields.indexOf(kind)>=0?2:seconds>=.7&&radius>0?1:0
        if(!priority&&PlayerManager.isForbidEffect)return
        if(this.marks.length>=36){
            const i=this.marks.findIndex(m=>m.priority<=priority)
            if(i<0)return
            this.free.push(this.marks.splice(i,1)[0])
        }
        const m=this.free.pop()||{} as Mark
        m.kind=kind;m.priority=priority;m.life=seconds;m.age=0
        m.x=to.x;m.y=to.y;m.dx=to.x-from.x;m.dy=to.y-from.y
        m.r=Math.max(9,Math.min(radius||24,320))
        m.length=Math.sqrt(m.dx*m.dx+m.dy*m.dy)
        m.angle=Math.atan2(m.dy,m.dx)*180/Math.PI
        this.marks.push(m)
    }
    private sprite(key:Clip,x:number,y:number,w:number,h:number,angle:number,t:number,alpha:number,low=false,base?:Clip){
        if(!this.texture)this.texture=sheet()
        if(!this.texture||this.next>=60)return
        let sp=this.pool[this.next]
        if(!sp){
            const n=new cc.Node('BrushPixel')
            sp=n.addComponent(cc.Sprite)
            sp.sizeMode=cc.Sprite.SizeMode.CUSTOM
            this.pool.push(sp)
        }
        ++this.next
        const n=sp.node,parent=low?this.lower:this.upper
        if(n.parent!==parent)n.parent=parent
        // Only path filaments stretch to the length of a stroke. A painted
        // cel retains its proportions and the same registered foot as PVE.
        const art=clips[key],pin=base&&registration[base]
        if(key!=='silverLine'){
            const scale=Math.min(w/art.w,h/art.h)
            w=art.w*scale;h=art.h*scale
        }
        n.setAnchorPoint(pin?pin[0]:.5,pin?pin[1]:.5)
        n.active=true;n.opacity=alpha
        n.setPosition(Math.round(x),Math.round(y))
        n.angle=angle;n.setContentSize(w,h)
        showPixel(sp,this.texture,key,t)
    }
    private bounds(m:Mark){
        const {kind:k,x,y,dx,dy,r}=m,g=this.guide
        const boss=k==='boss'
        if(!boss&&k!=='wall'&&k!=='river')return
        g.lineWidth=boss?3:2
        const tone=clipColors[recipes[k]]||'silver'
        if(!this.outline[tone]){
            const c=shades[tone][2]
            this.outline[tone]=cc.color(c>>16,(c>>8)&255,c&255,225)
        }
        g.strokeColor=this.outline[tone]
        if((k==='wall'||k==='river')&&m.length>0){
            const a=-dy/m.length*r,b=dx/m.length*r
            for(const s of [-1,1]){
                g.moveTo(x-dx+s*a,y-dy+s*b);g.lineTo(x+s*a,y+s*b)
            }
            g.stroke()
        }else if(boss){
            g.circle(x,y,r)
            g.stroke()
            const reach=Math.max(4,r*(1-m.age/m.life))
            g.strokeColor=this.warning
            for(const a of directions){
                g.moveTo(x+Math.cos(a)*reach,y+Math.sin(a)*reach)
                g.lineTo(x+Math.cos(a)*(reach+11),y+Math.sin(a)*(reach+11))
            }
            g.stroke()
        }
    }
    private draw(m:Mark){
        const {x,y,dx,dy,angle,length,kind:k}=m
        const t=m.age/m.life,a=245*Math.min(1,(1-t)*6),r=Math.max(28,m.r)
        const phase=m.life>.95?m.age%1:t
        const key=recipes[k]
        if(k==='wall'){
            this.sprite('silverLine',x-dx*.5,y-dy*.5,length,17,angle,phase,a,true)
            const count=Math.min(6,Math.max(1,Math.ceil(length/(1.58*r))))
            for(let i=0;i<count;i++){
                const z=(i+.5)/count
                this.sprite(key,x-dx*z,y-dy*z,length/count+4,r*1.75,angle,.2+.4*phase,a)
            }
        }else if(k==='cross'||k==='echo'||k==='shatter'||k==='chord'){
            // The path can outlast the contact. Never scale a glint to the
            // damage radius or replay a hero's full active slash on a hit.
            if(length>27)this.sprite('silverLine',x-dx*.5,y-dy*.5,length,6,angle,phase,a*.68,true)
            if(m.age<.15)this.sprite(key,x,y,28,27,angle,m.age/.15,216)
        }else if(k==='river'){
            if(length>10)this.sprite('silverLine',x-dx*.5,y-dy*.5,length,22,angle,phase,a,true)
            this.sprite(key,x-dx*(1-t),y-dy*(1-t),r*1.46,r*1.68,0,phase,a,true,key)
        }else if(k==='boss'){
            this.sprite(key,x,y,2*r,1.45*r,0,t,a,true,key)
        }else if(k==='wildfire'||k==='seal'){
            const w=Math.min(210,2.19*r)
            this.sprite(key,x,y,w,w,0,t,a,true,'altar')
        }else{
            if(length>48&&m.life<.65)this.sprite('silverLine',x-dx*.5,y-dy*.5,length,9,angle,phase,a,true)
            const tall=k==='storm',low=k==='venom'||k==='prison'||key==='scroll'
            const h=tall?2.66*r:low?1.36*r:1.88*r
            const foot=key==='venom'?'rift':key
            this.sprite(key,x,y+(key==='scroll'?h*.3:0),2.19*r,h,0,phase,a,low,foot)
        }
    }
    tick(dt:number):void{
        if(this.closed||!cc.isValid(this.canvas,true))return
        this.guide.clear()
        let n=0
        this.next=0
        const hidden=PlayerManager.isForbidEffect
        for(const m of this.marks){
            m.age+=dt
            if(m.age>=m.life){this.free.push(m);continue}
            this.marks[n++]=m
            this.bounds(m)
            if(!hidden)this.draw(m)
        }
        this.marks.length=n
        for(let i=this.next;i<this.pool.length;i++)this.pool[i].node.active=false
    }
    dispose():void{
        if(this.closed)return
        this.closed=true
        this.marks.length=this.free.length=this.pool.length=0
        this.texture=null
        if(cc.isValid(this.lower,true))this.lower.destroy()
        if(cc.isValid(this.upper,true))this.upper.destroy()
    }
}
