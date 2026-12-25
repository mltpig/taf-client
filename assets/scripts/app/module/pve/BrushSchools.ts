import {onTables,tables} from "./ModuTables"
import BrushScene from "./BrushScene"
import HeroActor from "../../model/hero/HeroActor"
import type InkDouble from "../../model/hero/InkDouble"
import MonsterActor from "../../model/monster/MonsterActor"
import { ATTRTYPE } from "../../other/FightEnum"
import { pos } from "./BrushField"
import { rankOf } from "./InkEvolution"

let rules:typeof tables.combat.schools
onTables(({combat})=>rules=combat.schools)

// Range belongs to the school move. Each original attack still has the
// caster's own trajectory and range, including the non-attacking supports.
type Move={name:string,desc:string,reach:number}
type School=Move & {branches:Move[]}
let sword:School,blade:School,guard:School,bow:School,mage:School,bard:School,shade:School
let trainedLute:School
const tiers=new Map<School,School[]>()
let roster:Record<number,School>
onTables(data=>{
    ;({sword,blade,guard,bow,mage,bard,shade}=data.schools)
    roster={}
    for(const id in data.roster)roster[id]=data.schools[data.roster[id].school]
    tiers.clear()
    for(const r of Object.values(data.schools)){
        const at=(m:Move & {tiers?:string[]},t:number)=>({name:m.name,reach:m.reach,desc:m.tiers?.[t]||m.tiers?.[0]||m.desc})
        tiers.set(r,[0,1].map(t=>({...at(r,t),branches:r.branches.map(b=>at(b,t))})))
    }
    const lute=tiers.get(bard)[0]
    trainedLute={...lute,branches:[lute.branches[0],bard.branches[1]]}
})
export function school(id:number):School{
    const r=roster[id]||sword,rank=rankOf(id)
    // Liu's ally effects are granted once by her chosen InkCombat path.
    if(r===bard&&tables.roster[id]?.effect==="music"&&rank)return trainedLute
    return tiers.get(r)[rank]||r
}

type XY={x:number,y:number}
const distance2=(a:XY,b:XY)=>(a.x-b.x)**2+(a.y-b.y)**2
const inRange=(a:XY,b:XY,r:number)=>distance2(a,b)<=r*r
const fraction=(s:BrushScene,m:MonsterActor)=>m._realValue.getUseAttr(ATTRTYPE.hp)/s.field.get(m).spec.hp
const heavy=(tag:string)=>tag==="boss"||tag==="captain"||tag==="skiff"
/** Each move has a real reach, even if the underlying actor's normal spell
 * targets the entire page. Placement along the approach changes who can
 * intercept the vanguard. */
export default class BrushSchools {
    branches:number[]=[]
    private ready=new WeakMap<HeroActor,number>()
    private courage=new WeakMap<HeroActor,number>()
    private nextCast=0
    private closed=false

