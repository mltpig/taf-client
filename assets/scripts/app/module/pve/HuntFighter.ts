import type HeroActor from "../../model/hero/HeroActor"
import {UI_ZORDER} from "../../../framework/utils/Enumer"
import {tables,HuntStyle,uiCopy,formatCopy} from "./ModuTables"
import {box,text} from "./BrushUi"
import PlayerManager from "../../manager/PlayerManager"
import type {BattleAction,BattleHit,BattleUnit,TurnState} from "./JadeService"
import {motion,homePoint,approachRatio,accents} from "./HuntMotion"
import {PaperActor} from "./HuntPaper"
import {impulse} from "./HuntPainting"
import {ease} from "./HuntInk"
import {drawShadow,drawFocus,drawVitals,drawMeter} from "./TurnMarks"
import MediumStage,{mediumPose} from "./MediumStage"
import {swordPose,defendPose} from "./SwordMotion"

// Lift at each contact follows the actual number of blows in the report.
// A crest carries the victim up, a dive pins it down, a drumbeat bounces
// once, and the fox draws it aloft before letting go.
type Deity={height:number,recoil:number,guard:number,normal:number,hits:number[],colors:number[]}
const deities:Record<string,Deity>={
    flood:  {height:.97,recoil:.85,guard:5,normal: 6,hits:[ 8,17, 5,-8],   colors:[0x0b3448,0x075766,0x299eaf,0x73e4c9]},
    cinder: {height:.89,recoil:1.1,guard:7,normal:-6,hits:[-5, 6,-3, 7,-9],colors:[0x60121c,0x9b261b,0xd7451f,0xffb337]},
    thunder:{height:1,  recoil:.54,guard:2,normal:-9,hits:[12,-13],        colors:[0x261f37,0x5b5d98,0xb6cdff,0xffcf61]},
    phantom:{height:.93,recoil:.95,guard:6,normal: 4,hits:[ 7,15,-6],     colors:[0x361b42,0x5e336c,0xb172ca,0xffccea]}
}

// Each unit owns a permanent seat. Only the current actor can cross
// the stage. The sprite, shadow and contact pins share one foot pivot.
export default class HuntFighter {
    readonly node:cc.Node
    readonly height:number
    readonly foot=cc.v2()
    private readonly scale:number
    readonly paper:PaperActor
    readonly echo:PaperActor
    // The report always addresses the boss as -1. Only visuals use its film id.
    readonly artId:number
    readonly deity?:Deity
    readonly style:HuntStyle
    beats:BattleHit[]=[]
    private count=0
    private approach=0
    private knock=0
    alternate=false
    clip=""
    launch:cc.Vec2
    illustrated=false
    soloRain=false
    private response=0
    private impulse:ReturnType<typeof impulse>
    private readonly shadow:cc.Node
    private readonly ready:cc.Node
    private readonly gauge:cc.Graphics
    private readonly rageLabel:cc.Label
    private readonly tally:cc.Label
    private facing:number
    private victim:HuntFighter
    private broken=-Infinity
    sword:ReturnType<typeof swordPose>
    get face(){return this.facing}
    get medium(){return this.paper.medium}
    get friendly(){return this.unit.id>0}
    get blade(){return this.artId===10001&&this.paper.sword}
    private planted=false
    private stepX=0
    private stepY=0
    private total=0
    private source:BattleAction
    private expected:BattleAction
    private incoming=-Infinity
    private finalAt=-Infinity
    private lastHit=-Infinity
    private strikes=0
    private trail=0
    private contact=-Infinity
    private force=0
    private rainBeat=-1
    private pending=""
    private tallyLag=30
    private shownAt=-Infinity
    private emphasis=false
    private fallAt=Infinity
    private pose:BattleAction
    action:BattleAction
    hp:number
    shield=0
    negative=""
    cell:number
    rage:number
    meter:number

