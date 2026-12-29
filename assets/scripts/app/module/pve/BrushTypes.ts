import {onTables,tables,contract,uiCopy,formatCopy} from "./ModuTables"
import * as saves from "../../../framework/utils/LocalDataManager"
// All positions are in Canvas space. Durations use the unpaused battle clock.
import type {RiverSave} from "./BrushWorkshop"
import HeroActor from "../../model/hero/HeroActor"
import MonsterActor from "../../model/monster/MonsterActor"

export type Pact = "none"|"solo"|"blood"|"resolve"|"sky"
export let victims:string[]
export interface BrushPlan { hunt?:import("./Voyage").Hunt; chapter:number; pact:Pact; team:number[]; rivers?:boolean; trial?:number; checkpoint?:Watch }
export interface Watch {
    study?:Record<string,number>
    river?:RiverSave
    wave:number; life:number; seats:number[];
    shield:boolean; gift:number; automatic:boolean; enemy:Spawn[]
}
export interface BrushBest { wave:number; kills:number; wins:number; ticket?:boolean; medals?:number }
export let WAVES:number
export let books:typeof tables.chapters
export let trials:typeof tables.trials
export let pacts:typeof tables.pacts
onTables(t=>{
    WAVES=t.waves.length
    books=t.chapters
    trials=t.trials
    pacts=t.pacts
    victims=t.chapters.map(c=>c.victim)
})
export function challenge(chapter:number){
    const {kind,goal}=books[chapter-1].challenge
    const name=kind==="ship"?formatCopy(uiCopy.BrushTypes.challenge, goal):kind==="train"?formatCopy(uiCopy.BrushTypes.challenge2, goal):formatCopy(uiCopy.BrushTypes.challenge3, goal)
    return {kind,goal,name}
}
export function medalCount(score:BrushBest){
    return [1,2,4].filter(bit=>(score.medals||0)&bit).length
}
// Resolve at use time, since an account can change without a process restart.
export function towerKey(key:string){return (saves?.progressPrefix||"")+key}
export function saveBest(chapter:number,score:BrushBest){
    cc.sys.localStorage.setItem(towerKey("modu.brush.1."+chapter),JSON.stringify(score))
}
export function best(chapter:number):BrushBest {
    try {
        const record=JSON.parse(cc.sys.localStorage.getItem(towerKey("modu.brush.1."+chapter))||"null")
        if (record && typeof record.wave==="number") return record
    } catch (_) {}
    return {wave:0,kills:0,wins:0}
}
type Loadout = Pick<BrushPlan,"team"|"pact">
const local="modu.lamp."
export function loadout():Loadout|null {
    try {
        const teamKey=towerKey(local+"team")
        const saved=JSON.parse(cc.sys.localStorage.getItem(teamKey)||"null")
        const legacy=saved && (saved.pact==="mirror"||saved.pact==="book"||saved.pact==="ghost")
        if(legacy)saved.pact=saved.pact==="mirror"?"resolve":"none"
        const a:Loadout=saved&&{team:saved.team,pact:saved.pact}
        if(a && pacts.some(x=>x.id===a.pact) &&
            Array.isArray(a.team) && a.team.length===contract(a.pact).seats &&
            a.team.every((id,i)=>Number.isInteger(id)&&!!tables.roster[id]&&a.team.indexOf(id)===i)){
            if(legacy || "pens" in saved)try {cc.sys.localStorage.setItem(teamKey,JSON.stringify(a))} catch (_) {}
            return a
        }
    } catch (_) {}
    return null
}
export function preferred() {
    try {
        const id=Number(cc.sys.localStorage.getItem(towerKey(local+"chapter")))
        if(Number.isInteger(id)&&books[id-1])return id
    } catch (_) {}
    const index=books.findIndex((_,i)=>!best(i+1).ticket)
    return index<0?1:index+1
}
export function remember(plan:BrushPlan) {
    if(plan.checkpoint||plan.hunt)return
    const {team,pact}=plan
    try {
        cc.sys.localStorage.setItem(towerKey(local+"team"),JSON.stringify({team,pact}))
        if(!plan.trial)cc.sys.localStorage.setItem(towerKey(local+"chapter"),String(plan.chapter))
    } catch (_) {}
}
export function onward(plan:BrushPlan):BrushPlan {
    const {team,pact,rivers}=plan
    if(!plan.trial && plan.chapter<books.length)return {team,pact,rivers,chapter:plan.chapter+1}
    const t=trials[(trials.findIndex(t=>t.id===plan.trial)+1)%trials.length]
    return {team,pact,rivers,chapter:t.chapter,trial:t.id}
}
export interface Spawn { id:number; path:number; at:number; hp:number; tag?:string; reinforcement?:boolean }
export interface BrushWorld {
    cutChain?(enemy:MonsterActor):void
    flanked?(enemy:MonsterActor):boolean
    routeLength?(path:number):number
    plan:BrushPlan
    canvas:cc.Node
    time:number
    wave:number
    paths:number[]
    heroes:HeroActor[]
    enemies:MonsterActor[]
    point(path:number,index:number):cc.Vec2
    origin(enemy:MonsterActor):number
    spawn(s:Spawn):MonsterActor
    landing?(enemy:MonsterActor,path:number):cc.Vec2
    redirect(enemy:MonsterActor,path:number):void
    status(enemy:MonsterActor,kind:"freeze"|"slow"|"weak"|"haste"|"armor"|"blind"|"brace",seconds:number,value?:number):void
    has(enemy:MonsterActor,kind:string):boolean
    // Damage is a flat amount before contract and vulnerability modifiers. No recursive art triggers.
    hit(hero:HeroActor,enemy:MonsterActor,damage:number,kind:string,from?:cc.Vec2):void
    power(hero:HeroActor):number
    rage(hero:HeroActor,amount:number):void
    fx(kind:string,from:cc.Vec2,to:cc.Vec2,radius:number,seconds:number):void
    notice(text:string,pos?:cc.Vec2):void
    harm(amount:number):void
    reward():void
    silence(seconds:number):void
}
