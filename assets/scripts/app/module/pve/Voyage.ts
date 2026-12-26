import {formatCopy,tables} from "./ModuTables"
import type {Jade} from "./InkEvolution"

export type Study=Record<string,number>
export type Hunt=import("./JadeService").Battle
const pick=<T>(list:T[])=>list[Math.floor(Math.random()*list.length)]
export class Voyage{
    study:Study={}
    refresh=tables.martial.refresh
    loot:Jade[]=[]
    dust=0
    saved=false
    constructor(public hunt?:Hunt){}
    get deep(){return !!this.hunt}
    get area(){return tables.abyss.regions[this.hunt.region]}
    get tier(){return tables.abyss.tiers[this.hunt.tier]}
    fused(study:Study){
        return tables.martial.fusions.filter(f=>f.needs.every(k=>study[k])&&f.needs.some(k=>study[k]>=tables.martial.fusionLevel))
    }
    get fusions(){return this.fused(this.study)}
    get learned(){
        return tables.martial.skills.filter(k=>this.study[k.id]).map(k=>k.steps[Math.min(this.study[k.id],k.steps.length)-1])
    }
    get moves(){return [...this.learned,...this.fusions]}
    // A checkpoint only needs the learned ranks. They are the sole source of
    // team bonuses, so practice restores them and a new run starts at zero.
    get mastery(){
        const totals={attack:0,skill:0,proc:0,haste:0,control:0}
        for(const k of tables.martial.skills){
            const level=this.study[k.id]
            if(level)totals[k.mastery.stat]+=k.mastery.value*Math.min(level,k.steps.length)
        }
        return totals
    }
    bonus(id:string,level:number){
        const k=tables.martial.skills.find(skill=>skill.id===id)
        return formatCopy(k.mastery.desc,Math.min(level,k.steps.length)*k.mastery.value)
    }
    get talents(){
        return tables.martial.skills.filter(k=>this.study[k.id]).map(k=>this.bonus(k.id,this.study[k.id]))
    }
    options(){
        const m=tables.martial
        const pool=m.skills.filter(k=>k.steps.length>(this.study[k.id]||0))
        // At least one upgrade is available until all known schools are complete.
        const known=pool.filter(k=>this.study[k.id])
        // Show the new school on the initial hand. Rerolls use the whole pool.
        const first=known.length?pick(known):
            (this.refresh===m.refresh&&pool.find(k=>k.id==="echo"))||pick(pool)
        if(!first)return []
        const choices=[first],rest=pool.filter(k=>k!==first)
        while(rest.length&&choices.length<m.choices)choices.push(rest.splice(Math.floor(Math.random()*rest.length),1)[0])
        return choices
    }
}
