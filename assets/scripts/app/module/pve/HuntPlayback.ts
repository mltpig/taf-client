import type BrushScene from "./BrushScene"
import type {Battle,BattleHit,BattleAction} from "./JadeService"
import InkTheatre from "../../model/InkTheatre"
import {toneOf} from "../../model/InkRepertoire"
import {shades} from "../../model/SmithFrames"
import {UI_ZORDER} from "../../../framework/utils/Enumer"
import PlayerManager from "../../manager/PlayerManager"
import {box} from "./BrushUi"
import {tables,uiCopy} from "./ModuTables"
import HuntFighter from "./HuntFighter"
import HuntRift from "./HuntRift"
import HuntCast from "./HuntCast"
import {ease,InkPen} from "./HuntInk"
import {drawCounter,opensBloom} from "./TurnMarks"
import {impulse} from "./HuntPainting"
import HuntBrushwork,{impactInk} from "./HuntBrushwork"
import {signature,hasMissile,missile} from "./HuntSignatures"
import {Cue,timeline,beatTime,stageClock,approachRatio,curtainMs} from "./HuntMotion"
import MediumStage,{against} from "./MediumStage"
import {swordTrail} from "./SwordMotion"
import {skillFocus,skillFx} from "./SkillFx"
import InkTitle from "./InkTitle"
import FinalCut from "./FinalCut"
import {battleAtmosphere} from "./BattleAtmosphere"

const staged=(e:BattleAction)=>e.kind==="ultimate"&&e.hits.every(h=>h.target===e.target)
const portraitMs=(e:BattleAction)=>e.hero===-1&&staged(e)?1050:e.hero===10001||staged(e)?680:1150

function skill(actor:HuntFighter,e:BattleAction){
    const h=actor.hero
    return h?+(e.kind==="ultimate"?h.initiativeSkill:h.normalSkill):0
}

function tint(rgb:number,alpha:number){
    return cc.color(rgb>>16,(rgb>>8)&255,rgb&255,Math.round(alpha))
}

// A pointed nib, with its leading vertex exactly at the supplied position.
function nib(g:cc.Graphics,x:number,y:number,ux:number,uy:number,length:number,width:number,color:cc.Color){
    if(length<.5||width<.1)return
    const cx=x-ux*length*.39,cy=y-uy*length*.39
    g.fillColor=color
    g.moveTo(x,y)
    g.lineTo(cx-uy*width,cy+ux*width)
    g.lineTo(x-ux*length,y-uy*length)
    g.lineTo(cx+uy*width,cy-ux*width)
    g.close();g.fill()
}

// One stroke per action. Sample both painted bodies after pose evaluation.
// A shot keeps its release point. A blade stays in the hand until it lands.
class Trail {
    private readonly hit:BattleHit
    private readonly next:BattleHit
    private readonly id:number
    private readonly major:boolean
    private readonly colors:number[]
    private readonly release:number
    private readonly bow:boolean
    private readonly thrust:boolean
    private readonly side:number
    private readonly lead:number
    private readonly brush=new InkPen()
    private from:cc.Vec2
    private to:cc.Vec2
    private released=false
    private landed=false
    private dx=0
    private dy=0
    private bx=0
    private by=0

    constructor(private actor:HuntFighter,private target:HuntFighter,private e:BattleAction,private beat:number,private echo=false,private planted=false){
        this.hit=actor.beats[beat]
        this.next=actor.beats[beat+1]
        this.major=e.kind==="ultimate"
        this.id=skill(actor,e)
        this.colors=echo?[0x12272b,0x234c51,0x35736f,0x62a99d]:
            actor.deity?.colors||shades[actor.hero?toneOf(this.id):"rouge"]
        this.release=beatTime(e,this.hit,actor.unit.ranged)
        this.bow=actor.style.projectile==="arrow"
        this.thrust=actor.clip==="thrust"||actor.clip.endsWith("Pierce")
        const stage=tables.stage[0]
        this.lead=beat?Math.min(stage.holdMs,(this.hit.at-actor.beats[beat-1].at)*.62):Math.min(stage.hurtMs,(this.hit.at-e.at)*.42)
        const facing=Math.sign(target.center().x-actor.center().x)||(actor.hero?1:-1)
        this.side=facing*(actor.alternate?-1:1)*(beat%2?-1:1)
    }

