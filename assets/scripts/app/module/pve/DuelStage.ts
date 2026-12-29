import {releasePage,turnPage} from "./TurnTexture"
import PlayerManager from "../../manager/PlayerManager"
import {box,button,text,theme} from "./BrushUi"
import type {Attack,Hit,Unit,Round,Spirit} from "./DuelService"
import {impactInk} from "./HuntBrushwork"
import {accents,approachRatio,beatTime,Cue,curtainMs,motion,stageClock,timeline} from "./HuntMotion"
import {PaperActor} from "./HuntPaper"
import MediumStage,{against,mediumPose} from "./MediumStage"
import {longestPath} from "./MediumActions"
import {swordPose,defendPose,swordTrail} from "./SwordMotion"
import {signature,hasMissile,missile} from "./HuntSignatures"
import {drawShadow,drawFocus,drawVitals,drawMeter,drawCounter,opensBloom} from "./TurnMarks"
import {InkScene,ease} from "./HuntInk"
import {impulse,accentIndex} from "./HuntPainting"
import HuntPigment from "./HuntPigment"
import HuntRift from "./HuntRift"
import ShanhaiArt from "./ShanhaiArt"
import ShanhaiCast from "./ShanhaiCast"
import {moves} from "./ShanhaiMoves"
import {score} from "./HuntCastScore"
import {DuelWash,recoilWeight} from "./DuelFeedback"
import {skillFocus,skillFx} from "./SkillFx"
import InkTitle from "./InkTitle"
import FinalCut from "./FinalCut"
import {battleAtmosphere} from "./BattleAtmosphere"
import {formatCopy,HuntStyle,tables,uiCopy} from "./ModuTables"

const clamp=(t:number)=>Math.min(1,Math.max(0,t))
const paper=theme.white,gold=theme.gold
const tint=(hex:string)=>new cc.Color().fromHEX(hex)
const z={body:10,plate:20,victim:30,actor:40,effects:50,number:60,button:70}
const avoided=(e:Attack)=>e?.immune||e?.dodge
const spread=(e:Attack)=>e?.frame?.beast&&e.frame.events.length>1?e.frame.events:undefined
// The caster's film and hit stops have one entry per beat, even when
// several victims share it. Keep the primary's guard and dodge flags.
function castPath(e:Attack){
    const paths=spread(e)
    return paths?{...e,hits:longestPath(paths).hits}:e
}
const shen=10001
type Guardians={max:number,spirits:Spirit[]}

// Project five feet onto a receding plane. The two back ranks are
// staggered so that even large beasts leave room for the next health bar.
// Use seat order within each rank, independent of the player's viewpoint.
function stagePlaces(units:Unit[]){
    const places:Record<number,cc.Vec2>={}
    const {numbers,columns}=tables.board[0]
    const frames=[[-126,-79],[-275,28],[-292,-190],[-438,0],[-471,-221]]
    for(const sign of [1,-1]){
        const team=units.filter(u=>u.id*sign>0).sort((a,b)=>numbers[a.cell]-numbers[b.cell])
        for(let i=1;i+1<team.length;i+=2){
            const row=(u:Unit)=>Math.floor(u.cell/columns.length)
            if(row(team[i])>row(team[i+1]))[team[i],team[i+1]]=[team[i+1],team[i]]
        }
        team.forEach((u,i)=>places[u.id]=cc.v2(frames[i][0],frames[i][1]))
    }
    return places
}

function outlined(parent:cc.Node,size:number,width:number,color:string){
    const label=text(parent,"",0,0,width,size,color,true)
    const line=label.node.addComponent(cc.LabelOutline)
    line.color=cc.color(45,29,26)
    line.width=3
    label.node.zIndex=z.number
    label.node.active=false
    return label
}

// Keep the original 34:20 anticipation / release ratio, but place the
// contact on the recorded hit. Hit stops also freeze the body and the light.
function beastPose(e:Attack,now:number){
    const first=e.hits[0].at
    const t=clamp((now-e.at)/Math.max(1,first-e.at))
    const charge=ease(t*54/34),flight=clamp((t*54-34)/20)
    const squeeze=charge*(1-flight)
    const recover=ease((now-first)/Math.max(1,e.end-first))
    return {charge,flight,squeeze,step:-18*squeeze+34*flight*(1-recover)}
}

// The sign belongs to the server seat. Only the projection changes for the
// second player. In particular, exchanging perspectives never swaps rows.
class Duelist {
    readonly beast:ShanhaiArt
    readonly body:cc.Node
    readonly heroId:number
    readonly paper:PaperActor
    readonly style:HuntStyle
    readonly tap:cc.Node
    private readonly base:cc.Node
    private readonly plate:cc.Node
    private readonly outline:cc.Node
    private readonly bar:cc.Graphics
    private readonly ring:cc.Node
    private readonly aim:cc.Node
    private readonly tally:cc.Label
    private readonly ward:cc.Node
    private readonly name:cc.Label
    private choosing=false
    private identified=false
    readonly height:number
    readonly foot=cc.v2()
    readonly face:number
    unit:Unit
    private clip=""
    contact:cc.Vec2
    private incoming:Attack
    private lastHit=-Infinity
    get lastContact(){return this.lastHit}
    private force:ReturnType<typeof impulse>
    private total=0
    private track=0
    private marked=false
    private broken=-Infinity
    sword:ReturnType<typeof swordPose>
    get hp(){return this.unit.hp}

