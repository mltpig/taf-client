import {contract,onTables,tables} from "./ModuTables"
import type {Spawn} from "./BrushTypes"

// No engine, clock or RNG here. Preview, combat and the batch simulator read the
// same spawn table. The enemy's HP is fixed before entry, including on retries.
export interface BalancePlan {chapter:number; rivers?:boolean; trial?:number; pact?:string}
export let OPENING_TTK:readonly [number,number]
export let cast:number[][]
let WAVES:number
let score:{index:number,name:string,wave:number,seconds:number,pressure:number,start:number}[]
onTables(({balance,waves,chapters})=>{
    OPENING_TTK=balance.openingTTK
    cast=chapters.map(c=>c.cast)
    WAVES=waves.length
    let start=0
    score=waves.map(({wave,seconds,phase:index,pressure,name})=>{
        const row={index,name,wave,seconds,pressure,start}
        start+=seconds
        return row
    })
})

/** Project an episode onto the score while preserving its first and last wave. */
export function pace(n:number,total=WAVES){
    const span=Math.max(1,total-1)
    return score[Math.round((WAVES-1)*Math.max(0,Math.min(1,(n-1)/span)))]
}

/** Arrival and saturated service rates have the same unit (enemies/second).
 * Burst windows may exceed capacity. Only compare steady windows with 1. */
export function load(arrivals:number,seconds:number,capacity:number){
    const lambda=seconds>0?Math.max(0,arrivals)/seconds:0
    const mu=Math.max(0,capacity)
    return {lambda,mu,rho:mu>0?lambda/mu:lambda>0?Infinity:0}
}

export function openingScale(plan:BalancePlan){
    const chapter=tables.chapters[plan.chapter-1]
    return chapter.opening*(plan.rivers?1:chapter.fixedOpening)
}

export function cadence(plan:BalancePlan){return plan.rivers?tables.balance.cadence:1}
export function battleLanes(plan:BalancePlan,paths:number[]){
    const allowed=tables.chapters[plan.chapter-1].paths
    return allowed?paths.filter(id=>allowed.indexOf(id)>=0):paths
}

export function crossing(chapter:number,n:number,s:Spawn){
    const b=tables.balance,tag=s.tag
    const fast=tag!=="shears"&&(s.id===cast[chapter-1][1]||tag==="charge")
    const seconds=b.crossing[tag]??(fast?(n>=b.lateWave?b.lateFast:b.fast):b.normal)
    const rush=tag==="boss"||s.id===b.cargo?1:tag==="ward"?b.wardRush:b.rush
    return seconds/rush
}

export function life(plan:BalancePlan,n:number) {
    const k=n-1,b=tables.balance
    const hp=b.base+b.linear*k+b.quadratic*k*k-Math.max(0,b.earlyReduction-b.reductionStep*k)
    return Math.round(hp*contract(plan.pact||"none").hp*(1+(plan.chapter-1)*b.chapterGrowth))
}