    constructor(private canvas:cc.Node,readonly unit:BattleUnit,readonly hero:HeroActor,private max:number,private meterMax?:number){
        const id=unit.id,art=tables.stage[0]
        this.artId=id>0?id:-tables.enemies.find(e=>e.skin===unit.skin).id
        this.style=tables.styles.find(row=>row.id===this.artId)
        this.facing=id>0?1:-1
        this.hp=unit.hp
        this.rage=unit.rage
        this.meter=unit.meter??0
        if(id>0){
            // Mediums have no tower AI. They use the same painted child
            // and foot anchor, in a lightweight combat-only parent.
            this.node=hero?.node||box(canvas,"paper"+id,0,0,1,1)
            this.scale=art.heroScale/100
            const lane=Math.floor(unit.cell/tables.board[0].columns.length)
            this.height=art.heroHeight*(.89+lane*.06)
            if(hero)hero.bloodItem.active=false
            const number=this.node.getChildByName("heroIde")
            if(number)number.active=false
        }else{
            this.scale=1
            this.deity=deities[this.style.art]
            this.height=art.lordHeight*(this.deity?.height||1)
            this.node=box(canvas,"paper"+id,0,0,1,1)
        }
        this.paper=new PaperActor(this.node,this.artId,this.height/this.scale)
        if(id>0&&unit.echo){
            // Reuse this hero's exact film, including its grip and blade pins.
            // A second drawing never owns a seat, health bar or turn.
            this.echo=new PaperActor(canvas,id,this.height)
            this.echo.node.name="inkDouble"+id
            this.echo.node.color=cc.color(52,126,130)
        }
        const r=this.height*(this.friendly?.34:.4)
        const pad=this.shadow=box(canvas,"foot"+id,0,0,2*r,2*r)
        pad.zIndex=UI_ZORDER.hitDownZoder-2
        drawShadow(pad.addComponent(cc.Graphics),r)
        const ring=this.ready=box(pad,"focus",0,0,2*r,2*r)
        drawFocus(ring.addComponent(cc.Graphics),r,this.friendly)
        const n=box(canvas,"vitals"+id,0,0,id===-1?126:82,16)
        n.zIndex=UI_ZORDER.heroZoder+1
        this.gauge=n.addComponent(cc.Graphics)
        this.rageLabel=text(n,"",0,21,82,19,"#FFE476",true)
        const edge=this.rageLabel.node.addComponent(cc.LabelOutline)
        edge.width=3
        edge.color=cc.color(11,22,29)
        const counter=this.tally=text(canvas,"",0,0,meterMax?270:144,30,this.friendly?"#FFA384":"#FFF0BF",true)
        counter.node.zIndex=UI_ZORDER.flyZoder
        const outline=counter.node.addComponent(cc.LabelOutline)
        outline.width=3
        outline.color=cc.color(46,22,16)
        this.bars()
        this.cell=unit.cell
        this.foot.set(homePoint(unit))
        this.paint(0)
    }

    // Authoritative pre-attack snapshot, after any intervention. Keep the
    // original BattleUnit intact so the report can be played from turn one.
    sync(state:TurnState){
        if(state.hp>0&&this.hp===0){
            this.fallAt=Infinity
            this.contact=this.lastHit=this.finalAt=-Infinity
            this.knock=this.stepX=this.stepY=0
            this.action=this.source=undefined
            this.paper.node.color=cc.Color.WHITE
        }
        if(this.cell!==state.cell){
            this.cell=state.cell
            this.foot.set(homePoint({...this.unit,cell:this.cell}))
        }
        this.shield=state.shield
        this.negative=state.negative||""
        if(this.hp!==state.hp)this.hp=this.trail=state.hp
        this.rage=state.rage
        this.bars()
    }

    private remaining(now:number){
        const u=Math.max(0,Math.min(1,(now-this.lastHit-55)/tables.stage[0].hurtMs))
        return this.hp+Math.max(0,this.trail-this.hp)*(1-u)*(1-u)
    }

