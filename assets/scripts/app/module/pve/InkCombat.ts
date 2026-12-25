import {onTables,tables} from "./ModuTables"
import type ActorBase from "../../model/ActorBase"
import type HeroActor from "../../model/hero/HeroActor"
import type MonsterActor from "../../model/monster/MonsterActor"
import type PveScene from "./PveScene"
import {ATTRTYPE,MONSTERTYPE} from "../../other/FightEnum"
import {rankOf,pathOf} from "./InkEvolution"

let tuning:typeof tables.effects.common, kits:typeof tables.effects.skills
onTables(({effects})=>{
    tuning=effects.common
    kits=effects.skills
})

// The simulation clock stops with the battle. No timeouts, and nothing on a
// pooled node can follow it into the next voyage.
type Hero=HeroActor
type Foe=MonsterActor
type Wound="fire"|"poison"|"bleed"
type Dot={source:Hero,target:Foe,kind:Wound,next:number,end:number,damage:number}
type State={
    until:Record<string,number>, stacks:Record<number,number>, slow:number,weak:number,haste:number
}
const fights=new WeakMap<PveScene,Combat>()
function lookup(a:ActorBase){return fights.get(a.fm?.pveScene)}
export function evolutionInterval(a:ActorBase){
    const f=lookup(a),s=f?.units.get(a)
    return s?.until.haste>f?.now ? 1/(1+s.haste) : 1
}
export function evolutionSpeed(m:Foe){
    const f=lookup(m),s=f?.units.get(m)
    if(!s)return 1
    return s.until.freeze>f.now ? 0 : s.until.slow>f.now ? 1-s.slow : 1
}
function ensure(h:Hero){
    const scene=h.fm?.pveScene
    if(!scene)return
    let battle=fights.get(scene)
    if(!battle){
        battle=new Combat(scene)
        fights.set(scene,battle)
    }
    return battle
}
export function evolutionFactor(h:Hero,m:Foe){return ensure(h)?.factor(h,m)??1}
export function evolutionTick(scene:PveScene,dt:number){fights.get(scene)?.tick(dt)}
export function evolutionContact(h:Hero,m:Foe,amount:number,ultimate:boolean){
    if(!h||!m||amount<=0||!rankOf(+h.pid)||!h.fm?.pveScene)return
    ensure(h).contact(h,m,ultimate)
}
function major(m:Foe){
    const tag=m.fm.brush?.field.get(m)?.spec.tag
    return m.fm.brush?tag==="boss"||tag==="captain":m.data.type===MONSTERTYPE.boss
}

