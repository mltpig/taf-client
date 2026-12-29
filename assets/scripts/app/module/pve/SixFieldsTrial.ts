// Presentation adapter for test/journey/_six. All damage, healing, timing,
// field ownership and results are supplied by the Go balance simulation.
import type {RosterBattle} from "./MediumRosterTrial"

type Event = RosterBattle["events"][number]
type State = Event["after"][number]
type Change = {side:0|1,source:number,target:number,reason:string,amount:number,absorbed?:number}
type Attack = Pick<Event,"hero"|"target"|"rage"|"hits"|"guard"|"block"|"crit"|"dodge"|"immune">
type Action = {
    version:string,round:number,action:number,actor:number,target:number,kind:"normal"|"ultimate",
    at:number,end:number,events:Attack[],changes:Change[]|null,after:State[],value:number[],opened:number[]|null
}
type Report = {
    version:string,units:RosterBattle["units"],actions:Action[],final:State[],reason:string,winner:number
}
type Config = {
    channel:{version:string,openMs:number}[],
    medium:{id:number,name:string,normalName:string}[],field:{id:number,name:string}[]
}
const gain:Record<string,string> = {
    act:"行动", guard:"护卫", crit:"暴击", rage:"高怒命中", heal:"有效治疗", focus:"集火", danger:"危局"
}
const benefit:Record<string,string> = {
    shield:"潮盾", feather:"火羽", drain:"蚀怒", bell:"沉钟", herb:"药引", spring:"回春",
    thunder:"落雷", lamp:"灯影", light:"点灯", extinguish:"灯灭"
}
export function sixBattle(cfg:Config,report:Report):RosterBattle {
    const rule=cfg.channel[0]
    if(rule.version!==report.version||!report.actions.length) throw Error("战报与通灵规则版本不一致")
    const units=report.units
    const unit=(id:number)=>units.find(u=>u.id===id)
    const field=(id:number)=>cfg.field.find(f=>f.id===Math.abs(id))
    const mediums:[number,number]=[0,0]
    for(const u of units) if(field(u.id)) mediums[u.id>0?0:1]=u.id
    const events:Event[]=[], open=[false,false], lamps=[0,0]
    let clock=0, round=0, base=0
    report.actions.forEach((a,i)=>{
        if(round!==a.round) {round=a.round;base=clock}
        if(a.version!==rule.version||a.action!==i+1||!a.events.length||a.at+base!==clock||a.end<=a.at)
            throw Error("战报时序错误 "+a.action)
        const hero=a.actor, who=unit(hero), medium=cfg.medium.find(h=>h.id===Math.abs(hero))
        const name=a.kind==="ultimate"?who.ultimate:medium?.normalName||"普攻"
        const hits:Event["hits"]=[], defenses:Record<number,string>={}
        for(const attack of a.events){
            if(attack.hero!==hero||!attack.hits.length)throw Error("无效的命中记录 "+a.action)
            if(attack.block||attack.dodge||attack.immune)
                defenses[attack.target]=attack.block?"block":attack.dodge?"dodge":"immune"
            for(const h of attack.hits) hits.push({...h,at:base+h.at})
        }
        hits.sort((x,y)=>x.at-y.at)
        const gains:Event["gains"]=[], effects:Event["effects"]=[]
        const end=base+a.end
        for(const c of a.changes||[]){
            if(gain[c.reason]){
                gains.push({...c,reason:gain[c.reason]})
                continue
            }
            if(!benefit[c.reason])throw Error("未知阵法反馈 "+c.reason)
            if(c.reason==="light")lamps[c.side]=c.target
            if(c.reason==="extinguish"||c.reason==="lamp")lamps[c.side]=0
            const to=a.after.find(u=>u.id===c.target)
            // End-of-cast changes share the server snapshot, including absorbed
            // damage. They never become another attack or grant a turn.
            const kind:Event["effects"][number]["kind"]=c.reason==="drain"?"drain":c.reason==="herb"||c.reason==="spring"?"heal":
                c.reason==="shield"?"shield":c.reason==="light"||c.reason==="extinguish"?"status":"damage"
            const feedback={...c,kind,name:benefit[c.reason],at:end,hp:to.hp,rage:to.rage,
                field:c.reason!=="herb",amount:Math.abs(c.amount)}
            effects.push(feedback)
        }
        const primary=a.events[0]
        const event:Event={seq:events.length+1,action:a.action,at:clock,end,round,hero,target:a.target,
            kind:a.kind,name,hits,after:a.after,charge:a.value,open:open.slice(),gains,effects,
            lamps:lamps.slice(),rage:primary.rage,defenses,guard:primary.guard,crit:primary.crit}
        events.push(event)
        clock=end
        // Both owners become active at the same boundary. The two purely
        // visual insertions follow the server's priority without a new action.
        for(const id of a.opened||[])open[id>0?0:1]=true
        for(const id of a.opened||[]){
            events.push({seq:events.length+1,action:a.action,at:clock,end:clock+rule.openMs,
                round,hero:id,target:id,name:field(id).name,kind:"awaken",hits:[],after:a.after,
                charge:a.value,open:open.slice(),gains:[],effects:[],lamps:lamps.slice(),
                rage:a.after.find(u=>u.id===id).rage})
            clock+=rule.openMs
        }
    })
    // Resolve clears shields even on the final round.
    events[events.length-1].after=report.final
    return {units,mediums,events,winner:report.winner,reason:report.reason,route:report.version}
}