    settle(state:BattleAction["frame"]["after"][number],e:BattleAction){
        if(state.hp<this.hp){
            if(!state.hp)this.fallAt=e.end
            this.contact=e.end
            this.lastHit=e.end
        }
        this.hp=state.hp
        this.rage=state.rage
        this.shield=state.shield
        if(state.meter!=null)this.meter=state.meter
        this.bars()
    }

    charge(after:number,triggered:boolean){
        const p=this.unit.passive
        if(after==null||!p||!this.meterMax)return ""
        this.meter=after
        this.bars()
        const c=uiCopy.Duel,move=this.unit.name+" · "+p.name
        return triggered?formatCopy(c.stageProc,move,c[p.effect],"",after)
            :formatCopy(c.stageMeter,move,p.gain,"",after,this.meterMax)
    }

    private bars(remaining=this.hp){
        const g=this.gauge,w=g.node.width,maxHp=this.unit.hp
        g.clear()
        g.node.active=this.hp>0
        if(!this.hp)return
        drawVitals(g,w,this.friendly,this.unit,this.medium,this.hp/maxHp,remaining/maxHp,this.shield/maxHp,this.rage/this.max)
        this.rageLabel.string=uiCopy.Duel.rageMark+this.rage
        const p=this.unit.passive
        if(p&&this.meterMax)drawMeter(g,p.effect,this.meter,this.meterMax,p.gain,w,-14)
    }

    center(){
        return cc.v2(this.foot.x,this.foot.y+this.height/2)
    }
    body(){
        return cc.v2(this.node.x,this.node.y)
    }
    get shadowY(){return this.shadow.y}
    tip(echo=false){
        return (echo?this.echo:this.paper).grip(this.canvas,"edge")
    }
    grip(echo=false){
        const paper=echo?this.echo:this.paper
        const p=paper.grip(this.canvas)
        if(p)return p
        const n=echo?paper.node:this.node
        return cc.v2(n.x+this.facing*this.height*.23,n.y+(echo?this.height*.5:0))
    }

    origin(echo=false){
        if(this.style.pin==="edge"){
            const end=this.tip(echo)
            if(end)return end
        }
        return this.grip(echo)
    }

    dispose(){
        this.paper.dispose()
        this.echo?.dispose()
        if(!this.hero&&cc.isValid(this.node,true))this.node.destroy()
        for(const n of [this.shadow,this.gauge.node,this.tally.node])if(cc.isValid(n,true))n.destroy()
    }

