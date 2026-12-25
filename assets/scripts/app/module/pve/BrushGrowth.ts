import {onTables,tables} from "./ModuTables"
// One combat rank must be perceptible on its primary stat. Keep XP and
// save-game level numbers intact. In endless play accumulate small linear
// gains into geometric ranks rather than compounding on every XP level.
export let MIN_GAIN:number,TRAINED:number
onTables(({progression})=>{
    MIN_GAIN=progression.minGain
    TRAINED=progression.trained
})
export function rankPower(base:number,growth:number,level:number){
    if(base<=0)return 0
    const {softCap,endlessGain}=tables.progression
    let power=base
    for(let i=1;i<Math.min(level,softCap);i++){
        power=Math.max(base+i*growth,Math.ceil(power*(1+MIN_GAIN)))
    }
    if(level<=softCap)return power
    const linear=power+(level-softCap)*growth
    const rank=Math.floor(Math.log(linear/power)/Math.log(endlessGain))
    return Math.round(power*Math.pow(endlessGain,rank))
}
export function supportRage(base:number,level:number){
    return rankPower(base,base*MIN_GAIN,level)
}
