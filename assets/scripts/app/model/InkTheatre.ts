import {clips,registration,apex} from './SmithFrames'
import {UI_ZORDER} from '../../framework/utils/Enumer'
import {Beat,Cue,repertoire,swift} from './InkRepertoire'
import {sheet,showPixel} from './PixelClips'
import {gripPosition} from './InkRelease'

type Actor={node:cc.Node,uid:string}
type Enemy=Actor & {isDead:boolean,nsize:cc.Size}
type Stage={node:cc.Node,visible:boolean,prepare?:(id:number,p:Point,target:Point,lead:number)=>void,fm:{getMonsters():Enemy[]}}
type Point={x:number,y:number}
type Volley={field:Point,ox:number,oy:number,side:number}
type Layer={node:cc.Node,sprite:cc.Sprite,design:Cue,age:number,life:number,
    x:number,y:number,dx:number,dy:number,alpha:number,
    follow:Actor,uid:string,origin:cc.Node,grip:dragonBones.ArmatureDisplay,owner:Actor,ownerUid:string,impactAt:number,
    volley?:Volley,wind?:number,blows?:number}
const stages=new WeakMap<cc.Node,InkTheatre>()
function present(e:Enemy){
    return cc.isValid(e,true)&&!e.isDead&&cc.isValid(e.node,true)&&e.node.activeInHierarchy
}
function distance2(p:Point,q:Point){
    const x=p.x-q.x,y=p.y-q.y
    return x*x+y*y
}