    constructor(root:cc.Node,id:number,side:number,private rageMax:number,tap:(id:number)=>void,
        private guardians?:Guardians,beast?:cc.Node,private place?:cc.Vec2){
        this.height=tables.stage[0].heroHeight*(place?1.22-(place.y+79)*.00085:.80)
        const face=this.face=(id>0)===(side===0)?1:-1
        const ally=face>0
        if(beast){
            // Campaign species and mirrored duel heroes use different ID spaces.
            this.beast=beast.getComponentInChildren(ShanhaiArt)
            this.heroId=this.beast?.filmId||0
            if(this.heroId)this.style=tables.styles.find(s=>s.id===this.heroId)
            this.body=beast
            beast.parent=root
            beast.active=true
        }else{
            this.heroId=Math.abs(id)
            this.style=tables.styles.find(s=>s.id===this.heroId)
            this.paper=new PaperActor(root,this.heroId,this.height)
            this.body=this.paper.node
        }
        this.body.name="duelist"+id
        this.base=box(root,"ground"+id,0,0,1,1)
        const radius=this.height*(beast?.44:.35)
        drawShadow(this.base.addComponent(cc.Graphics),radius)
        this.ring=box(this.base,"ring",0,1,1,1)
        drawFocus(this.ring.addComponent(cc.Graphics),radius,ally)
        this.aim=box(root,"mark"+id,0,0,1,1)
        this.aim.zIndex=z.plate
        const arrows=this.aim.addComponent(cc.Graphics)
        for(const s of [-1,1]){
            for(const i of [0,1]){
                arrows.fillColor=tint(i?ally?theme.strong:theme.red:paper)
                arrows.moveTo(s*(43+i*5),0)
                arrows.lineTo(s*(67-i*3),17-i*6)
                arrows.lineTo(s*(67-i*3),-17+i*6)
                arrows.close();arrows.fill()
            }
        }
        this.plate=box(root,"vitals"+id,0,0,112,38)
        this.plate.zIndex=place?z.effects+4:z.plate
        this.outline=box(this.plate,"available",-face*7,-1,108,34)
        const edge=this.outline.addComponent(cc.Graphics)
        edge.lineWidth=2.5
        edge.strokeColor=tint(paper)
        edge.roundRect(-54,-17,108,34,9);edge.stroke()
        this.name=text(this.plate,"",place?0:-face*18,place?23:26,place?136:100,place?22:18,paper,true)
        const stroke=this.name.node.addComponent(cc.LabelOutline)
        stroke.color=cc.color(11,22,29,246)
        stroke.width=3
        this.bar=box(this.plate,"bars",0,0,1,1).addComponent(cc.Graphics)
        this.ward=box(root,"ward"+id,0,0,1,1)
        this.ward.zIndex=z.victim
        const g=this.ward.addComponent(cc.Graphics)
        g.lineWidth=3
        g.strokeColor=cc.color(228,146,61,205)
        g.ellipse(0,0,43,51);g.stroke()
        g.strokeColor=cc.color(255,240,168)
        g.ellipse(0,0,40,48);g.stroke()
        this.tally=outlined(root,place?32:26,295,paper)
        this.tally.node.name="duelTally"+id
        this.tap=button(root,"duelUnit"+id,0,0,139,place?137:118,()=>tap(id))
        this.tap.zIndex=z.button
    }

    sync(unit:Unit){
        this.choosing=false
        this.unit={...unit}
        const {columns,lanes}=tables.board[0],row=lanes[Math.floor(unit.cell/columns.length)]
        const depth=row-lanes[1]
        // Leave a clear strip on the left for the turn rail on either side.
        if(this.place)this.foot.set(cc.v2(26+this.place.x*this.face,this.place.y))
        else this.foot.set(cc.v2(26+this.face*(columns[unit.cell%columns.length]*1.14+86+depth*.46),depth*.93-45))
        const {x,y}=this.foot
        this.tap.setPosition(x,y+this.height*.62)
        this.tap.name="duelUnit"+unit.id
        this.tap.active=!!unit.hp
        this.plate.setPosition(x,y+this.height+(this.place?19:16))
        this.aim.setPosition(x,y+this.height*.5)
        this.identified=!this.place
        this.incoming=undefined
        this.lastHit=-Infinity
        this.broken=-Infinity
        this.track=unit.hp
        this.tally.node.active=false
        this.meters()
    }

    deciding(drill:boolean){
        this.choosing=true
        if(!drill)this.tap.name="duelTarget"+this.unit.id
        this.caption(true)
    }

    select(available:boolean,marked:boolean){
        this.marked=marked
        this.outline.active=available||marked
        this.name.node.color=tint(marked?gold:this.place?this.face>0?"#ADFFF0":"#FFBDA7":paper)
        this.plate.scale=marked?1.08:1
    }

    begin(action:Attack){
        if(this.style){
            const {finisher,routine}=this.style
            // Round-based alternation is stable on a fresh connection.
            this.clip=action.kind==="ultimate"?finisher:routine[(action.round-1)%routine.length]
            const art=tables.stage[0],step=this.unit.ranged?art.rangedStep:art.meleeStep
            this.contact=this.paper&&!this.paper.medium&&this.heroId>0&&action.kind!=="ultimate"?
                this.paper.contact(this.clip,this.height,step*this.style.stepPct/100,this.style.risePct):null
        }
        this.unit.rage=action.rage
        this.meters()
    }

    hit(action:Attack,hit:Hit,actor:Duelist){
        if(action!==this.incoming){
            this.total=0
            this.track=this.unit.hp
            this.incoming=action
        }
        this.force=undefined
        if(actor.style&&hit.kind==="ultimate"&&!avoided(action)){
            const hits=action.hits.filter(h=>h.kind==="ultimate")
            this.force=impulse(actor.style.art,accentIndex(actor.heroId,hits.indexOf(hit),hits.length))
        }else if(actor.beast?.sheet&&action.kind==="ultimate"&&!avoided(action)){
            this.force=moves[-actor.unit.id].force[action.hits.indexOf(hit)]
        }
        // Rematch followups have their own source and damage. Never count
        // them as a blade of the ultimate or label its total as a proc.
        const extra=hit.kind==="combo"?uiCopy.Hunt.link:hit.kind==="jade"?uiCopy.Growth.proc:""
        if(!extra)this.total+=hit.damage
        this.lastHit=hit.at
        this.unit.hp=hit.hp
        this.unit.rage=hit.rage
        if(hit.absorbed&&this.unit.shield===hit.absorbed)this.broken=hit.at
        this.unit.shield=Math.max(0,this.unit.shield-(hit.absorbed||0))
        const c=uiCopy.Duel
        const words=extra?[extra]:[action.guard&&c.guarded,action.immune&&c.immune,action.dodge&&c.dodge,
            action.crit&&c.crit,action.block&&c.block]
        const damage=extra?hit.damage:this.total
        if(!avoided(action))words.push(damage?"-"+damage:c.absorbed)
        this.tally.string=words.filter(Boolean).join(" ")
        this.tally.node.color=tint(action.immune?"#CDBDFF":action.dodge?"#8FFFE9":action.crit?"#FF9952":
            action.block?gold:this.face>0?"#FFAA97":"#FFDF8D")
        this.meters()
    }

