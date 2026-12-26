import {box,button,picture,surface,text,theme} from "./BrushUi"
import {portrait} from "./AtlasUi"
import {uiCopy,formatCopy as fmt} from "./ModuTables"
import {clear,illustrations,ink,key,mint,paper,teal,veil,wine,faded} from "./DuelPages"
import {Drill,DrillSummary,Op,Order,owns,Rules,Skill} from "./DuelService"
import DuelStage from "./DuelStage"

// This overlay never creates a synthetic PvP room. The only source of
// attacks, meter changes, and hit destinations is the revealed server round.
export default class DuelPractice {
    private readonly a=uiCopy.DuelPractice
    private readonly c=uiCopy.Duel
    private readonly stage:DuelStage
    private hud:cc.Node
    private selected:Skill
    private target=0

    constructor(private page:cc.Node,private d:Drill,rules:Rules,private send:(op:Op,body?:object)=>void,play:boolean){
        const b=d.battle,names:Record<number,string>={}
        picture(page,"abyssTerrace",0,78,1800,900)
        for(const s of b.skills)names[s.id]=s.name
        this.stage=new DuelStage(page,b.units,d.side,b.rageMax,id=>{
            if(d.done||!this.available().includes(id))return
            this.target=id===this.target?0:id
            this.decide()
        },names,illustrations(),{
            max:rules.spiritMax,spirits:b.spirits.map(id=>rules.spirits.find(s=>s.id===id))
        })
        this.stage.speed=2
        if(d.done){
            if(play)this.reveal()
            else this.result()
        }else{
            this.selected=b.skills.find(s=>s.id===d.hint?.skill)
            this.decide()
        }
    }
    destroy(){this.stage.destroy()}
    private get title(){return fmt(this.a.opening,this.a["stage"+this.d.stage])}
    private name(id:number){return this.d.battle.units.find(u=>u.id===id).name}
    private order(o:Order){
        return o.skill?fmt(this.a.order,this.d.battle.skills.find(s=>s.id===o.skill).name,this.name(o.target)):this.c.pass
    }
    private destinations(s:DrillSummary){
        const names=s.hits.map(h=>this.name(h.target))
        return names.length===2&&names[0]===names[1]?fmt(this.a.both,names[0]):names.join("、")
    }
    private commands(s:DrillSummary){return fmt(this.a.orders,this.order(s.orders[s.side]),this.order(s.orders[1-s.side]))}
    private reset(name:string){
        clear(this.hud)
        return this.hud=box(this.page,name,0,0,1,1)
    }
    private available(){
        const s=this.selected
        return s?this.d.battle.units.filter(u=>u.hp&&owns(this.d.side,u.id)===(s.aim==="ally")).map(u=>u.id):[]
    }
    private change(op:Op,o?:Order){
        this.send(op,{id:this.d.id,rev:this.d.rev,...o})
    }
    private decide(){
        const p=this.reset("drillOrders"),{d,a,c}=this,b=d.battle,s=this.selected
        surface(p,0,310,4800,106,"#123736",0)
        surface(p,0,-285,4800,196,theme.paper,0)
        key(p,"drillSkip",a.skip,-526,308,192,()=>this.send("profile"),"ink",70)
        text(p,this.title,-246,331,342,30,paper,true)
        text(p,d.enemy?fmt(a.enemy,this.order(d.enemy)):a.hidden,-246,288,354,23,mint)
        if(d.hint){
            text(p,fmt(a["tip"+d.stage],this.order(d.hint)),285,329,685,25,paper,true)
            text(p,fmt(c.vs,b.priority===d.side?c.next:c.later,fmt(c.mana,b.mana[d.side],b.manaMax)),285,288,660,23,mint)
        }else{
            d.history.forEach((h,i)=>{
                text(p,fmt(a.past,h.stage,this.order(h.orders[h.side]),this.order(h.orders[1-h.side]),this.destinations(h)),
                    278,331-i*42,696,23,i?mint:paper)
            })
        }
        this.stage.select(this.available(),this.target)
        const ready=s&&this.target!==0
        const tip=s?fmt(a.aim,s.aim==="ally"?c.ally:c.enemy,s.hint):a.tip3
        text(p,d.hint?tip:fmt(c.vs,fmt(c.mana,b.mana[d.side],b.manaMax),tip),0,-218,1174,26,ink,true)
        const skills=b.skills.filter(x=>d.allowed.includes(x.id)),step=Math.min(204,810/skills.length)
        skills.forEach((v,i)=>{
            const on=v===s
            const k=button(p,"drillSkill"+v.id,-616+(i+.5)*step,-294,step-12,94,()=>{
                this.selected=v
                this.target=0
                this.decide()
            })
            surface(k,0,0,k.width,k.height,on?teal:paper,12,on?undefined:theme.line)
            text(k,v.name,0,18,k.width-8,29,on?paper:ink,true)
            text(k,fmt(c.vs,v.aim==="ally"?c.ally:c.enemy,fmt(c.cost,v.cost)),0,-21,k.width-8,22,on?mint:teal)
        })
        if(skills.length===1&&d.hint){
            text(p,fmt(ready?a.selected:a.suggest,this.name(this.target||d.hint.target)),-113,-294,555,24,faded)
        }
        if(d.allowed.includes(0))key(p,"drillPass",c.pass,293,-294,162,()=>this.change("drillOrder",{skill:0,target:0}),"plain",94)
        const lock=key(p,"drillLock",ready?this.order({skill:s.id,target:this.target}):c.lock,500,-294,240,
            ()=>{if(ready)this.change("drillOrder",{skill:s.id,target:this.target})},"red",94)
        lock.getComponent(cc.Button).interactable=!!ready
        lock.opacity=ready?255:114
    }
    private reveal(){
        const p=this.reset("drillReveal"),d=this.d
        surface(p,0,310,4800,106,"#123736",0)
        text(p,this.title,-332,311,522,31,paper,true)
        text(p,this.commands(d.result),217,311,790,28,mint,true)
        surface(p,0,-285,4800,196,theme.paper,0)
        text(p,this.destinations(d.result),0,-244,1060,32,teal,true)
        const lines=[-300,300].map(x=>text(p,"",x,-307,567,24,ink,true))
        this.stage.play(d.battle.rounds[0],()=>{
            if(cc.isValid(this.page,true))this.result()
        },meters=>{
            if(cc.isValid(p,true))lines.forEach((label,i)=>label.string=meters[i?1-d.side:d.side]||"")
        })
    }
    private result(){
        const p=veil(this.reset("drillDone"),"drillResult",185),{a,c,d}=this,s=d.result
        this.stage.sync(d.battle.units)
        surface(p,0,0,1140,648,paper,20)
        text(p,this.title,0,267,532,40,ink,true)
        key(p,"drillHome",a.home,-435,268,219,()=>this.send("profile"),"plain",75)
        key(p,"drillReplay",a.play,430,268,234,()=>this.reveal(),"plain",75)
        text(p,this.commands(s),0,197,1080,29,teal,true)
        const focus=s.orders[s.attacker]
        const focused=d.battle.skills.some(v=>v.id===focus.skill&&v.mode==="focus")
        const effect=s.blocked?fmt(a.blocked,this.name(focus.target)):focused?a.focused:a.normal
        text(p,effect,0,145,1080,28,s.blocked?wine:ink,true)
        const sum=(item:DrillSummary)=>item.hits.reduce((n,h)=>n+h.damage,0)
        s.hits.forEach((hit,i)=>{
            const row=surface(p,0,80-i*67,1030,61,theme.paper,9)
            row.name="drillHit"+i
            portrait(row,Math.abs(hit.hero),-458,0,50)
            text(row,s.attacker===d.side?a.me:a.foe,-341,0,144,23,faded)
            text(row,fmt(a.hit,this.name(hit.hero),this.name(hit.target),hit.damage),-5,0,510,27,ink,true)
            text(row,[hit.guard&&a.guard,hit.absorbed?fmt(a.absorb,hit.absorbed):""].filter(Boolean).join("  "),368,0,261,23,teal,true)
        })
        const prev=d.previous
        const comparison=prev?fmt(a.previous,this.order(prev.orders[prev.side]),this.destinations(prev),sum(prev)):this.destinations(s)
        text(p,fmt(c.vs,comparison,fmt(a.total,sum(s))),0,-57,1062,25,teal,true)
        text(p,a.finish,0,-113,1040,23,faded)
        if(d.canRetry)key(p,"drillRetry",a.retry,-395,-225,242,()=>this.change("drillRetry"),"ink")
        key(p,"drillCreate",c.create,-134,-225,242,()=>this.send("create"))
        key(p,"drillMatch",a.match,130,-225,242,()=>this.send("match"),d.hasNext?"jade":"red")
        key(p,d.hasNext?"drillNext":"drillReset",d.hasNext?a.next:a.restart,394,-225,242,
            ()=>this.change(d.hasNext?"drillNext":"drillReset"),d.hasNext?"red":"plain")
    }
}
