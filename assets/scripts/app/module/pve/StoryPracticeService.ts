import {request} from "../../net/CloudCommand"
import type {Order,Unit,Skill,Attack,Round,Battle} from "./DuelService"

export type ReportRef={id:string,rev:number}
export type Highlight={rescueRound?:number,round:number,index:number,protected?:number,sealRound?:number,name:string,goal:string,next:string}
export type EventTurn={
    log:Round,protected?:Record<number,number>,
    seal?:{kind:string,index:number,baseline?:Attack}
}
export type Ending={winner:number,rounds:number,hp:number[],alive:number[],skipped?:number}
export type Comparison={
    result?:Ending,projection?:Ending,
    rule:{name:string,goal:string,next:string},before:Unit[],mana:number,rageMax:number,numbers:number[],skills:Skill[],
    original:EventTurn,trial?:EventTurn
}
type Report={id:string,rounds:number,comparison?:Comparison,readOnly?:boolean,log?:Round,skills?:Skill[]}
export type Proof={id:string,name:string,next:string,turn:EventTurn,skills:Skill[]}
export type Entry=ReportRef&{stage:number,official?:Proof,trial?:Proof}
export type Cadence="daily"|"weekly"
export type PuzzleState={
    rev:number,newPeriod:boolean,openers:Order[],
    puzzle:{key:string,mode:Cadence,date:string,title:string,goal:string,hint:string,stage:number,
        opening:number,budget:number,used:number,lord:number,alive:number,done:boolean,won:boolean,
        numbers:number[],battle:Battle,previous?:Round}
}

let sequence=0
const receipt=()=>"practice_"+Date.now()+"_"+(++sequence)+"_"+Math.random().toString(36).slice(2)

function validRound(t:Round,n:number){
    const ids=t?.start?.map(u=>u.id)
    return t?.round===n&&n>=1&&n<=20&&ids?.length===10&&new Set(ids).size===10&&
        t.orders?.length===2&&t.events?.length&&t.events.every(e=>e.round===n&&ids.includes(e.hero)&&
            ids.includes(e.target)&&e.hero*e.target<0&&e.hits.length&&e.hits.every(h=>h.target===e.target&&h.hp>=0&&h.damage>=0))
}

// This service never replaces a live ShanhaiService profile or advances its clock.
export async function getReport({id,rev}:ReportRef,round:number,order?:Order,known?:Round){
    const body=order?{id,rev,round,...order,requestId:receipt()}:{id,rev,round}
    const data:Report=await request("story/practice",body)
    const a=data.comparison,log=data.readOnly?data.log:a?.original.log,t=a?.trial?.log
    if(data.id!==id||data.rounds<round||!validRound(log,round)||known&&JSON.stringify(known)!==JSON.stringify(log)||
        !data.readOnly&&(!a?.skills?.length||a.before?.length!==10||a.numbers?.length!==9||a.mana<0)||
        order&&(!validRound(t,round)||t.orders[0].skill!==order.skill||t.orders[0].target!==order.target||
            JSON.stringify(t.orders[1])!==JSON.stringify(log.orders[1])))throw Error("invalid story comparison")
    return data
}

export async function notebook():Promise<Entry[]>{
    const data=await request("story/notebook",{})
    if(!Array.isArray(data.entries))throw Error("invalid notebook")
    return data.entries
}

export async function historyRound(entry:Entry,round:number){
    const data=await getReport(entry,round)
    const log=data.log
    if(!data.readOnly||!log?.actions?.length||log.actions.length>log.start.length||
        !log.actions.every(a=>a.events?.length&&a.after?.length===log.start.length&&a.value?.length===2))
        throw Error("invalid campaign history")
    return {log,rounds:data.rounds}
}

export async function puzzle(mode:Cadence,action:"profile"|"order"|"restart"|"current"="profile",prior?:PuzzleState,order?:Order){
    const body=prior?{mode,action,key:prior.puzzle.key,rev:prior.rev,requestId:receipt(),
        ...(order?{round:prior.puzzle.battle.round,...order}:{})}:{mode,action}
    const data:PuzzleState=await request("story/puzzle",body)
    const p=data.puzzle,b=p?.battle
    if(!p?.key||p.mode!==mode||!(data.rev>0)||prior&&data.rev<=prior.rev||
        prior&&action!=="current"&&p.key!==prior.puzzle.key||b?.units?.length!==10||p.numbers?.length!==9||
        !b.skills?.length||p.opening<1||p.opening+p.budget-1>20||p.used!==b.rounds?.length||
        !b.rounds.every((t,i)=>validRound(t,p.opening+i))||!Array.isArray(data.openers))throw Error("invalid puzzle")
    return data
}
