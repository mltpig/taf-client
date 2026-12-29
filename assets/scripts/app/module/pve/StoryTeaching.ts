import {box,button,surface,text,theme} from "./BrushUi"
import {ink,paper,teal,wine} from "./DuelPages"
import {tone} from "./AtlasUi"
import {formatCopy as fmt,uiCopy} from "./ModuTables"
import type {Attack,Order,Round} from "./DuelService"
import type {ShanhaiService,StoryOp} from "./ShanhaiService"
import {openJadeJourney} from "./BrushEvolution"
import {openRoster} from "./RosterPanel"
import {rosterRules,rosterProfile} from "./RosterService"
import {openDuelPractice} from "./DuelRoom"

type Send=(op:StoryOp,body?:object,edit?:boolean,onHome?:()=>void)=>void

// Server-selected cues are optional. An old profile or a missing localization
// must always leave ordinary orders, retreat, and the campaign accessible.
export default class StoryTeaching {
    private c=uiCopy.StoryGuide
    private get room(){return this.service.data.room}
    private get step(){return this.room.lesson}
    private unit(id:number){return this.room.battle.units.find(u=>u.id===id)}
    private name(id:number){return this.unit(id)?.name}
    constructor(private root:cc.Node,private service:ShanhaiService,private send:Send){}

    get paused(){return this.step?.paused}
    get intro(){return this.step?.level==="demo"||this.step?.level==="choice"}
    get preview(){
        const order=this.step?.preview
        if(!order)return
        const skill=this.room.battle.skills.find(s=>s.id===order.skill)
        return fmt(this.c.locked,skill.name,this.name(order.target))
    }
    private prompt(){
        const l=this.step,c=this.c
        if(!l)return ""
        const t=this.unit(l.target),other=this.unit(l.other),copy=c[l.copy],seat=this.service.data.rules.guardSeat
        if(!copy)return ""
        switch(l.copy){
            case "hold":return t?fmt(copy,t.name,seat):fmt(c.holdPlain,seat)
            case "protect":return fmt(l.skill?copy:c.protectLow,t.name,l.cost)
            case "rain":{
                const who=this.room.battle.units.filter(u=>u.id>0&&u.hp&&l.cells.includes(u.cell)).map(u=>u.name)
                return fmt(copy,l.cells.map(i=>this.service.data.rules.numbers[i]).sort().join("、"),
                    who.length?fmt(c.atRisk,who.join("、")):c.safe)
            }
            case "bypass":return fmt(copy,other.name,t.name)
            case "armor":return fmt(copy,t.name,t.rage,other.name)
            case "reserve":return fmt(copy,l.cost,t.name)
            case "threat":return fmt(l.skill?copy:c.threatLow,t.name)
            case "drum":return l.count?fmt(copy,l.count):c.drumNow
            default:return ""
        }
    }

    // Only show consequences of revealed attacks. Use the recorded HP at
    // impact, not an estimated shield or the current state of another round.
    private outcome(){
        const n=this.room.lessonNote,c=this.c
        if(!n)return ""
        const r=this.room.battle.rounds[n.round-1]
        if(!r)return ""
        const name=this.name(n.target)
        switch(n.event){
            case "intercept":{
                const e=r.events[n.index]
                if(!e?.guard)return ""
                return n.from?fmt(c.guarded,name,this.name(n.from),this.name(e.hero)):fmt(c.guardSelf,name,this.name(e.hero))
            }
            case "absorb":{
                let total=0,hp=r.start.find(u=>u.id===n.target).hp
                for(const e of r.events)if(e.target===n.target)for(const h of e.hits){
                    total+=h.absorbed||0
                    hp=h.hp
                }
                return total?fmt(c.absorbed,name,total,hp):fmt(c.untouched,name,hp)
            }
            case "landings":{
                const first=r.events.filter(e=>e.hero>0).slice(0,n.count)
                return first.length?fmt(c.landings,first.length,first.map(e=>fmt(c.hit,this.name(e.hero),this.name(e.target))).join("，")):""
            }
            case "ultimate":{
                const e=r.events.find(e=>e.hero===n.target&&e.kind==="ultimate")
                return e?fmt(c.early,name,this.unit(e.hero).ultimate,this.name(e.target),e.hits.reduce((v,h)=>v+h.damage,0)):""
            }
            case "rage":{
                const actor=r.events.findIndex(e=>e.hero===n.target)
                if(actor<0)return ""
                if(r.events[actor].kind!=="ultimate")return fmt(c.drained,name)
                const max=this.room.battle.rageMax
                return r.start.some(u=>u.id===n.target&&u.rage<max)&&r.events.slice(0,actor).some(e=>
                    e.target===n.target&&e.hits.some(h=>h.rage===max))?fmt(c.refilled,name):""
            }
            case "exposure":return fmt(c.avoid,n.count?fmt(c.riskCount,n.count):c.safe)
            default:return ""
        }
    }