    private aim(now:number){
        const {actor,target,e,hit}=this
        if(!this.from&&!this.echo&&!this.beat&&actor.action===e&&actor.launch&&hasMissile(actor.style.art))
            this.from=actor.launch
        if(!this.from||(!actor.unit.ranged&&actor.action===e))this.from=actor.action===e?actor.origin(this.echo):actor.center()
        const body=e.dodge?target.center():target.body()
        this.to=cc.v2(body.x,body.y)
        this.dx=this.to.x-this.from.x
        this.dy=this.to.y-this.from.y
        const length=Math.max(1,Math.hypot(this.dx,this.dy))
        if(actor.unit.ranged){
            this.by=Math.min(length*.48,actor.height*(this.bow?.51:this.major?1.06:.73))
            // Wind cuts under the guard, smoke hugs the floor and a
            // plucked string travels horizontally, with very little sag.
            switch(actor.style.art){
                case "moon":this.by*=-1.64;break
                case "needle":this.by*=actor.alternate?.37:1.48;break
                case "wheel":this.by*=actor.alternate?-.94:1.61;break
                case "spear":this.by*=actor.alternate?.43:-.76;break
                case "seal":this.by*=.26;break
                case "frost":this.by*=1.77;break
                case "brush":this.by*=this.side*1.29;break
                case "mirror":this.by*=-this.side;break
                case "smoke":this.by*=-1.87;break
                case "lotus":this.by*=1.42;break
                case "string":this.by*=this.side*.65;break
                case "lute":this.by*=.09;break
            }
            // The wave rises from below; a diving feather skims its prey.
            if(actor.style.art==="flood")this.by*=actor.alternate?-.38:-.91
            if(actor.style.art==="cinder")this.by*=actor.alternate?.22:1.36
            if(actor.style.art==="phantom")this.by*=this.side*.88
        }else{
            const art=actor.style.art
            const arc=art==="fist"?.04:art==="sheath"?.09:art==="lance"?.21:art==="hammer"?1.63:
                art==="halberd"?1.16:this.thrust?.13:1.28
            const bend=this.side*Math.min(arc,actor.height*1.32/length)
            this.bx=-this.dy*bend
            this.by=this.dx*bend
        }
    }

    // Clip a quadratic brush stroke to [a,b]. Its centre follows
    // grip + t * delta + t * (1 - t) * bend, passing through the hit at t=1.
    private ribbon(g:cc.Graphics,a:number,b:number,width:number,fade:number){
        const {from,dx,dy,bx,by,colors}=this
        const x=from.x+a*(dx+(1-a)*bx),y=from.y+a*(dy+(1-a)*by)
        const ex=from.x+b*(dx+(1-b)*bx),ey=from.y+b*(dy+(1-b)*by)
        const length=Math.hypot(ex-x,ey-y)
        if(length<1)return
        const cx=(x+ex+bx*(b-a)*(b-a))*.5,cy=(y+ey+by*(b-a)*(b-a))*.5
        const k=this.side*Math.min(width,length*.22)/length,nx=(y-ey)*k,ny=(ex-x)*k
        if(!this.major&&this.actor.style.art!=="rain"){
            const p=this.brush
            p.bind(g,0,0,1,1,fade)
            p.stroke(x,y,cx,cy,ex,ey,width*1.6,colors[0],.9)
            p.stroke(x,y,cx+nx*.42,cy+ny*.42,ex,ey,width,colors[3],.89)
            p.line(cx*.5+x*.5,cy*.5+y*.5,ex,ey,2.1,0xfff7df,.83)
            return
        }
        const edge=(lo:number,hi:number,color:cc.Color)=>{
            g.fillColor=color
            g.moveTo(x,y)
            g.quadraticCurveTo(cx+nx*hi,cy+ny*hi,ex,ey)
            g.quadraticCurveTo(cx+nx*lo,cy+ny*lo,x,y)
            g.close();g.fill()
        }
        edge(-1.25,1.12,tint(colors[0],176*fade))
        edge(-.74,1,tint(colors[3],236*fade))
        edge(.36,.91,tint(0xfffbe5,255*fade))
        if(this.major)edge(-1.91,-1.65,tint(colors[2],183*fade))
    }

    private slash(g:cc.Graphics,progress:number,age:number){
        const force=this.major?1.38:1
        const width=(this.thrust?8:13)*force
        const lead=progress*progress
        const follow=Math.min(1,age*tables.stage[0].hurtMs/tables.stage[0].holdMs)
        const end=lead+follow*(this.thrust?.29:.16)
        this.ribbon(g,age*end,end,width*(1-.55*age),1-age)
    }