    constructor(private s:BrushScene){}
    private controlled(m:MonsterActor){
        return this.s.has(m,"slow")||this.s.has(m,"freeze")
    }
    factor(h:HeroActor,m:MonsterActor){
        if(this.closed||!h?.node||!m?.node)return 1
        const role=roster[+h.pid]||sword,s=this.s,tag=s.field.get(m)?.spec.tag,rank=rankOf(+h.pid)
        let n=(this.courage.get(h)>s.time)?rules.common.courage:1
        if(rank>=1&&role===sword&&heavy(tag))n+=rules.sword.heavy
        if(rank>=1&&role===shade&&(tag==="shears"||fraction(s,m)<=rules.shade.threshold))n+=rules.shade.bonus
        if(rank>=2&&role===bow&&this.controlled(m))n+=rules.bow.bonus
        return n
    }
    private target(p:XY,r:number,role?:School){
        const s=this.s
        let best:MonsterActor,score=-Infinity
        for(const m of s.enemies){
            if(m.isDead||!m.node)continue
            const d=distance2(m.node,p)
            if(d>r*r)continue
            const tag=s.field.get(m).spec.tag
            let value=(s.chapter.guarded(m)?10:0)+(m===s.harbor.active?6:0)+(heavy(tag)?1:0)
            if(role===shade)value+=(tag==="shears"?3:0)+2*(1-fraction(s,m))
            if(role===bow&&(tag==="charge"||tag==="letter"))value+=3
            value-=d/(r*r)
            if(value>score){score=value;best=m}
        }
        return best
    }
    private area(h:HeroActor,p:cc.Vec2,r:number,max:number,k:number,kind:string,first?:MonsterActor,
                 stop=0,slow=0,weaken=0,push=0){
        const s=this.s,rank=rankOf(+h.pid)
        const strike=(m:MonsterActor)=>{
            const boss=s.field.get(m).spec.tag==="boss"
            if(rank>=2&&stop>0&&!boss)s.status(m,"freeze",stop)
            if(rank>=1&&slow>0)s.status(m,"slow",slow,tables.roster[+h.pid].effect==="snow"?tables.effects.skills.snow.slow:rules.common.slow)
            if(rank>=1&&weaken>0)s.status(m,"weak",weaken,rules.common.weak)
            if(rank>=2&&push&&!boss)s.field.back(m,push)
            s.hit(h,m,s.power(h)*(rank>=2&&boss&&push?k*rules.common.bossPush:k),kind,p)
            max--
        }
        if(first&&!first.isDead)strike(first)
        for(const m of s.enemies){
            if(max<=0)break
            if(m!==first&&!m.isDead&&inRange(m.node,p,r))strike(m)
        }
    }
    private arc(h:HeroActor,m:MonsterActor,start:cc.Vec2,count:number,k:number,thunder=false){
        const s=this.s,seen:MonsterActor[]=[]
        let p=start
        const linked=thunder&&rankOf(+h.pid)>=2
        const chain=linked&&this.controlled(m)
        if(chain)count+=rules.common.linkTargets
        while(m&&count-->0){
            const q=pos(m.node)
            s.fx(thunder?"storm":"cross",p,q,thunder?30:20,.28)
            s.hit(h,m,s.power(h)*k,thunder?"storm":"cross",p)
            seen.push(m)
            p=q
            let best:MonsterActor,dist=(chain?rules.common.linkRadius:rules.common.range)**2
            for(const other of s.enemies){
                if(other.isDead||seen.indexOf(other)>=0)continue
                const d=distance2(p,other.node)
                if(d<=dist){dist=d;best=other}
            }
            m=best
        }
    }
    private shoot(h:HeroActor,m:MonsterActor,branch:number,p:cc.Vec2,q:cc.Vec2){
        const s=this.s,exposed=rankOf(+h.pid)>=2&&this.controlled(m)
        if(branch===2){
            s.fx("shatter",p,q,92,.41)
            this.area(h,q,rules.bow.radius,rules.bow.targets,rules.bow.rain,"shatter",m)
        }else{
            s.fx("echo",p,q,18,.25)
            s.hit(h,m,s.power(h)*(branch?(exposed?rules.bow.exposed:rules.bow.shot):rules.bow.base),"echo",p)
        }
        if(!exposed&&branch!==1)return
        const dx=q.x-p.x,dy=q.y-p.y,length=Math.hypot(dx,dy)
        if(length<1)return
        const r=branch===1?bow.branches[0].reach:bow.reach
        const end=cc.v2(Math.max(-701,Math.min(270,p.x+dx*r/length)),
            Math.max(-221,Math.min(270,p.y+dy*r/length)))
        s.fx("cross",p,end,19,.28)
        let n=branch===1?rules.bow.extra:rules.bow.pierce
        for(const enemy of s.enemies){
            if(enemy===m||enemy.isDead)continue
            const x=enemy.node.x-p.x,y=enemy.node.y-p.y
            const t=(x*dx+y*dy)/length
            if(t<0||t>r||Math.abs(x*dy-y*dx)/length>rules.bow.width)continue
            s.hit(h,enemy,s.power(h)*(branch===1?rules.bow.boosted:rules.bow.damage),"cross",p)
            if(!--n)break
        }
    }
    private cast(h:HeroActor,branch:number,shadow?:InkDouble){
        const s=this.s,p=pos(shadow?shadow.node:h.node),role=roster[+h.pid]||sword,rank=rankOf(+h.pid)
        const move=role.branches[branch-1]||role
        const m=this.target(p,move.reach,role)
        if(!m)return rules.common.retarget
        const q=pos(m.node)
        if(shadow){
            shadow.strike(false)
            shadow.face(q.x)
        }else if(h.attackProgress===0)h.addAtkAct(1,q.x)
        if(branch&&rank>=2)s.chapter.breakWard(m)
        if(role===sword){
            if(branch===2){
                s.fx("chord",p,p,move.reach,.44)
                this.area(h,p,move.reach,rules.sword.targets,rules.sword.damage,"cross",m,rules.sword.freeze)
            }else this.arc(h,m,p,branch?rules.sword.chain:1,branch?rules.sword.arc:rules.sword.base)
            return rules.sword.interval
        }
        if(role===blade){
            s.fx("cross",p,q,45,.4)
            if(branch===1){
                if(rank>=2&&s.field.get(m).spec.tag!=="boss")s.status(m,"freeze",rules.blade.freeze)
                for(let i=0;i<rules.blade.hits&&!m.isDead;i++)s.hit(h,m,s.power(h)*rules.blade.swing,"cross",p)
            }else{
                let n=branch?rules.blade.extraBlock:rules.blade.block
                if(rank>=2)for(const enemy of [m,...s.enemies]){
                    if(!inRange(p,enemy.node,move.reach)||enemy.isDead||s.has(enemy,"freeze")||
                       s.field.get(enemy).spec.tag==="boss")continue
                    s.status(enemy,"freeze",branch?rules.blade.longStop:rules.blade.stop)
                    if(!--n)break
                }
                this.area(h,p,move.reach,branch?rules.blade.extraTargets:rules.blade.targets,branch?rules.blade.boosted:rules.blade.damage,"cross",m)
            }
            return rules.blade.interval
        }
        if(role===guard){
            s.fx("chord",p,q,43,.5)
            if(branch===2)this.area(h,q,rules.guard.radius,rules.guard.hits,rules.guard.heavy,"cross",m,rules.guard.stop,0,0,rules.guard.push)
            else if(branch===1)this.area(h,p,move.reach,rules.guard.targets,rules.guard.damage,"chord",m,rules.guard.freeze,0,rules.guard.weak)
            else this.area(h,p,move.reach,rules.guard.block,rules.guard.base,"chord",m,rules.guard.halt)
            return rules.guard.interval
        }
        if(role===bow){
            this.shoot(h,m,branch,p,q)
            return rules.bow.interval
        }
        if(role===mage){
            if(branch===1)this.arc(h,m,p,rules.mage.arc,rules.mage.lightning,true)
            else{
                const r=branch?rules.mage.largeRadius:rules.mage.radius
                s.fx("shatter",p,q,r,.35)
                this.area(h,q,r,branch?rules.mage.extraTargets:rules.mage.targets,branch?rules.mage.boosted:rules.mage.damage,"shatter",m,branch?rules.mage.freeze:0,rules.mage.slow)
            }
            return rules.mage.interval
        }
        if(role===bard){
            if(rank>=1&&tables.roster[+h.pid]?.effect!=="music")for(const ally of s.heroes)if(inRange(p,ally.node,move.reach)){
                s.rage(ally,branch===1?rules.bard.extraRage:rules.bard.rage)
                if(branch===1)this.courage.set(ally,s.time+rules.bard.seconds)
            }
            s.fx("chord",p,q,branch===2?96:47,.45)
            if(branch===2)this.area(h,q,rules.bard.radius,rules.bard.targets,rules.bard.damage,"chord",m,0,0,rules.bard.weak)
            else s.hit(h,m,s.power(h)*(branch?rules.bard.boosted:rules.bard.base),"chord",p)
            return rules.bard.interval
        }
        if(role===shade){
            if(branch===2){
                s.fx("venom",p,q,82,.48)
                this.area(h,q,rules.shade.radius,rules.shade.targets,rules.shade.damage,"venom",m,0,rules.shade.slow,rules.shade.weak)
            }else{
                const spec=s.field.get(m).spec
                const execute=rank>=2&&branch===1&&spec.id!==tables.balance.cargo&&!heavy(spec.tag)&&fraction(s,m)<rules.shade.execute
                s.fx("cross",p,q,execute?50:26,.25)
                s.hit(h,m,execute?spec.hp:s.power(h)*(branch?rules.shade.boosted:rules.shade.base),"cross",p)
            }
            return rules.shade.interval
        }
        const r=rules.puppet,targets=branch===2?r.targets:branch===1?2:1
        this.area(h,q,r.radius,targets,r.damage,"echo",m,branch===2?r.freeze:r.stop)
        return branch===2?r.heavyInterval:r.interval
    }

    tick(dt:number){
        const s=this.s
        if(this.closed||dt<=0||!s.started||s.ended||!s.heroes.length)return
        const t=s.time
        if(!s.enemies.length||t<this.nextCast)return
        this.nextCast=t+rules.common.scan
        s.heroes.forEach((h,i)=>{
            if(t<(this.ready.get(h)||0))return
            const branch=this.branches[i]||0
            const interval=this.cast(h,branch)
            this.ready.set(h,t+interval)
            const shadow=s.doubleOf?.(h)
            if(shadow&&!s.silenced&&interval!==rules.common.retarget)this.cast(h,branch,shadow)
        })
    }
    dispose(){
        this.closed=true
    }
}