// Planning has no combat side effects. Card previews use the exact same
// queue even if the previous wave still has enemies or a pending event.
export function formation(plan:BalancePlan,paths:number[],n:number):Spawn[] {
    const lanes=battleLanes(plan,paths)
    const lane=(i:number)=>lanes[i%lanes.length]
    const c=plan.chapter, final=n===WAVES
    const chapter=tables.chapters[c-1],wave=tables.waves[n-1],b=tables.balance
    const trial=tables.trials.find(t=>t.id===plan.trial)
    const [normal,swift,captain,boss]=chapter.cast
    const [lead,flank,reserve,rear]=chapter.lanes[n-1]
    const units={normal,swift,captain,boss},banks={lead,flank,reserve,rear}
    const hp=life(plan,n),queue:Spawn[]=[]
    // Insert each stage's additions before trial modifiers. Equal times keep
    // their original insertion order in the preview and in checkpoint saves.
    const append=(groups:typeof wave.groups)=>{
        if(!groups)return
        for(const g of groups){
            const id=typeof g.enemy==="number"?g.enemy:units[g.enemy]
            const path=lane(typeof g.lane==="number"?g.lane:banks[g.lane])
            const fast=g.enemy==="swift",tag=g.tag||(fast?chapter.fastTag:"normal")
            const factor=g.hp??(fast?b.swiftHp:1)
            const health=Math.round(hp*factor*(tag==="boss"&&trial?trial.bossHp:1))
            for(let i=0;i<(g.count??1);i++)queue.push({id,path,at:g.at+i*(g.gap??0),hp:health,tag})
        }
    }
    append(chapter.replace[n]||wave.groups)
    append(chapter.extra[n])
    const parcel=chapter.parcel
    if(parcel)queue.push({id:parcel.id,path:parcel.startPath+lead,at:parcel.at,hp:Math.round(hp*parcel.hp),tag:parcel.tag})
    append(trial?.extra)
    const scale=plan.rivers?wave.riverScale:1
    if(scale!==1){
        for(const item of queue)if(item.id!==b.cargo&&item.tag!=="letter")item.hp=Math.round(item.hp*scale)
    }
    if(plan.rivers&&wave.coats){
        const bank=queue.filter(x=>x.tag==="normal").pop().path
        const coat=b.coat
        for(let i=0;i<wave.coats;i++)queue.push({id:coat.id,path:bank,tag:"coat",hp:Math.round(hp*scale*coat.hp),at:coat.at+i*coat.gap})
    }

    // Preserve the characteristic opening (six wolves, cracked gates, riders).
    // Ordinary packs fill the rest of the score, without adding elite summons,
    // loot or boss phases. The last wave opens with an ambush and ends on the boss.
    const beat=pace(n)
    const shift=final?beat.seconds-b.finalDelay:0
    const speed=cadence(plan),opening=n===1?openingScale(plan):1
    let last=0
    for(const e of queue){
        e.at=shift+e.at*speed
        last=Math.max(last,e.at)
        if(n===1&&e.tag==="normal")e.hp=Math.round(e.hp*opening)
    }
    const start=final?0:last+b.pause
    const end=final?shift-b.pause:beat.seconds-(plan.rivers?b.riverCleanup:b.fixedCleanup)
    const span=end-start
    const groups=span<=0?0:1+Math.ceil(span/b.groupTime)
    const count=Math.max(groups,Math.round((span+b.pause)*(b.fill+b.fillStep*beat.index)*beat.pressure))
    // Keep the opening two-lane lesson intact. Later volleys spill into the
    // reserve while fast outriders overtake slow ranks on the flanking route.
    const lanesInPlay=n<=b.introWaves?[lead,flank]:[lead,flank,reserve,rear]
    const regular=Math.round(hp*scale*opening)
    for(let i=0;i<groups;i++){
        const size=Math.floor((i+1)*count/groups)-Math.floor(i*count/groups)
        const laneIndex=(i+n)%lanesInPlay.length
        const laneId=lanesInPlay[laneIndex]
        const spread=Math.min(b.spread,(size-1)*b.gap)
        const at=start+(span-spread)*i/(groups-1)
        for(let k=0;k<size;k++){
            const split=n>b.introWaves&&i%2!==0&&k>=Math.ceil(size*b.split)
            const rider=split&&n>=b.riderWave
            const path=lane(split?lanesInPlay[laneIndex^1]:laneId)
            queue.push({
                id:rider?swift:normal,path,at:at+(size===1?0:spread*k/(size-1)),
                hp:rider?Math.round(regular*b.swiftHp):regular,tag:rider?chapter.fastTag:"normal",reinforcement:true
            })
        }
    }
    // Preserve the six-wolf lesson. Only the second file is spread out
    // in fixed-seat play, so it does not all walk into one lingering cast.
    if(n===1&&!plan.rivers&&chapter.reinforcementStart!=null&&!plan.trial){
        const file=queue.filter(e=>e.reinforcement)
        file.forEach((e,i)=>e.at=chapter.reinforcementStart+i*(beat.seconds-chapter.reinforcementStart-b.openingCleanup)/Math.max(1,file.length-1))
    }
    // At the fixed seats the two bends lie inside the same lingering area
    // attacks. Stagger the letter patrol and the first cliff reinforcements.
    // Keep every enemy, and leave the special summons on their own clock.
    if(n===1&&!plan.rivers&&chapter.spread!=null){
        const pack=queue.filter(e=>e.tag==="normal").sort((a,b)=>a.at-b.at)
        const spread=chapter.spread
        pack.forEach((e,i)=>{
            const slot=i*(beat.seconds-b.openingCleanup)/Math.max(1,pack.length-1)
            e.at=e.at*(1-spread)+slot*spread
        })
        if(chapter.remap)for(const e of queue)if(e.path===lane(chapter.remap[0]))e.path=lane(chapter.remap[1])
    }
    // Restore a viable no-control route. Fixed teams have no repeated
    // school attacks. Ease their late waves more gradually.
    // All formations are identical across account ranks and retry attempts.
    const scaleHp=plan.rivers?wave.riverHp*(n===1?chapter.riverOpening:1):wave.fixedHp
    for(const foe of queue)if(foe.id!==b.cargo)foe.hp=Math.ceil(foe.hp*scaleHp)
    return queue.sort((a,b)=>a.at-b.at)
}