    private projectile(g:cc.Graphics,t:number){
        const {dx,dy,by,from,colors}=this
        const x=from.x+t*dx,y=from.y+t*(dy+(1-t)*by)
        const vy=dy+by*(1-2*t),speed=Math.max(1,Math.hypot(dx,vy))
        const ux=dx/speed,uy=vy/speed,size=this.major?1.38:1
        const length=Math.min(53*size,t*speed)
        const glow=tint(0xfffbe5,248),pigment=tint(colors[3],249)
        const flash=1-Math.min(1,t*(this.hit.at-this.release)/tables.stage[0].holdMs)
        if(!this.echo&&flash>0){
            g.strokeColor=tint(colors[3],198*flash)
            g.lineWidth=2*size
            g.circle(from.x,from.y,(5+12*(1-flash))*size);g.stroke()
        }
        const kind=this.actor.style.projectile
        if(kind==="needle"||kind==="thread"){
            if(kind==="thread")this.ribbon(g,0,t,2*size,1)
            nib(g,x,y,ux,uy,length,2.1*size,pigment)
            nib(g,x,y,ux,uy,length*.82,1.1*size,glow)
        }else if(this.bow){
            const x0=x-ux*length,y0=y-uy*length
            this.ribbon(g,Math.max(0,t-1.4*length/speed),t,4*size,.38)
            g.strokeColor=tint(0x3c1e16,245)
            g.lineWidth=2.2*size
            g.moveTo(x0,y0);g.lineTo(x,y);g.stroke()
            if(length>24){
                for(const sign of [-1,1]){
                    const wx=ux-sign*uy*.57,wy=uy+sign*ux*.57
                    nib(g,x0+ux*14,y0+uy*14,wx,wy,13,2.8,pigment)
                }
            }
            nib(g,x,y,ux,uy,Math.min(17*size,length),4*size,tint(0x472016,255))
            nib(g,x-ux*2,y-uy*2,ux,uy,Math.min(12*size,length),2.6*size,tint(0xffd17a,255))
        }else{
            if(kind==="fire"){
                for(const side of [-1,1]){
                    const a=side*length*.23
                    nib(g,x-ux*length*.21,y-uy*length*.21,ux-uy*a/size/42,uy+ux*a/size/42,length*.8,6*size,pigment)
                }
            }
            if(kind==="ice"){
                for(const sign of [-1,1]){
                    nib(g,x-ux*length*.29,y-uy*length*.29,ux+uy*.55*sign,uy-ux*.55*sign,length*.49,3.5*size,pigment)
                }
            }
            this.ribbon(g,Math.max(0,t-72*size/speed),t,(kind==="wind"?14:kind==="ice"?5:9)*size,1)
            nib(g,x,y,ux,uy,Math.min(21*size,length),7*size,pigment)
            nib(g,x,y,ux,uy,Math.min(16*size,length),3.4*size,glow)
        }
    }

    private impact(g:cc.Graphics,age:number,angle:number){
        const final=!this.next
        const size=this.major?(final?1.36:this.beat?.7:.95):1
        impactInk(g,this.to.x,this.to.y,angle,age,size,this.colors[0],this.colors[3])
    }

    // Planted duels keep the gesture at its seat and the mark on the victim.
    // A weapon-specific mark replaces the long path, never the real contact.
    private imprint(g:cc.Graphics,now:number){
        const dt=now-this.hit.at
        const {actor,major,colors}=this
        const last=!this.next
        const life=last?(major?214:160):Math.min(128,this.next.at-this.hit.at)
        const lead=Math.min(this.lead,major?78:56)
        if(dt>=life)return false
        if(dt<-lead)return true
        if(!this.landed){
            this.aim(now)
            this.landed=dt>=0
        }
        const {x,y}=this.to,art=actor.style.art
        const crush=art==="hammer"||art==="tide"||art==="fist"||art==="thunder"
        const fall=art==="rain"&&major||art==="frost"||art==="wheel"||crush
        const pierce=actor.unit.ranged||this.thrust||art==="spear"||art==="lance"
        const incoming=Math.atan2(this.dy,this.dx)
        const angle=fall?-Math.PI*.5+this.side*.27:pierce?incoming:incoming-this.side*.83
        const ux=Math.cos(angle),uy=Math.sin(angle),accent=colors[3]
        const u=dt<0?dt/Math.max(1,lead):dt/life
        const fade=1-Math.abs(u),extent=major&&last?1.32:last?1.02:.8
        if(this.echo){
            if(dt>=0)nib(g,x+ux*14-uy*8,y+uy*14+ux*8,ux,uy,39*extent,3*extent*fade,tint(accent,215*fade))
            return true
        }
        // The final few inches of the incoming stroke stay inside the target's
        // silhouette. Its tip reaches the chest exactly at the report marker.
        const span=crush?36:pierce?55:48
        const offset=u<0?-span*u*u:0
        const endX=x-ux*offset,endY=y-uy*offset
        const width=extent*(u<0?fade:1-u*u)
        nib(g,endX,endY,ux,uy,span*extent,6.5*width,tint(colors[0],228*fade))
        nib(g,endX,endY,ux,uy,span*extent*.9,3.6*width,tint(accent,255*fade))
        nib(g,endX,endY,ux,uy,span*extent*.71,1.6*width,tint(0xfff7d6,255*fade))
        if(u<0)return true
        signature(g,art,this.from,this.to,u,major,this.side)
        // Scarlet points on a descending sword, deep ochre on the heavy blade.
        if(art==="rain"||art==="tide"){
            const h=span*extent*.84
            const edge=art==="rain"?0xdf3123:0x9a5927
            nib(g,x-ux*h+uy*13,y-uy*h-ux*13,uy,-ux,26,4*fade,tint(edge,240*fade))
            nib(g,x,y,ux,uy,span*extent,2.4*fade,tint(0xffde81,244*fade))
        }
        impactInk(g,x,y,angle,u,extent*1.48,colors[0],accent)
        return true
    }