    settle(state:Attack["frame"]["after"][number],e:Attack){
        // Follow-up damage, healing and shields are already included by Go.
        if(state.hp<this.unit.hp){
            this.lastHit=e.end
            this.incoming=e
            this.force=undefined
            this.tally.string=""
        }
        this.unit.hp=state.hp
        this.unit.rage=state.rage
        this.unit.shield=state.shield
        if(state.meter!=null)this.unit.meter=state.meter
        this.meters()
    }

    charge(after:number,bonus:number,triggered:boolean){
        const {passive,id}=this.unit
        if(after==null||!passive||!this.guardians?.max)return ""
        this.unit.meter=after
        this.meters()
        const c=uiCopy.Duel,spirit=this.guardians.spirits?.[id>0?0:1]
        const boost=bonus&&spirit?" "+spirit.name+"+"+bonus:""
        return triggered?formatCopy(c.stageProc,passive.name,c[passive.effect],boost,after)
            :formatCopy(c.stageMeter,passive.name,passive.gain,boost,after,this.guardians.max)
    }

    private caption(identified:boolean){
        this.identified=identified
        const c=uiCopy.Duel,u=this.unit
        const mark=c.rageMark+u.rage
        this.name.string=identified?[!this.place&&u.guard&&c.guardMark,u.name,mark].filter(Boolean).join(" "):mark
    }

    private meters(trail=this.track){
        const {hp,rage,shield,maxHp}=this.unit
        const g=this.bar
        g.clear()
        this.plate.active=hp>0
        this.ward.active=hp>0&&shield>0
        this.tap.active=hp>0
        if(!hp)return
        const width=this.place?94:78
        drawVitals(g,width,this.face>0,this.unit,this.paper?.medium,hp/maxHp,trail/maxHp,shield/maxHp,rage/this.rageMax)
        this.caption(this.identified)
        if(this.place)return
        const {passive,id,meter=0}=this.unit
        if(passive&&this.guardians?.max){
            const spirit=this.guardians.spirits?.[id>0?0:1]
            const gain=passive.gain+(spirit?.effect===passive.effect?spirit.bonus:0)
            drawMeter(g,passive.effect,meter,this.guardians.max,gain,width,-14)
        }
    }

    castAt(x:number,y:number){
        this.body.opacity=0
        this.base.setPosition(x,y)
    }

