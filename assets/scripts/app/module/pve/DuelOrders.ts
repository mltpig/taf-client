import {box,button,surface,text,theme} from "./BrushUi"
import {tone} from "./AtlasUi"
import {uiCopy,formatCopy as fmt,tables} from "./ModuTables"
import {Battle,Order,owns,Room,Round,Rules,Skill} from "./DuelService"
import {clear,coral,faded,mint,paper,tacticGuide} from "./DuelPages"
import {battleButton} from "./BattleView"
import {orderCards,orderTargets} from "./OrderDrag"
import {fieldFor} from "./MediumGuide"
import type DuelStage from "./DuelStage"

function title(b:Battle,o:Order){
    const c=uiCopy.Duel
    if(!o.skill)return c.tacticRested
    return fmt(c.drop,b.skills.find(s=>s.id===o.skill).name,b.units.find(u=>u.id===o.target).name)
}

// Both the reveal and replay read the committed pair. In particular, an
// intercepted order still spent mana and an automatic pass earns no bonus.
export function orderReport(b:Battle,t:Round,side:number){
    const c=uiCopy.Duel,v=t.tactic,rage=v.rage[side]
    const name=t.auto[side]?c.skipped:title(b,t.orders[side])
    const result=v.blocked[side]?c.tacticLost:v.blocked[1-side]?c.tacticWin:""
    const delta=rage?fmt(c.tacticRage,(rage>0?"+":"")+rage):""
    return [name,result,delta,fmt(c.tacticSpent,v.before[side],v.after[side])].filter(Boolean).join(" · ")
}

export function cooldown(b:Battle,seat:number,id:number){
    const limit=b.tactics.cooldown
    for(let i=1;i<=Math.min(limit,b.rounds.length);i++)
        if(b.rounds[b.rounds.length-i].orders[seat].skill===id)return limit-i+1
    return 0
}

// Keep the draft local. When only the other seat locks, patch its status
// in place so a profile poll cannot cancel a touch or reveal their target.
export default class DuelOrders {
    private readonly c=uiCopy.Duel
    private readonly b=this.room.battle
    private readonly side=this.room.side
    private readonly status:cc.Label[]=[]
    private readonly clock:cc.Label
    private hand:cc.Node
    private selected:Skill
    private target=0
    private inspected=0
    private remaining=0

    constructor(private hud:cc.Node,private stage:DuelStage,private room:Room,private rules:Rules,
        private send:(o:Order)=>void,resign:()=>void){
        const {b,c}=this
        this.stage.sync(b.units)
        this.stage.deciding()
        const back=battleButton(hud,"duelResign",-575,306,107,resign)
        text(back,c.resign,0,0,88,23,faded,true)
        const help=battleButton(hud,"duelTacticHelp",575,306,107,()=>tacticGuide(hud,rules,b.tactics,b.skills))
        text(help,c.tactics,0,0,96,22,theme.gold,true)
        for(const seat of [this.side,1-this.side])this.team(seat)
        const head=surface(hud,0,306,195,87,theme.deep,13,theme.line,230)
        text(head,fmt(c.playing,b.round,b.roundLimit),0,19,175,22,paper,true)
        this.clock=text(head,"",0,-17,172,29,theme.gold,true)
        this.clock.node.name="duelClock"
        this.refresh(room)
        this.draw()
    }

    refresh(room:Room){
        this.status.forEach((l,i)=>l.string=room.locked[i]?this.c.locked:this.c.active)
        if(room.mine&&!this.room.mine){
            this.room=room
            this.draw()
        }
    }

    tick(seconds:number){
        this.remaining=seconds
        this.clock.string=seconds?fmt(this.c.clock,seconds):this.c.tacticSoon
        this.clock.node.color=tone(seconds<=5?theme.coral:theme.gold)
    }

    pick(id:number){
        if(this.room.mine||!this.hud.activeInHierarchy)return
        this.inspected=id
        if(this.available().includes(id))this.target=id
        else this.target=0
        this.draw()
    }

    private team(seat:number){
        const {b,c}=this,ally=seat===this.side,color=ally?mint:coral
        const panel=surface(this.hud,ally?-308:308,306,396,87,theme.deep,13,undefined,219)
        const prev=b.rounds[b.rounds.length-1]
        const hero=b.units.find(u=>owns(seat,u.id)&&fieldFor(u.id))
        const frame=prev?.actions[prev.actions.length-1]
        const field=hero&&fieldFor(hero.id)
        const active=field&&(frame?.active?.includes(hero.id)||frame?.opened?.includes(hero.id))
        const energy=active?fmt(c.tacticField,field.name):
            fmt(c.tacticChannel,field?.name||uiCopy.Medium.energy,frame?.value[seat]||0,tables.channel[0].threshold)
        text(panel,ally?c.ally:c.enemy,-155,18,69,24,color,true)
        text(panel,fmt(c.mana,b.mana[seat],b.manaMax),-58,18,118,25,theme.gold,true).node.name="duelMana"+seat
        this.status[seat]=text(panel,"",125,18,130,23,color,true)
        const old=prev?.orders[seat]
        const last=old?fmt(c.tacticLast,prev.auto[seat]?c.skipped:title(b,old)):this.room.names[seat]
        text(panel,last,-81,-19,217,19,paper)
        text(panel,energy,107,-19,170,19,color)
    }