    paint(s:BrushScene,g:cc.Graphics,now:number){
        if((this.e.dodge||this.e.immune)&&now>=this.hit.at)return false
        if(this.planted)return this.imprint(g,now)
        const {actor,hit,e,id,major}=this,stage=tables.stage[0],ranged=actor.unit.ranged
        const age=Math.max(0,now-hit.at)/(this.beat?stage.holdMs:stage.hurtMs)
        if(age>=1)return false
        if(PlayerManager.isForbidEffect)return now<hit.at
        const lead=this.lead
        if(now<(ranged?this.release:hit.at-lead))return true
        if(!this.landed)this.aim(now)
        const {from,to}=this,ink=s.fm.ink
        if(!this.released&&now>=this.release){
            this.released=true
            if(!this.echo&&!this.beat&&major&&actor.hero){
                ink.cast(id,actor.hero.node,to,false)
                InkTheatre.cue(ink,id,"release",from,to)
            }
        }
        // These four marks paint the whole flight and its breakup. Keep
        // generic missiles and the old fire overlay off their silhouettes.
        const ownStroke=actor.deity
        const launched=ranged&&!major&&!this.echo&&hasMissile(actor.style.art)
        if((!this.beat||ownStroke)&&(!launched||now>=hit.at)){
            const u=now<hit.at?(now-hit.at)/Math.max(1,ranged?hit.at-this.release:lead):age
            signature(g,actor.style.art,from,to,u,major,this.side,ranged?this.by:0)
        }
        if(now<hit.at){
            if(ownStroke)return true
            if(launched){
                const t=(now-this.release)/(hit.at-this.release)
                missile(g,actor.style.art,from.x+t*this.dx,from.y+t*(this.dy+(1-t)*this.by),
                    Math.atan2(this.dy+this.by*(1-2*t),this.dx),t,actor.height/actor.style.filmHeight)
            }else if(ranged)this.projectile(g,(now-this.release)/(hit.at-this.release))
            else this.slash(g,1-(hit.at-now)/lead,0)
            return true
        }
        const angle=Math.atan2(this.dy-this.by,this.dx-this.bx)
        if(!ownStroke&&!this.echo&&!this.landed&&!this.beat){
            if(actor.hero){
                if(major)InkTheatre.cue(ink,id,"field",to,actor.hero.node,0,this.target.height)
                InkTheatre.cue(ink,id,"strike",to,null,0,0,angle*180/Math.PI)
            }else if(major)s.fx("wildfire",to,to,57,Math.min(tables.martial.fxSeconds,(e.end-now)/1000))
            // The hand-to-target stroke is already visible. Passing the same
            // point twice keeps BrushEffects from adding a second straight line.
            s.fx(hit.fx,to,to,major?43:28,Math.min(tables.martial.fxSeconds,(e.end-now)/1000))
        }
        this.landed=true
        if(!ownStroke&&!ranged)this.slash(g,1,age)
        if(!this.echo)this.impact(g,age,angle)
        return true
    }
}

// The playlist is strictly serial. Catch up on every committed hit even
// when an app resume or long frame skips an entire action window.
export default class HuntPlayback {
    hits=0
    damage=0
    meterNotice=""
    readonly byHero:Record<number,number>={}
    readonly fighters:Record<number,HuntFighter>={}
    private readonly lineup:HuntFighter[]=[]
    private readonly fields:MediumStage
    private pending:BattleAction
    resolved:BattleAction
    private readonly targets=new Set<number>()
    private cues:Cue[]
    private readonly shade:cc.Graphics
    private shadeAlpha=0
    private shadeTint=0
    private readonly base:{x:number,y:number,sx:number,sy:number}
    private focused=false
    private readonly accents:cc.Graphics
    private readonly ground:cc.Graphics
    private readonly inscription:InkTitle
    private finalCut:FinalCut
    private rift:HuntRift
    private cast:HuntCast
    private readonly trails:(Trail|HuntBrushwork)[]=[]
    bond:{at:number,name:string}
    private cursor=0
    private done=false
    private elapsed=0
    private resumeAt=-Infinity
    private remaining=0
    private frozenAt=-1
    private inspected=0
    private darkness=0
    private mapTime:(ms:number)=>number
    planted=true