    paint(clock:number,now:number,attack:Attack,victim:Duelist,focus:number,fields:MediumStage,
        scene?:InkScene,cut=0,pose?:ReturnType<typeof beastPose>){
        const u=this.unit,art=tables.stage[0],age=now-this.lastHit
        const acting=attack?.hero===u.id,target=this===victim||attack?.hits.some(h=>h.target===u.id)
        const node=this.body,base=this.base,plate=this.plate
        const dead=u.hp?0:clamp(age/art.fallMs)
        const flinch=avoided(this.incoming)?0:clamp(1-age/art.hurtMs)
        const quiet=acting||target?0:this.place&&attack?.kind==="normal"?focus*.3:focus
        const pulse=Math.sin(clock*.006)
        const solo=acting&&scene
        const poseTime=acting&&this.contact&&!u.ranged&&attack.hits.length?
            this.paper.strikeTime(now,attack.hits[0].at):now
        this.sword=acting&&this.heroId===shen&&attack.kind==="normal"?
            swordPose(this.paper,this,victim,this.face,attack,poseTime,this.clip,victim.heroId===10002):null
        const action=acting&&this.paper&&!this.paper.medium&&!solo&&!this.sword&&motion(attack,poseTime,u.ranged,this.clip)
        if(action&&attack.kind==="normal")this.paper.alignNormal(action)
        const major=acting&&attack.kind==="ultimate"
        if(this.paper){
            if(this.paper.medium)mediumPose(this.paper,fields.pose(u.id,now),acting?attack:null,now,!u.hp,dead,flinch,
                (clock/art.breathMs+this.heroId*.317)%1)
            else if(this.sword)this.paper.sample(this.sword.clip,this.sword.progress)
            else if(solo)this.paper.sample("breath",0)
            else if(action&&(!action.interrupted||action.phase!==2))this.paper.sample(this.clip+action.phase,action.progress)
            else if(!u.hp)this.paper.sample("fall",dead)
            else if(flinch)this.paper.sample("flinch",1-flinch)
            else this.paper.sample("breath",(clock/art.breathMs+this.heroId*.317)%1)
        }else if(this.beast){
            // Hold the actual contact, then fold or arch according to the blow.
            // A blocked weapon never throws the defender's head back.
            const brace=this.incoming?.block||this.force?.[0]<0
            const hurt=age>=104?3:age<36||brace?1:2
            // With full effects off, use the same brief gesture for the
            // ultimate, still tied to its own recorded first contact.
            this.beast.perform(pose?attack:undefined,now,dead&&age>=90?3:flinch?hurt:0)
        }

        let {x,y}=this.foot,lift=0
        const stride=this.sword?this.sword.advance:action&&!u.ranged?approachRatio(action):0
        if(action){
            const step=(u.ranged?art.rangedStep:art.meleeStep)*this.style.stepPct/100
            const reach=this.contact?.x??(this.height*art.spacingPct/100+step)
            x+=stride*(victim.foot.x-x-this.face*reach)+this.face*step*action.travel
            y+=stride*(victim.foot.y-y)
            const rise=action.lift*this.style.risePct/100
            lift=rise+art.leap*4*stride*(1-stride)*(major?1:.65)
            if(y>0)lift*=1-clamp(y/180)
        }else if(pose)x+=this.face*pose.step
        const pressure=flinch?recoilWeight(age/art.hurtMs)*(this.incoming.block ? .32 : this.incoming.crit ? 1.45 : 1):0
        const recoil=pressure*art.recoil*(this.incoming?.kind==="ultimate"?1.4:1)
        const force=!acting&&this.force&&!PlayerManager.isForbidEffect?this.force:null
        const power=pressure*.7
        // A single sidestep spans a whole flurry, including its hit stops.
        const incoming=target&&against(attack,u.id)
        if(incoming?.dodge){
            const hits=incoming.hits
            const dodge=ease((now-hits[0].at+128)/128)*ease((hits[hits.length-1].at+178-now)/178)
            x-=this.face*50*dodge
            lift+=14*dodge
        }
        x-=this.face*((force?power*force[0]:recoil)+dead*16)
        if(force)lift+=power*force[1]
        const stance=this.sword||(this.heroId===10002&&u.hp&&this.paper&&
            defendPose(this.paper,this,u.id,this.face,attack,now,this.broken))
        if(stance){x=stance.x;y=stance.y;lift=0}
        // The drawn fall already unfolds the legs and lands on the ground.
        // Keep its registered size and floor while the original fade runs.
        const tumble=this.paper?.illustrated?0:dead
        const size=(this.paper?.zoom??1)*(stance?1:action?action.zoom:1)*(1-tumble*.24)
        const close=target?cut:0
        if(close){
            x+=(-this.foot.x-this.face*339)*close
            y+=(-163-this.foot.y)*close
        }
        node.setPosition(x,y+lift-tumble*13)
        // The supplied beast bodies face left with their feet at the origin.
        const scale=size*(1+close)
        if(this.paper)node.setScale(this.face*scale,scale)
        else{
            // Beast sheets are prepared at one nominal size by ShanhaiBattle.
            const depth=this.place?this.height/(art.heroHeight*1.22):1
            node.setScale(-this.face*scale*depth,scale*depth)
        }
        node.angle=stance||(!u.hp&&this.paper?.illustrated)?0:
            this.face*((action?action.tilt:0)+(force?power*force[2]:pressure*6)+tumble*32)
        node.opacity=Math.round(255*(1-quiet*.46)*(1-dead*dead)*(acting?1-cut:1))
        const layer=acting?z.actor:target?z.victim:z.body+Math.floor((120-y)/70)
        if(node.zIndex!==layer)node.zIndex=layer
        base.setPosition(x,y)
        base.opacity=node.opacity
        base.scale=1-.45*clamp(lift/this.height)
        this.ward.setPosition(x,y+lift+this.height*.5*(1+close))
        this.ward.scale=1+close
        this.ward.opacity=Math.round(node.opacity*(.8+.18*pulse))
        // A quiet edge identifies legal targets. Only the chosen unit gets
        // moving pointers, so it remains distinct during the decision.
        this.ring.active=this.marked||acting
        this.ring.scale=this.marked?1.14+.03*pulse:1+.045*pulse
        this.aim.active=this.marked
        this.aim.scaleX=1-.055*pulse
        // Graphics retain their own vertex alpha in Creator 2. Use a hard
        // cut for the whole plate when its owner leaves the seat.
        if(this.track>u.hp&&u.hp){
            const t=clamp((age-40)/art.hurtMs)
            if(t===1)this.track=u.hp
            this.meters(u.hp+(this.track-u.hp)*(1-t)*(1-t))
        }
        plate.active=u.hp>0&&stride<.15&&cut<.08&&(!scene||focus<.35)
        if(this.place){
            const identified=this.choosing||acting||!!target||this.marked
            if(this.identified!==identified)this.caption(identified)
            this.name.node.color=tint(acting||this.marked||u.rage>=this.rageMax?gold:this.face>0?"#BEFFE2":"#FFD4BB")
        }
        const label=this.tally.node
        label.active=!!this.tally.string&&age<480&&!PlayerManager.isForbidNumber&&(!cut||target)
        if(label.active){
            label.opacity=Math.min(255,Math.round((480-age)*1.75))
            // The top lane has no headroom. Keep its face visible by
            // floating the number just behind the far shoulder.
            const beast=target&&scene&&attack.hero<0&&scene.id<10000
            const offset=this.foot.y>0?(beast?(Math.abs(this.foot.x)>415?-156:135):73):25
            const sx=this.foot.x-this.face*offset
            const rise=beast?32+Math.max(0,lift):22
            label.setPosition(Math.max(-498,Math.min(498,sx*(1-close)-this.face*332*close)),
                Math.min(219,this.foot.y+this.height+rise+age*.055)*(1-close)+close*(103+age*.07))
            if(this.place&&!close){
                const sx=this.foot.x-this.face*67
                label.setPosition(Math.max(-472,Math.min(562,sx)),this.foot.y+this.height*.42+age*.078)
            }
            label.scale=(this.incoming.kind==="ultimate"?1.1:.94)+.21*flinch*flinch+close*.25
            if(this.tally.string.length>=10)label.scale*=.8
            else if(beast&&this.foot.y>0)label.scale*=.85
        }
    }
}

function glow(g:cc.Graphics,x:number,y:number,r:number){
    for(let i=4;i>=1;i--){
        g.fillColor=cc.color(255,255,249,i===1?253:109-i*19)
        g.circle(x,y,r*(.17+i*.26));g.fill()
    }
    g.fillColor=cc.color(255,255,255,237)
    for(let i=0;i<16;i++){
        const a=i*Math.PI/8,d=i%2?r*.21:i%4?r*.85:r*1.44
        const px=x+d*Math.cos(a),py=y+d*Math.sin(a)
        if(!i)g.moveTo(px,py)
        else g.lineTo(px,py)
    }
    g.close();g.fill()
}

function beastLight(g:cc.Graphics,a:Duelist,v:Duelist,e:Attack,pose:ReturnType<typeof beastPose>,now:number){
    const {charge,flight}=pose
    const x=a.body.x+a.face*32,y=a.body.y+a.height*.56
    if(!flight)return glow(g,x,y,9+charge*23)
    const tx=v.foot.x,ty=v.foot.y+v.height*.56
    if(flight<1){
        const tail=Math.max(0,flight-.24)
        const px=x+(tx-x)*flight,py=y+(ty-y)*flight+66*flight*(1-flight)
        g.lineWidth=12
        g.strokeColor=cc.color(255,250,217,178)
        g.moveTo(x+(tx-x)*tail,y+(ty-y)*tail+66*tail*(1-tail))
        g.lineTo(px,py);g.stroke()
        glow(g,px,py,19)
    }else if(!avoided(e)){
        // A chain of blows has one wind-up, with a flash at each contact.
        const age=now-v.lastContact
        if(age<155)glow(g,tx,ty,(1-age/155)*(e.kind==="ultimate"?74:54))
    }
}