    hint(hud:cc.Node){
        const l=this.step,c=this.c,message=this.prompt()||this.outcome()
        if(!message&&!l?.paused)return false
        const action=(op:"ack"|"skip",label:string,x:number)=>{
            const n=button(hud,op==="ack"?"storyAck":"storySkip",x,-217,157,55,()=>this.send(op,{id:this.room.id}))
            if(op==="ack")surface(n,0,0,150,48,theme.strong,9)
            text(n,label,0,0,145,24,op==="ack"?paper:teal,true)
        }
        if(l?.paused)action("ack",c.resumeClock,381)
        if(l)action("skip",c.skip,548)
        const w=l?.paused?912:l?1070:1240
        text(hud,message,-620+w/2,-217,w,26,l?.level==="warning"?theme.coral:ink,true).node.name="storyHint"
        return true
    }

    choice(hud:cc.Node,submit:(o:Order)=>void){
        const l=this.step
        if(l?.level!=="choice"||!l.skill||!l.target)return false
        const n=button(hud,"storyProtect",509,-296,226,96,()=>submit({skill:l.skill,target:l.target}))
        surface(n,0,0,226,96,wine)
        text(n,fmt(this.c.quick,this.name(l.target)),0,0,208,29,paper,true)
        return true
    }

    intercept(hud:cc.Node,r:Round,e:Attack){
        const n=this.room.lessonNote
        if(n?.event!=="intercept"||r.round!==n.round||r.events[n.index]!==e||!e.guard||!n.from)return
        const stage=hud.parent.getChildByName("duelStage")
        const point=(id:number)=>hud.convertToNodeSpaceAR(stage.getChildByName("duelUnit"+id).convertToWorldSpaceAR(cc.v2()))
        const a=point(n.from),b=point(n.target)
        const mark=box(hud,"storyIntercept",0,0,1,1)
        const g=mark.addComponent(cc.Graphics)
        for(const width of [9,4]){
            g.lineWidth=width
            g.strokeColor=tone(width===9?theme.strong:paper)
            g.moveTo(a.x,a.y)
            g.lineTo(b.x,b.y)
            g.stroke()
        }
        const chip=surface(mark,(a.x+b.x)/2,(a.y+b.y)/2+28,149,44,theme.strong,12)
        text(chip,this.c.guardLine,0,0,140,25,paper,true)
        cc.tween(mark).delay(.78).to(.24,{opacity:0}).call(()=>mark.destroy()).start()
    }

    detour(panel:cc.Node){
        const d=this.service.data.detour,c=this.c
        const rules=rosterRules(),owner=rosterProfile()
        if(!d&&this.room.equipped&&this.room.battle.winner!==0){
            const action=(name:string,label:string,x:number,open:()=>void)=>{
                const n=button(panel,name,x,-322,308,66,()=>this.send("leave",{id:this.room.id},false,open))
                surface(n,0,0,300,60,theme.tint,12)
                text(n,label,0,0,284,26,teal,true)
            }
            action("storyTrain",c.train,-166,()=>openRoster(this.root,"heroes"))
            action("storyHunt",c.hunt,166,()=>openJadeJourney(this.root))
            return
        }
        if(!d&&rules&&owner&&this.room.battle.winner===0&&this.room.stage+1===rules.firstStage&&owner.draws===0){
            const b=button(panel,"storyRecruit",0,-322,564,66,()=>{
                this.send("leave",{id:this.room.id},false,()=>openRoster(this.root,"draw"))
            })
            surface(b,0,0,556,60,theme.tint,12)
            text(b,fmt(uiCopy.RosterCombat.gift,rules.firstTickets),0,0,536,27,teal,true)
            return
        }
        if(!d||!c[d.copy])return
        const arena=d.entry==="arena"
        const open=arena?openDuelPractice:d.entry==="jade"?openJadeJourney:undefined
        if(!open)return
        const n=button(panel,"storyDetour",arena?-165:0,-322,534,66,()=>{
            this.send("leave",{id:this.room.id},false,()=>open(this.root))
        })
        surface(n,0,0,526,60,theme.tint,12)
        text(n,c[d.copy],0,0,510,27,teal,true)
        if(arena)text(panel,c.branch,307,-322,390,24,paper,true)
    }
}
