import {onTables,tables} from "../module/pve/ModuTables"
import type {Clip} from "./SmithFrames"

export let assignments:Record<number,[number,Clip]>
export let released:number[]
onTables(({roster})=>{
    assignments={}
    for(const id in roster)if(roster[id].ultimate)assignments[id]=roster[id].ultimate
    released=Object.keys(assignments).map(Number)
})
export function playable(id:number|string){return !!assignments[+id]}
export function costumeId(slot:number){return tables.roster[slot]?.costume??slot}

// Repair an old party in memory. Keep valid seats (including later ones)
// and fill closed seats without taking a hero from an occupied seat.
export function availableTeam(team:number[]){
    const spare=released.filter(id=>team.indexOf(id)<0)
    return team.map((id,i)=>playable(id)&&team.indexOf(id)===i?id:spare.shift())
}