    begin(e:BattleAction,target:HuntFighter,planted=false){
        this.victim=target
        this.launch=null
        this.planted=planted
        this.action=e
        // Mirrored hits are interleaved in the log. The posture and early
        // recovery of a lethal flurry depend on the owner's beat count only.
        this.pose=this.echo?{...e,hits:e.hits.filter(h=>h.kind===e.kind)}:e
        this.beats=accents(e)
        const art=tables.stage[0],style=this.style
        const major=e.kind==="ultimate"
        this.clip=major?style.finisher:style.routine[this.count%style.routine.length]
        this.illustrated=!this.medium&&!planted&&major&&e.hits.every(h=>h.target===target.unit.id)
        this.soloRain=this.illustrated&&this.clip==="shenRain"
        this.alternate=!major&&(this.clip.endsWith("Return")||["returnCut","shenWheel","lordTurn","thunderRam"].includes(this.clip)||this.unit.ranged&&this.count%2===1)
        if(!major)this.count++
        this.rage=e.rage
        this.bars()
        if(this.medium)return
        // The new strips open and close on the standing pose. Only Shen
        // still hands off midway through her separate sword wind-up.
        if(this.illustrated){
            if(this.soloRain)this.sample(this.clip+"0",.75)
            else this.sample("breath",0)
            return
        }
        // Keep space for the giant's shield and projecting axe. Strike
        // just below an upper-lane target to keep the shoulders off the HUD.
        const gap=Math.max(this.height,target.height)*art.spacingPct/100
        this.approach=(planted?7:this.unit.ranged?art.rangedStep:art.meleeStep)*style.stepPct/100
        const dx=target.foot.x-this.foot.x,dy=target.foot.y-this.foot.y
        const contact=this.hero&&!major&&!planted?
            this.paper.contact(this.clip,this.height,this.approach,this.style.risePct):null
        if(this.unit.ranged){
            if(contact)this.launch=cc.v2(this.foot.x+this.facing*contact.x,this.foot.y+contact.y)
            if(!planted){
                if(this.clip==="cinderDive")this.approach*=3.1
                if(this.clip==="floodRush")this.approach*=2.2
                if(this.clip==="phantomWisp")this.approach*=-1.35
            }
            // Compose the two players in a closer two-shot for the solo.
            // Keep the real seat, projectile origin and victim's pins intact.
            const solo=major&&!planted&&e.hits.every(h=>h.target===target.unit.id)
            this.stepX=solo?this.facing*Math.max(0,Math.abs(dx)-gap*3.8):0
            this.stepY=solo?dy*.68:0
        }else{
            // Retain the shield's extra width when facing a larger boss.
            const shield=Math.max(0,target.height-this.height)*art.spacingPct/100
            this.stepX=dx-this.facing*(contact?contact.x+shield:gap+this.approach)
            const ceiling=tables.abyss.enemy[1]+tables.board[0].lanes[0]+art.heroHeight
            // The overhead axe rises above the shoulders. Plant that
            // strike on the middle bank even when hitting the upper lane.
            this.stepY=Math.min(dy,this.clip==="lordBreak"||this.clip==="thunderStamp"?0:ceiling-this.height-this.foot.y)
        }
    }

    expect(e:BattleAction){
        this.expected=e
        this.incoming=e.hits.find(h=>h.target===this.unit.id)?.at??-Infinity
    }

    get miss(){return this.expected?.immune||this.expected?.dodge}

    hit(e:BattleAction,hit:BattleHit,source?:HuntFighter){
        const first=this.source!==e
        if(first){
            this.source=e
            this.tallyLag=source?.illustrated?0:30
            this.response=0
            this.total=this.strikes=0
            if(this.meterMax)this.tally.node.color=e.immune?cc.color(205,189,255):e.dodge?cc.color(143,255,233):
                e.crit?cc.color(255,153,82):e.block?cc.color(255,218,131):
                this.friendly?cc.color(255,163,132):cc.color(255,240,191)
            this.knock=source&&Math.sign(this.foot.x-source.foot.x)||-this.facing
            // An older report can include several recipients in one action.
            for(const h of e.hits)if(h.target===this.unit.id)this.finalAt=h.at
        }
        // Commit each hit immediately, including the shadow's same-frame hit.
        // Only named beats, spaced extras and the last contact drive the body.
        const separate=first||hit.at!==this.lastHit
        if(separate)this.strikes++
        this.total+=hit.damage
        this.trail=this.remaining(hit.at)
        this.lastHit=hit.at
        if(hit.absorbed&&this.shield===hit.absorbed)this.broken=hit.at
        this.shield=Math.max(0,this.shield-(hit.absorbed||0))
        this.hp=hit.hp
        this.rage=hit.rage
        if(this.trail===this.hp)this.bars() // A blocked hit can still grant rage.
        if(!this.hp)this.fallAt=hit.at
        const last=hit.at===this.finalAt
        const accent=hit.kind===e.kind&&source?source.beats.includes(hit):hit.at-this.contact>=tables.stage[0].holdMs
        if(separate&&(first||accent||last)){
            this.contact=hit.at
            const god=source?.deity
            if(god)this.response=e.kind==="ultimate"?god.hits[this.strikes-1]??0:god.normal
            this.emphasis=(e.kind==="ultimate"||hit.kind==="combo")&&!PlayerManager.isForbidEffect
            this.rainBeat=this.emphasis&&e.kind==="ultimate"&&source?.clip==="shenRain"&&!source.planted?
                source.beats.indexOf(hit):-1
            const beat=source?.beats.indexOf(hit)
            this.impulse=this.emphasis&&source?.illustrated&&beat>=0?impulse(source.style.art,beat):undefined
            const finish=this.emphasis?1.6:this.strikes>1?1.16:1
            this.force=this.rainBeat>=0?[.93,.74,.67,1.65][this.rainBeat]:last?finish:first?.86:.61
            if(this.miss){
                this.impulse=undefined
                this.force=0
            }
        }
        if(!this.tallyLag||hit.at===this.contact){
            const amount=(this.strikes>1?this.strikes+"击  ":"")+"-"+this.total
            if(this.meterMax){
                const c=uiCopy.Duel
                this.pending=[e.guard&&c.guarded,e.immune&&c.immune,e.dodge&&c.dodge,e.block&&c.block,e.crit&&c.crit,
                    !this.miss&&(this.total?amount:c.absorbed)].filter(Boolean).join(" ")
            }else this.pending=amount
        }
    }

