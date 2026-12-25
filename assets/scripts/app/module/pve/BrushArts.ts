import {onTables,tables} from "./ModuTables"
import HeroActor from "../../model/hero/HeroActor"
import MonsterActor from "../../model/monster/MonsterActor"
import { BrushWorld } from "./BrushTypes"
import { rankOf } from "./InkEvolution"

let combos:typeof tables.effects.combos
onTables(({effects})=>combos=effects.combos)

// Elemental combinations belong to the evolved members of the active team.
enum Seal { Blade, Ice, Water, Spark, Flame, Wind, Venom, Needle, Armour, Music }
const {Blade,Ice,Water,Spark,Flame,Wind,Venom,Needle,Armour,Music} = Seal
let schools:Record<number,Seal>
onTables(({roster})=>{
    schools={}
    for(const id in roster)schools[id]=Seal[roster[id].seal]
})
const heroId = (h:HeroActor) => Number(h.pid)
const pos = (u:HeroActor | MonsterActor) => cc.v2(u.node.x,u.node.y)
const sq = (n:number) => n*n
const dist = (m:MonsterActor,p:cc.Vec2) => sq(m.node.x-p.x)+sq(m.node.y-p.y)
const clamp = (x:number,a:number,b:number) => Math.max(a,Math.min(b,x))
const edge = (x:number,y:number) => cc.v2(clamp(x,-695,258),clamp(y,-210,256))
const near = (m:MonsterActor,p:cc.Vec2,r:number) => !m.isDead && dist(m,p)<=r*r
// Clip along the original ray. Clamping x and y separately can make a
// projectile aimed diagonally past a corner miss its original target.
function ray (src:cc.Vec2,angle:number,limit=1200) {
    const dx=Math.cos(angle), dy=Math.sin(angle)
    if (dx) limit=Math.min(limit,((dx>0?258:-695)-src.x)/dx)
    if (dy) limit=Math.min(limit,((dy>0?256:-210)-src.y)/dy)
    return cc.v2(src.x+dx*limit,src.y+dy*limit)
}

interface Imprint { owner:number; end:number }
interface Patch extends Imprint { center:cc.Vec2; element:Seal }
type Marks = {[seal:number]:Imprint}
type Action = {at:number; run:()=>void}
type Combo = "shatter"|"storm"|"wildfire"|"venom"|"chord"

export default class BrushArts {
    private marks = new WeakMap<MonsterActor,Marks>()
    private patches:Patch[] = []
    private wetUntil = 0
    private fireUntil = 0
    private comboUntil:Partial<Record<Combo,number>> = {}
    private comboCount = 0
    private sayAt = 0
    private elapsed = 0
    private pending:Action[] = []

    constructor(private w:BrushWorld) {}
    get combos(){return this.comboCount}

    tick (dt:number) {
        if (dt<=0) return
        this.elapsed+=dt
        for (let i=this.patches.length-1;i>=0;i--) if (this.patches[i].end<=this.elapsed) this.patches.splice(i,1)
        // The queue is short. Process only the entries present at tick start.
        const queue=this.pending
        let write=0
        const end=queue.length
        for (let i=0;i<end && i<queue.length;i++) {
            const action=queue[i]
            if (action.at<=this.elapsed) action.run()
            else queue[write++]=action
        }
        for (let i=end;i<queue.length;i++) queue[write++]=queue[i]
        queue.length=write
    }

    private later (delay:number, run:()=>void) {
        this.pending.push({at:this.elapsed+delay,run})
    }

    private closest (p:cc.Vec2,skip?:MonsterActor[],range=1400) {
        let best:MonsterActor, d=range*range
        for (const m of this.w.enemies) {
            if (m.isDead || (skip && skip.indexOf(m)>=0)) continue
            const distance=dist(m,p)
            if (distance <= d) { d=distance; best=m }
        }
        return best
    }

    private repeat (times:number,interval:number,run:(index:number)=>void) {
        run(0)
        for (let i=1;i<times;i++) this.later(i*interval,()=>run(i))
    }

    cast (h:HeroActor,aim:cc.Vec2) {
        const id=heroId(h)
        if (schools[id]===undefined) return
        const p=aim ? cc.v2(aim.x,aim.y) : pos(h)
        const rank=rankOf(id)
        if (rank<combos.rank) return
        const trigger=tables.roster[id].onCast
        if (trigger==="chord") this.chord(h,p)
        if (trigger==="water") this.patch(Water,p,id)
    }

    strike (h:HeroActor,m:MonsterActor,skill:number,amount:number,crit:boolean) {
        const id=heroId(h)
        if (schools[id]===undefined || m.isDead || amount<=0) return
        if(rankOf(id)>=combos.rank)this.touch(h,m,schools[id],crit)
    }

    private patch (element:Seal,p:cc.Vec2,owner:number) {
        const now=this.elapsed
        if (element===Water) {
            if (now<this.wetUntil) return
            this.wetUntil=now+combos.patchCooldown
        } else {
            if (now<this.fireUntil) return
            this.fireUntil=now+combos.patchCooldown
        }
        this.patches.push({element,center:p,owner,end:now+combos.patchSeconds})
        this.w.fx(element===Water?"river":"wildfire",p,p,combos.radius,combos.patchSeconds)
    }