    get compact(){return PlayerManager.isForbidEffect}
    // Combat portraits are unavailable, including for players with a saved opt-in.
    get portraitsEnabled(){return false}
    get cutIn(){return this.remaining>0?1-this.remaining/portraitMs(this.current):-1}
    get blackout(){return this.finalCut?.active?1:this.darkness}
    get waiting(){return this.done&&!!this.battle.decision}
    private prepareFinish(){
        if(this.s.screen&&this.battle.win&&!this.battle.decision)
            this.finalCut=FinalCut.create(this.s.screen,this.battle.events,true)
    }
    extend(){
        // Rebuild the time mapping, retaining consumed cues, hit totals and
        // portrait holds. A command only adds a suffix to a verified replay.
        this.resumeAt=this.s.time*1000
        this.prepareFinish()
        this.cues=timeline(this.battle.events)
        this.mapTime=stageClock(this.battle.events,this.battle.durationMs,this.fighters[-1].artId)
        this.done=false
    }
    advance(seconds:number){
        if(this.waiting)return this.battle.durationMs/1000
        // The illustration consumes presentation time only. The report, its
        // poses, bars, effects and contacts share the same frozen sample.
        if(PlayerManager.isForbidEffect)this.remaining=0
        const dt=seconds*1000,held=Math.min(dt,this.remaining)
        this.remaining-=held
        let end=this.elapsed+(dt-held)
        const events=this.battle.events
        while(this.portraitsEnabled&&!this.remaining&&this.inspected<events.length){
            const index=this.inspected,e=events[index]
            if(e.kind!=="ultimate"||e.hits[0].at===e.at){this.inspected++;continue}
            const at=e.at+curtainMs(e)
            if(this.mapTime(end)<at)break
            this.inspected++
            // A turn that began without effects stays in place until it ends.
            if(this.compact||(this.cursor&&index===this.turn&&this.planted))continue
            // Earlier hit-stops offset screen time. Locate this cue even
            // when a single frame spans several contact plateaus.
            let lo=this.elapsed,hi=end
            for(let i=0;i<40&&hi-lo>.000001;i++){
                const mid=(lo+hi)/2
                if(this.mapTime(mid)<at)lo=mid
                else hi=mid
            }
            const duration=portraitMs(e)
            this.remaining=Math.max(0,duration-(end-hi))
            end=Math.max(hi,end-duration)
        }
        if(this.battle.decision&&this.mapTime(end)>=this.battle.durationMs){
            // Do not spend frame overshoot on the as-yet undecided next attack.
            let lo=this.elapsed,hi=end
            for(let i=0;i<16;i++){
                const mid=(lo+hi)/2
                if(this.mapTime(mid)<this.battle.durationMs)lo=mid
                else hi=mid
            }
            end=hi
        }
        this.elapsed=end
        const report=this.mapTime(this.elapsed)
        return (this.finalCut?this.finalCut.sample(report,seconds/this.s.speed):report)/1000
    }

    get hp(){return this.fighters[-1].hp}
    turn=0
    get current(){return this.battle.events[this.turn]}
    get next(){return this.battle.events[this.turn+1]}
    get round(){return this.current.round}
    get kills(){return this.lineup.length-this.battle.team.length-this.alive(false)}
    alive(heroes:boolean){return this.lineup.filter(f=>f.friendly===heroes&&f.hp>0).length}

    constructor(private s:BrushScene,private battle:Battle){
        this.planted=this.compact
        for(const u of battle.units){
            const hero=s.heroes.find(h=>+h.pid===u.id)
            if(u.id>0)this.byHero[u.id]=0
            const actor=new HuntFighter(s.canvas,u,hero,battle.rageMax,battle.spiritMax)
            this.fighters[u.id]=actor
            this.lineup.push(actor)
        }
        if(s.screen)this.inscription=new InkTitle(s.screen,2,true)
        this.prepareFinish()
        this.fields=new MediumStage(s.canvas,this.lineup,UI_ZORDER.hitDownZoder-4,UI_ZORDER.hitUpZoder+5,true)
        this.mapTime=stageClock(battle.events,battle.durationMs,this.fighters[-1].artId)
        this.cues=timeline(battle.events)
        const paper=s.canvas
        this.base={x:paper.x,y:paper.y,sx:paper.scaleX,sy:paper.scaleY}
        this.shade=box(paper,"inkVeil",0,0,1,1).addComponent(cc.Graphics)
        this.shade.node.zIndex=UI_ZORDER.heroZoder-3
        this.ground=box(s.canvas,"faults",0,0,1,1).addComponent(cc.Graphics)
        this.ground.node.zIndex=UI_ZORDER.heroZoder-2
        this.accents=box(s.canvas,"clash",0,0,1,1).addComponent(cc.Graphics)
        this.accents.node.zIndex=UI_ZORDER.hitUpZoder+4
        const manual=battle.strategy?.mode==="manual"
        if(!this.compact&&(manual?battle.team.includes(10001):battle.events.some(e=>e.hero===10001&&e.kind==="ultimate")))this.rift=new HuntRift(paper)
        if(!this.compact&&(manual||battle.events.some(e=>e.hero!==10001&&staged(e))))this.prepareCast()
    }

    private prepareCast(){
        this.cast=new HuntCast(this.s.canvas)
    }

    resize(){
        const paper=this.s.canvas
        this.base.x=paper.x
        this.base.y=paper.y
        this.base.sx=paper.scaleX
        this.base.sy=paper.scaleY
    }

    private painted(a:HuntFighter){
        return a.illustrated&&(a.soloRain?this.rift?.blade.ready:this.cast?.ready(a.artId))
    }

