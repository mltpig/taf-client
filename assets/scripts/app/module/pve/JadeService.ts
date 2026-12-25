import {preparePaper} from "./HuntPaper"
import {request} from "../../net/CloudCommand"
import PlayerManager from "../../manager/PlayerManager"
import {installJade,tables} from "./ModuTables"
import {setRemote,Jade,onlineJade} from "./InkEvolution"
import type {BrushPlan} from "./BrushTypes"

export type BattleUnit={
    id:number,name:string,skin:string,hp:number,rage:number,speed:number,ultimate:string,
    cell:number,ranged:boolean,echo?:boolean
}
export type BattleHit={
    at:number,target:number,damage:number,hp:number,rage:number,
    kind:"normal"|"ultimate"|"jade"|"combo",fx:string,truncated?:boolean
}
export type BattleAction={
    round:number,at:number,end:number,hero:number,target:number,kind:"normal"|"ultimate",rage:number,hits:BattleHit[]
}
export type Battle={
    mode:"turn",id:string,region:number,tier:number,team:number[],cells:number[],bossId:number,hp:number,
    durationMs:number,roundLimit:number,win:boolean,reason:"kill"|"wipe"|"limit",
    rageMax:number,units:BattleUnit[],events:BattleAction[]
}
export type Action={op:string,id?:number,uid?:number,index?:number,set?:number,slot?:number,grade?:number}
type Result={loot:Jade[],dust:number,win:boolean}
let connecting:Promise<void>
let writing=false
let pending:Battle
let seq=0
let local:{jade:typeof tables.jade,abyss:typeof tables.abyss}
function requestId(){
    return "jade_"+Date.now()+"_"+(++seq)+"_"+Math.floor(Math.random()*1e13).toString(36)
}
// Reject an incomplete or out-of-order replay before changing scenes. Only
// the server resolves targeting, costs, hits, victory and rewards.
export function checkBattle(b:Battle){
    const positive=(n:number)=>Number.isSafeInteger(n)&&n>0
    const rage=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<=b.rageMax
    const label=(v:string)=>typeof v==="string"&&v.length>0
    const seatCount=tables.board[0].columns.length*tables.board[0].lanes.length
    const cell=(n:number)=>Number.isInteger(n)&&n>=0&&n<seatCount
    if(!label(b?.id)||b.mode!=="turn"||!positive(b.bossId)||!Number.isInteger(b.tier)||!Number.isInteger(b.region)||
        !tables.abyss.regions[b.region]||!tables.abyss.tiers[b.tier]||
        !Array.isArray(b.team)||b.team.length!==tables.progression.starters.length||
        new Set(b.team).size!==b.team.length||!b.team.every(i=>positive(i)&&tables.roster[i]?.ultimate)||
        !Array.isArray(b.cells)||b.cells.length!==b.team.length||new Set(b.cells).size!==b.team.length||
        !b.cells.every(cell)||!positive(b.durationMs)||!positive(b.roundLimit)||!positive(b.hp)||
        !["kill","wipe","limit"].includes(b.reason)||b.win!==(b.reason==="kill")||
        !positive(b.rageMax)||!Array.isArray(b.units)||!Array.isArray(b.events)||!b.events.length)throw Error("invalid battle")
    const units=new Map<number,BattleUnit>()
    const lord=tables.enemies[0]
    for(const u of b.units){
        if(!u||!Number.isInteger(u.id)||units.has(u.id)||!positive(u.hp)||!rage(u.rage)||
            !cell(u.cell)||!positive(u.speed)||!label(u.name)||!label(u.skin)||!label(u.ultimate)||
            typeof u.ranged!=="boolean"||
            u.echo!==undefined&&(u.id<0||typeof u.echo!=="boolean"))throw Error("invalid combatant")
        if(u.id<0){
            if(u.id!==-lord.id||u.skin!==lord.skin||u.cell!==lord.cell)throw Error("invalid enemy")
        }else{
            const seat=b.team.indexOf(u.id)
            if(seat<0||u.cell!==b.cells[seat])throw Error("invalid formation")
        }
        units.set(u.id,u)
    }
    if(units.get(-1)?.hp!==b.hp||!b.team.every(id=>units.has(id)))throw Error("missing combatant")
    // The server folds retired enemies into the boss before transmission.
    // Earlier reports can still strike multiple heroes in a single turn.
    let round=0,end=0
    for(const e of b.events){
        if(!e||!units.has(e.hero)||!units.has(e.target)||e.target*e.hero>=0||
            !rage(e.rage)||!["normal","ultimate"].includes(e.kind)||
            !positive(e.round)||e.round<round||e.round>round+1||e.round>b.roundLimit||
            !Number.isSafeInteger(e.at)||!positive(e.end)||e.at<end||e.end<=e.at||
            e.end>b.durationMs||!Array.isArray(e.hits)||!e.hits.length)throw Error("invalid action")
        let last=e.at,mirror:BattleHit
        const echo=units.get(e.hero).echo
        for(const hit of e.hits){
            const target=units.get(hit?.target)
            if(!target||hit.target*e.hero>=0||!Number.isSafeInteger(hit.at)||hit.at<last||hit.at>e.end||
                !["normal","ultimate","combo","jade"].includes(hit.kind)||!label(hit.fx)||
                !Number.isSafeInteger(hit.hp)||hit.hp<0||hit.hp>target.hp||!rage(hit.rage)||
                !Number.isSafeInteger(hit.damage)||hit.damage<0)throw Error("invalid hit")
            // A migrated killing blow may cut the original echo short.
            // Only the server can mark that contact, never infer it from HP.
            if(hit.truncated!==undefined&&(typeof hit.truncated!=="boolean"||
                hit.truncated&&(!echo||hit.target!==-lord.id||!hit.damage||!mirror&&hit.kind!==e.kind)))
                throw Error("invalid truncated hit")
            if(echo){
                if(mirror){
                    const expected=Math.min(mirror.hp,mirror.damage)
                    if(hit.kind!=="jade"||hit.fx!=="echo"||hit.at!==mirror.at||hit.target!==mirror.target||
                        (hit.truncated?hit.damage>expected:hit.damage!==expected)||hit.hp!==mirror.hp-hit.damage)
                        throw Error("invalid echo hit")
                    mirror=undefined
                }else if(hit.kind===e.kind&&hit.hp>0&&!hit.truncated)mirror=hit
                else if(hit.kind==="jade"&&hit.fx==="echo")throw Error("unexpected echo hit")
            }
            last=hit.at
        }
        if(mirror)throw Error("missing echo hit")
        round=e.round
        end=e.end
    }
    return b
}
function apply(data:any){
    if(PlayerManager.isOutLine)throw Error("offline")
    setRemote({profile:data.profile,bonuses:data.bonuses})
}
export function localJade(){
    setRemote(undefined)
    pending=undefined
    if(local){installJade(local.jade,local.abyss);local=undefined}
}
export function connectJade(){
    if(PlayerManager.isOutLine){localJade();return Promise.resolve()}
    if(connecting)return connecting
    if(onlineJade())return Promise.resolve()
    connecting=request("jade/profile").then(data=>{
        if(PlayerManager.isOutLine)return
        local=local||{jade:tables.jade,abyss:tables.abyss}
        installJade(data.jade,data.abyss)
        try{
            pending=data.battle?checkBattle(data.battle):undefined
            apply(data)
        }catch(e){localJade();throw e}
    }).then(()=>{connecting=undefined},e=>{connecting=undefined;throw e})
    return connecting
}
export function pendingBattle(){return pending}
export function huntPlan(b:Battle):BrushPlan{
    return {hunt:b,chapter:tables.abyss.regions[b.region].chapter,pact:"none",team:b.team.slice()}
}
// POST retries in CloudCommand reuse exactly the same object and request ID.
export async function action(command:Action){
    if(writing||!onlineJade())return false
    writing=true
    try{
        const data=await request("jade/action",{...command,requestId:requestId()})
        apply(data)
        return true
    }catch(_){return false}
    finally{writing=false}
}
export async function startHunt(team:number[],region:number,tier:number,cells:number[]){
    if(!onlineJade()||writing)throw Error("jade unavailable")
    writing=true
    try{
        if(!pending){
            const data=await request("jade/start",{team:team.slice(),region,tier,cells:cells.slice(),requestId:requestId()})
            if(!onlineJade())throw Error("offline")
            pending=checkBattle(data.battle)
        }
        // The server may resume an earlier attempt with a different party.
        // Keep the report pending on an asset error so retry never rerolls it.
        const battle=pending
        await preparePaper(battle.team)
        if(!onlineJade()||pending!==battle)throw Error("jade session changed")
        return battle
    }finally{writing=false}
}
export async function finishHunt(b:Battle):Promise<Result>{
    if(writing||!onlineJade())throw Error("jade unavailable")
    writing=true
    try{
        let data
        // Server time governs settlement, including early return after a pause.
        try{data=await request("jade/finish",{battleId:b.id})}
        catch(error){
            if(error.status!==409)throw error
            await new Promise(resolve=>setTimeout(resolve,500))
            data=await request("jade/finish",{battleId:b.id})
        }
        if(typeof data.win!=="boolean"||!Array.isArray(data.loot)||!Number.isSafeInteger(data.dust))throw Error("invalid result")
        apply(data)
        if(pending?.id===b.id)pending=undefined
        return data
    }finally{writing=false}
}