    private within (m:MonsterActor,seal:Seal,hero:number) {
        for (const area of this.patches) if (area.owner!==hero&&area.element===seal && near(m,area.center,combos.radius)) return true
        return false
    }

    private combo (kind:Combo,label:string,m:MonsterActor) {
        if (this.comboUntil[kind]>this.elapsed) return false
        this.comboCount++
        this.comboUntil[kind]=this.elapsed+combos.cooldown
        if (kind!=="wildfire" && this.elapsed>=this.sayAt) {
            this.w.notice(label,pos(m))
            this.sayAt=this.elapsed+combos.messageInterval
        }
        return true
    }

    private chord (h:HeroActor,p:cc.Vec2) {
        const guard=this.w.heroes.find(a=>a!==h&&heroId(a)===combos.chord.hero&&rankOf(combos.chord.hero)>=combos.rank)
        const first=guard && this.closest(p)
        if (!first || !this.combo("chord",combos.chord.name,first)) return
        const center=pos(first)
        this.w.fx("chord",pos(h),pos(guard),60,.65)
        this.repeat(combos.chord.count,combos.chord.interval,()=>{
            const m=this.closest(center)
            if (!m) return
            this.w.fx("chord",pos(guard),pos(m),48,.31)
            this.w.hit(guard,m,this.w.power(guard)*combos.chord.damage,"chord",pos(guard))
        })
    }

    private touch (h:HeroActor,m:MonsterActor,seal:Seal,critical=false) {
        let marks=this.marks.get(m)
        if (!marks) {
            marks={}
            this.marks.set(m,marks)
        }
        const now=this.elapsed,owner=heroId(h)
        if (seal===Water || seal===Flame || seal===Venom || seal===Ice) {
            const mark=marks[seal]||(marks[seal]={owner,end:0})
            mark.owner=owner
            mark.end=now+(seal===Venom ? combos.venomMark : combos.patchSeconds)
            if (seal===Water || seal===Flame) this.patch(seal,pos(m),owner)
            return
        }
        if (seal===Music) {
            this.chord(h,pos(m))
            return
        }
        const bonus=critical ? combos.critical : 1
        const primed=(key:Seal)=>marks[key]?.end>now&&marks[key].owner!==owner
        if (seal===Blade && primed(Ice) &&
            this.combo("shatter",combos.shatter.name,m)) {
            marks[Ice].end=0
            const power=this.w.power(h)*bonus
            const p=pos(m), src=pos(h)
            const a=Math.atan2(p.y-src.y,p.x-src.x)
            const end=ray(p,a,combos.shatter.distance), cos=Math.cos(a), sin=Math.sin(a)
            this.w.fx("shatter",p,end,60,.48)
            for (const other of this.w.enemies) {
                if (other.isDead) continue
                const dx=other.node.x-p.x, dy=other.node.y-p.y
                const d=dx*cos+dy*sin
                if (d<0 || d>combos.shatter.distance || Math.abs(dx*sin-dy*cos)>combos.shatter.width+d*combos.shatter.spread) continue
                this.w.hit(h,other,power*combos.shatter.damage,"shatter",p)
            }
        } else if (seal===Spark && (primed(Water) || this.within(m,Water,owner)) &&
                   this.combo("storm",combos.storm.name,m)) {
            const p=pos(m), power=this.w.power(h)*bonus
            this.w.fx("storm",pos(h),p,120,.49)
            let n=combos.storm.targets
            for (const other of this.w.enemies) {
                if (!near(other,p,combos.storm.radius)) continue
                this.w.status(other,"freeze",combos.storm.freeze)
                this.w.hit(h,other,power*combos.storm.damage,"storm",p)
                if (!--n) break
            }
        } else if (seal===Wind && (primed(Flame) || this.within(m,Flame,owner)) &&
                   this.combo("wildfire",combos.wildfire.name,m)) {
            const p=pos(m), src=pos(h), angle=Math.atan2(p.y-src.y,p.x-src.x)
            const power=this.w.power(h)*bonus
            this.repeat(combos.wildfire.count,combos.wildfire.interval,i=>{
                const q=edge(p.x+combos.wildfire.step*i*Math.cos(angle),p.y+combos.wildfire.step*i*Math.sin(angle))
                for (const other of this.w.enemies) if (near(other,q,combos.wildfire.radius))
                    this.w.hit(h,other,power*combos.wildfire.damage,"wildfire",q)
            })
        } else if (seal===Needle && primed(Venom) && this.combo("venom",combos.venom.name,m)) {
            const p=pos(m), seen=[m], power=this.w.power(h)*bonus
            for (let i=0;i<combos.venom.targets;i++) {
                const next=this.closest(p,seen,combos.venom.radius)
                if (!next) break
                seen.push(next)
                this.marks.set(next,{...this.marks.get(next),[Venom]:{owner:marks[Venom].owner,end:now+combos.venom.seconds}})
                this.w.fx("venom",p,pos(next),35,.58)
            }
            this.repeat(combos.venom.count,combos.venom.interval,()=>{
                for (const target of seen) if (!target.isDead && this.w.enemies.indexOf(target)>=0)
                    this.w.hit(h,target,power*combos.venom.damage,"venom",p)
            })
        }
    }

    dispose () {
        this.pending.length=this.patches.length=0
        this.marks=new WeakMap()
    }
}
