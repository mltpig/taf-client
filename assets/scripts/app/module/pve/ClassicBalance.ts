import {onTables,tables} from "./ModuTables"
import {pace as scoreAt, OPENING_TTK} from "./BrushBalance"

// Pure table adapter shared with the headless verifier. The original stage
// remains the authority for difficulty, paths, rewards and win conditions.
// Legacy stage splits still use six groups of three reference beats.
const pace=(beat:number)=>scoreAt(beat,18)
export let CLASSIC_DPS:number
let referenceHp:number
onTables(({balance})=>{
    CLASSIC_DPS=balance.classic.dps
    referenceHp=Math.round(CLASSIC_DPS*(OPENING_TTK[0]+OPENING_TTK[1])/2)
})
function openingHp(id:number,count:number){
    const row=tables.balance.classic
    return count>=row.swarm?row.swarmHp:(row.opening[id]??row.defaultHp)
}
export interface ClassicPulse {
    source:number
    wave:number
    phase:number
    title:string
    pressure:number
    start:number
    seconds:number
    part:number
    parts:number
    opening:boolean
}

// Finite tables have 20 waves plus three boss entries. Endless tables keep
// their rows and repeat the pressure score every 18 or 24 entries. The night ferry
// has a separate short cargo / swarm / guardian sequence.
export function classicCycle(total:number,endless:boolean,mode:number){
    if(!endless)return mode===3&&total===4?20:total
    return mode===3||mode===5?18:24
}

export function classicScore(types:number[],endless:boolean,mode:number){
    const night=mode===3
    const pulses:ClassicPulse[]=[]
    const split=night&&!endless&&types.length===4
    let time=0
    function add(source:number,beat:number,seconds:number,part=0,parts=1){
        const t=pace(beat)
        pulses.push({source,wave:pulses.length+1,phase:t.index,title:t.name,
            pressure:t.pressure,start:time,seconds,part,parts,opening:night?source===1&&!part:source===0})
        time+=seconds
    }
    if(split){
        // A single 200-enemy row becomes 17 pulses without duplicating a
        // monster, lamp, boss, reward or round. Keep the 3s scan and 1s exit.
        add(0,1,3)
        for(let n=1;n<18;n++)add(1,n,pace(n).seconds-(n===1?3:0),n-1,17)
        add(2,18,pace(18).seconds-1)
        add(3,18,1)
        return pulses
    }
    const cycle=classicCycle(types.length,endless,mode)
    for(let source=0;source<types.length;source+=cycle){
        const cuts=cycle===23?[0,4,8,11,15,18,23]:Array.from({length:7},(_,i)=>Math.round(cycle*i/6))
        for(let p=0;p<6;p++){
            const first=source+cuts[p],n=cuts[p+1]-cuts[p],beat=p*3+1
            if(first>=types.length||!n)continue
            const duration=pace(beat).seconds+pace(beat+1).seconds+pace(beat+2).seconds
            if(night){
                // Repeating scan, wave and boss. Do not turn the lamp scan
                // into an entire minute of waiting.
                const lengths=[3,duration-3-pace(beat+2).seconds,pace(beat+2).seconds]
                for(let i=0;i<n&&first+i<types.length;i++)add(first+i,beat+i,lengths[i])
                continue
            }
            // Allocate extra cleanup time to boss rows. Rounding the cumulative
            // boundaries prevents drift at the end of a 900-second cycle.
            // Endless Paper Return alternates 130 and 80 enemies. Give its
            // dense rows room to drain before the next pack arrives.
            const cfg=tables.balance.classic
            const weights=Array.from({length:n},(_,i)=>{
                if(types[first+i]===2)return mode===5&&endless?cfg.endlessWeight:cfg.bossWeight
                if(mode===5&&endless)return cfg.alternating[(first+i)%2]
                // First contact includes the walk into allied range. Give it
                // 46s and keep the budget for the whole first phase intact.
                // Lord defense also needs a first interception window before
                // opponents reach the keep. The entry stays lethal if ignored.
                if(first+i===0)return mode===9?cfg.defendWeight:cfg.openingWeight
                return 1
            })
            const total=weights.reduce((sum,x)=>sum+x,0)
            let sum=0,previous=0
            for(let i=0;i<n&&first+i<types.length;i++){
                sum+=weights[i]
                const end=Math.round(duration*sum/total)
                add(first+i,beat+Math.round(i*2/Math.max(1,n-1)),end-previous)
                previous=end
            }
        }
    }
    return pulses
}

export function classicGroup(p:ClassicPulse,id:number,amount:number,kind:number,baseHp:number,rate:number){
    const count=Math.floor(amount*(p.part+1)/p.parts)-Math.floor(amount*p.part/p.parts)
    const normal=kind===1,boss=kind===3
    // Keep the rest of the authored ramp, bosses, cargo and rewards intact.
    const cfg=tables.balance.classic
    const fade=Math.min(1,Math.max(0,(p.wave-1-(p.parts>1?1:0))/cfg.fade))
    const ratio=rate*baseHp
    const hp=!normal?ratio:p.opening?openingHp(id,count):
        Math.round(referenceHp*(1-fade)+Math.max(referenceHp,ratio)*fade)
    // Every phase enters with stretched spacing, builds a denser pulse and
    // leaves a short recovery window, including time to clear boss waves.
    const dense=count>=cfg.denseMin&&count<cfg.denseMax&&!cfg.keepOpeningSpread.includes(id)
    const spread=dense?cfg.denseSpread:(cfg.openingSpread[id]??cfg.spread)
    const span=p.seconds*(p.opening&&normal ? spread : boss ? cfg.bossSpread : Math.min(cfg.spreadMax,cfg.spreadBase-cfg.pressureRate*p.pressure))
    const gap=count>1?span/(count-1):0
    return {id,count,hp,gap,at:0,boss,normal}
}