// One action can contain a dense flurry. All hits are consumed separately,
// even when the visible trail only accents a few distinct contacts.
class Stroke {
    private from:cc.Vec2
    private to:cc.Vec2
    private release:number
    constructor(private a:Duelist,private v:Duelist,private event:Attack,private hit:Hit,private part:number){
        const u=a.unit
        this.release=u.ranged?beatTime(event,hit,true):hit.at-Math.min(tables.stage[0].hurtMs,(hit.at-event.at)*.38)
    }

    draw(g:cc.Graphics,now:number){
        const {a,v,event,hit,part}=this,major=event.kind==="ultimate",ranged=a.unit.ranged
        const span=tables.stage[0].hurtMs
        if(now<this.release||now>=hit.at+span)return
        const launched=ranged&&!major&&hasMissile(a.style.art)
        if(!this.from&&launched&&!part&&a.contact){
            this.from=cc.v2(a.foot.x+a.face*a.contact.x,a.foot.y+a.contact.y)
        }
        if(!this.from||!ranged&&now<hit.at){
            this.from=a.paper.grip(g.node,a.style.pin==="edge"?"edge":"weapon")||
                cc.v2(a.paper.node.x,a.paper.node.y+a.height*.5)
        }
        if(!this.to||now<hit.at)this.to=cc.v2(v.foot.x,v.foot.y+v.height*.56)
        const from=this.from,to=this.to,side=part%2?-a.face:a.face
        const u=now<hit.at?(now-hit.at)/Math.max(1,hit.at-this.release):(now-hit.at)/span
        const dx=to.x-from.x,dy=to.y-from.y
        const arc=ranged?Math.max(0,Math.min(135,Math.abs(dx)*.3,4*(221-Math.max(from.y,to.y)))):0
        const t=1+Math.min(0,u),age=Math.max(0,u),fade=1-age
        const x=from.x+dx*t,y=from.y+t*(dy+arc*(1-t))
        const angle=Math.atan2(dy+arc*(1-2*t),dx)
        const dir=angle+(ranged?0:side*.65)
        const scale=(major?1.28:1)*fade
        const width=ranged?6:12
        const reach=Math.min(Math.hypot(dx,dy)*t,ranged?104:78)*scale
        const rain=a.style.art==="rain"
        const edge=rain?0x650e1e:a.face>0?0x123742:0x6e1920
        const light=rain?0xff4930:a.face>0?0x77ffdc:0xffc25e
        if(reach>1&&(!launched||u>=0)){
            const sx=Math.cos(dir),sy=Math.sin(dir)
            const bend=ranged?.05:.47*side
            for(const i of [0,1,2]){
                const rgb=[edge,light,0xfff6cb][i]
                const w=width*scale*[1,.68,.28][i],h=bend*reach
                const px=x-sx*reach*.54,py=y-sy*reach*.54
                g.fillColor=cc.color(rgb>>16,(rgb>>8)&255,rgb&255,Math.round(fade*238))
                g.moveTo(x,y)
                g.quadraticCurveTo(px-sy*(h+w),py+sx*(h+w),x-sx*reach,y-sy*reach)
                g.quadraticCurveTo(px-sy*(h-w),py+sx*(h-w),x,y)
                g.fill()
            }
        }
        if(rain&&major){
            // An oblique scarlet blade lands for each real sword contact.
            // A lethal early contact therefore cuts the rain short too.
            const sx=side*(to.y>150?.94:.38),sy=to.y>150?-.34:-.925
            const tx=to.x+sx*(19+92*u),ty=to.y+sy*(19+92*u)
            for(const i of [0,1]){
                const w=(i?2:5)*fade,len=(i?49:62)*fade
                g.fillColor=i?cc.color(255,228,147,Math.round(fade*255)):cc.color(172,25,19,Math.round(fade*239))
                g.moveTo(tx,ty)
                g.lineTo(tx-sx*len*.78-sy*w,ty-sy*len*.78+sx*w)
                g.lineTo(tx-sx*len,ty-sy*len)
                g.lineTo(tx-sx*len*.78+sy*w,ty-sy*len*.78-sx*w)
                g.close();g.fill()
            }
        }else if(launched&&u<0)missile(g,a.style.art,x,y,angle,t,a.height/a.style.filmHeight)
        else signature(g,a.style.art,from,to,u,major,side,arc)
        if(u>=0&&!avoided(event))impactInk(g,to.x,to.y,dir,age,event.crit?1.85:major?1.65:1.1,edge,light)
    }
}

export default class DuelStage {
    public speed=1
    public brisk=false
    private readonly root:cc.Node
    private readonly fighters:Record<number,Duelist>={}
    private readonly seats:Duelist[]=[]
    private readonly fx:cc.Graphics
    private readonly under:cc.Graphics
    private readonly shade:cc.Graphics
    private readonly marks:cc.Graphics
    private readonly pigment:HuntPigment
    private readonly beasts:ShanhaiCast
    private readonly rift:HuntRift
    private readonly atlases:cc.Texture2D[]=[]
    private disposed=false
    private elapsed=0
    private reportTime:(elapsed:number)=>number
    private readonly ink=new InkScene()
    private readonly wash=new DuelWash()
    private readonly inscription:InkTitle
    private finalCut:FinalCut
    private readonly title:cc.Label
    private readonly orders:cc.Label[]
    private clock=0
    private now=0
    private cues:Cue[]=[]
    private cursor=0
    private playing:Round
    private active:Attack
    private cast:Attack
    private strokes:Stroke[]=[]
    private done:()=>void
    onAction?:(event:Attack)=>void
    onAwaken?:(id:number)=>void
    private opening=0
    private showMeters:(lines:string[],attack:Attack,resolved?:boolean)=>void
    private fields:MediumStage

