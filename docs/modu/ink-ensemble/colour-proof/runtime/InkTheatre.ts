import {clips} from './SmithFrames'
import {UI_ZORDER} from '../../framework/utils/Enumer'
import {Beat,Cue,repertoire,swift} from './InkRepertoire'
import {sheet,showPixel} from './PixelClips'

import {waveFrame} from './SmithWave'
type Actor={node:cc.Node,uid:string}
type Enemy=Actor & {isDead:boolean,nsize:cc.Size}
type Stage={node:cc.Node,visible:boolean,fm:{getMonsters():Enemy[]}}
type Point={x:number,y:number}
type Layer={node:cc.Node,sprite:cc.Sprite,design:Cue,age:number,life:number,
    x:number,y:number,dx:number,dy:number,alpha:number,
    follow:Actor,uid:string,wind:Actor,travel:number}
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
    private rifts=new Map<Actor,Layer>()
    private cyclones=new Map<Actor,Layer>()
    get pending(){return !!this.root}
    static cue(stage:Stage,id:number,beat:Beat,p:Point,target?:Point,delay=0,extent=0,secondary=0,receiver?:Actor){
        if(!stage||!stage.visible||!p)return
        const theatre=stages.get(stage.node),rows=repertoire.get(id%900000000)
        if(!theatre)return
        if(rows)for(const row of rows){
            if(row.beat!==beat)continue
            if(row.move==='rift'||row.move==='cyclone')theatre.onEnemies(row,stage.fm.getMonsters(),p)
            else if(row.key==='altar'||row.move==='aim')theatre.place(row,target||p)
            else theatre.place(row,p,target,delay,extent,secondary,undefined,receiver)
        }
    }
    // Both are self-buffs. Take a visual snapshot at release without
    // changing the scene's target order, damage or hit events.
    private onEnemies(row:Cue,enemies:Enemy[],origin:Point){
        const cyclone=row.move==='cyclone'
        const layers=cyclone?this.cyclones:this.rifts
        const targets=enemies.filter(present)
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
    // A few skills have no moving entity or reach the target within a
    // single update. Use their existing wind-up, flight and field timing.
    static prepare(stage:Stage,id:number,caster:Actor,target:Point,lead:number){
        if(!stage||!stage.visible||!target||!lead)return
        id%=900000000
        if(id!==100181&&id!==100191&&id!==100291&&id!==100301)return
        const theatre=stages.get(stage.node)
        if(!theatre)return
        const a=theatre.place(swift.get(id),caster.node,target,lead+.025)
        if(a)a.wind=caster
    }
    static launchWave(stage:Stage,data:launchData,target:Point){
        if(!stage||!stage.visible||!target)return
        const skill=+data.bAttr.id%900000000,row=swift.get(skill)
        if(!row)return
        const theatre=stages.get(stage.node)
        if(!theatre)return
        const p=data.startPos,dx=target.x-p.x,dy=target.y-p.y
        const air=skill===100091||skill===100271?0:Math.sqrt(dx*dx+dy*dy)/Math.max(1,data.bAttr.speed)
        const hold=JSON.parse(data.bAttr.hurtTime)[0]||0
        const travel=air+hold
        for(const a of theatre.active){
            if(a.wind!==data.attacker||a.design!==row||!a.wind)continue
            // Retarget only when the original launcher resolves the shot.
            a.wind=null
            theatre.aim(a,target,travel+a.age)
            return
        }
        theatre.place(row,p,target,travel)
    }
    private aim(a:Layer,target:Point,travel:number){
        a.dx=target.x-a.x;a.dy=target.y-a.y
        a.node.angle=Math.atan2(a.dy,a.dx)*180/Math.PI
        a.travel=Math.max(1/60,travel)
        a.life=a.travel+.108
    }
    private make(){
        const node=new cc.Node('SmithVFX')
        const sprite=node.addComponent(cc.Sprite)
        sprite.sizeMode=cc.Sprite.SizeMode.CUSTOM
        return {node,sprite} as Layer
    }
    place(d:Cue,p:Point,target?:Point,delay=0,extent=0,secondary=0,colour?:cc.Color,receiver?:Actor){
        if(!this.tex)return
        // Enemy-bound arts have their own limits. Even a full 90-enemy
        // brush wave keeps its transient contact flashes.
        const count=this.active.length-this.rifts.size-this.cyclones.size
        const priority=d.move==='split'||d.beat==='release'
        if(d.move!=='rift'&&d.move!=='cyclone'&&count>=(priority?76:d.beat==='strike'?46:76))return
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
        a.follow=receiver||null;a.uid=receiver&&receiver.uid;a.wind=null;a.travel=0
        n.setAnchorPoint(.5,.5)
        a.x=p.x;a.y=p.y;a.dx=0;a.dy=0
        a.alpha=d.alpha*(count>23&&d.beat==='strike'&&!priority?.7:1)
        let w=d.width,h=d.height,angle=0,mirror=false
        const rad=target?Math.atan2(target.y-p.y,target.x-p.x):0
        const dx=Math.cos(rad),dy=Math.sin(rad)
        const ground=d.move==='ground'
        switch(d.move){
            case 'arc':
                this.aim(a,target,delay)
                angle=n.angle
                break
            case 'cyclone':
                n.setAnchorPoint(.5,.41)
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
                // Source marker and final ring are internal to the export.
                const howl=d.key==='roar'
                const dx=target?target.x-p.x:0,dy=target?target.y-p.y:0
                const length=Math.sqrt(dx*dx+dy*dy)
                if(length>0)w=Math.max(170,Math.min(550,length/(howl?.79:.73)))
                h=Math.max(95,Math.min(169,w*(howl?.38:.43)))
                n.setAnchorPoint(howl?31/224:15/233,.5)
                angle=rad*180/Math.PI
                break
            }
            case 'aim':
                n.setAnchorPoint(106/211,102/189)
                break
            case 'hand':
                a.x+=dx*w*.37;a.y+=dy*w*.37
                a.dx=dx*w*.16;a.dy=dy*w*.16;angle=rad*180/Math.PI
                break
            case 'wave':
                if(extent){
                    h=Math.max(88,Math.min(280,extent*Math.sin((secondary||30)*Math.PI/180)*2.08))
                    w=h*.72
                }
                // The cone applies its pulse synchronously. Put the bright
                // outside edge across this pulse's recipients immediately.
                a.x+=dx*(extent-w*.34);a.y+=dy*(extent-w*.34)
                a.dx=dx*w*.21;a.dy=dy*w*.21
                angle=rad*180/Math.PI
                break
            case 'ground':
                // Project the foot of each exported formation, measured
                // after trimming, onto the collision origin.
                switch(d.key){
                    case 'snow': n.setAnchorPoint(76/162,23/155); break
                    case 'storm': n.setAnchorPoint(120/241,22/175); break
                    case 'altar': n.setAnchorPoint(116/233,24/166); break
                    case 'taiji': n.setAnchorPoint(.5,27/136); break
                    case 'rain': n.setAnchorPoint(85/164,16/161); break
                    default: a.y+=h*.32-8
                }
                break
            case 'grip':
                a.x-=w*.23
                a.life=delay>0?delay*1.65:d.life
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
        // In-flight tips have their own registered canvas in SmithWave.
        if(d.move!=='arc'){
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
    private sample(a:Layer){
        const t=a.age/a.life,n=a.node,d=a.design
        if(d.move==='arc'){
            const progress=Math.min(1,a.age/a.travel)
            const fade=Math.min(1,(a.life-a.age)/.108)
            n.setPosition(a.x+a.dx*progress,a.y+a.dy*progress)
            n.opacity=Math.round(a.alpha*fade)
            n.setScale(.58+.42*fade,.8+.2*fade)
            waveFrame(a.sprite,this.tex,d.key,a.age)
            return
        }
        if(a.follow){
            const unit=a.follow
            if(!cc.isValid(unit,true)||unit.uid!==a.uid||!cc.isValid(unit.node,true)||!unit.node.activeInHierarchy){
                a.follow=null
            }else{
                a.x=unit.node.x
                a.y=unit.node.y
            }
        }
        const k=d.move==='wave'?t:1-(1-t)*(1-t)
        if(a.follow)n.setPosition(a.x,a.y)
        else n.setPosition(Math.round(a.x+a.dx*k),Math.round(a.y+a.dy*k))
        n.opacity=Math.round(a.alpha*Math.min(1,(1-t)*6))
        // Move through the export's key poses rather than uniformly scaling
        // a still. Only the visual timeline eases. Hit timing is untouched.
        let phase=t
        // The single seal touches down on the original 0.2 second AOE.
        if(d.key==='taiji')phase=t<.24?t*1.5:.36+(t-.24)*.64/.76
        if(d.move==='cyclone')phase=t<.15?t*1.7:.255+(t-.15)*.745/.85
        if(d.move==='rift')phase=t<.17?t*.66:t<.56?.112+(t-.17)*.63:.358+(t-.56)*.642/.44
        // The fourth real poison pulse lands at about 1.3 s. The portal
        // collapses then, and the ring dissipates without another hit.
        if(d.move==='aim')phase=t<.62?t*.64/.62:.64+(t-.62)*.36/.38
        showPixel(a.sprite,this.tex,d.key,d.start+(d.end-d.start)*phase)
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
            if(a.design.move==='rift'||a.design.move==='cyclone'){
                const enemy=a.follow as Enemy
                const layers=a.design.move==='rift'?this.rifts:this.cyclones
                if(!present(enemy)||enemy.uid!==a.uid)a.age=a.life
                if((!visible||a.age>=a.life)&&layers.get(enemy)===a)layers.delete(enemy)
            }
            if(!visible||a.age>=a.life){
                a.node.removeFromParent(false)
                a.follow=a.wind=null
                if(this.free.length<76)this.free.push(a)
                else a.node.destroy()
            }else{
                this.sample(a)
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
        this.active.length=this.free.length=0
        this.rifts.clear()
        this.cyclones.clear()
        this.root=this.front=this.back=null
        this.tex=null
    }
}