    private focus(now:number){
        const e=this.current,art=tables.stage[0]
        let strength=0
        this.darkness=0
        if(now>=e.at&&now<e.end&&(!PlayerManager.isForbidEffect||this.planted)){
            const strike=e.hits[0].at,last=e.hits[e.hits.length-1].at
            const u=Math.min(1,(now-e.at)/Math.max(1,strike-e.at),(e.end-now)/Math.max(1,e.end-last))
            strength=Math.max(0,u)*u*(3-2*u)*(e.kind==="ultimate"?1:.46)
            if(!this.planted&&e.kind==="ultimate"&&!this.fighters[e.hero].medium){
                const fade=Math.max(1,Math.min(145,(e.end-last)*.72))
                // A lethal first cut can leave a long empty recovery in the
                // report. Reveal the seats as the illustration withdraws.
                const exit=this.fighters[e.hero].illustrated?(last+260-now)/155:1
                const k=Math.max(0,Math.min(exit,1,(now-e.at)/Math.max(1,curtainMs(e)),(e.end-now)/fade))
                this.darkness=this.remaining?1:k*k*(3-2*k)
                if(exit<=0)strength=0
            }
        }
        // The cast changes the active sprites and hides the HUD, but
        // keeps the terrace and the other seats visible throughout.
        const field=this.darkness&&e.hero!==10001&&this.painted(this.fighters[e.hero])
        const actor=this.fighters[e.hero]
        const cast=e.kind==="ultimate"&&actor.artId>0&&!PlayerManager.isForbidEffect&&!this.planted?e:undefined
        const fx=cast?skillFx(actor.artId):null
        const tint=fx?fx.tint:this.darkness?0:0x09181e
        this.inscription?.paint(actor.medium?cast:undefined,now,1)
        const view=this.s.huntView?.node
        const lit=battleAtmosphere(this.s.canvas,cast,now,this.fighters[e.target],view)
        const alpha=lit||field&&!view?0:fx?Math.round(255*fx.veilAlpha*skillFocus(e,now)):
            field?0:this.darkness?Math.round(this.darkness*255):this.planted?0:Math.round(art.focusInk*strength)
        // Keep even the fallback veil behind the illustrated ground effects.
        const depth=fx?UI_ZORDER.hitDownZoder-5:this.darkness?UI_ZORDER.hitDownZoder-2:UI_ZORDER.heroZoder-3
        if(alpha!==this.shadeAlpha||tint!==this.shadeTint||this.shade.node.zIndex!==depth){
            // Graphics stores vertex alpha when drawing the fill.
            this.shadeAlpha=alpha
            this.shadeTint=tint
            if(this.shade.node.zIndex!==depth)this.shade.node.zIndex=depth
            this.shade.clear()
            if(alpha){
                this.shade.fillColor=cc.color(tint>>16,tint>>8&255,tint&255,alpha)
                this.shade.rect(-4096,-2048,8192,4096)
                this.shade.fill()
            }
        }
        return field?strength*.42:strength
    }

    private frameDuel(strength:number){
        const board=this.s.canvas,b=this.base,art=tables.stage[0]
        if(this.darkness){
            const e=this.current,a=this.fighters[e.hero],target=this.fighters[e.target]
            if(a.soloRain){this.light(a);this.light(target)}
            // Reverse the shot for a hostile actor. The target remains at
            // its own foot and the camera centres it on the opposite third.
            const painted=this.painted(a),dir=e.hero>0?1:-1
            if(painted&&!a.soloRain){
                // Retain the tower view from anticipation through recovery.
                // A brief impulse pivots around the impact point, keeping
                // the attacker's seat and the whole footprint in view.
                const now=this.s.time*1000+1e-6
                let i=a.beats.length-1
                while(i>=0&&a.beats[i].at>now)i--
                const t=i>=0?Math.min(1,(now-a.beats[i].at)/110):1
                const [dx,dy]=impulse(a.style.art,i)
                const weight=this.darkness*(e.dodge||e.immune?0:e.block ? .4 : e.crit?1.24:1)
                const kick=(1-t)*(1-t)*Math.cos(6.5*t)*weight
                const punch=Math.min(.037,Math.hypot(dx,dy)*.0012)*(1-ease(t))*weight
                board.setScale(b.sx*(1+punch),b.sy*(1+punch))
                board.setPosition(b.x-(target.foot.x*b.sx+b.x)*punch+dir*dx*.26*kick,
                    b.y-(target.foot.y*b.sy+b.y)*punch+dy*.34*kick)
                this.focused=true
                return
            }
            const h=Math.max(a.height,target.height)
            const distance=Math.abs(target.foot.x-a.node.x)
            const close=(art.closeZoom/100)**2
            const zoom=painted?Math.min(close,cc.winSize.height/(b.sy*target.height*2.46),
                cc.winSize.width*.235/(b.sx*target.height)):
                Math.min(close,cc.winSize.width/(b.sx*(distance+2.7*h)))
            const x=painted?target.foot.x-dir*.265*cc.winSize.width/(b.sx*zoom):(target.foot.x+a.node.x)/2
            const y=painted?target.foot.y+(a.soloRain?.227:.273)*cc.winSize.height/(b.sy*zoom):
                (target.foot.y+target.height*.65+a.node.y)/2
            const focus=(painted?1:strength)*this.darkness,z=1+Math.max(0,zoom-1)*focus
            board.setScale(b.sx*z,b.sy*z)
            board.setPosition((b.x-(x*b.sx+b.x)*focus)*z,(b.y-(y*b.sy+b.y)*focus)*z)
            this.focused=true
        }else if(this.focused){
            board.setScale(b.sx,b.sy)
            board.setPosition(b.x,b.y)
            this.focused=false
        }
    }