    constructor(parent:cc.Node,units:Unit[],side:number,rageMax:number,onTap:(id:number)=>void,
        private skillNames:Record<number,string>={},guardians?:Guardians,beastBodies?:Record<number,cc.Node>){
        // A campaign supplies every negative seat. Verify the whole set
        // before transferring ownership of nodes or allocating hero films.
        if(beastBodies)for(const u of units){
            if(u.id<0&&!cc.isValid(beastBodies[u.id],true))throw Error("Missing beast body "+u.id)
        }
        this.root=box(parent,"duelStage",0,0,1280,720)
        const layout=Object.keys(skillNames).length?null:stagePlaces(units)
        for(const u of units){
            const f=new Duelist(this.root,u.id,side,rageMax,id=>{if(!this.playing)onTap(id)},guardians,
                u.id<0?beastBodies?.[u.id]:undefined,layout?.[u.id])
            this.fighters[u.id]=f
            this.seats.push(f)
        }
        this.fx=box(this.root,"duelInk",0,0,1,1).addComponent(cc.Graphics)
        this.fx.node.zIndex=z.effects+2
        this.under=box(this.root,"duelWash",0,0,1,1).addComponent(cc.Graphics)
        this.under.node.zIndex=z.victim-3
        this.shade=box(this.root,"duelVeil",0,0,1,1).addComponent(cc.Graphics)
        this.shade.node.zIndex=z.victim-4
        this.marks=box(this.root,"duelCounter",0,0,1,1).addComponent(cc.Graphics)
        this.marks.node.zIndex=z.effects+3
        if(this.seats.some(f=>f.heroId===shen)){
            this.rift=new HuntRift(this.root)
            this.rift.root.zIndex=z.victim-2
            this.rift.flare.zIndex=z.effects
        }
        // The duel can be entered without first mounting a boss/tower scene.
        for(const path of ["inkFx/riverArts","inkFx/current"]){
            turnPage(path).then(atlas=>{
                if(this.disposed||!cc.isValid(this.root,true))return releasePage(atlas)
                this.atlases.push(atlas)
            },err=>cc.warn(path,err))
        }
        this.pigment=new HuntPigment(this.root,z.effects-1,true)
        if(beastBodies)this.beasts=new ShanhaiCast(this.root,z.effects-1)
        this.inscription=new InkTitle(this.root,z.number-1)
        this.title=outlined(this.root,29,203,gold)
        this.orders=[0,1].map(seat=>outlined(this.root,24,111,seat===side?"#91F6E1":"#FFA887"))
        this.sync(units)
        this.fx.schedule(this.tick,0)
    }

    sync(units:Unit[]){
        this.finalCut?.dispose()
        this.finalCut=undefined
        this.showMeters=undefined
        this.playing=this.active=this.cast=this.done=undefined
        this.cues.length=this.cursor=this.now=this.elapsed=this.strokes.length=0
        this.fx.clear()
        this.under.clear()
        this.title.node.active=false
        for(const label of this.orders)label.node.active=false
        for(const unit of units)this.fighters[unit.id].sync(unit)
        if(!this.fields)this.fields=new MediumStage(this.root,this.seats,1,z.effects+1)
        this.fields.reset()
        this.opening=0
        this.select([],0)
        this.paint()
    }

    targetNode(id:number){return this.fighters[id].tap}

    deciding(drill=false){for(const f of this.seats)f.deciding(drill)}

    skip(){
        if(this.playing&&!this.finalCut){
            this.elapsed=this.playing.playbackMs||this.playing.durationMs
            this.tick(0)
        }
    }

    select(available:number[],selected:number){
        for(const f of this.seats)f.select(available.includes(f.unit.id),f.unit.id===selected)
    }

    play(round:Round,done:()=>void,showMeters?:(lines:string[],attack:Attack,resolved?:boolean)=>void,victory=false){
        this.sync(round.start)
        if(victory)this.finalCut=FinalCut.create(this.root.parent,round.events)
        this.playing=round
        this.done=done
        this.showMeters=showMeters
        this.cues=timeline(round.events)
        // stageClock indexes the artwork by hero ID. Keep the signed IDs in
        // the original cues for all state and targeting. Normal impacts
        // borrow their stop from recovery, even in an all-normal round.
        // Preserve the direct clock for legacy unbudgeted ultimates.
        this.reportTime=round.playbackMs>round.durationMs||round.events.every(e=>e.kind==="normal")
            ?stageClock(round.events.map(e=>{
                const f=this.fighters[e.hero]
                return {...castPath(e),hero:f.heroId||-e.hero}
            }),round.durationMs,-1,round.playbackMs||round.durationMs,id=>moves[id]?.stops)
            :elapsed=>Math.min(round.durationMs,elapsed)
        this.tick(0)
    }

    private begin(e:Attack){
        this.finish()
        this.active=e
        this.cast=castPath(e)
        this.fields.begin(e)
        this.onAction?.(e)
        const f=this.fighters[e.hero]
        f.begin(e)
        const id=f.heroId
        const illustrated=f.paper&&e.kind==="ultimate"&&(id===shen?this.rift?.blade.ready:this.pigment.available(id))
        this.strokes=!f.paper||f.paper.medium||illustrated||id===shen&&f.paper.sword&&e.kind==="normal"?
            []:accents(e).map((h,i)=>new Stroke(f,this.fighters[h.target],e,h,i))
        this.title.node.active=!this.onAction&&e.kind==="ultimate"
        if(this.title.node.active){
            const foe=this.fighters[e.target]
            this.title.string=f.unit.ultimate
            this.title.node.color=tint(f.face>0?"#A5FFE4":"#FFBF95")
            this.title.node.setPosition(0,foe.foot.y>0?-95:177)
        }
    }

    private finish(){
        const e=this.active
        if(!e)return
        this.fields.finish(e)
        if(e.frame){
            for(const row of e.frame.after)this.fighters[row.id].settle(row,e)
            this.showMeters?.(["",""],e,true)
        }
        this.active=this.cast=undefined
        this.title.node.active=false
    }

