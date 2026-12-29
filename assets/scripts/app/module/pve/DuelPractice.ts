import {box,surface,text,theme} from "./BrushUi"
import {portrait} from "./AtlasUi"
import {uiCopy,formatCopy as fmt} from "./ModuTables"
import {clear,coral,ink,key,mint,paper,teal,veil,faded,tacticGuide} from "./DuelPages"
import {Drill,DrillSummary,Op,Order,Rules,Skill,owns} from "./DuelService"
import {orderHand,orderReport} from "./DuelOrders"
import {orderTargets} from "./OrderDrag"
import DuelStage from "./DuelStage"
import {BattleView,arenaView} from "./BattleView"
import {TurnRail} from "./TurnRail"

// This overlay never creates a synthetic PvP room. The only source of
// attacks, meter changes, and hit destinations is the revealed server round.
export default class DuelPractice {
    private readonly a=uiCopy.DuelPractice
    private readonly c=uiCopy.Duel
    private readonly stage:DuelStage
    private readonly view:BattleView
    private hud:cc.Node
    private selected:Skill
    private target=0

    constructor(private page:cc.Node,private d:Drill,private rules:Rules,private send:(op:Op,body?:object)=>void,play:boolean){
        const b=d.battle
        this.view=new BattleView(page,arenaView)
        this.stage=new DuelStage(page,b.units,d.side,b.rageMax,id=>{
            if(this.d.done||!this.available().includes(id))return
            this.target=id===this.target?0:id
            this.decide()
        },{},{
            max:rules.spiritMax,spirits:b.spirits.map(id=>rules.spirits.find(s=>s.id===id))
        })
        this.stage.speed=2
        if(d.done){
            if(play)this.reveal()
            else this.result()
        }else{
            this.stage.deciding(true)
            this.selected=b.skills.find(s=>s.id===d.hint?.skill)
            this.decide()
        }
    }
    destroy(){this.stage.destroy()}

    // A submitted drill order returns the same encounter plus its server
    // round. Reuse the stage for the reveal only if its seats still match.
    revealOrder(next:Drill,rules:Rules){
        const previous=this.d,a=previous.battle,b=next.battle
        if(previous.done||!next.done||previous.id!==next.id||previous.stage!==next.stage||
            previous.side!==next.side||a.rageMax!==b.rageMax||this.rules.spiritMax!==rules.spiritMax||
            a.spirits.join()!==b.spirits.join()||a.units.length!==b.units.length||
            a.units.some((unit,i)=>unit.id!==b.units[i].id||unit.cell!==b.units[i].cell))return false
        this.d=next
        this.rules=rules
        this.reveal()
        return true
    }