    // A soft reflected wash separates dark sleeves from the black stage.
    private light(f:HuntFighter){
        const g=this.ground,h=f.height,n=f.node
        const intensity=this.darkness*n.opacity/255
        if(intensity<.04)return
        const color=this.fighters[this.current.hero].clip==="shenRain"?(f.hero?0xeb5e4e:0xffba8d):
            f.friendly?0x87cece:f.deity?.colors[3]??0xee8558
        for(let i=1;i<24;i++){
            const t=i/24
            g.fillColor=tint(color,4*intensity*Math.sin(Math.PI*t))
            g.ellipse(n.x,n.y,h*.92*t,h*.79*t)
            g.fill()
        }
    }

    private dash(now:number){
        const e=this.current,f=this.fighters[e.hero]
        if(now<e.at||now>=e.end||this.planted||f.illustrated||f.unit.ranged||PlayerManager.isForbidEffect)return
        const first=e.hits[0].at,last=e.hits[e.hits.length-1].at
        if(now>=first&&now<=last)return
        const outward=now<first,dir=outward?1:-1
        const t=outward?(now-e.at)/Math.max(1,first-e.at):(now-last)/Math.max(1,e.end-last)
        const k=Math.sin(Math.PI*approachRatio({phase:outward?0:2,progress:t}))
        if(k<.08)return
        const target=this.fighters[e.target].foot,from=f.foot
        const distance=Math.max(1,Math.hypot(target.x-from.x,target.y-from.y))
        const ux=dir*(target.x-from.x)/distance,uy=dir*(target.y-from.y)/distance
        const span=Math.min(distance*.36,1.3*f.height)*k
        const x=f.node.x-ux*f.height*.19,y=f.node.y-f.height*.12
        for(let i=0;i<4;i++){
            const offset=f.height*(i-1.5)*.115
            const color=f.deity?f.deity.colors[i]:
                i===1?0xffdc83:i===2?0xfff8ce:f.clip==="shenRain"?0xba221e:f.hero?0x145c54:0x781b16
            nib(this.ground,x-uy*offset-ux*span*.31,y+ux*offset-uy*span*.31,ux,uy,
                span*[.71,1,.84,.57][i],k*(i===1?3.8:1.7),tint(color,k*166))
        }
    }

    private contact(e:BattleAction,hit:BattleHit){
        const actor=this.fighters[e.hero],target=this.fighters[hit.target]
        this.hits++
        // The server resolves passives once per action. A combo, shadow or
        // jade hit may share the first timestamp without spending meter.
        if(this.battle.spiritMax&&hit===e.hits[0]){
            const from=opensBloom(actor.unit,e)?uiCopy.Duel.bloomOpen:actor.charge(e.heroMeter,!!e.crit)
            const to=target.charge(e.targetMeter,!!(e.immune||e.dodge||e.block))
            if(!from&&!to&&this.meterNotice===uiCopy.Duel.bloomOpen)this.meterNotice=""
            if(from||to)this.meterNotice=[from,to].filter(Boolean).join("　")
        }
        target.hit(e,hit,actor)
        if(e.immune||e.dodge)return
        if(hit.kind==="combo"){
            const pair=tables.progression.pairs.find(([a,b])=>a===e.hero&&this.fighters[b])
            if(pair)this.bond={at:hit.at,name:pair[2]}
        }
        if(actor.friendly){
            this.damage+=hit.damage
            this.byHero[e.hero]+=hit.damage
        }
        if(!actor.medium)this.s.fm.ink.impacts?.hit(skill(actor,e),e.kind==="ultimate",hit.kind==="combo")
    }

    private finish(){
        const e=this.pending
        if(!e)return
        this.pending=undefined
        this.resolved=e
        this.fields.finish(e)
        if(!e.frame)return
        for(const row of e.frame.after)this.fighters[row.id].settle(row,e)
        // Only attribute server-reported offensive procs. Do not count
        // shield absorption, team charge, lifesteal or healing as damage.
        for(const change of e.frame.changes||[]){
            if(change.side!==0||change.target>0||!["feather","bell","thunder","lamp"].includes(change.reason))continue
            const damage=Math.abs(change.amount)
            this.damage+=damage
            if(this.byHero[change.source]!=null)this.byHero[change.source]+=damage
        }
    }