    private paint(){
        const attack=this.active,foe=attack&&this.fighters[attack.target],now=this.now
        const paths=spread(attack)
        const artist=attack&&this.fighters[attack.hero]
        const major=attack?.kind==="ultimate"&&!PlayerManager.isForbidEffect
        const sheet=major&&artist.beast?.sheet
        const id=sheet?-attack.hero:artist?.heroId
        const scene=major&&(sheet||this.pigment.available(id))?this.ink:null
        const pose=artist&&!artist.paper&&!scene?beastPose(attack,now):undefined
        const rain=major&&id===shen&&this.rift?.blade.ready
        let focus=attack?clamp(Math.min(now-attack.at,attack.end-now)/tables.stage[0].holdMs):0
        if((scene||rain)&&this.playing.playbackMs){
            const last=attack.hits[attack.hits.length-1].at
            const exit=Math.max(1,Math.min(145,(attack.end-last)*.72))
            focus=ease(Math.min((now-attack.at)/Math.max(1,curtainMs(attack)),
                (attack.end-now)/exit,(last+260-now)/155))
        }
        if(sheet)scene.time(id,artist.unit.ultimate,this.cast,now,moves[id].lead[2])
        else if(scene){
            const card=score[id],windup=attack.hits[0].at-attack.at
            scene.time(id,artist.style.art,this.cast,now,card.flight*clamp(windup*.69/card.windup))
        }
        const cut=rain?focus:0
        this.root.zIndex=cut?1:0
        this.root.setPosition(0,0)
        this.root.scale=1
        this.shade.clear()
        const cast=major&&artist.paper?attack:undefined
        const lettered=this.inscription.paint(artist?.paper?.medium?cast:undefined,now,artist?.face)
        if(lettered)this.title.node.active=false
        // Sword rain pulls the victim into a close-up. Keep the ink reflection
        // anchored to that projected seat rather than the vacated formation.
        const light=rain?{
            foot:cc.v2(foe.foot.x*(1-cut)+339*artist.face*cut,foe.foot.y*(1-cut)-163*cut),
            height:foe.height*(1+cut)
        }:foe
        const lit=battleAtmosphere(this.root,cast,now,light)
        if(cast&&!lit){
            const {tint,veilAlpha}=skillFx(id)
            const alpha=Math.round(255*veilAlpha*skillFocus(attack,now))
            if(alpha){
                this.shade.node.zIndex=0
                this.shade.fillColor=cc.color(tint>>16,tint>>8&255,tint&255,alpha)
                this.shade.rect(-4096,-2048,8192,4096);this.shade.fill()
            }
        }
        this.marks.clear()
        this.fx.clear()
        this.under.clear()
        for(const f of this.seats)f.paint(this.clock,now,attack,foe,focus,this.fields,scene,cut,f===artist?pose:undefined)
        this.fields.paint(now)
        if(this.onAwaken&&!attack){
            const owner=this.seats.find(f=>this.fields.pose(f.unit.id,now).awake!=null)
            const id=owner?owner.unit.id:0
            if(id&&id!==this.opening)this.onAwaken(id)
            this.opening=id
        }
        if(!scene||sheet&&this.pigment.node.active)this.pigment.hide()
        if(!sheet)this.beasts?.hide()
        if(!rain)this.rift?.hide()
        this.fx.node.scaleX=this.under.node.scaleX=rain?artist.face:1
        if(!this.playing)return
        if(scene){
            const foot=foe.foot
            const drawing=sheet?this.beasts:this.pigment
            if(sheet)this.beasts.draw(scene,sheet,artist.face,focus,artist.foot,foot,artist.height,artist.beast.beats)
            else{
                // In the campaign Bifang strikes four times. The other four
                // returning lords retain their raid beat counts.
                const total=id>0?tables.units.find(row=>row.id===id).beats:
                    id===-5?4:tables.enemies.find(row=>row.id===-id).beats
                const unit=artist.height*(id===10025?1.04:1.32)
                this.pigment.draw(scene,total,artist.face,focus,artist.foot,foot,artist.height,unit)
            }
            const v=foe.body
            if(foe.unit.hp<=0&&foe.paper?.illustrated){
                // The guard sheet has no landing. Show the live fall from
                // the lethal beat, in the same layer as the previous guard.
                this.pigment.receiver.active=false
                v.zIndex=this.pigment.receiver.zIndex
            }else if(!foe.paper||avoided(attack)||scene.end>=tables.stage[0].hurtMs)this.pigment.receiver.active=false
            else if(this.pigment.respond(scene,foe.heroId,artist.face,v.x,v.y,foe.height,
                v.opacity/255,foe.unit.hp<=0,drawing.node,
                sheet?this.beasts.reaction(scene,foe.unit.hp<=0,attack.block):
                    attack.block&&scene.index>=0&&scene.end<104?1:undefined)){
                // The replacement drawing has the same foot pivot as the live
                // defender. Keep its shoulder turn and fall through the swap.
                this.pigment.receiver.angle=v.angle
                const scale=Math.abs(v.scaleY)/foe.paper.zoom
                this.pigment.receiver.setScale(-artist.face*scale,scale)
                v.opacity=0
            }
            artist.castAt(drawing.x,drawing.ground)
            // Pivot around the actual contact and leave the fixed HUD still.
            const kick=sheet?moves[id].force[scene.index]:impulse(scene.art,accentIndex(id,scene.index,scene.hits.length))
            let pivot=attack
            if(paths){
                pivot=paths.find(e=>!avoided(e)&&e.hits.length>scene.index)
                for(const e of paths){
                    if(scene.index>=e.hits.length)continue
                    const v=this.fighters[e.target]
                    this.wash.spread(this.fx,scene,e,artist.face,artist.foot,v.foot,v.height,focus)
                    this.wash.draw(this.fx,scene,e,artist.face,v.foot,v.height,focus,kick)
                }
            }else if(!avoided(attack))this.wash.draw(this.fx,scene,attack,artist.face,foot,foe.height,focus,kick)
            if(kick&&scene.index>=0&&pivot&&!avoided(pivot)){
                const foot=this.fighters[pivot.target].foot
                const t=clamp(scene.dt/110)
                const weight=focus*(pivot.block ? .4 : pivot.crit ? 1.24 : 1)
                const pulse=(1-t)**2*Math.cos(t*6.5)*weight
                const zoom=Math.min(.037,Math.hypot(...kick)*.0012)*(1-ease(t))*weight
                this.root.scale=1+zoom
                this.root.setPosition(-foot.x*zoom+artist.face*kick[0]*.26*pulse,-foot.y*zoom+kick[1]*.34*pulse)
            }
        }else if(major&&artist.paper?.medium){
            // One recoil per reported beat. A guard reduces the kick and
            // later strikes pivot on a survivor if the first target fell.
            const hits=attack.hits
            let h:Hit
            for(const hit of hits){
                if(hit.at>now)break
                if(hit.at!==h?.at&&(hit.damage||hit.absorbed))h=hit
            }
            if(h&&now-h.at<97){
                const t=(now-h.at)/97,foot=this.fighters[h.target].foot
                const accent=h.at===hits[hits.length-1].at?1:h.at===hits[0].at?.8:.32
                const power=focus*accent*(against(attack,h.target).block?.55:1)
                const zoom=.014*(1-ease(t))*power
                const shock=power*(1-t)**2*Math.cos(t*6.5)
                this.root.scale=1+zoom
                this.root.setPosition(-foot.x*zoom+artist.face*(id===10038?4:1)*shock,
                    -foot.y*zoom-(id===10036?6:3)*shock)
            }
        }else if(rain){
            // Project the same 16:9 sword shot on either bank. Only the art
            // is mirrored. Labels, hit IDs and the original seats stay put.
            const face=artist.face,v=foe.body,height=foe.height*2
            this.rift.root.scaleX=this.rift.flare.scaleX=face
            const target={foot:cc.v2(339,-163),node:{x:v.x*face,y:v.y+height*.5},height,miss:avoided(attack)}
            this.rift.paint(this.under,this.fx,{action:attack,beats:accents(attack)},target,now,cut,0,this.root)
            if(now<attack.hits[0].at-215)v.opacity=Math.round(v.opacity*(1-cut))
        }
        this.title.node.opacity=Math.round(255*focus)
        if(!PlayerManager.isForbidEffect){
            if(pose&&artist.beast?.strike){
                this.beasts.normal(-attack.hero,artist.beast.strike,artist.face,artist.body,foe.foot,
                    artist.height,pose.flight,now-attack.hits[0].at,avoided(attack))
            }else if(pose){
                if(paths&&pose.flight)for(const e of paths)beastLight(this.fx,artist,this.fighters[e.target],e,pose,now)
                else beastLight(this.fx,artist,foe,attack,pose,now)
            }
            for(const stroke of this.strokes)stroke.draw(this.fx,now)
            if(artist?.sword&&!avoided(attack))
                swordTrail(this.fx,artist.sword,artist.face,now-attack.hits[0].at,artist.height)
            if(paths){
                for(const e of paths){
                    const v=this.fighters[e.target]
                    drawCounter(this.marks,e,now,v.body.x,v.body.y+v.height*.5,v.height,v.face)
                }
            }else if(attack){
                const h=foe.height*(1+cut)
                drawCounter(this.marks,attack,now,foe.body.x,foe.body.y+h*.5,h,foe.face)
            }
        }
        this.playing.orders?.forEach((order,i)=>{
            const target=this.fighters[order.target],label=this.orders[i]
            const age=now/tables.stage[0].calloutMs
            label.node.active=age<1&&!!target&&!!this.skillNames[order.skill]
            if(!label.node.active)return
            const other=this.playing.orders[1-i]
            const shift=order.target===other.target?(i?1:-1)*16:0
            label.string=this.skillNames[order.skill]
            label.node.setPosition(target.foot.x-target.face*52,target.foot.y+36+shift+age*10)
            label.node.opacity=Math.round(255*clamp(3*(1-age)))
        })
    }