    receiveDrawing(fade:number,top:number){
        this.paper.node.opacity=Math.round(255*(1-fade))
        const label=this.tally.node
        if(label.active)label.y+=Math.max(0,top+10-label.y)*fade
    }

    private showTally(now:number,blackout:number){
        // The illustrated swing and its updated total share the hit frame.
        const lag=this.tallyLag,mark=lag?this.contact:this.lastHit
        if(this.pending&&now>=mark+lag){
            this.tally.string=this.pending
            this.pending=""
            this.shownAt=mark+lag
        }
        const label=this.tally.node,elapsed=now-this.shownAt
        const final=this.shownAt===this.finalAt+lag
        const duration=final?540:410
        label.active=!PlayerManager.isForbidNumber&&elapsed<duration
        if(!label.active)return
        const u=elapsed/duration
        const rise=final?18*u*u:0
        const head=this.foot.y+this.height+50+rise
        const margin=!lag?blackout:0
        const top=Math.min(223,head)
        if(this.friendly&&!blackout){
            const dx=this.foot.x<tables.abyss.enemy[0]-370?49:-49
            label.setPosition(this.foot.x+dx,this.foot.y+this.height*.53+rise)
        }
        else label.setPosition(this.foot.x-this.facing*(22+37*margin),top+(head+15-top)*margin)
        const visibility=this.source?.end>now?1:1-blackout
        label.opacity=Math.round(255*Math.min(1,(duration-elapsed)/135)*visibility)
        const pop=Math.max(0,1-elapsed/100)
        label.scale=((this.emphasis?1.03:.92)+(final?.18:.08)*pop*pop)*(1-.19*margin)
        if(this.meterMax&&this.tally.string.length>10)label.scale*=.83
    }