    private get title(){return fmt(this.a.opening,this.a["stage"+this.d.stage])}
    private name(id:number){return this.d.battle.units.find(u=>u.id===id).name}
    private order(o:Order){
        return o.skill?fmt(this.a.order,this.d.battle.skills.find(s=>s.id===o.skill).name,this.name(o.target)):this.c.pass
    }
    private first(s:DrillSummary){
        return fmt(this.a.first,owns(s.side,s.first)?this.c.ally:this.c.enemy,this.name(s.first))
    }
    private lesson(s:DrillSummary){
        const {a,d}=this,focus=s.orders[s.attacker]
        const mode=(o:Order)=>d.battle.skills.find(v=>v.id===o.skill)?.mode
        if(d.stage===3){
            if(s.blocked)return fmt(a.interrupt,this.name(focus.target))
            if(mode(s.orders[d.side])!=="charge")return fmt(a.charge,this.name(focus.target))
            const id=s.orders[d.side].target
            const cast=d.battle.rounds[0].events.find(e=>e.hero===id)
            if(cast?.frame.events.length>1){
                const damage=cast.hits.reduce((n,h)=>n+h.damage,0)
                return fmt(a.spread,this.name(id),cast.frame.events.length,damage)
            }
            return this.c.tacticSpeed
        }
        if(s.blocked)return fmt(a.blocked,this.name(focus.target))
        return mode(focus)==="focus"?fmt(a.focused,this.name(focus.target)):a.normal
    }
    private reports(p:cc.Node,y:number){
        const {battle:b,side}=this.d
        for(const seat of [side,1-side]){
            const ally=seat===side,report=orderReport(b,b.rounds[0],seat)
            text(p,fmt(this.c.vs,ally?this.c.ally:this.c.enemy,report),ally?-270:270,y,521,23,ally?mint:coral,true)
        }
    }
    private reset(name:string){
        clear(this.hud)
        return this.hud=box(this.page,name,0,0,1,1)
    }
    private available(){
        const {battle,side}=this.d
        return orderTargets(battle.units,side,battle.mana[side],this.selected)
    }
    private change(op:Op,o?:Order){
        this.send(op,{id:this.d.id,rev:this.d.rev,...o})
    }
    private decide(){
        const p=this.reset("drillOrders"),{d,a,c}=this,b=d.battle,s=this.selected
        key(p,"drillSkip",a.skip,-550,305,156,()=>this.send("profile"),"ink",71)
        key(p,"drillHelp",c.tactics,550,305,156,()=>tacticGuide(p,this.rules,b.tactics,b.skills,true),"ink",71)
        const title=surface(p,-290,305,348,91,theme.deep,14,undefined,220)
        text(title,this.title,0,19,332,27,paper,true)
        text(title,fmt(c.vs,fmt(c.mana,b.mana[d.side],b.manaMax),a.noClock),0,-19,328,22,theme.gold)
        const brief=surface(p,181,305,566,91,theme.deep,14,undefined,220)
        const enemy=d.enemy?fmt(a.enemy,this.order(d.enemy)):fmt(a.hidden,...d.candidates.map(id=>this.name(id)))
        const tip=d.hint?fmt(a["tip"+d.stage],this.order(d.hint)):a.tip3
        text(brief,enemy,0,19,540,25,coral,true)
        text(brief,tip,0,-19,540,23,paper,true)
        if(d.candidates){
            const speed=surface(p,0,184,384,116,theme.deep,14,undefined,214)
            text(speed,a.race,0,35,360,21,theme.gold,true)
            d.candidates.forEach((id,i)=>{
                const u=b.units.find(v=>v.id===id),ally=owns(d.side,d.tieFirst[i])
                text(speed,fmt(a.tie,u.name,u.speed,ally?c.ally:c.enemy),0,-i*34,357,22,ally?mint:paper,true)
            })
        }
        this.stage.select(this.available(),this.target)
        const hint=surface(p,0,-226,804,44,theme.deep,22,undefined,216)
        text(hint,s?fmt(c.tacticAim,s.aim==="ally"?c.ally:c.enemy,s.hint):fmt(c.tacticOpen,b.tactics.restBonus),
            0,0,765,23,paper,true)
        surface(p,0,-309,1440,114,theme.deep,0,undefined,223)
        orderHand(p,this.stage,b,d.side,"drill",s,this.target,v=>{
            this.selected=v
            this.target=0
            this.decide()
        },o=>this.change("drillOrder",o))
    }
    private reveal(){
        const p=this.reset("drillReveal"),d=this.d
        p.zIndex=2
        surface(p,0,307,1112,71,theme.deep,26,undefined,210)
        this.reports(p,307)
        key(p,"drillSkipReplay",this.c.tacticSkip,530,-302,166,()=>this.stage.skip(),"ink",72)
        this.view.switcher(p,-537,-304)
        surface(p,0,-289,820,116,"#091D29",22,undefined,181)
        const action=text(p,"",0,-257,747,28,theme.gold,true)
        action.node.name="duelAction"
        text(p,this.lesson(d.result),0,-291,750,23,teal,true)
        const lines=[-195,195].map(x=>text(p,"",x,-323,374,21,ink,true))
        const rail=new TurnRail(p,(n,id,size)=>portrait(n,Math.abs(id),0,0,size),id=>owns(d.side,id))
        // There is no queue to show before the server reveals the drill.
        const events=d.battle.rounds[0].events
        this.stage.onAction=e=>{
            rail.show(events.slice(events.indexOf(e)).map(x=>x.hero))
            const u=d.battle.units.find(x=>x.id===e.hero)
            action.string=fmt(uiCopy.Medium.casting,u.name,e.kind==="ultimate"?u.ultimate:this.c.basic)
        }
        this.stage.play(d.battle.rounds[0],()=>{
            if(cc.isValid(this.page,true))this.result()
        },meters=>{
            if(cc.isValid(p,true))lines.forEach((label,i)=>label.string=meters[i?1-d.side:d.side]||"")
        })
    }
    private result(){
        const p=veil(this.reset("drillDone"),"drillResult",185),{a,c,d}=this,s=d.result
        this.stage.sync(d.battle.units)
        surface(p,0,0,1140,648,theme.panel,20)
        text(p,this.title,0,267,532,40,ink,true)
        key(p,"drillHome",a.home,-435,268,219,()=>this.send("profile"),"plain",75)
        key(p,"drillReplay",a.play,430,268,234,()=>this.reveal(),"plain",75)
        this.reports(p,197)
        text(p,this.lesson(s),0,145,1080,28,theme.gold,true)
        const sum=(item:DrillSummary)=>item.hits.reduce((n,h)=>n+h.damage,0)
        s.hits.forEach((hit,i)=>{
            const row=surface(p,0,80-i*67,1030,61,theme.paper,9)
            row.name="drillHit"+i
            portrait(row,Math.abs(hit.hero),-458,0,50)
            text(row,s.attacker===d.side?a.me:a.foe,-341,0,144,23,faded)
            const targets=d.battle.rounds[0].actions.find(v=>v.actor===hit.hero).events.length
            const name=this.name(hit.target)
            text(row,fmt(a.hit,this.name(hit.hero),targets>1?fmt(a.group,name,targets):name,hit.damage),-5,0,510,27,ink,true)
            text(row,[hit.guard&&a.guard,hit.absorbed?fmt(a.absorb,hit.absorbed):""].filter(Boolean).join("  "),368,0,261,23,teal,true)
        })
        const prev=d.previous
        text(p,fmt(c.vs,this.first(s),fmt(a.total,s.attacker===d.side?c.ally:c.enemy,sum(s))),0,-56,1062,25,teal,true)
        const comparison=prev?fmt(a.previous,this.order(prev.orders[prev.side]),this.first(prev),sum(prev)):a["finish"+d.stage]
        text(p,comparison,0,-113,1040,23,faded)
        if(d.canRetry)key(p,"drillRetry",a.retry,-395,-225,242,()=>this.change("drillRetry"),"ink")
        key(p,"drillCreate",c.create,-134,-225,242,()=>this.send("create"))
        key(p,"drillMatch",a.match,130,-225,242,()=>this.send("match"),d.hasNext?"jade":"red")
        key(p,d.hasNext?"drillNext":"drillReset",d.hasNext?a.next:a.restart,394,-225,242,
            ()=>this.change(d.hasNext?"drillNext":"drillReset"),d.hasNext?"red":"plain")
    }
}
