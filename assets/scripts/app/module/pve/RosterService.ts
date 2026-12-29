import PlayerManager from "../../manager/PlayerManager"
import {request} from "../../net/CloudCommand"

export type RosterHero={id:number,stars:number,step:number,shards:number,bonusBP:number,talent:number}
export type RosterRules={
    pool:number[],starters:number[],initialTickets:number,mediums:number[],
    storySupport:number[],storyBorrow:number,firstStage:number,firstTickets:number,
    batch:number,choiceEvery:number,wishShards:number,compose:number,duplicate:number,exchange:number,
    steps:number,stepBP:number,costs:number[],cardPct:number,largePct:number,largeShards:number,smallShards:number
    talents:{level:number,stars:number,cost:number,rage:number}[]
    shop:{id:number,pills:number,dust:number}[]
}
export type RosterProfile={
    rev:number,tickets:number,draws:number,choices:number,wishes:number,signin:number,counted:number,
    first:boolean,firstChoice:boolean,heroes:Record<number,RosterHero>,
    week:string,weekly:number[],paid:boolean[],weekDone:boolean,trainingShards:number,pills:number
}
export type RosterAction={
    op:"signin"|"draw"|"choose"|"wish"|"assign"|"compose"|"train"|"talent"|"buy"|"exchange",id?:number,count?:number,from?:number
}
export type RosterResult={kind:"card"|"duplicate"|"shard"|"choice"|"wish"|"train"|"talent"|"pills"|"exchange",id:number,amount:number}
type Reply={
    profile:RosterProfile,rules:RosterRules,results?:RosterResult[],weekTasks?:{name:string,goal:number,tickets:number}[]
    weekRule?:{required:number,bonus:number,trainingShards:number}
}
let snapshot:Reply
let epoch=0,serial=0
let reading:Promise<void>,writing=false
let pending:(RosterAction&{requestId:string,rev:number})
const subscribers=new Set<()=>void>()
export function subscribeRoster(listener:()=>void){
    subscribers.add(listener)
    return ()=>{subscribers.delete(listener)}
}
export function rosterReady(){return !PlayerManager.isOutLine&&!!snapshot}
export function rosterProfile(){return rosterReady()?snapshot.profile:undefined}
export function rosterRules(){return rosterReady()?snapshot.rules:undefined}
export function rosterWeek(){return rosterReady()?snapshot.weekTasks||[]:[]}
export function rosterWeekRule(){return rosterReady()?snapshot.weekRule:undefined}
export function ownsHero(id:number){return (rosterProfile()?.heroes[id]?.stars||0)>0}
// Use base hero rows for formation previews. A live battle already includes this bonus.
export function talentRage(h:RosterHero){
    return h?.talent?rosterRules().talents[h.talent-1].rage:0
}
export function ownedCount(){return rosterProfile()?.counted||0}
export function resetRoster(){
    epoch++
    snapshot=undefined
    pending=undefined
    reading=undefined
    writing=false
}
function install(data:Reply,version:number){
    if(version!==epoch||PlayerManager.isOutLine)throw Error("stale roster")
    const r=data?.rules,p=data?.profile
    const natural=(n:number)=>Number.isSafeInteger(n)&&n>=0
    const positive=(n:number)=>natural(n)&&n>0
    if(!r?.pool?.length||!p?.heroes||!r.costs?.length||!(r.steps>0&&r.batch>0&&r.exchange>0)||
        !Array.isArray(r.shop)||!r.shop.length||!r.shop.every((o,i)=>o?.id===i+1&&positive(o.pills)&&positive(o.dust))||
        !Array.isArray(r.talents)||!r.talents.length||!r.talents.every((t,i)=>t?.level===i+1&&positive(t.cost)&&
            positive(t.stars)&&t.stars>(i?r.talents[i-1].stars:1)&&t.stars<=r.costs.length+1&&
            natural(t.rage)&&t.rage>(i?r.talents[i-1].rage:0))||
        ![r.initialTickets,p.rev,p.draws,p.tickets,p.choices,p.wishes,p.trainingShards,p.pills,p.counted].every(natural)||
        !r.starters?.length||new Set(r.starters).size!==r.starters.length||
        !r.starters.every(id=>r.pool.includes(id)&&p.heroes[id]?.stars>0)||
        !Array.isArray(r.mediums)||r.starters.filter(id=>r.mediums.includes(id)).length!==1||
        p.counted!==r.pool.filter(id=>p.heroes[id]?.stars>0).length||
        !r.pool.every(id=>{
            const h=p.heroes[id]
            return h?.id===id&&[h.stars,h.step,h.shards,h.bonusBP,h.talent].every(natural)&&h.stars<=r.costs.length+1&&
                (!h.talent||h.stars>=r.talents[h.talent-1]?.stars)
        }))throw Error("invalid roster")
    if(snapshot&&p.rev<snapshot.profile.rev)return
    snapshot={...data,weekTasks:data.weekTasks||snapshot?.weekTasks,weekRule:data.weekRule||snapshot?.weekRule}
    subscribers.forEach(fn=>fn())
}
export function refreshRoster():Promise<void>{
    if(PlayerManager.isOutLine)return Promise.reject(Error("offline"))
    if(reading)return reading
    const version=epoch
    const finish=()=>{if(version===epoch)reading=undefined}
    reading=request("roster/profile",{}).then(data=>install(data,version)).then(finish,e=>{finish();throw e})
    return reading
}
export function connectRoster(){
    resetRoster()
    return refreshRoster()
}

export async function rosterAction(action:RosterAction):Promise<RosterResult[]>{
    if(writing||!rosterReady())throw Error("roster unavailable")
    const version=epoch
    writing=true
    try{
        if(reading)await reading
        if(version!==epoch||!rosterReady())throw Error("stale roster")
        // Reuse an uncertain operation's id until we have its response or an
        // authoritative profile. Never issue a second draw on a lost reply.
        const rev=snapshot.profile.rev
        if(pending&&pending.rev!==rev)pending=undefined
        if(pending&&(pending.op!==action.op||pending.id!==action.id||pending.count!==action.count||pending.from!==action.from)){
            await refreshRoster()
            if(version!==epoch)throw Error("stale roster")
            pending=undefined
            throw Error("roster refreshed")
        }
        pending=pending||{...action,rev,requestId:"roster_"+Date.now()+"_"+(++serial)+"_"+Math.floor(Math.random()*1e8)}
        const data:Reply=await request("roster/action",pending)
        install(data,version)
        pending=undefined
        return data.results||[]
    }catch(e){
        if(version===epoch&&e.status>=400&&e.status<500){
            pending=undefined
            if(e.status===409)await refreshRoster()
        }
        throw e
    }finally{if(version===epoch)writing=false}
}
