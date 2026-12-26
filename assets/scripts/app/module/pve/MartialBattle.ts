import InkDouble from "../../model/hero/InkDouble"
import {Technique,tables} from "./ModuTables"
import {distance,pos} from "./BrushField"
import type BrushScene from "./BrushScene"
import type HeroActor from "../../model/hero/HeroActor"
import type MonsterActor from "../../model/monster/MonsterActor"

// Single source of extra impacts. Generated strikes go through hit, never contact.
export default class MartialBattle{
    readonly doubles=new Map<HeroActor,InkDouble>()
    private next=new Map<HeroActor,Map<Technique,number>>()
    private pulses:{at:number,run:()=>void}[]=[]
    constructor(private s:BrushScene){}
    factor(_id:number,ultimate=false){
        const {attack,skill}=this.s.voyage.mastery
        return 1+(attack+(ultimate?skill:0))/100
    }
    remove(hero:HeroActor){
        this.doubles.get(hero)?.dispose()
        this.doubles.delete(hero)
        this.next.delete(hero)
    }
    dispose(){
        this.doubles.forEach(d=>d.dispose())
        this.doubles.clear()
        this.next.clear()
        this.pulses.length=0
    }
    enlist(h:HeroActor){
        if(this.doubles.has(h))return
        if(this.s.voyage.study.echo)
            this.doubles.set(h,new InkDouble(h))
    }
    tick(dt=0){
        this.doubles.forEach(d=>d.tick(dt))
        for(let i=this.pulses.length-1;i>=0;i--){
            if(this.pulses[i].at<=this.s.time)this.pulses.splice(i,1)[0].run()
        }
    }
    contact(h:HeroActor,m:MonsterActor){
        const s=this.s
        if(!s.heroes.includes(h))return
        const {haste,proc,control}=s.voyage.mastery
        if(!this.next.has(h))this.next.set(h,new Map())
        const ready=this.next.get(h)
        const shadow=this.doubles.get(h)
        const fusions=s.voyage.fusions
        // Only the paired elemental skill repeats. Fusions cannot trigger
        // another echo or get another cooldown.
        const paired:Technique[]=[]
        if(shadow)for(const f of fusions){
            if(f.mode!=="echo")continue
            for(const k of tables.martial.skills)if(f.needs.includes(k.id)&&k.id!=="echo")
                paired.push(k.steps[s.voyage.study[k.id]-1])
        }
        for(const move of [...s.voyage.learned,...fusions]){
            if(move.mode==="echo")continue
            if((ready.get(move)||0)>s.time)continue
            ready.set(move,s.time+move.cooldown*(1-haste/100))
            const center=pos(m.node),power=s.power(h)*move.damage*(1+proc/100)
            const launch=(source:cc.Vec2)=>{
                let origin=center
                const pool=s.enemies.filter(e=>!e.isDead&&e.node)
                const area=move.mode==="field"||move.mode==="burst"
                if(area)s.fx(move.fx,center,center,move.radius,tables.martial.fxSeconds)
                const n=move.targets
                for(let i=0;i<n&&pool.length;i++){
                    pool.sort((a,b)=>distance(a.node,origin)-distance(b.node,origin))
                    const target=pool.shift()
                    if(distance(target.node,origin)>move.radius)break
                    const point=pos(target.node)
                    if(!area)s.fx(move.fx,source,point,move.radius/n,tables.martial.fxSeconds)
                    if(move.freeze){
                        const tag=s.field?.get(target)?.spec.tag
                        const ratio=tag==="boss"||tag==="captain"?tables.effects.common.eliteFreeze:1
                        s.status(target,"freeze",move.freeze*ratio*(1+control/100))
                    }
                    s.hit(h,target,power,"martial",source)
                    if(move.mode==="chain")origin=source=point
                }
            }
            const pulse=()=>{
                if(!s.heroes.includes(h)||s.ended)return
                launch(pos(h.node))
                if(paired.includes(move)&&this.doubles.get(h)===shadow)launch(pos(shadow.node))
            }
            pulse()
            for(let i=1;i<move.beats;i++)this.pulses.push({at:s.time+i*move.interval,run:pulse})
        }
    }
}