    private tick=(dt:number)=>{
        if(this.playing&&this.speed===0&&dt>0)return
        const round=this.playing
        if(!round){
            this.clock+=dt*1000
            this.now+=dt*1000
            this.paint()
            return
        }
        // Shorten repeated opening attacks only. Keep first contacts, guard
        // interceptions and ultimates on the player's selected playback rate.
        const quick=this.brisk&&this.active?.kind==="normal"&&this.active.at>0&&!this.active.guard
        this.elapsed+=dt*1000*(quick?2:this.speed)
        const report=this.elapsed>=(round.playbackMs||round.durationMs)?round.durationMs:this.reportTime(this.elapsed)
        const previous=this.now
        this.now=this.finalCut?this.finalCut.sample(report,dt):report
        this.clock+=this.finalCut?.active?this.now-previous:dt*1000
        // Drain the entire possibly skipped interval on slow frames or resume.
        while(this.cursor<this.cues.length&&this.cues[this.cursor].at<=this.now){
            const cue=this.cues[this.cursor++],e=round.events[cue.index]
            if(!cue.hit){this.begin(e);continue}
            const target=this.fighters[cue.hit.target]
            // All segments share a single pair of committed meter updates.
            if(cue.hit===e.hits[0]){
                const actor=this.fighters[e.hero],seat=e.hero>0?0:1
                const lines=["",""]
                lines[seat]=opensBloom(actor.unit,e)?uiCopy.Duel.bloomOpen:actor.charge(e.heroMeter,e.heroBonus,!!e.crit)
                lines[1-seat]=target.charge(e.targetMeter,e.targetBonus,!!(e.block||avoided(e)))
                if(this.showMeters)this.showMeters(lines,e)
            }
            const incoming=against(e,cue.hit.target)
            if(spread(e)&&incoming.target!==e.target&&incoming.hits[0]===cue.hit)
                target.charge(incoming.targetMeter,0,!!(incoming.block||avoided(incoming)))
            target.hit(incoming,cue.hit,this.fighters[e.hero])
        }
        if(this.active&&this.now>=this.active.end)this.finish()
        this.paint()
        if(this.now<round.durationMs||this.finalCut?.active)return
        const done=this.done
        this.showMeters=undefined
        this.playing=this.done=undefined
        this.pigment.hide()
        this.fx.clear()
        this.under.clear()
        for(const label of this.orders)label.node.active=false
        done()
    }

    destroy(){
        if(cc.isValid(this.fx,true))this.fx.unschedule(this.tick)
        this.finalCut?.dispose()
        battleAtmosphere(this.root,undefined,0)
        this.disposed=true
        this.inscription.dispose()
        this.fields.dispose()
        this.pigment.dispose()
        this.beasts?.dispose()
        this.rift?.dispose()
        for(const f of this.seats)f.paper?.dispose()
        // Keep the two common FX pages through a campaign map switch. As
        // with keepPartyForRetry, the next fight can acquire its own ref
        // before Creator drops the decoded textures and fetches them again.
        const pages=this.atlases.splice(0)
        const release=()=>pages.forEach(releasePage)
        if(this.beasts)setTimeout(release,10000)
        else release()
        if(cc.isValid(this.root,true))this.root.destroy()
    }
}
