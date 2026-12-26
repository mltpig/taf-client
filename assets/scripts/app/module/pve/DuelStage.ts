import PlayerManager from "../../manager/PlayerManager"
import {box,button,inkStroke,text,theme} from "./BrushUi"
import type {Attack,Hit,Unit,Round,Spirit} from "./DuelService"
import {impactInk} from "./HuntBrushwork"
import {accents,approachRatio,beatTime,Cue,curtainMs,motion,stageClock,timeline} from "./HuntMotion"
import {PaperActor} from "./HuntPaper"
import {signature} from "./HuntSignatures"
import {drawMeter,drawCounter,opensBloom} from "./TurnMarks"
import {InkScene,ease} from "./HuntInk"
import {impulse,accentIndex} from "./HuntPainting"
import HuntPigment from "./HuntPigment"
import HuntRift from "./HuntRift"
import HuntPortrait from "./HuntPortrait"
import ShanhaiArt from "./ShanhaiArt"
import ShanhaiCast from "./ShanhaiCast"
import {moves} from "./ShanhaiMoves"
import {score} from "./HuntCastScore"
import {formatCopy,HuntStyle,tables,uiCopy} from "./ModuTables"

const clamp=(t:number)=>Math.min(1,Math.max(0,t))
const ink=theme.ink,wine="#773D35",paper=theme.white,gold="#FFDA83"
const tint=(hex:string)=>new cc.Color().fromHEX(hex)
const z={body:10,plate:20,victim:30,actor:40,effects:50,number:60,button:70}
const avoided=(e:Attack)=>e?.immune||e?.dodge
const shen=10001
type Guardians={max:number,spirits:Spirit[]}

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
    private readonly tap:cc.Node
    private readonly base:cc.Node
    private readonly plate:cc.Node
    private readonly outline:cc.Node
    private readonly bar:cc.Graphics
    private readonly ring:cc.Node
    private readonly aim:cc.Node
    private readonly ready:cc.Node
    private readonly tally:cc.Label
    private readonly guard:cc.Node
    private readonly ward:cc.Node
    private readonly name:cc.Label
    readonly height=tables.stage[0].heroHeight*.86
    readonly foot=cc.v2()
    readonly face:number
    unit:Unit
    private clip=""
    private incoming:Attack
    private lastHit=-Infinity
    get lastContact(){return this.lastHit}
    private force:ReturnType<typeof impulse>
    private total=0
    private track=0
    private marked=false

    constructor(root:cc.Node,id:number,side:number,private rageMax:number,tap:(id:number)=>void,
        private guardians?:Guardians,beast?:cc.Node){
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
        const shade=this.base.addComponent(cc.Graphics)
        shade.fillColor=cc.color(58,39,31,66)
        shade.ellipse(0,0,44,9);shade.fill()
        shade.fillColor=cc.color(28,23,19,65)
        shade.ellipse(0,1,32,6);shade.fill()

        this.ring=box(this.base,"ring",0,1,1,1)
        const circle=this.ring.addComponent(cc.Graphics)
        circle.fillColor=ally?cc.color(36,173,139,94):cc.color(206,59,41,88)
        circle.ellipse(0,0,51,12);circle.fill()
        for(const w of [5,2]){
            circle.lineWidth=w
            circle.strokeColor=tint(w===2?gold:ally?ink:wine)
            circle.ellipse(0,0,51,12);circle.stroke()
        }
        this.aim=box(root,"mark"+id,0,0,1,1)
        this.aim.zIndex=z.plate
        const arrows=this.aim.addComponent(cc.Graphics)
        for(const s of [-1,1]){
            for(const i of [0,1]){
                arrows.fillColor=tint(i?ally?theme.jade:theme.red:paper)
                arrows.moveTo(s*(43+i*5),0)
                arrows.lineTo(s*(67-i*3),17-i*6)
                arrows.lineTo(s*(67-i*3),-17+i*6)
                arrows.close();arrows.fill()
            }
        }
        this.plate=box(root,"vitals"+id,0,0,112,38)
        this.plate.zIndex=z.plate
        inkStroke(this.plate,112,38,ally?ink:wine)
        this.outline=box(this.plate,"available",0,-1,116,44)
        const edge=this.outline.addComponent(cc.Graphics)
        edge.lineWidth=4
        edge.strokeColor=tint(paper)
        edge.roundRect(-58,-22,116,44,8);edge.stroke()
        this.name=text(this.plate,"",0,7,94,20,paper,true)
        this.bar=box(this.plate,"bars",0,0,1,1).addComponent(cc.Graphics)
        this.guard=box(this.plate,"guard",face*51,5,25,25)
        inkStroke(this.guard,27,28,"#E7B868")
        text(this.guard,uiCopy.Duel.guardMark,0,0,24,19,"#4C3027",true)
        this.ready=box(this.plate,"rage",-face*51,5,25,25)
        inkStroke(this.ready,27,28,"#FFDF7E")
        text(this.ready,uiCopy.Duel.rageMark,0,0,24,19,"#712517",true)
        this.ward=box(root,"ward"+id,0,0,1,1)
        this.ward.zIndex=z.victim
        const g=this.ward.addComponent(cc.Graphics)
        g.lineWidth=3
        g.strokeColor=cc.color(228,146,61,205)
        g.ellipse(0,0,43,51);g.stroke()
        g.strokeColor=cc.color(255,240,168)
        g.ellipse(0,0,40,48);g.stroke()
        this.tally=outlined(root,26,295,paper)
        this.tally.node.name="duelTally"+id
        this.tap=button(root,"duelUnit"+id,0,0,139,137,()=>tap(id))
        this.tap.zIndex=z.button
    }

    sync(unit:Unit){
        this.unit={...unit}
        const {columns,lanes}=tables.board[0],row=lanes[Math.floor(unit.cell/columns.length)]
        const depth=row-lanes[1]
        this.foot.set(cc.v2(this.face*(columns[unit.cell%columns.length]*1.32+98+depth*.24),depth*1.07))
        const {x,y}=this.foot
        this.tap.setPosition(x,y+31)
        this.tap.active=!!unit.hp
        this.plate.setPosition(x,y-17)
        this.aim.setPosition(x,y+this.height*.5)
        this.name.string=unit.name
        this.incoming=undefined
        this.lastHit=-Infinity
        this.track=unit.hp
        this.tally.node.active=false
        this.meters()
    }

    select(available:boolean,marked:boolean){
        this.marked=marked
        this.outline.active=available||marked
        this.name.node.color=tint(marked?gold:paper)
        this.plate.scale=marked?1.08:1
    }

    begin(action:Attack){
        if(this.style){
            const {finisher,routine}=this.style
            // Round-based alternation is stable on a fresh connection.
            this.clip=action.kind==="ultimate"?finisher:routine[(action.round-1)%routine.length]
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
        this.unit.shield=Math.max(0,this.unit.shield-(hit.absorbed||0))
        const c=uiCopy.Duel
        const words=extra?[extra]:[action.guard&&c.guarded,action.immune&&c.immune,action.dodge&&c.dodge,
            action.crit&&c.crit,action.block&&c.block]
        const damage=extra?hit.damage:this.total
        if(!avoided(action))words.push(damage?"-"+damage:c.absorbed)
        this.tally.string=words.filter(Boolean).join(" ")
        this.tally.node.color=tint(action.immune?"#CDBDFF":action.dodge?"#8FFFE9":action.crit?"#FF9952":
            action.block?gold:this.face>0?"#FFA58C":"#FFEDB1")
        this.meters()
    }

    charge(after:number,bonus:number,triggered:boolean){
        const {passive,id}=this.unit
        if(after==null||!passive||!this.guardians?.max)return ""
        this.unit.meter=after
        this.meters()
        const c=uiCopy.Duel,spirit=this.guardians.spirits[id>0?0:1]
        const boost=bonus?" "+spirit.name+"+"+bonus:""
        return triggered?formatCopy(c.stageProc,passive.name,c[passive.effect],boost,after)
            :formatCopy(c.stageMeter,passive.name,passive.gain,boost,after,this.guardians.max)
    }

    private meters(trail=this.track){
        const {hp,rage,shield,maxHp,guard}=this.unit
        const g=this.bar
        g.clear()
        this.plate.active=hp>0
        this.ready.active=rage>=this.rageMax
        this.guard.active=guard
        this.ward.active=hp>0&&shield>0
        this.tap.active=hp>0
        if(!hp)return
        g.fillColor=cc.color(5,16,20,218)
        g.rect(-44,-15,88,13);g.fill()
        const draw=(ratio:number,y:number,h:number,color:string)=>{
            if(ratio<=0)return
            g.fillColor=tint(color)
            g.rect(-43,y,86*clamp(ratio),h);g.fill()
        }
        if(trail>hp)draw(trail/maxHp,-9,6,"#FFD090")
        draw(hp/maxHp,-9,6,this.face>0?"#65E7BF":"#FF7962")
        draw(rage/this.rageMax,-14,4,this.ready.active?"#FFF396":"#FFB447")
        draw(shield/maxHp,-5,3,"#FFF4C5")
        const {passive,id,meter=0}=this.unit
        if(passive&&this.guardians?.max){
            const spirit=this.guardians.spirits[id>0?0:1]
            const gain=passive.gain+(spirit.effect===passive.effect?spirit.bonus:0)
            drawMeter(g,passive.effect,meter,this.guardians.max,gain,86,-20)
        }
    }

    castAt(x:number,y:number){
        this.body.opacity=0
        this.base.setPosition(x,y)
    }

    paint(clock:number,now:number,attack:Attack,victim:Duelist,focus:number,scene?:InkScene,cut=0,pose?:ReturnType<typeof beastPose>){
        const u=this.unit,art=tables.stage[0],age=now-this.lastHit
        const acting=attack?.hero===u.id,target=this===victim
        const node=this.body,base=this.base,plate=this.plate
        const dead=u.hp?0:clamp(age/art.fallMs)
        const flinch=avoided(this.incoming)?0:clamp(1-age/art.hurtMs)
        const quiet=acting||target?0:focus
        const pulse=Math.sin(clock*.006)
        const solo=acting&&scene
        const action=acting&&this.paper&&!solo&&motion(attack,now,u.ranged,this.clip)
        const major=acting&&attack.kind==="ultimate"
        if(this.paper){
            if(solo)this.paper.sample("breath",0)
            else if(action&&(!action.interrupted||action.phase!==2))this.paper.sample(this.clip+action.phase,action.progress)
            else if(!u.hp)this.paper.sample("fall",dead)
            else if(flinch)this.paper.sample("flinch",1-flinch)
            else this.paper.sample("breath",(clock/art.breathMs+this.heroId*.317)%1)
        }

        let {x,y}=this.foot,lift=0
        const stride=action&&!u.ranged?approachRatio(action):0
        if(action){
            const step=(u.ranged?art.rangedStep:art.meleeStep)*this.style.stepPct/100
            const gap=this.height*art.spacingPct/100
            x+=stride*(victim.foot.x-x-this.face*(gap+step))+this.face*step*action.travel
            y+=stride*(victim.foot.y-y)
            const rise=action.lift*this.style.risePct/100
            lift=rise+art.leap*4*stride*(1-stride)*(major?1:.65)
            if(y>0)lift*=1-clamp(y/180)
        }else if(pose)x+=this.face*pose.step
        const pressure=flinch*flinch*(this.incoming?.block ? .32 : this.incoming?.crit ? 1.45 : 1)
        const recoil=pressure*art.recoil*(this.incoming?.kind==="ultimate"?1.4:1)
        const force=!acting&&this.force&&!PlayerManager.isForbidEffect?this.force:null
        const power=pressure*.7
        // A single sidestep spans a whole flurry, including its hit stops.
        if(target&&attack.dodge){
            const hits=attack.hits
            const dodge=ease((now-hits[0].at+128)/128)*ease((hits[hits.length-1].at+178-now)/178)
            x-=this.face*50*dodge
            lift+=14*dodge
        }
        x-=this.face*((force?power*force[0]:recoil)+dead*16)
        if(force)lift+=power*force[1]
        const size=(this.paper?.zoom??1)*(action?action.zoom:1)*(1-dead*.24)
        const close=target?cut:0
        if(close){
            x+=(-this.foot.x-this.face*339)*close
            y+=(-163-this.foot.y)*close
        }
        node.setPosition(x,y+lift-dead*13)
        // The supplied beast bodies face left with their feet at the origin.
        const scale=size*(1+close),squeeze=pose?.squeeze||0
        if(this.paper)node.setScale(this.face*scale,scale)
        else node.setScale(-this.face*scale*(1-.14*squeeze),scale*(1-.22*squeeze))
        node.angle=this.face*((action?action.tilt:0)+(force?power*force[2]:flinch*6)+dead*32)
        node.opacity=Math.round(255*(1-quiet*.46)*(1-dead*dead)*(acting?1-cut:1))
        const layer=acting?z.actor:target?z.victim:z.body+Math.floor(u.cell/3)
        if(node.zIndex!==layer)node.zIndex=layer
        base.setPosition(x,y)
        base.opacity=node.opacity
        this.ward.setPosition(x,y+lift+this.height*.5*(1+close))
        this.ward.scale=1+close
        this.ward.opacity=Math.round(node.opacity*(.8+.18*pulse))
        // A quiet edge identifies legal targets. Only the chosen unit gets
        // moving pointers, so it remains distinct during the decision.
        this.ring.active=this.marked||acting
        this.ring.scale=this.marked?1.14+.03*pulse:1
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
        const label=this.tally.node
        label.active=age<480&&!PlayerManager.isForbidNumber&&(!cut||target)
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
        if(reach>1){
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
        }else signature(g,a.style.art,from,to,u,major,side,arc)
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
    private readonly portrait:HuntPortrait
    private readonly atlases:cc.Texture2D[]=[]
    private disposed=false
    private elapsed=0
    private reportTime:(elapsed:number)=>number
    private readonly ink=new InkScene()
    private readonly title:cc.Label
    private readonly orders:cc.Label[]
    private clock=0
    private now=0
    private cues:Cue[]=[]
    private cursor=0
    private playing:Round
    private active:Attack
    private strokes:Stroke[]=[]
    private done:()=>void
    private showMeters:(lines:string[],attack:Attack)=>void

    constructor(parent:cc.Node,units:Unit[],side:number,rageMax:number,onTap:(id:number)=>void,
        private skillNames:Record<number,string>={},portraits=false,guardians?:Guardians,beastBodies?:Record<number,cc.Node>){
        // A campaign supplies every negative seat. Verify the whole set
        // before transferring ownership of nodes or allocating hero films.
        if(beastBodies)for(const u of units){
            if(u.id<0&&!cc.isValid(beastBodies[u.id],true))throw Error("Missing beast body "+u.id)
        }
        this.root=box(parent,"duelStage",0,0,1280,720)
        for(const u of units){
            const f=new Duelist(this.root,u.id,side,rageMax,id=>{if(!this.playing)onTap(id)},guardians,
                u.id<0?beastBodies?.[u.id]:undefined)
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
            cc.resources.load<cc.Texture2D>(path,cc.Texture2D,(err,atlas)=>{
                if(err||!atlas||this.disposed||!cc.isValid(this.root,true))return
                atlas.addRef()
                this.atlases.push(atlas)
            })
        }
        this.pigment=new HuntPigment(this.root,z.effects-1,true)
        if(beastBodies)this.beasts=new ShanhaiCast(this.root,z.effects-1)
        if(portraits&&!PlayerManager.isForbidEffect){
            this.portrait=new HuntPortrait(parent)
            this.portrait.load(this.seats.filter(f=>f.paper).map(f=>f.heroId))
        }
        this.title=outlined(this.root,29,203,gold)
        this.orders=[0,1].map(seat=>outlined(this.root,24,111,seat===side?"#91F6E1":"#FFA887"))
        this.sync(units)
        this.fx.schedule(this.tick,0)
    }

    sync(units:Unit[]){
        this.showMeters=undefined
        this.playing=this.active=this.done=undefined
        this.cues.length=this.cursor=this.now=this.elapsed=this.strokes.length=0
        this.fx.clear()
        this.under.clear()
        this.title.node.active=false
        for(const label of this.orders)label.node.active=false
        for(const unit of units)this.fighters[unit.id].sync(unit)
        this.select([],0)
        this.paint()
    }

    select(available:number[],selected:number){
        for(const f of this.seats)f.select(available.includes(f.unit.id),f.unit.id===selected)
    }

    play(round:Round,done:()=>void,showMeters?:(lines:string[],attack:Attack)=>void){
        this.sync(round.start)
        this.playing=round
        this.done=done
        this.showMeters=showMeters
        this.cues=timeline(round.events)
        // stageClock indexes the artwork by hero ID. Keep the signed IDs in
        // the original cues for all state and targeting. Old reports used
        // one clock, with no server-side allowance for impact holds.
        this.reportTime=round.playbackMs>round.durationMs
            ?stageClock(round.events.map(e=>{
                const f=this.fighters[e.hero]
                return {...e,hero:f.heroId||-e.hero}
            }),round.durationMs,-1,round.playbackMs,id=>moves[id]?.stops)
            :elapsed=>Math.min(round.durationMs,elapsed)
        this.tick(0)
    }

    private begin(e:Attack){
        this.active=e
        const f=this.fighters[e.hero]
        f.begin(e)
        const id=f.heroId
        const illustrated=f.paper&&e.kind==="ultimate"&&(id===shen?this.rift?.blade.ready:this.pigment.available(id))
        this.strokes=!f.paper||illustrated?[]:accents(e).map((h,i)=>new Stroke(f,this.fighters[h.target],e,h,i))
        this.title.node.active=e.kind==="ultimate"
        if(this.title.node.active){
            const foe=this.fighters[e.target]
            this.title.string=f.unit.ultimate
            this.title.node.color=tint(f.face>0?"#A5FFE4":"#FFBF95")
            this.title.node.setPosition(0,foe.foot.y>0?-95:177)
        }
    }

    private paint(){
        const attack=this.active,foe=attack&&this.fighters[attack.target],now=this.now
        const artist=attack&&this.fighters[attack.hero]
        const major=attack?.kind==="ultimate"&&!PlayerManager.isForbidEffect
        const sheet=major&&artist.beast?.sheet
        const id=sheet?-attack.hero:artist?.heroId
        const scene=major&&(sheet||this.pigment.available(id))?this.ink:null
        const pose=artist&&!artist.paper&&!scene?beastPose(attack,now):undefined
        const rain=major&&id===shen&&this.rift?.blade.ready
        // Fit optional plates into the wind-up. The two players may choose
        // different settings without changing any cue or decision time.
        if(this.portrait){
            const u=major&&artist.paper?(now-attack.at)/Math.max(1,attack.hits[0].at-attack.at):1
            if(u<1)this.portrait.draw(artist.unit,id,artist.style.art,true,u,artist.face,this.root)
            else this.portrait.hide()
        }
        let focus=attack?clamp(Math.min(now-attack.at,attack.end-now)/tables.stage[0].holdMs):0
        if((scene||rain)&&this.playing.playbackMs){
            const last=attack.hits[attack.hits.length-1].at
            const exit=Math.max(1,Math.min(145,(attack.end-last)*.72))
            focus=ease(Math.min((now-attack.at)/Math.max(1,curtainMs(attack)),
                (attack.end-now)/exit,(last+260-now)/155))
        }
        if(sheet)scene.time(id,artist.unit.ultimate,attack,now,moves[id].lead[2])
        else if(scene){
            const card=score[id],windup=attack.hits[0].at-attack.at
            scene.time(id,artist.style.art,attack,now,card.flight*clamp(windup*.69/card.windup))
        }
        const cut=rain?focus:0
        this.root.zIndex=cut?1:0
        this.root.setPosition(0,0)
        this.root.scale=1
        this.shade.clear()
        this.marks.clear()
        this.fx.clear()
        this.under.clear()
        for(const f of this.seats)f.paint(this.clock,now,attack,foe,focus,scene,cut,f===artist?pose:undefined)
        if(!scene||sheet&&this.pigment.node.active)this.pigment.hide()
        if(!sheet)this.beasts?.hide()
        if(!rain)this.rift?.hide()
        this.fx.node.scaleX=this.under.node.scaleX=rain?artist.face:1
        if(!this.playing)return
        if(scene){
            const foot=foe.foot
            const drawing=sheet?this.beasts:this.pigment
            if(sheet)this.beasts.draw(scene,sheet,artist.face,focus,artist.foot,foot,artist.height)
            else{
                // In the campaign Bifang strikes four times. The other four
                // returning lords retain their raid beat counts.
                const total=id>0?tables.units.find(row=>row.id===id).beats:
                    id===-5?4:tables.enemies.find(row=>row.id===-id).beats
                const unit=artist.height*(id===10025?1.04:1.32)
                this.pigment.draw(scene,total,artist.face,focus,artist.foot,foot,artist.height,unit)
            }
            const v=foe.body
            if(!foe.paper||avoided(attack))this.pigment.receiver.active=false
            else if(this.pigment.respond(scene,foe.heroId,artist.face,v.x,v.y,foe.height,
                v.opacity/255,foe.unit.hp<=0,drawing.node,
                sheet?this.beasts.reaction(scene,foe.unit.hp<=0):undefined))v.opacity=0
            artist.castAt(drawing.x,drawing.ground)
            // Pivot around the actual contact and leave the fixed HUD still.
            const kick=sheet?moves[id].force[scene.index]:impulse(scene.art,accentIndex(id,scene.index,scene.hits.length))
            if(kick&&scene.index>=0&&!avoided(attack)){
                const t=clamp(scene.dt/110)
                const weight=focus*(attack.block ? .4 : attack.crit ? 1.24 : 1)
                const pulse=(1-t)**2*Math.cos(t*6.5)*weight
                const zoom=Math.min(.037,Math.hypot(...kick)*.0012)*(1-ease(t))*weight
                this.root.scale=1+zoom
                this.root.setPosition(-foot.x*zoom+artist.face*kick[0]*.26*pulse,-foot.y*zoom+kick[1]*.34*pulse)
            }
        }else if(rain){
            // Project the same 16:9 sword shot on either bank. Only the art
            // is mirrored. Labels, hit IDs and the original seats stay put.
            const face=artist.face,v=foe.body,height=foe.height*2
            this.shade.fillColor=cc.color(0,0,0,Math.round(255*cut))
            this.shade.rect(-4096,-2048,8192,4096);this.shade.fill()
            this.rift.root.scaleX=this.rift.flare.scaleX=face
            const target={foot:cc.v2(339,-163),node:{x:v.x*face,y:v.y+height*.5},height,miss:avoided(attack)}
            this.rift.paint(this.under,this.fx,{action:attack,beats:accents(attack)},target,now,cut,0,this.root)
            if(now<attack.hits[0].at-215)v.opacity=Math.round(v.opacity*(1-cut))
        }
        this.title.node.opacity=Math.round(255*focus)
        if(!PlayerManager.isForbidEffect){
            if(pose)beastLight(this.fx,artist,foe,attack,pose,now)
            for(const stroke of this.strokes)stroke.draw(this.fx,now)
            if(attack){
                const h=foe.height*(1+cut)
                drawCounter(this.marks,attack,now,foe.body.x,foe.body.y+h*.5,h,foe.face)
            }
        }
        this.playing.orders.forEach((order,i)=>{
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
        this.clock+=dt*1000
        const round=this.playing
        if(!round){
            this.now+=dt*1000
            this.paint()
            return
        }
        // Shorten repeated opening attacks only. Keep first contacts, guard
        // interceptions and ultimates on the player's selected playback rate.
        const quick=this.brisk&&this.active?.kind==="normal"&&this.active.at>0&&!this.active.guard
        this.elapsed+=dt*1000*(quick?2:this.speed)
        this.now=this.elapsed>=(round.playbackMs||round.durationMs)?round.durationMs:this.reportTime(this.elapsed)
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
            target.hit(e,cue.hit,this.fighters[e.hero])
        }
        if(this.active&&this.now>=this.active.end){
            this.active=undefined
            this.title.node.active=false
        }
        this.paint()
        if(this.now<round.durationMs)return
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
        this.disposed=true
        this.pigment.dispose()
        this.beasts?.dispose()
        this.portrait?.dispose()
        this.rift?.dispose()
        for(const f of this.seats)f.paper?.dispose()
        for(const atlas of this.atlases)atlas.decRef()
        this.atlases.length=0
        if(cc.isValid(this.root,true))this.root.destroy()
    }
}