    private available(){
        return orderTargets(this.b.units,this.side,this.b.mana[this.side],this.selected)
    }

    // Read only public resources and completed rounds. This advice stays
    // identical before and after the opponent seals their hidden order.
    private risk(){
        const {selected:s,c,b}=this,enemy=1-this.side
        if(!s)return fmt(c.tacticBonus,this.rules.manaGain,b.tactics.counterBonus)
        if(s.mode==="ward")return c.tacticGuard
        const answer=b.skills.find(v=>v.mode===(s.mode==="charge"?"drain":"ward"))
        if(cooldown(b,enemy,answer.id))return fmt(c.tacticRisk,answer.name)
        return fmt(b.mana[enemy]<answer.cost?c.tacticSafe:c.tacticThreat,answer.name)
    }

    private commit(o:Order){
        if(!this.room.mine&&this.remaining>0&&this.hud.activeInHierarchy)this.send(o)
    }

    private draw(){
        const {c,b,side,room,stage,selected:s,target}=this
        clear(this.hand)
        const p=this.hand=box(this.hud,"duelHand",0,0,1,1)
        surface(p,0,-309,1440,114,theme.deep,0,undefined,223)
        if(room.mine){
            stage.select([],room.mine.target)
            const locked=box(p,"duelLocked",0,-300,1080,95)
            text(locked,fmt(c.vs,c.locked,title(b,room.mine)),0,17,1020,30,theme.gold,true)
            text(locked,c.wait,0,-23,1020,22,mint)
            return
        }

        const ids=this.available()
        stage.select(ids,target)
        const u=b.units.find(v=>v.id===this.inspected)
        const panel=surface(p,0,185,330,110,theme.deep,16,undefined,205)
        if(u){
            text(panel,fmt(c.vs,u.name,u.ultimate),0,33,310,22,owns(side,u.id)?mint:coral,true)
            text(panel,fmt(c.tacticRead,u.hp,u.maxHp,u.speed),0,1,310,20,paper)
            if(!s)text(panel,fmt(c.tacticStats,u.guard?c.shield:fmt(c.seat,this.rules.numbers[u.cell]),u.rage,b.rageMax),0,-30,304,20,theme.gold)
        }else{
            text(panel,s?s.name:c.secret,0,32,298,25,theme.gold,true)
            text(panel,fmt(c.tacticTie,b.priority===side?c.ally:c.enemy),0,1,306,21,paper)
        }
        if(s||!u)text(panel,this.risk(),0,-30,309,20,mint,true).node.name="duelTacticRisk"
        const hint=surface(p,0,-226,804,44,theme.deep,22,undefined,216)
        const note=s?fmt(c.tacticAim,s.aim==="ally"?c.ally:c.enemy,s.hint):fmt(c.tacticOpen,b.tactics.restBonus)
        text(hint,note,0,0,764,23,paper,true).node.name="duelOrderHint"
        orderHand(p,stage,b,side,"duel",s,target,v=>{
            this.selected=s===v?undefined:v
            this.target=this.available().includes(this.inspected)?this.inspected:0
            this.draw()
        },o=>this.commit(o))
    }
}

// Both the drill and the live room use the same hand, including drag-to-lock.
export function orderHand(p:cc.Node,stage:DuelStage,b:Battle,side:number,stem:"duel"|"drill",
    s:Skill,target:number,pick:(skill:Skill)=>void,send:(o:Order)=>void){
    const mana=b.mana[side],c=uiCopy.Duel
    const card=orderCards(p,stage,{units:b.units,side,mana,selected:s,target,send})
    b.skills.forEach((v,i)=>{
        const cd=cooldown(b,side,v.id),selected=s===v,ally=v.aim==="ally"
        const off=cd>0||v.cost>mana
        const x=-523+192*i,y=-302,w=182,h=86
        const name=stem+"Skill"+v.id
        const n=off?box(p,name,x,y,w,h):card(v,name,x,y,w,h,()=>pick(v))
        const color=selected?theme.gold:ally?mint:coral
        surface(n,0,0,w,h,selected?theme.strong:theme.panel,12,selected?theme.gold:theme.line)
        text(n,v.name,-29,15,88,28,color,true)
        text(n,fmt(c.cost,v.cost),43,15,64,20,theme.gold,true)
        text(n,cd?fmt(c.cooldown,cd):off?c.short:c[v.mode],0,-18,167,21,off?theme.coral:paper,true)
        if(off)n.opacity=155
    })
    const pass=button(p,stem+"Pass",244,-302,174,86,()=>send({skill:0,target:0}))
    surface(pass,0,0,pass.width,pass.height,theme.deep,12,theme.line)
    text(pass,c.pass,0,15,156,26,paper,true)
    text(pass,fmt(c.tacticRest,b.tactics.restBonus),0,-18,162,20,mint)
    const ready=s&&target!==0
    const lock=button(p,stem+"Lock",477,-302,266,86,()=>{
        if(ready)send({skill:s.id,target})
    })
    lock.getComponent(cc.Button).interactable=!!ready
    surface(lock,0,0,lock.width,lock.height,ready?theme.red:theme.panel,12,ready?theme.gold:theme.line)
    text(lock,c.tacticReady,0,15,230,27,ready?paper:faded,true)
    text(lock,ready?title(b,{skill:s.id,target}):c.dragHint,0,-18,234,21,ready?paper:faded)
}
