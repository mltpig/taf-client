import {onTables,tables} from "./ModuTables"

export type Jade={uid:number,set:number,slot:number,grade:number,level:number,owner:number,sub:number[],roll:number[]}
export type Ledger={next:number,dust:number,bag:Jade[],plans:Record<string,number[]>,best:Record<number,number>}
export type Boost={stats:{attack:number,skill:number,proc:number},counts:number[],effects:typeof tables.jade.sets[0]["effects"]}
type Remote={profile:Ledger,bonuses:Record<number,Boost>}
let remote:Remote
export function setRemote(value:Remote){
    if(value&&(!valid(value.profile)||!value.bonuses))throw Error("invalid jade profile")
    remote=value
}
export function onlineJade(){return !!remote}
function valid(d:Ledger){
    const j=tables.jade
    const whole=(v:number)=>Number.isSafeInteger(v)&&v>=0
    if(!d||!whole(d.next)||!whole(d.dust)||!Array.isArray(d.bag))return false
    const ids=new Set<number>()
    for(const x of d.bag){
        if(!x||!whole(x.uid)||!x.uid||x.uid>=d.next||ids.has(x.uid)||!whole(x.owner)||!whole(x.level)||
            !j.sets[x.set]||!j.grades[x.grade]||!j.slots[x.slot]||!Array.isArray(x.roll)||!Array.isArray(x.sub)||
            !x.sub.length||!x.sub.every(i=>!!j.stats[i])||x.roll.length!==x.sub.length||!x.roll.every(whole))return false
        ids.add(x.uid)
    }
    d.best=d.best||{}
    d.plans=d.plans||{}
    return typeof d.best==="object"&&typeof d.plans==="object"&&Object.values(d.plans).every(Array.isArray)
}
onTables(()=>{
    remote=undefined
    // The retired ledger held only ink, first-drop state and old ranks.
    try{cc.sys.localStorage.removeItem("modu.ink.1")}catch(_){}
})

// The tower and login screens may render without a connected account.
// Never mint starter gear or hydrate a balance from browser storage.
export function ledger():Ledger{
    return remote?.profile||{next:1,dust:0,bag:[],plans:{},best:{}}
}

function estimate(items:Jade[]):Boost{
    const j=tables.jade,counts=j.sets.map(()=>0),stats={attack:0,skill:0,proc:0}
    const effects:typeof j.sets[0]["effects"]=[]
    for(const x of items){
        counts[x.set]++
        stats.attack+=(j.grades[x.grade].main+x.level*j.boost)/100
        x.sub.forEach((v,i)=>stats[j.stats[v].id]+=x.roll[i]/100)
    }
    counts.forEach((n,i)=>{
        if(n>=j.thresholds[0])stats.attack+=j.sets[i].bonus
        j.sets[i].effects.forEach((v,k)=>{if(n>=j.thresholds[k+1])effects.push(v)})
    })
    return {stats,counts,effects}
}
export function bonuses(id:number):Boost{
    // The server owns the active stats. Only a try-on uses the local estimate.
    return remote?.bonuses[id]||estimate([])
}

/** Turn damage bonuses, before defenses and situational multipliers. A proc
 * roll lies dormant without an actual chase. Echo copies the base hit. */
export function turnBonuses(id:number,preview?:Jade){
    const kit=preview?estimate(ledger().bag.filter(x=>x.owner===id&&x.slot!==preview.slot).concat(preview)):bonuses(id)
    const {attack,skill,proc}=kit.stats
    const chases=kit.effects.filter(e=>e.mode!=="echo").length
    return {basic:Math.round(attack*100),ultimate:Math.round((attack+skill)*100),
        bonus:chases?Math.round(proc*100):0,potential:Math.round(proc*100),
        chases,echo:kit.effects.some(e=>e.mode==="echo"),counts:kit.counts}
}

// Start from the most complete outfit. Break ties by distinct available
// slots, never by counting duplicate copies or borrowing another hero's jade.
export function growthSet(id:number){
    const j=tables.jade,bag=ledger().bag
    let best=j.starterSet,score=0
    j.sets.forEach((_,set)=>{
        const usable=bag.filter(x=>x.set===set&&(!x.owner||x.owner===id))
        const points=usable.filter(x=>x.owner===id).length*j.slots.length+new Set(usable.map(x=>x.slot)).size
        if(points>score){score=points;best=set}
    })
    return best
}

export function growthGoal(id:number,set:number){
    const j=tables.jade,bag=ledger().bag
    const equipped=j.slots.map((_,slot)=>bag.find(x=>x.owner===id&&x.slot===slot))
    const missing=equipped.map((_,i)=>i).filter(i=>equipped[i]?.set!==set)
    const available=bag.filter(x=>!x.owner&&x.set===set&&missing.includes(x.slot))
    // Fill open sockets first. Replacing an item always requires a separate tap.
    const item=available.sort((a,b)=>Number(!!equipped[a.slot])-Number(!!equipped[b.slot])||
        b.grade-a.grade||b.level-a.level||a.uid-b.uid)[0]
    if(item)return {op:"wear",slot:item.slot,item,prior:equipped[item.slot]} as const
    if(missing.length){
        const slot=missing.find(i=>!equipped[i])??missing[0]
        return {op:"shop",slot,prior:equipped[slot]} as const
    }
    const upgrade=equipped.filter(x=>j.cost[x.level]).sort((a,b)=>a.level-b.level||b.grade-a.grade)[0]
    if(upgrade)return {op:"upgrade",slot:upgrade.slot,item:upgrade} as const
    return {op:"finished"} as const
}

// Ownership determines the first-win replacement. Only the selected hero's
// worn pieces enable a set. Duplicates never reduce the exchange cost twice.
export function setProgress(hero:number,set:number,grade:number){
    const {bag,dust}=ledger(),j=tables.jade
    const slots=j.slots.map((name,slot)=>{
        const copies=bag.filter(x=>x.slot===slot&&x.set===set)
        const worn=copies.find(x=>x.owner===hero)
        const free=copies.filter(x=>!x.owner).sort((a,b)=>b.grade-a.grade||b.level-a.level||a.uid-b.uid)[0]
        const item=worn||free||copies[0]
        const blocked=bag.some(x=>x.owner===hero&&x.slot===slot)
        return {name,slot,item,worn:!!worn,fit:!!free&&!blocked}
    })
    const missing=slots.filter(x=>!x.item)
    return {slots,missing,worn:slots.filter(x=>x.worn).length,fit:slots.filter(x=>x.fit).length,
        needed:Math.max(0,missing.length*j.grades[grade].price-dust)}
}