class Combat{
    now=0
    units=new WeakMap<ActorBase,State>()
    private dots:Dot[]=[]
    constructor(private scene:PveScene){}
    private state(a:ActorBase){
        let s=this.units.get(a)
        if(!s){
            s={until:{},stacks:{},slow:0,weak:0,haste:0}
            this.units.set(a,s)
        }
        return s
    }
    private ready(s:State,key:string,delay:number){
        if(s.until[key]>this.now)return false
        s.until[key]=this.now+delay
        return true
    }
    private power(h:Hero){return h.fm.brush?.power(h)??h._realValue.getUseAttr(ATTRTYPE.attack)}
    private frozen(m:Foe){
        return m.fm.brush?.has(m,"freeze")||this.units.get(m)?.until.freeze>this.now
    }
    factor(h:Hero,m:Foe){
        const a=this.units.get(h),b=this.units.get(m),id=+h.pid
        const effect=tables.roster[id]?.effect
        let k=a?.until.force>this.now?tuning.force:a?.until.blade>this.now?kits.slash.multiplier:1
        if(b?.until.weak>this.now)k*=1+b.weak
        if(effect==="needle"&&b?.until.pin>this.now)k*=kits.needle.multiplier
        if(effect==="tide"&&b?.until.water>this.now&&rankOf(id)===3&&pathOf(id))k*=kits.tide.multiplier
        if(effect==="frostSword"&&rankOf(id)===3&&pathOf(id)&&major(m))k*=kits.frostSword.boss
        if(effect==="cinnabar"&&rankOf(id)===3&&pathOf(id)&&m._realValue.getUseAttr(ATTRTYPE.hp)<m._realValue.getUseAttr(ATTRTYPE.maxHp)*kits.cinnabar.execute)k*=kits.cinnabar.multiplier
        return k
    }
    private weaken(m:Foe,value=tuning.weak){
        const s=this.state(m)
        s.weak=s.until.weak>this.now?Math.max(s.weak,value):value
        s.until.weak=this.now+tuning.buffSeconds
    }
    private haste(h:Hero,value=tuning.haste){
        const s=this.state(h)
        s.haste=s.until.haste>this.now?Math.max(s.haste,value):value
        s.until.haste=this.now+tuning.buffSeconds
    }
    private slow(m:Foe,value=tuning.slow,seconds=tuning.slowSeconds){
        if(m.fm.brush)m.fm.brush.status(m,"slow",seconds,value)
        else{
            const s=this.state(m)
            s.slow=value
            s.until.slow=this.now+seconds
        }
    }
    private stop(m:Foe,seconds:number){
        const s=this.state(m),brush=m.fm.brush
        if(major(m))seconds*=tuning.eliteFreeze
        if(!this.ready(s,"resist",seconds+(major(m)?tuning.eliteResist:tuning.resist)))return false
        if(brush){
            brush.status(m,"freeze",seconds)
            const p=m.node.getPosition()
            brush.fx("shatter",p,p,34,.3)
        }else s.until.freeze=this.now+seconds
        return true
    }
    private push(m:Foe,n:number){
        if(major(m))return
        if(m.fm.brush){
            if(!m.fm.brush.field.get(m)?.docked)m.fm.brush.field.back(m,n)
        }else m.pushBack(n)
    }
    // Secondary damage, including periodic damage, never generates contact
    // events. Use the normal damage sink so kills, boss phases and XP agree.
    private damage(h:Hero,m:Foe,n:number,execute=false){
        if(!m.node||m.isDead||!h.node)return
        const b=h.fm.brush
        if(b)b.hit(h,m,n,execute?"execute":"evolution")
        else m._hurtDeal.evolutionDamage(h,Math.max(1,Math.floor(n)))
    }
    private wound(h:Hero,m:Foe,kind:Wound,scale:number){
        const s=this.state(m),end=this.now+tuning.wound[kind]
        const damage=this.power(h)*scale
        let d=this.dots.find(d=>d.target===m&&d.kind===kind&&d.source===h)
        if(d){d.end=end;d.damage=damage}
        else this.dots.push({source:h,target:m,kind,next:this.now+tuning.tick,end,damage})
        s.until[kind]=end
    }
    tick(dt:number){
        this.now+=dt
        for(let i=this.dots.length-1;i>=0;i--){
            const d=this.dots[i]
            if(this.now+.00001>=d.next&&!d.target.isDead){
                this.damage(d.source,d.target,d.damage)
                d.next+=tuning.tick
            }
            if(d.target.isDead||!d.target.node||d.next>d.end+.00001)this.dots.splice(i,1)
        }
    }
    private around(m:Foe,count:number,act:(other:Foe)=>void|boolean){
        for(const other of this.scene.monsters){
            if(other===m||other.isDead||!other.node)continue
            if((other.node.x-m.node.x)**2+(other.node.y-m.node.y)**2>tuning.radius*tuning.radius)continue
            if(act(other)!==false&&--count<=0)break
        }
    }
    contact(h:Hero,m:Foe,ultimate:boolean){
        const id=+h.pid,rank=rankOf(id),two=rank>=2,left=rank===3&&!pathOf(id),right=rank===3&&!left
        const effect=tables.roster[id]?.effect
        if(!effect)return
        const a=this.state(h),team=this.scene.heros,first=team.find(x=>x!==h)||h
        // Support triggers count landed hits, including lethal ones.
        if(effect==="music"){
            if(this.ready(a,"song",kits.music.interval)){
                for(const ally of team){
                    if(left||ally===first)ally._skill.changeRage(kits.music.rage)
                    if(two)this.haste(ally)
                    if(right)this.state(ally).until.force=this.now+kits.music.seconds
                }
            }
            return
        }
        if(effect==="crescent"||effect==="cyclone")this.haste(h,kits[effect].haste)
        if(effect==="slash")a.until.blade=this.now+kits.slash.seconds
        if(effect==="armour"&&two){
            if(left)for(const ally of team)this.state(ally).until.force=this.now+kits.armour.seconds
            else this.state(first).until.force=this.now+kits.armour.seconds
        }
        if(m.isDead||!m.node)return
        const b=this.state(m),key="hit"+id
        b.stacks[id]=b.until[key]>this.now?(b.stacks[id]+1)%tuning.hits:1%tuning.hits
        b.until[key]=this.now+tuning.hitWindow
        const third=b.stacks[id]===0
        const strike=(other:Foe,n:number)=>this.damage(h,other,this.power(h)*n)
        const splash=(count:number,n:number)=>this.around(m,count,other=>strike(other,n))
        switch(effect){
            case "frostSword":
                this.weaken(m)
                if(two&&this.frozen(m)&&this.ready(b,"iceSword",kits.frostSword.cooldown)){
                    if(left)splash(kits.frostSword.targets,kits.frostSword.damage)
                    strike(m,kits.frostSword.damage)
                }
                break
            case "crescent":
                if(two&&third){
                    if(left)this.stop(m,kits.crescent.freeze)
                    if(right)splash(kits.crescent.targets,kits.crescent.damage)
                    strike(m,kits.crescent.damage)
                }
                break
            case "needle":
                b.until.pin=this.now+kits.needle.mark
                if(two&&b.until.poison>this.now)this.around(m,kits.needle.spread,t=>this.wound(h,t,"poison",kits.needle.poison))
                if(left&&third)this.stop(m,kits.needle.freeze)
                if(right&&this.ready(a,"fan",kits.needle.interval))splash(kits.needle.targets,kits.needle.damage)
                break
            case "tide":
                this.slow(m,kits.tide.slow,kits.tide.seconds)
                b.until.water=this.now+kits.tide.seconds
                if(two&&third){splash(kits.tide.targets,kits.tide.damage);if(left)this.push(m,kits.tide.push)}
                break
            case "wildfire":case "cinnabar":{
                const burning=b.until.fire>this.now
                const burn=(t:Foe)=>this.wound(h,t,"fire",effect==="cinnabar" ? kits.cinnabar.burn : left ? kits.wildfire.boosted : kits.wildfire.burn)
                burn(m)
                if(two&&burning&&effect==="wildfire")this.around(m,right?kits.wildfire.extraTargets:kits.wildfire.targets,burn)
                if(two&&burning&&effect==="cinnabar"&&ultimate){
                    if(left)splash(kits.cinnabar.targets,kits.cinnabar.damage)
                    strike(m,kits.cinnabar.damage)
                }
                break
            }
            case "gust":
                if(this.ready(b,"wind",kits.gust.cooldown))this.push(m,left?kits.gust.far:kits.gust.push)
                if(two&&b.until.fire>this.now&&this.ready(a,"flame",kits.gust.interval))splash(right?kits.gust.extraTargets:kits.gust.targets,right?kits.gust.boosted:kits.gust.damage)
                break
            case "mark":
                this.weaken(m,left?kits.mark.strong:kits.mark.weak)
                if(two&&third)this.around(m,right?kits.mark.extraTargets:kits.mark.targets,t=>{if(right)this.slow(t,kits.mark.slow,kits.mark.seconds);strike(t,kits.mark.damage)})
                break
            case "snow":{
                this.slow(m,kits.snow.slow,kits.snow.seconds)
                if(right&&this.frozen(m)&&this.ready(b,"shards",kits.snow.interval)){
                    const point=m.node.getPosition()
                    h.fm.brush?.fx("shatter",point,point,126,.45)
                    splash(kits.snow.targets,kits.snow.damage)
                    strike(m,kits.snow.damage)
                }
                if(!m.isDead&&two&&third&&this.stop(m,kits.snow.freeze)){
                    if(left)this.around(m,kits.snow.extraTargets,t=>this.slow(t,kits.snow.frostSlow,kits.snow.frostSeconds))
                }
                break
            }
            case "arrow":
                this.slow(m,kits.arrow.slow)
                if(two&&third){if(right)splash(kits.arrow.targets,kits.arrow.damage);strike(m,left?kits.arrow.boosted:kits.arrow.damage)}
                break
            case "cyclone":
                if(two&&third){
                    this.push(m,kits.cyclone.push)
                    if(right)this.around(m,kits.cyclone.targets,t=>this.slow(t,kits.cyclone.slow,kits.cyclone.seconds))
                    if(left)strike(m,kits.cyclone.damage)
                }
                break
            case "armour":
                this.weaken(m)
                if(right&&third)this.stop(m,kits.armour.freeze)
                break
            case "mirror":
                if(this.ready(a,"glass",kits.mirror.interval))splash(left?kits.mirror.extraTargets:kits.mirror.targets,kits.mirror.damage)
                if(two&&third){this.weaken(m,kits.mirror.weak);if(right)this.stop(m,kits.mirror.freeze)}
                break
            case "slash":
                if(two&&third){if(right)splash(kits.slash.targets,kits.slash.damage);strike(m,left?kits.slash.boosted:kits.slash.damage)}
                break
            case "venom":{
                const poisoned=b.until.poison>this.now
                this.wound(h,m,"poison",left?kits.venom.boosted:kits.venom.poison)
                if(two&&poisoned)this.around(m,kits.venom.targets,t=>{this.wound(h,t,"poison",left?kits.venom.boosted:kits.venom.poison);if(right)this.slow(t,kits.venom.slow,kits.venom.seconds)})
                break
            }
            case "thread":{
                this.wound(h,m,"bleed",kits.thread.bleed)
                if(right)this.around(m,kits.thread.targets,t=>this.wound(h,t,"bleed",kits.thread.bleed))
                const tag=m.fm.brush?.field.get(m)?.spec.tag
                if(!two||major(m)||(tag&&tag!=="normal"))break
                const hp=m._realValue.getUseAttr(ATTRTYPE.hp)
                if(hp<m._realValue.getUseAttr(ATTRTYPE.maxHp)*(left?kits.thread.boosted:kits.thread.threshold))this.damage(h,m,hp,true)
                break
            }
            case "thunder":
                if(this.ready(b,"thunder",kits.thunder.cooldown))this.stop(m,left?kits.thunder.longFreeze:kits.thunder.freeze)
                if(two&&this.ready(a,"chain",kits.thunder.interval))splash(b.until.water>this.now?kits.thunder.wetTargets:kits.thunder.targets,right?kits.thunder.boosted:kits.thunder.damage)
                break
        }
    }
}
