// Both the duel board and the abyss subscribe to one attack clock. Status
// changes take effect at the end of the whole cast, never per splash target.
import type {BattleAction} from "./JadeService"
import type {PaperActor} from "./HuntPaper"
import {box,text} from "./BrushUi"
import {tables} from "./ModuTables"
import {cinemaCast} from "./CinemaCast"
import CinemaField from "./CinemaField"
import {bell,bolt,fire,leaf,lamp,releaseAt,SpiritFrame,spiritFrame,tide,trajectory} from "./SpiritFx"
import {drawInkBell,prepareInkBell} from "./InkBell"
import {drawInkThunder} from "./InkThunder"
import {drawSpirit} from "./SpiritBrush"
import PlayerManager from "../../manager/PlayerManager"

type Seat={paper:PaperActor,unit:{id:number},height:number,foot:cc.Vec2,hp:number,face:number}
type Drawable={ink:cc.Graphics,node:cc.Node}
type Pose={awake?:number,bright?:boolean}
const clamp=(v:number)=>Math.max(0,Math.min(1,v))
const ease=(v:number)=>{v=clamp(v);return v*v*(3-2*v)}
export const beastFeedback:Record<string,string>={
    beastWard:"护盾",beastHeal:"气血",beastRage:"怒气",beastDrain:"怒气"
}
const feedback:Record<string,string>={
    shield:"潮盾",feather:"火羽",drain:"蚀怒",bell:"沉钟",herb:"药引",spring:"回春",
    thunder:"落雷",lamp:"灯影",light:"点灯",extinguish:"灯灭",
    ...beastFeedback
}
export function mediumPose(paper:PaperActor,state:Pose,action:BattleAction,now:number,dead:boolean,fall:number,
    stagger:number,idle:number){
    if(dead)return paper.sampleMedium("fall",fall,!!state.bright)
    if(state.awake!=null)return paper.sampleMedium("awaken",state.awake,false)
    if(!action)return paper.sampleMedium(stagger?"flinch":"breath",stagger?1-stagger:idle,!!state.bright)
    const first=action.hits[0].at,last=action.hits[action.hits.length-1].at
    const big=action.kind==="ultimate"
    const id=Math.abs(action.hero)
    const throwEarly=big&&(id===fire||id===leaf)&&last>first
    const release=big&&last>first&&!throwEarly?first:releaseAt(action)
    const times=[action.at,release,last,action.end]
    const phase=now<release?0:now<last?1:2
    let progress=clamp((now-times[phase])/Math.max(1,times[phase+1]-times[phase]))
    // The fan and leaves leave the hand before the first impact. Reserve
    // the rest of the original pose sequence for the follow-through.
    if(throwEarly&&phase===1)progress=now<first?.14*(now-release)/(first-release)
        :.14+.86*(now-first)/(last-first)
    if(!big&&phase===1)progress=1-(1-progress)*(1-progress)
    paper.sampleMedium((big?"storm":"strike")+phase,progress,!!state.bright)
}

export function against(e:BattleAction,id:number):BattleAction{
    if(!e.frame||e.frame.events?.length<2||id===e.target&&!e.frame.beast)return e
    return e.frame.events?.find(a=>a.target===id)??e
}

export default class MediumStage {
    private readonly seats:Record<number,Seat>={}
    private readonly owners:Seat[]
    private readonly pool:Drawable[]=[]
    private readonly captions:cc.Label[]=[]
    private readonly cinema:CinemaField
    private count=0
    private words=0
    private settled:BattleAction
    private active:number[]=[]
    private readonly starts:Record<number,number>={}
    private readonly lamps=[0,0]
    private current:BattleAction
    private spirit:SpiritFrame

