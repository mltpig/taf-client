import {onTables} from "../module/pve/ModuTables"
import {Clip,clipColors} from "./SmithFrames"
// IDs, hit counts and recipients stay with the original launcher. A role
// selects only a drawing, including for ranged and supportive basic attacks.
export type Beat='release'|'field'|'pulse'|'strike'|'assist'|'sweep'|'passive'|'swift'
export type Move='centre'|'ground'|'hand'|'wave'|'fall'|'lift'|'slash'|'cyclone'|'rift'|'split'|'grip'|'reach'|'aim'|'thread'
export type Cue={skill:number,beat:Beat,key:Clip,width:number,height:number,life:number,move:Move,alpha:number,start:number,end:number}
export const repertoire=new Map<number,Cue[]>()
export let basics:Record<number,Clip>
export let majors:Record<number,Clip>
export let passives:Record<number,Clip>
export const swift=new Map<number,Cue>()
onTables(({roster,cues})=>{
    basics=cues.basics
    passives=cues.passives
    majors={}
    for(const id in roster){
        const ultimate=roster[id].ultimate
        if(ultimate)majors[ultimate[0]]=ultimate[1]
    }
    repertoire.clear()
    swift.clear()
    for(const cue of cues.swift)swift.set(cue.skill,cue)
    for(const row of cues.actions){
        const key=row.key||majors[row.skill]
        if(!key)continue
        if(!repertoire.has(row.skill))repertoire.set(row.skill,[])
        repertoire.get(row.skill).push({...row,key})
    }
})
export function toneOf(id:number){
    id%=900000000
    return clipColors[majors[id]||basics[id]||passives[id]]||'silver'
}