    paint(now:number,focus=0,subject=false,compact=true,blackout=0,decision=0,fields?:MediumStage){
        if(!this.hp||now>=this.action?.end)this.action=undefined
        const e=this.action,art=tables.stage[0],age=now-this.contact
        const brace=!e&&!this.miss&&this.hp&&this.incoming>now?Math.max(0,1-(this.incoming-now)/art.holdMs):0
        const quiet=e||subject?0:focus
        const dead=Math.max(0,Math.min(1,(now-this.fallAt)/art.fallMs))
        const holding=e&&this.illustrated
        const stagger=holding||this.source?.immune||this.source?.dodge?0:Math.max(0,1-age/art.hurtMs)
        const poseTime=e&&this.hero&&!this.planted&&!this.unit.ranged&&e.kind==="normal"&&e.hits.length?
            this.paper.strikeTime(now,e.hits[0].at):now
        this.sword=this.blade&&e&&!this.planted?
            swordPose(this.paper,this,this.victim,this.facing,e,poseTime,this.clip,false):null
        const frame=e&&!holding&&!this.medium&&!this.sword&&motion(this.pose,poseTime,this.unit.ranged,this.clip,!this.planted)
        if(frame&&e.kind==="normal")this.paper.alignNormal(frame)
        const major=e?.kind==="ultimate"
        const idle=(now/art.breathMs+Math.abs(this.artId)*.317)%1
        if(this.medium){
            const state=fields?.pose(this.unit.id,now)||{}
            mediumPose(this.paper,state,e,now,!this.hp,dead,stagger,idle)
            if(this.echo)mediumPose(this.echo,state,e,now,!this.hp,dead,stagger,idle)
        }else if(!this.hp)this.sample("fall",dead)
        else if(this.sword)this.sample(this.sword.clip,this.sword.progress)
        else if(frame?.interrupted&&frame.phase===2&&this.clip==="shenRain"&&frame.progress<.34){
            // Finish a lethal thrust in its actual pose, never the fourth cut.
            this.sample("shenRain1",(this.beats.length-1)/3)
        }else if(frame&&!(frame.interrupted&&frame.phase===2))this.sample(this.clip+frame.phase,frame.progress)
        else if(stagger&&!frame)this.sample("flinch",1-stagger)
        else if(!holding)this.sample("breath",idle)

        const stance=this.sword||(this.artId===10002&&!e&&this.hp&&subject&&
            defendPose(this.paper,this,this.unit.id,this.facing,this.expected,now,this.broken))
        const u=this.sword?this.sword.advance:frame&&!this.planted?approachRatio(frame):0
        const push=frame?frame.travel*this.approach:0
        // Set the guard on the paper's local foot. The actual seat never moves.
        this.paper.node.opacity=255
        this.paper.node.x=-this.facing*brace*3/this.scale
        this.paper.node.angle=-this.facing*brace*(this.deity?.guard||4)
        const painted=this.paper.illustrated
        const compression=painted?1:1-.035*brace
        this.paper.node.scaleY=this.paper.zoom*compression
        const pressure=this.source?.block ? .32 : this.source?.crit ? 1.45 : 1
        const recoil=pressure*this.force*(this.deity?.recoil||1)*(stagger>.8?.6+2*(1-stagger):stagger*stagger/.64)
        const t=this.emphasis&&!holding?Math.min(1,age/art.shakeMs):1
        // One current of force: the sweep lifts, the rain bears down and
        // the closing burst drives outwards. No sideways return on hit 3.
        const beat=this.rainBeat,side=this.knock
        const shake=side*Math.sin(2*Math.PI*t)*(1-t)*art.shake*this.force*.65
        // Pull the three lanes into view above the manual command sheet.
        // Only painted coordinates change. Moves still use the server cells.
        const gather=this.friendly?decision:0
        const [top,middle]=tables.board[0].lanes
        const north=tables.abyss.enemy[1]+top
        // Stagger adjacent lanes so the upper health bar clears the next face.
        const staggerX=(this.foot.y-north+top-middle)*art.depthShift/100*gather
        // The weapon takes the weight immediately. Let the shoulder follow
        // a fraction later, then return to the exact foot anchor.
        const force=this.impulse
        const body=force?recoil/Math.max(.01,this.force):0
        const snap=body*Math.min(1,.68+age/38)
        const drive=force?body*force[0]:recoil*art.recoil
        // A single sidestep spans the entire move. The blade, projectiles
        // and ground painting keep aiming at the original occupied seat.
        const incoming=subject&&this.expected?.dodge?this.expected:undefined
        const dodge=incoming?ease((now-this.incoming+128)/128)*ease((incoming.hits[incoming.hits.length-1].at+178-now)/178):0
        const x=stance?stance.x:this.foot.x+this.stepX*u+this.facing*(push-50*dodge)+side*drive+this.knock*dead*1.5*art.recoil+shake+staggerX
        const ground=stance?stance.y:this.foot.y+this.stepY*u+(north-this.foot.y)*.45*gather
        const acting=this.planted?.38:1
        // An illustrated collapse has its own weight transfer and landing.
        // Keep recoil, knockback and the fade independent of body proportions.
        const tumble=painted?0:dead
        const scale=stance?1:(1+((frame?.zoom||1)-1)*acting)*(1-tumble*.2)*(1-.37*gather)
        const jump=this.unit.ranged||this.clip==="lordBreak"||this.clip==="thunderStamp"?0:
            this.clip==="thunderRam"?.16:major?1.24:.74
        const arc=art.leap*4*u*(1-u)*jump
        const heave=beat===0?8:beat===1?22:beat===2?-9:beat===3?4:this.response
        const lift=stance?0:(frame?.lift||0)*this.style.risePct/100*acting+arc+(force?body*force[1]:heave*recoil)+14*dodge
        const angle=stance||(!this.hp&&painted)?0:
            this.facing*(frame?.tilt||0)*acting-side*(force?snap*force[2]:recoil*7)-this.knock*tumble*32
        const radians=angle*Math.PI/180,radius=this.height*.5*scale
        this.node.setPosition(x-Math.sin(radians)*radius,ground+Math.cos(radians)*radius+lift-tumble*18)
        this.node.scale=scale*this.scale
        if(!painted&&force&&age>=0&&age<112){
            // Compress along the blow, rebound past the resting shape, then
            // hand the motion back to the regular flinch on the same foot.
            const mass=Math.min(1,Math.hypot(force[0],force[1])/27)
            const hard=.134*mass*Math.cos(age*.047)*(1-age/112)**2
            const axis=Math.abs(force[1])>Math.abs(force[0])*.73?1:-1
            this.node.scaleX*=1+hard*axis
            this.node.scaleY*=1-hard*axis
        }
        this.node.angle=angle
        const opacity=(1-dead*dead)*(1-.84*quiet)
        const veil=holding?1-blackout:1
        this.node.opacity=Math.round(opacity*255*veil)
        this.shadow.opacity=Math.round(opacity*255*(1-blackout))
        if(dead>0&&dead<1)this.paper.node.color=cc.color(255-174*dead,255-154*dead,255-149*dead)
        // Keep spectators and their weapons behind the veil. Their films
        // stay live so the formation can return to the exact same pose.
        const seats=blackout?UI_ZORDER.hitDownZoder-512:UI_ZORDER.actorZoder
        const depth=e?UI_ZORDER.heroZoder:subject?UI_ZORDER.heroZoder-1:seats-Math.round(ground)
        if(this.node.zIndex!==depth)this.node.zIndex=depth
        if(this.echo){
            const n=this.echo.node
            n.setPosition(x-this.height*(.46+.11*u)-this.facing*brace*3,ground+lift-tumble*18+this.height*(.15+.09*u)*(1-.37*gather))
            n.setScale(this.echo.zoom*scale,this.echo.zoom*scale*compression)
            n.angle=angle+this.paper.node.angle
            n.opacity=Math.round(opacity*(e?200*veil:165*(1-blackout)))
            if(n.zIndex!==depth-1)n.zIndex=depth-1
        }
        this.shadow.setPosition(x-shake,ground)
        this.shadow.active=blackout<1
        this.shadow.scale=1-.5*Math.min(1,Math.max(0,lift)/this.height)
        this.ready.active=!!e&&this.hp>0
        this.ready.scale=compact?1:1+.04*Math.sin(now*.006)
        // Leave no bar above an empty seat during a charge.
        this.gauge.node.setPosition(x-shake,ground+this.height*(1-.37*gather)+19)
        if(this.hp&&this.trail>this.hp){
            const remaining=this.remaining(now)
            this.bars(remaining)
            if(remaining===this.hp)this.trail=this.hp
        }
        const transit=this.unit.ranged?0:4*u*(1-u)
        this.gauge.node.active=!!this.hp&&transit<.6&&quiet<.5&&blackout<1
        this.gauge.node.opacity=Math.round(255*Math.max(0,1-quiet*2)*(1-blackout))
        this.showTally(now,blackout)
    }

    private sample(clip:string,time:number){
        this.paper.sample(clip,time)
        this.echo?.sample(clip,time)
    }
}