    constructor(private root:cc.Node,private team:Seat[],private ground:number,private top:number,private abyss=false){
        this.owners=team.filter(f=>[tide,fire,bell,leaf,bolt,lamp].includes(Math.abs(f.unit.id)))
        if(this.owners.length)this.cinema=new CinemaField(root,team,ground,top,(view,front)=>{
            // Use the sampled film frame and its hand-drawn tip, including
            // any mirrored seat or playback skip on the current display tick.
            const e=view.f.e
            if(this.spirit&&!view.f.done&&e?.kind===this.current.kind&&view.battle.mediums.includes(e.hero)){
                const owner=this.seats[this.current.hero]
                const a=view.party[e.hero]
                a.frame=owner.paper.frameIndex
                const {id,big,flight}=this.spirit
                const p=owner.paper.grip(root,"edge",flight>=0&&(!big||id===fire||id===leaf))
                if(p)a.tip={x:a.x+p.x-owner.foot.x,y:a.y-p.y+owner.foot.y}
                else a.tip=null
                const dir=e.hero/this.current.hero
                if(big&&id===bell)drawInkBell(view,front,this.spirit,dir)
                else if(big&&id===bolt)drawInkThunder(view,front,this.spirit,dir)
                else if(!big||id!==tide)drawSpirit(view.c,this.spirit,front,view.party,e.hero,e.target,dir)
                // A preceding passive can still be fading during wind-up.
                cinemaCast(view,front,this.spirit,dir)
                return
            }
            cinemaCast(view,front)
        },abyss)
        if(this.cinema?.ready&&!PlayerManager.isForbidEffect&&this.owners.some(f=>Math.abs(f.unit.id)===bell))
            prepareInkBell()
        for(const seat of team)this.seats[seat.unit.id]=seat
    }
    reset(){
        this.cinema?.reset()
        this.current=this.settled=undefined
        this.spirit=undefined
        this.active=[]
        this.lamps[0]=this.lamps[1]=0
        for(const f of this.owners)delete this.starts[f.unit.id]
        this.hide()
    }
    begin(e:BattleAction){
        this.cinema?.begin(e)
        this.current=e
        if(!this.owners.length)return
        this.active=e.frame?.active||this.active
    }
    finish(e:BattleAction){
        this.cinema?.finish(e)
        this.settled=e
        if(!e.frame||!this.owners.length)return
        const {active,opened,changes}=e.frame
        this.active=(active||[]).concat(opened||[])
        ;(opened||[]).forEach((id,i)=>{this.starts[id]=e.end+i*tables.channel[0].openMs})
        for(const c of changes||[]){
            if(c.reason==="light")this.lamps[c.side]=c.target
            if(c.reason==="extinguish"||c.reason==="lamp")this.lamps[c.side]=0
        }
    }
    pose(id:number,now:number):Pose{
        if(!this.active.includes(id))return {}
        const at=this.starts[id]
        if(at==null)return {bright:true}
        if(now<at)return {}
        const ratio=(now-at)/tables.channel[0].openMs
        return ratio<1?{awake:ratio}:{bright:true}
    }
    // Native clients without Canvas use the same contacts, facing and ink
    // palette. These paths also cover status marks that outlive a cast.
    private stamp(id:number,key:"bank"|"ward"|"hit"|"flight",t:number,x:number,y:number,w:number,h:number,alpha:number,below=false){
        if(alpha<=0||w<1||h<1)return
        if(this.count===this.pool.length){
            const node=box(this.root,"spiritInk",0,0,1,1)
            this.pool.push({node,ink:node.addComponent(cc.Graphics)})
        }
        const {node,ink:g}=this.pool[this.count++]
        node.active=true
        node.zIndex=below?this.ground+(key==="hit"?1:0):this.top
        node.setPosition(x,y)
        node.opacity=Math.round(255*clamp(alpha))
        node.scaleX=this.seats[id].face
        g.clear()
        const stroke=(a:number,b:number,u:number,v:number,d:number,e:number,size:number,light=false)=>{
            g.fillColor=light?cc.color(255,253,243):cc.color(10,10,17)
            g.moveTo(w*a,h*b)
            g.quadraticCurveTo(w*u,h*v,w*d,h*e)
            g.quadraticCurveTo(w*(u-size*(e-b)),h*(v+size*(d-a)),w*a,h*b)
            g.fill()
        }
        const style=Math.abs(id)
        if(key==="bank"){
            // The vector fallback follows the same eight-part compass as
            // the canvas field. Each quarter stroke tapers at its join.
            for(let i=0;i<8;i++){
                const a=i*Math.PI/4,b=a+Math.PI/4
                const x=Math.cos(a),y=Math.sin(a),u=Math.cos(b),v=Math.sin(b)
                for(const paper of [false,true]){
                    const r=paper?.40:.46,mid=r/(1+Math.SQRT1_2)
                    stroke(x*r,y*r,(x+u)*mid,(y+v)*mid,u*r,v*r,paper?.047:.13,paper)
                }
                if(w>212)stroke(x*.14,y*.14,x*.31-y*.08,y*.31+x*.08,x*.36,y*.36,.29)
            }
        }else if(key==="ward"){
            // Two short side strokes leave the portrait and labels clear.
            for(const d of [-1,1]){
                stroke(.32*d,-.22,.5*d,-.02,.21*d,.21+t*.16,.12*d)
                stroke(.24*d,-.27,.48*d,-.13,.29*d,.12,.047*d,true)
            }
        }else if(style===bolt){
            stroke(-.12,.91,.03,.56,.13,.43,.23)
            stroke(.13,.43,-.18,.48,-.22,.45,.31)
            stroke(-.22,.45,-.03,.28,.04,0,.16)
        }else if(style===leaf||style===fire){
            for(let i=0;i<8;i++){
                const a=i*2.4+4*t,s=Math.sin(a),u=Math.cos(a)
                const b=style===fire?.05:i*.09
                stroke(0,b,u*.34,.28+b,.46*u,style===fire?.77+s*.16:b+.19*s,.17)
            }
        }else if(style===bell||style===lamp){
            const r=style===bell?.46:.27
            for(const sign of [-1,1]){
                stroke(sign*r,.12,sign*.22,.26,sign*.17,.68,sign*.18)
                stroke(0,.81,.14*sign,.77,sign*.22,.61,sign*.32)
            }
            stroke(-r,.12,0,.03,r,.12,.15)
            if(style===lamp)stroke(.04,.24,-.16,.38,.06,.55,.46)
        }else{
            for(let i=0;i<4;i++)stroke(-.44,.04,.26,.08,.43-i*.09,.87-i*.19,.18,i===1)
        }
    }
    private float(value:string,x:number,y:number,alpha:number,friendly=true){
        if(this.words===this.captions.length){
            const label=text(this.root,"",0,0,235,23,"#FFF3CF",true)
            const outline=label.node.addComponent(cc.LabelOutline)
            outline.width=3;outline.color=cc.color(42,23,31)
            label.node.zIndex=this.top+2
            this.captions.push(label)
        }
        const label=this.captions[this.words++]
        label.node.active=true
        label.node.setPosition(x,y)
        label.node.color=friendly?cc.color(156,255,219):cc.color(255,207,130)
        label.node.opacity=Math.round(255*clamp(alpha))
        label.string=value
    }
    private field(f:Seat,ms:number){
        const id=f.unit.id,state=this.pose(id,ms)
        if(!state.bright&&state.awake==null)return
        const ratio=state.awake,t=ms%1200/1200
        const scale=state.bright?1:ease((ratio-.16)/.5)
        const side=this.team.filter(p=>p.face===f.face)
        const xs=side.map(p=>p.foot.x),ys=side.map(p=>p.foot.y)
        const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys)
        const w=Math.min(x1-x0+185,Math.min(Math.abs(x0+x1)-24,612)),h=y1-y0+98
        this.stamp(id,"bank",t,(x0+x1)*.5,(y0+y1)*.5,w*scale,h*scale,.76,true)
        for(const member of side)if(member.hp>0){
            const {x,y}=member.foot
            this.stamp(id,"bank",t,x,y,member.height*1.3*scale,member.height*.47*scale,.87,true)
            if(this.lamps.includes(member.unit.id))this.stamp(id,"ward",t,x,y+member.height*.6,89,89,.78)
        }
        if(ratio!=null){
            const shine=Math.sin(Math.PI*ratio)
            this.stamp(id,"ward",ratio,f.foot.x,f.foot.y+f.height*.58,f.height*2,f.height*2,.86*shine)
        }
    }
    private cast(cinema:boolean){
        const e=this.current,frame=this.spirit
        const {big,id,flight,contacts}=frame
        if(cinema)return
        const from=this.seats[e.hero],to=this.seats[e.target]
        // Engines without the two transparent planes still use the paper
        // tip and timing. Only the main contact receives the full drawing.
        if(!big&&flight>=0&&flight<1){
            const tip=from.paper.grip(this.root,"edge",true)
            if(tip){
                const p=trajectory(frame,to.foot.x-tip.x,tip.y-to.foot.y-to.height*.52,flight)
                const w=id===fire||id===leaf?71:id===tide?78:51
                const h=id===bolt?58:id===tide?31:46
                this.stamp(e.hero,"flight",flight,tip.x+p.x,tip.y-p.y-h*.34,w,h,.95)
            }
        }
        for(const hit of contacts){
            const p=this.seats[hit.target]
            const size=(big&&hit.main?201:68)*Math.min(1,p.height/134)
            this.stamp(e.hero,"hit",hit.age,p.foot.x,p.foot.y+(big?0:p.height*.36),
                size*.89,size,hit.alpha,true)
        }
    }
    private hide(){
        for(let i=this.count;i<this.pool.length;i++)this.pool[i].node.active=false
        for(let i=this.words;i<this.captions.length;i++)this.captions[i].node.active=false
        this.count=this.words=0
    }
    paint(now:number){
        // A beast can grant shields, healing or rage without a medium on
        // either team. These committed changes share the ordinary captions.
        if(!this.owners.length&&!this.settled?.frame?.beast)return this.hide()
        const current=this.current
        this.spirit=!PlayerManager.isForbidEffect&&current&&this.owners.includes(this.seats[current.hero])?
            spiritFrame(current,now):null
        const cinema=this.cinema?.paint(now,!PlayerManager.isForbidEffect)
        if(!PlayerManager.isForbidEffect){
            for(const f of this.owners){
                if(!cinema)this.field(f,now)
                if(!this.abyss)continue // The duel HUD owns its own opening title.
                const id=f.unit.id,ratio=this.pose(id,now).awake
                if(ratio!=null){
                    const name=tables.field.find(row=>row.id===Math.abs(id))?.name
                    this.float(name+" · 觉醒",-218,150,Math.sin(Math.PI*ratio)*2)
                }
            }
            if(this.spirit)this.cast(cinema&&!!current.frame)
        }
        const e=this.settled
        if(e?.frame&&now>=e.end&&now-e.end<600){
            const t=(now-e.end)/600
            for(const fx of e.frame.changes||[]){
                const name=feedback[fx.reason],p=this.seats[fx.target]
                if(!name||!p)continue
                const beast=fx.reason.startsWith("beast")
                const owner=beast?this.seats[fx.source]:this.owners.find(f=>(f.unit.id>0?0:1)===fx.side)
                if(!owner)continue
                const h=p.height*1.37
                if(!PlayerManager.isForbidEffect&&(!cinema||fx.reason!=="shield"&&fx.reason!=="thunder"))
                    this.stamp(owner.unit.id,"ward",t,p.foot.x,p.foot.y+p.height*.5,h,h,1-t*t)
                const good=fx.side===(p.unit.id>0?0:1)&&fx.reason!=="drain"
                const value=fx.amount?(good?" +":" −")+Math.abs(fx.amount):""
                if(!PlayerManager.isForbidNumber)this.float(name+value,p.foot.x-p.face*65,
                    p.foot.y+p.height*(beast?.83:.63)+t*12,2*(1-t),good)
            }
        }
        this.hide()
    }
    dispose(){
        this.cinema?.dispose()
        for(const {node} of this.pool){
            if(cc.isValid(node,true))node.destroy()
        }
        for(const label of this.captions)if(cc.isValid(label.node,true))label.node.destroy()
    }
}