// Fields retain their original collision coordinates. A hit instead follows
// the recipient for a few frames and checks actor identity before each draw.
export default class InkTheatre {
    private root:cc.Node
    private tex:cc.Texture2D
    private front:cc.Node
    private back:cc.Node
    private active:Layer[]=[]
    private free:Layer[]=[]
    private threads=0
    private rifts=new Map<Actor,Layer>()
    private cyclones=new Map<Actor,Layer>()
    get pending(){return !!this.root}
    static cue(stage:Stage,id:number,beat:Beat,p:Point,target?:Point,delay=0,extent=0,secondary=0,receiver?:Actor,step=0){
        if(!stage||!stage.visible||!p)return
        const theatre=stages.get(stage.node),rows=repertoire.get(id%900000000)
        if(!theatre)return
        const vow=id%900000000===100022
        // Hunt playback supplies the resolved field on contact, with no
        // wind-up or future pulse. It still gets exactly one painted impact.
        const resolved=vow&&beat==='field'&&delay===0
        if(beat==='pulse'&&vow){
            // The field node identifies this cast even with a simultaneous echo.
            for(const layer of theatre.active)if(!layer.blows&&layer.volley?.field===p){
                layer.impactAt=layer.age
                layer.blows++
                theatre.sample(layer)
            }
        }
        let volley:Volley
        if(rows&&vow&&beat==='field'){
            const origin=target||p,side=origin.x>p.x?-1:1
            volley={field:p,ox:Math.round(origin.x),oy:Math.round(origin.y),side}
        }
        if(rows)for(const row of rows){
            if(row.beat!==beat&&!(resolved&&row.beat==='pulse'))continue
            if(beat==='sweep'&&row!==rows[step])continue
            if(row.key==='windTip'){
                // Admit the full set together. Reserve one place for impact.
                const budget=76-theatre.active.length+theatre.rifts.size+theatre.cyclones.size
                if(budget>=9)for(let i=0;i<8;i++)
                    theatre.place(row,p,target,delay,extent,i,undefined,undefined,undefined,volley)
                continue
            }
            if(row.move==='rift'||row.move==='cyclone')theatre.onEnemies(row,stage.fm.getMonsters(),p,extent)
            else if(row.key==='altar'||row.move==='aim')theatre.place(row,target||p)
            else theatre.place(row,p,target,delay,extent,secondary,undefined,receiver,undefined,row.beat==='field'?volley:undefined)
        }
    }
    // One line per hand motion, independent of projectile speed or number
    // of hurt ticks. A ground aim stays on that point. A locked aim follows
    // the actor. Neither reads the RNG or retargets a pending attack.
    static draw(stage:Stage,id:number,caster:Actor,aim:Point,target?:Actor,grip?:dragonBones.ArmatureDisplay){
        const thread=swift.get(id%900000000)
        if(!thread||!stage?.visible||!aim)return
        const theatre=stages.get(stage.node),origin=caster.node
        if(!theatre||!origin.activeInHierarchy||distance2(origin,aim)<=4)return
        if(target&&(!cc.isValid(target,true)||!target.node?.activeInHierarchy))return
        if(theatre.active.some(a=>a.age===0&&a.design===thread&&a.owner===caster))return
        const line=theatre.place(thread,aim,origin,0,0,0,undefined,target,grip)
        if(line){line.owner=caster;line.ownerUid=caster.uid}
    }
    // Keep the effect on enemies inside this particular damage field.
    private onEnemies(row:Cue,enemies:Enemy[],origin:Point,radius:number){
        const cyclone=row.move==='cyclone'
        const layers=cyclone?this.cyclones:this.rifts
        const targets=enemies.filter(m=>present(m)&&distance2(m.node,origin)<=radius*radius)
        if(cyclone&&targets.length>3){
            targets.sort((a,b)=>distance2(a.node,origin)-distance2(b.node,origin))
            targets.length=3
        }
        let i=0
        for(const enemy of targets){
            const old=layers.get(enemy)
            if(old&&old.uid===enemy.uid){
                old.age=0
                this.sample(old)
                continue
            }
            const size=Math.max(.8,Math.min(1.55,(enemy.nsize?.height||65)/65))
            const layer=this.place(row,enemy.node,origin,0,size,((i++*5)%7-3)*3,undefined,enemy)
            if(layer)layers.set(enemy,layer)
        }
    }
    // Wind-up remains a character pose. Only non-roster attacks may
    // request an extra highlight before collision.
    static prepare(stage:Stage,id:number,caster:Actor,target:Point,lead:number){
        if(!stage?.visible||!target||!lead||swift.has(id%900000000))return
        stage.prepare?.(id,caster.node,target,lead)
    }
    private make(){
        const node=new cc.Node('SmithVFX')
        const sprite=node.addComponent(cc.Sprite)
        sprite.sizeMode=cc.Sprite.SizeMode.CUSTOM
        return {node,sprite} as Layer
    }
    place(d:Cue,p:Point,target?:Point,delay=0,extent=0,secondary=0,colour?:cc.Color,receiver?:Actor,grip?:dragonBones.ArmatureDisplay,volley?:Volley){
        if(!this.tex)return
        // Enemy-bound arts have their own limits. Even a full 90-enemy
        // brush wave keeps its transient contact flashes.
        // Keep room for hand gestures even during a dense wave of hits.
        const count=this.active.length-this.rifts.size-this.cyclones.size-this.threads
        const priority=d.move==='split'||d.beat==='release'
        if(d.move==='thread'){
            if(this.threads>=32)return
        }else if(d.move!=='rift'&&d.move!=='cyclone'&&count>=(priority?76:d.beat==='strike'?46:76))return
        if(d.beat==='passive'){
            // Overlapping ice hits refresh the same slow repeatedly. Limit the
            // visible water to one splash per neighbourhood and four per wave.
            let copies=0
            for(const a of this.active)if(a.design===d){
                if(Math.abs(a.x-p.x)<29 && Math.abs(a.y-p.y)<39)return
                if(++copies>=4&&d.key==='water')return
            }
        }
        if(!this.front){
            this.front=new cc.Node('SmithContacts')
            this.back=new cc.Node('SmithFields')
            this.root.addChild(this.front,UI_ZORDER.hitUpZoder+1)
            this.root.addChild(this.back,UI_ZORDER.hitDownZoder-1)
        }
        const a=this.free.pop()||this.make(),n=a.node
        a.design=d;a.age=0;a.life=d.life
        // Keep the old impact times in seconds. A longer paint tail must
        // not shift the opening hit on a field, enemy or portal.
        a.impactAt=d.move==='aim'?1.302:d.move==='cyclone'?.1656:d.move==='rift'?.1078:
            d.beat==='field'?delay:0
        a.origin=null
        a.grip=grip
        a.follow=receiver||null;a.uid=receiver&&receiver.uid
        n.setAnchorPoint(.5,.5)
        a.x=p.x;a.y=p.y;a.dx=0;a.dy=0
        a.alpha=d.alpha*(count>23&&d.beat==='strike'&&!priority?.7:1)
        let w=d.width,h=d.height,angle=0,mirror=false
        const rad=target?Math.atan2(target.y-p.y,target.x-p.x):0
        const dx=Math.cos(rad),dy=Math.sin(rad)
        const ground=d.move==='ground'
        // Anchors refer to the untrimmed stage. Every pose keeps this origin
        // even when the brightest edge travels across most of the canvas.
        const pin=registration[d.key]
        if(pin)n.setAnchorPoint(pin[0],pin[1])
        if(volley){
            a.volley=volley
            a.blows=delay>0?0:1
            if(a.blows)a.life-=1.15
            a.wind=secondary
            mirror=d.key==='dharma'&&volley.side<0
            if(d.key==='dharma'){a.x=volley.ox;a.y=volley.oy}
        }
        switch(d.move){
            case 'thread':
                this.threads++
                a.origin=target as cc.Node
                n.setAnchorPoint(1,.5)
                break
            case 'cyclone':
                w*=extent;h*=extent
                mirror=target.x>p.x
                break
            case 'rift':
                mirror=target.x>p.x
                w*=extent;h*=extent
                angle=secondary
                break
            case 'split':
                // Keep the entire crossed cut, delayed burst and ring intact.
                // Let a second blade enter from a different angle when the
                // launcher rolls the same enemy twice in quick succession.
                for(const old of this.active)if(old.design===d&&old.age<.58&&
                    Math.abs(a.x-old.x)<38&&Math.abs(a.y-old.y)<38)angle+=37
                if(angle){w*=.77;h*=.77;a.alpha*=.79}
                break
            case 'reach': {
                const dx=target?target.x-p.x:0,dy=target?target.y-p.y:0
                const length=Math.sqrt(dx*dx+dy*dy)
                // The painted reach ends at 621 (howl) or 631 (missiles).
                const span=d.key==='roar'?.77:.776
                if(length>0)w=Math.max(170,Math.min(550,length/span))
                angle=rad*180/Math.PI
                break
            }
            case 'hand':
                if(pin){angle=rad*180/Math.PI;break}
                a.x+=dx*w*.37;a.y+=dy*w*.37
                a.dx=dx*w*.16;a.dy=dy*w*.16;angle=rad*180/Math.PI
                break
            case 'wave': {
                // 风卷千重 is painted upright. Aim sets the contact point only.
                // Mirror the five strokes horizontally so the last blow always
                // falls from above and its ground splash stays level.
                const span=extent*Math.sin((secondary||30)*Math.PI/180)*2
                h*=Math.max(.54,Math.min(1.08,span/222))
                a.x+=dx*extent;a.y+=dy*extent
                mirror=!!target&&target.x<p.x
                break
            }
            case 'grip':
                a.life=delay>0?delay*2.12:d.life
                break
            case 'fall':
                // Damage on this row is immediate. The sword tip starts
                // at contact and the shaft dissolves above the same actor.
                n.setAnchorPoint(.5,.045)
                break
            case 'lift':
                a.y-=9;a.dy=32
                break
            case 'slash':
                angle=d.beat==='strike'?secondary:-8
                break
        }
        // Restore the native ratio after fitting the tactical footprint.
        // Reach retains the launcher distance, the wave its side-to-side span.
        if(d.move!=='thread'){
            const art=clips[d.key]
            const scale=d.move==='reach'?w/art.w:d.move==='wave'?h/art.h:
                Math.sqrt((w*h)/(art.w*art.h))
            w=art.w*scale;h=art.h*scale
        }
        n.color=colour||cc.Color.WHITE
        n.setContentSize(w,h)
        n.angle=angle;n.setScale(mirror?-1:1,1)
        const plane=ground||d.move==='lift'?this.back:this.front
        plane.addChild(n)
        this.active.push(a)
        this.sample(a)
        return a
    }
    private sample(a:Layer,step=0){
        const n=a.node,d=a.design
        const t=a.age/a.life
        if(a.follow){
            const unit=a.follow
            if(!cc.isValid(unit,true)||unit.uid!==a.uid||!cc.isValid(unit.node,true)||!unit.node.activeInHierarchy){
                a.follow=null
            }else{
                a.x=unit.node.x
                a.y=unit.node.y
            }
        }
        if(a.origin){
            const start=(a.grip && gripPosition(a.grip,n.parent)) || a.origin
            const dx=a.x-start.x,dy=a.y-start.y
            n.angle=Math.atan2(dy,dx)*180/Math.PI
            n.setContentSize(Math.sqrt(dx*dx+dy*dy),d.height)
            n.setPosition(a.x,a.y)
            n.opacity=Math.round(a.alpha*(1-t*t))
            showPixel(a.sprite,this.tex,d.key,t)
            return
        }
        const k=1-(1-t)*(1-t)
        if(a.follow)n.setPosition(a.x,a.y)
        else n.setPosition(Math.round(a.x+a.dx*k),Math.round(a.y+a.dy*k))
        n.opacity=Math.round(a.alpha*Math.min(1,(1-t)*6))
        // Map the visual peak to the real field's first hurt tick. This
        // never schedules a hit or changes the lifetime of a collider.
        let phase=t
        if(a.volley)phase=this.gather(a,step)
        else if(d.key==='higan'){
            // Six separate cooldown windows. Flowers breathe independently
            // of incoming monsters, then drop their petals as the field ends.
            phase=a.age<.2 ? a.age :
                a.age<3.8 ? .2+((a.age-.2)%1.2)*.5 : .8+(a.age-3.8)*2/3
            n.opacity=Math.round(a.alpha*Math.min(1,(a.life-a.age)/.24))
        }
        const peak=apex[d.key]
        const beat=a.impactAt/a.life
        if(peak&&beat>0&&beat<1&&d.key!=='higan'&&!a.volley)
            phase=t<=beat?t/beat*peak:peak+(t-beat)/(1-beat)*(1-peak)
        showPixel(a.sprite,this.tex,d.key,d.start+(d.end-d.start)*phase)
    }
    private gather(a:Layer,step:number){
        // The field opens before lateUpdate. Hold the last open-palm frame
        // until the matching collision pulse, including at double speed.
        const n=a.node,now=a.age-Math.min(step,1/30)
        const elapsed=Math.max(0,now-a.impactAt)
        const u=a.blows?1:Math.min(1,now/(a.impactAt||1.15))
        if(a.design.key==='dharma'){
            const pose=a.blows?12+Math.min(5,Math.floor(elapsed*9)):Math.min(11,Math.floor(u*13))
            n.opacity=Math.round(a.alpha*Math.min(1,a.blows?1:a.age/.13+.09,(a.life-a.age)/.20))
            return (pose+.5)/18
        }
        // Opposite currents begin in pairs. Their tips stay outside the
        // target while the arms are open, then accelerate into the same pin.
        const i=a.wind,start=.11+.066*(i%4)
        const appear=Math.max(0,Math.min(1,(u-start)/.18))
        const release=.68+.022*(i%4)
        const close=Math.pow(Math.max(0,(u-release)/(1-release)),2.25)
        const distance=a.blows?0:Math.max(7,(80+11*(i%2)+29*(1-appear))*(1-close))
        const angle=i*Math.PI/4+.17+a.volley.side*(.83*u+.39*close)
        const x=Math.cos(angle),y=Math.sin(angle)*.81
        n.setPosition(a.x+x*distance,a.y+y*distance)
        n.angle=(Math.atan2(-y,-x)+a.volley.side*.83*(1-close))*180/Math.PI
        n.opacity=Math.round(a.alpha*appear*Math.max(0,1-elapsed/.12))
        return a.blows?Math.min(1,.75+elapsed*1.7):.32*appear+.41*close
    }
    tick(root:cc.Node,dt:number,visible:boolean){
        if(this.root!==root){
            if(this.root)this.clear()
            this.root=root
            stages.set(root,this)
        }
        if(!this.tex)this.tex=sheet()
        if(!dt&&visible)return
        let size=0
        for(const a of this.active){
            a.age+=dt
            if(a.origin&&(!cc.isValid(a.owner,true)||a.owner.uid!==a.ownerUid||
                !cc.isValid(a.origin,true)||!a.origin.activeInHierarchy))a.age=a.life
            if(a.origin&&a.follow&&(!cc.isValid(a.follow,true)||a.uid!==a.follow.uid||
                !cc.isValid(a.follow.node,true)||!a.follow.node.activeInHierarchy))a.age=a.life
            if(a.design.move==='rift'||a.design.move==='cyclone'){
                const enemy=a.follow as Enemy
                const layers=a.design.move==='rift'?this.rifts:this.cyclones
                if(!present(enemy)||enemy.uid!==a.uid)a.age=a.life
                if((!visible||a.age>=a.life)&&layers.get(enemy)===a)layers.delete(enemy)
            }
            if(!visible||a.age>=a.life){
                a.node.removeFromParent(false)
                if(a.origin)this.threads--
                a.grip=null
                a.volley=null
                a.wind=0
                a.blows=0
                a.follow=a.owner=a.origin=null
                if(this.free.length<76)this.free.push(a)
                else a.node.destroy()
            }else{
                this.sample(a,dt)
                this.active[size++]=a
            }
        }
        this.active.length=size
    }
    clear(){
        if(this.root)stages.delete(this.root)
        for(const a of this.free)if(cc.isValid(a.node,true))a.node.destroy()
        if(cc.isValid(this.front,true))this.front.destroy()
        if(cc.isValid(this.back,true))this.back.destroy()
        this.active.length=this.free.length=this.threads=0
        this.rifts.clear()
        this.cyclones.clear()
        this.root=this.front=this.back=null
        this.tex=null
    }
}
