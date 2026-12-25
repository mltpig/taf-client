import {onTables,tables} from "./ModuTables"

export type Jade={uid:number,set:number,slot:number,grade:number,level:number,owner:number,sub:number[],roll:number[]}
export type Ledger={next:number,dust:number,bag:Jade[],plans:Record<string,number[]>,best:Record<number,number>}
const key="modu.jade.1"
let cache:Ledger
let source:string
let invalid=false
export type Boost={stats:{attack:number,skill:number,proc:number},counts:number[],effects:typeof tables.jade.sets[0]["effects"]}
type Remote={profile:Ledger,bonuses:Record<number,Boost>}
let remote:Remote
export function setRemote(value:Remote){
    if(value&&(!valid(value.profile)||!value.bonuses))throw Error("invalid jade profile")
    remote=value
}
export function onlineJade(){return !!remote}
export function damaged(){return !remote&&invalid}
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
    cache=undefined
    remote=undefined
    invalid=false
    // The retired ledger held only ink, first-drop state and old ranks.
    try{cc.sys.localStorage.removeItem("modu.ink.1")}catch(_){}
})

export function evolutionOf(id:number){return tables.roster[id]?.evolution}
// Legacy combat hooks read this capability level, never a saved progression.
export function rankOf(id:number){return evolutionOf(id)?tables.jade.baseKit:0}
export function pathOf(id:number){return 0}
export function heroStory(id:number,old:string){
    const kit=evolutionOf(id)
    return kit?[old.split("\n")[0],kit.base,kit.first,kit.second].join("\n"):old
}
export function sample<T>(list:T[]){return list[Math.floor(Math.random()*list.length)]}
export function draw<T>(list:T[],size:number){
    const pool=list.slice(),out:T[]=[]
    while(pool.length&&out.length<size)out.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0])
    return out
}
export function roll(set:number,slot:number,grade:number):Jade{
    const j=tables.jade
    const sub=draw(j.stats.map((_,i)=>i),j.grades[grade].sub)
    return {uid:0,set,slot,grade,level:0,owner:0,sub,roll:sub.map(()=>j.boost)}
}
function fresh():Ledger{
    const d:Ledger={next:1,dust:0,bag:[],plans:{},best:{}}
    for(let i=0;i<tables.jade.starter;i++)d.bag.push({...roll(tables.jade.starterSet,i,0),uid:d.next++})
    return d
}
export function ledger(){
    if(remote)return remote.profile
    if(cache)return cache
    invalid=false
    try{
        source=cc.sys.localStorage.getItem(key)
        if(source!=null){
            const d:Ledger=JSON.parse(source)
            if(valid(d))return cache=d
            invalid=true
        }
    }catch(_){invalid=true}
    const d=cache=fresh()
    if(!invalid)try{
        const raw=JSON.stringify(d)
        cc.sys.localStorage.setItem(key,raw)
        source=raw
    }catch(_){}
    return d
}
function commit(fn:(d:Ledger)=>boolean){
    if(remote)return false
    const d:Ledger=JSON.parse(JSON.stringify(ledger()))
    if(invalid||!fn(d))return false
    try{
        if(cc.sys.localStorage.getItem(key)!==source){cache=undefined;return false}
        const raw=JSON.stringify(d)
        cc.sys.localStorage.setItem(key,raw)
        source=raw
    }catch(_){return false}
    cache=d
    return true
}
export function deposit(items:Jade[],dust:number,region?:number,depth=0){
    return commit(d=>{
        d.dust+=dust
        for(const x of items)d.bag.push({...x,uid:d.next++})
        if(region!==undefined)d.best[region]=Math.max(d.best[region]||0,depth)
        return true
    })
}
export function manage(uid:number,id:number,op:"equip"|"remove"|"upgrade"|"recycle"){
    return commit(d=>{
        const j=tables.jade,x=d.bag.find(v=>v.uid===uid)
        if(!x||!tables.roster[id]?.ultimate)return false
        if(op==="recycle"){
            if(x.owner)return false
            d.dust+=j.grades[x.grade].dust
            d.bag=d.bag.filter(v=>v!==x)
        }else if(op==="upgrade"){
            const fee=j.cost[x.level]
            if(!fee||d.dust<fee)return false
            d.dust-=fee
            x.level++
            if(x.level%j.boostEvery===0)x.roll[sample(x.sub.map((_,i)=>i))]+=j.boost
        }else if(op==="remove"){
            if(x.owner!==id)return false
            x.owner=0
        }else{
            for(const v of d.bag)if(v.owner===id&&v.slot===x.slot)v.owner=0
            x.owner=id
        }
        return true
    })
}
export function craft(set:number,slot:number,grade:number){
    const j=tables.jade
    return commit(d=>{
        const fee=j.grades[grade]?.price
        if(!fee||d.dust<fee||!j.sets[set]||!j.slots[slot])return false
        d.dust-=fee
        d.bag.push({...roll(set,slot,grade),uid:d.next++})
        return true
    })
}
export function outfit(id:number,mode:"auto"|"save"|"load",index=0){
    return commit(d=>{
        if(!tables.roster[id]?.ultimate||index<0||index>=tables.jade.profiles)return false
        const k=id+"-"+index
        if(mode==="save"){
            d.plans[k]=d.bag.filter(x=>x.owner===id).map(x=>x.uid)
            return true
        }
        if(mode==="load"){
            const plan=d.plans[k]
            if(!plan||plan.some(uid=>!d.bag.some(x=>x.uid===uid&&(!x.owner||x.owner===id))))return false
            for(const x of d.bag)if(x.owner===id||plan.includes(x.uid))x.owner=plan.includes(x.uid)?id:0
            return true
        }
        tables.jade.slots.forEach((_,slot)=>{
            const list=d.bag.filter(x=>x.slot===slot&&(!x.owner||x.owner===id))
            list.sort((a,b)=>b.grade-a.grade||b.level-a.level||b.owner-a.owner)
            list.forEach((x,i)=>x.owner=i?0:id)
        })
        return true
    })
}
export function bonuses(id:number):Boost{
    const j=tables.jade,counts=j.sets.map(()=>0),stats={attack:0,skill:0,proc:0}
    const effects:typeof j.sets[0]["effects"]=[]
    if(remote)return remote.bonuses[id]||{stats,counts,effects}
    for(const x of ledger().bag)if(x.owner===id){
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