    tick(){
        if(this.done)return true
        // The final portrait hand-off can change while the report is held.
        if(this.remaining&&this.frozenAt===this.elapsed&&this.cutIn<.88)return false
        this.frozenAt=this.remaining?this.elapsed:-1
        const now=this.s.time*1000+1e-6,begin=this.cursor
        while(this.cursor<this.cues.length&&this.cues[this.cursor].at<=now){
            const {action,hit,index:turn}=this.cues[this.cursor++]
            if(hit)this.contact(against(action,hit.target),hit)
            else{
                this.finish()
                this.pending=action
                this.fields.begin(action)
                this.turn=turn
                if(action.channel)for(const u of action.channel.state)this.fighters[u.id].sync(u)
                const actor=this.fighters[action.hero]
                this.planted=this.compact
                if(!this.planted&&action.kind==="ultimate")this.trails.length=0
                actor.begin(action,this.fighters[action.target],this.planted)
                if(actor.soloRain&&!this.rift)this.rift=new HuntRift(this.s.canvas)
                if(actor.illustrated&&!actor.soloRain&&!this.cast)this.prepareCast()
                // Legacy reports can name more than one recipient.
                this.targets.clear()
                for(const beat of action.hits)this.targets.add(beat.target)
                this.targets.forEach(id=>this.fighters[id].expect(action))
                if(actor.medium||actor.blade&&!this.planted&&action.kind==="normal")continue
                if(actor.illustrated&&!actor.soloRain&&this.painted(actor))continue
                const art=actor.style.art
                if(!this.planted&&!action.dodge&&!action.immune&&(art==="rain"||art==="tide")){
                    // Keep the exact number of descending swords and heavy
                    // sweeps, including a truncated finisher on a lethal blow.
                    const beats=action.kind==="ultimate"?action.hits:actor.beats
                    let index=0
                    for(const beat of beats){
                        if(beat.kind!==action.kind)continue
                        if(actor.echo)this.trails.push(new HuntBrushwork(actor,this.fighters[beat.target],action,beat,index,true))
                        this.trails.push(new HuntBrushwork(actor,this.fighters[beat.target],action,beat,index++))
                    }
                }else actor.beats.forEach((hit,index)=>{
                    if(actor.echo)this.trails.push(new Trail(actor,this.fighters[hit.target],action,index,true,this.planted))
                    this.trails.push(new Trail(actor,this.fighters[hit.target],action,index,false,this.planted))
                })
            }
        }
        if(this.pending&&now>=this.pending.end)this.finish()
        this.accents.clear()
        this.ground.clear()
        const focus=this.focus(now)
        const span=tables.stage[0].hurtMs
        const edge=Math.min(now-this.resumeAt,this.battle.decision?this.battle.durationMs-now:Infinity)
        const view=Math.min(1,Math.max(0,1-edge/span))
        for(const f of this.lineup)f.paint(now,focus,this.targets.has(f.unit.id),this.planted,this.darkness,view*view*(3-2*view),this.fields)
        this.fields.paint(now)
        const action=this.current,actor=this.fighters[action.hero]
        if(actor.sword&&!PlayerManager.isForbidEffect&&!action.dodge&&!action.immune)
            swordTrail(this.accents,actor.sword,actor.face,now-action.hits[0].at,actor.height)
        // If the drawings are unavailable, keep the original seat visible.
        if(this.darkness&&actor.illustrated&&!this.painted(actor))actor.node.opacity=255
        this.frameDuel(focus)
        this.dash(now)
        const onStage=this.darkness&&actor.illustrated&&actor.action===action&&(!actor.soloRain||now>=action.at+curtainMs(action))
        if(onStage&&!actor.soloRain){
            this.cast.paint(actor,this.fighters[action.target],now,this.darkness)
        }else this.cast?.hide()
        if(onStage&&actor.soloRain){
            this.rift.paint(this.ground,this.accents,actor,this.fighters[action.target],now,this.darkness,this.remaining)
        }else this.rift?.hide()
        let active=0
        for(const trail of this.trails)if(trail.paint(this.s,this.accents,now,this.ground))this.trails[active++]=trail
        this.trails.length=active
        if(this.battle.spiritMax&&!PlayerManager.isForbidEffect){
            const target=this.fighters[action.target]
            drawCounter(this.accents,action,now,target.node.x,target.node.y,target.height,target.face)
        }
        // Only one accent per auxiliary proc, even if it deals many ticks.
        if(!this.planted&&!PlayerManager.isForbidEffect)for(let i=begin;i<this.cursor;i++){
            const {action,hit,part}=this.cues[i]
            if(!hit||part===0||(hit.kind!=="jade"&&hit.kind!=="combo")||now-hit.at>=tables.stage[0].hurtMs)continue
            // Echo already struck from its own weapon. Legacy reports used
            // the spinning chord, which should never return on replay.
            if(hit.fx==="echo"||hit.fx==="chord"||hit.kind==="combo"&&hit.fx==="wildfire")continue
            const previous=action.hits[part-1]
            if(hit.kind===previous.kind&&hit.fx===previous.fx)continue
            const to=this.fighters[hit.target].body()
            const left=(action.end-now)/1000
            this.s.fx(hit.fx,to,to,31,Math.min(tables.martial.fxSeconds,left))
            if(hit.kind==="jade")this.s.fx("echo",to,to,23,Math.min(tables.stage[0].hurtMs/1000,left))
        }
        this.done=now>=this.battle.durationMs&&!this.finalCut?.active
        return this.done
    }

    dispose(){
        battleAtmosphere(this.s.canvas,undefined,0,undefined,this.s.huntView?.node)
        this.done=true
        this.darkness=this.remaining=0
        if(this.focused&&cc.isValid(this.s.canvas,true))this.frameDuel(0)
        this.rift?.dispose()
        this.cast?.dispose()
        this.inscription?.dispose()
        this.finalCut?.dispose()
        this.fields.dispose()
        for(const f of this.lineup)f.dispose()
        this.lineup.length=this.trails.length=0
        if(cc.isValid(this.shade.node,true))this.shade.node.destroy()
        if(cc.isValid(this.ground.node,true))this.ground.node.destroy()
        if(cc.isValid(this.accents.node,true))this.accents.node.destroy()
    }
}
