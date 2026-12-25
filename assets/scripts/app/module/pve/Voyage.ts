import {tables} from "./ModuTables"
import {deposit,draw,Jade,roll,sample,onlineJade} from "./InkEvolution"

export type Study=Record<string,number>
export type Hunt=import("./JadeService").Battle
export class Voyage{
    study:Study={}
    refresh=tables.martial.refresh
    loot:Jade[]=[]
    earned=0
    dust=0
    saved=false
    private last=0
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
    options(){
        const m=tables.martial
        const pool=m.skills.filter(k=>k.steps.length>(this.study[k.id]||0))
        // At least one upgrade is available until all known schools are complete.
        const known=pool.filter(k=>this.study[k.id])
        // Show the new school on the initial hand. Rerolls use the whole pool.
        const first=known.length?sample(known):
            (this.refresh===m.refresh&&pool.find(k=>k.id==="echo"))||sample(pool)
        return first?[first,...draw(pool.filter(k=>k!==first),m.choices-1)]:[]
    }
    clear(wave:number){
        if(this.deep||onlineJade()||wave<=this.last)return
        this.last=wave
        const j=tables.jade
        if(j.dropWaves.includes(wave)){
            const x=roll(sample(j.sets.map((_,i)=>i)),sample(j.slots.map((_,i)=>i)),0)
            if(!deposit([x],0))return false
            this.earned++
            this.loot.push(x)
        }
        return true
    }
}
