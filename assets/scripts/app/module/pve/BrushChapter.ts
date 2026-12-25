import {onTables,tables,uiCopy,formatCopy} from "./ModuTables"
import {battleLanes, cadence, cast, crossing, formation, life} from "./BrushBalance"
import {UI_ZORDER} from "../../../framework/utils/Enumer"
import {ATTRTYPE} from "../../other/FightEnum"
import MonsterActor from "../../model/monster/MonsterActor"
import {BrushWorld, Spawn, WAVES} from "./BrushTypes"

let rules:typeof tables.combat.chapter
onTables(({combat})=>rules=combat.chapter)

type Mark = { tag:string, path:number, born:number, hp:number, wave:number, phase:number, crossing:number, lastHero?:number, lastHit?:number, pressure?:number }
type XY = {x:number, y:number}

let wardRate:number,decrees:string[],tactics:string[],bosses:string[],counters:string[],mouths:string[][]
onTables(({balance,chapters})=>{
    wardRate=balance.wardRate
    decrees=balance.decrees
    tactics=chapters.map(c=>c.tactic)
    bosses=chapters.map(c=>c.boss)
    counters=chapters.map(c=>c.counter)
    mouths=chapters.map(c=>c.mouths)
})
const live = (m:MonsterActor) => !m.isDead && m.node && m.node.activeInHierarchy
function near(a:XY,b:XY,r:number) {
    const x=a.x-b.x,y=a.y-b.y
    return x*x+y*y <= r*r
}

export default class BrushChapter {
    hint = ""
    private chapter:number
    private get rule(){return tables.chapters[this.chapter-1].rule}
    private get trial(){return tables.trials.find(t=>t.id===this.w.plan.trial)}
    private lanes:number[]
    private lengths = new Map<number,number>()
    private marks = new Map<MonsterActor,Mark>()
    private clock = 0
    private event = 0
    private decree = 0
    private lightUntil = 0
    private wardUntil = 0
    private stolen:MonsterActor
    private escort = cc.v2()
    private nextAlarm = 0
    private tides:MonsterActor[]=[]
    private tideAt = 0
    private brush:cc.Graphics
    private nextDraw = 0
    private dirty = false
    private lastHazard = 0
    private warnedWard = 0
    private cadence:number
    private bossWarning:Spawn=null
    private red=cc.color(170,30,21,232)
    private gold=cc.color(193,100,30,210)
    private blue=cc.color(19,120,128,206)

    constructor(private w:BrushWorld) {
        this.chapter = w.plan.chapter
        this.cadence = cadence(w.plan)
        this.lanes = battleLanes(w.plan,w.paths)
        this.hint = this.rule==="decree" ? decrees[0] : tactics[this.chapter-1]
    }

    private lane(i:number) { return this.lanes[i%this.lanes.length] }
    private report(n:number,q:Spawn[]) {
        const c=this.chapter
        const mouth=(s:Spawn)=>mouths[c-1][this.lanes.indexOf(s.path)]
        const boss=q.find(s=>s.tag==="boss")
        if(boss)return mouth(boss)+" · "+bosses[c-1]+(this.rule==="lamp"?uiCopy.BrushChapter.report:" · "+counters[c-1])
        const coat=q.find(e=>e.tag==="coat")
        if(coat)return formatCopy(uiCopy.BrushChapter.report2, mouth(coat))
        const captain=q.find(s=>s.tag==="captain")
        if(captain)return formatCopy(uiCopy.BrushChapter.report3, mouth(captain))
        const shears=q.find(s=>s.tag==="shears")
        if(shears)return formatCopy(uiCopy.BrushChapter.report4, mouth(shears))
        const crack=q.find(s=>s.tag==="crack")
        if(crack)return formatCopy(uiCopy.BrushChapter.report5, mouth(crack))
        if(this.rule==="lamp" && n<=2)return formatCopy(uiCopy.BrushChapter.report6, mouth(q[1]))
        const charge=q.find(s=>s.tag==="charge")
        if(charge)return formatCopy(uiCopy.BrushChapter.report7, mouth(charge))
        const ward=q.find(s=>s.tag==="ward")
        if(ward)return formatCopy(uiCopy.BrushChapter.report8, mouth(ward))
        return mouth(q[0])+" · "+(this.rule==="decree"?decrees[(n-1)%4]:tactics[c-1])
    }

    preview(n:number):string {
        return n>=1 && n<=WAVES ? this.report(n,formation(this.w.plan,this.w.paths,n)) : ""
    }

    wave(n:number):Spawn[] {
        const c=this.chapter, queue=formation(this.w.plan,this.w.paths,n)
        this.clock=0
        this.event=0
        this.lastHazard=0
        this.decree=(n-1)%decrees.length
        this.hint=this.rule==="decree" ? decrees[this.decree] : tactics[c-1]
        if(this.trial?.nightHeal)this.hint=uiCopy.BrushChapter.wave
        if(this.rule==="gate" && n>=5)this.hint=uiCopy.BrushChapter.wave2
        if((this.rule==="lamp" && n>1) || queue.some(s=>s.tag==="captain"||s.tag==="shears"))this.hint=this.report(n,queue)
        if(this.rule==="lamp" && n===5)this.hint=uiCopy.BrushChapter.wave3
        if(this.rule==="lamp" && n===17)this.hint=uiCopy.BrushChapter.wave4
        if(queue.some(e=>e.tag==="coat"))this.hint=this.report(n,queue)
        this.bossWarning=queue.find(e=>e.tag==="boss")
        if(this.bossWarning)this.hint=formatCopy(uiCopy.BrushChapter.wave5, counters[c-1])
        return queue
    }

    private pace(m:MonsterActor,s:Spawn) {
        let length=this.w.routeLength?.(s.path)||this.lengths.get(s.path)
        if(length==null) {
            const path=JSON.parse(m.fm.getCacheMap(String(s.path)).data)
            let prev=this.w.point(s.path,0)
            length=0
            for(let i=1;i<path.length;i++) {
                const p=this.w.point(s.path,i)
                length+=Math.hypot(p.x-prev.x,p.y-prev.y)
                prev=p
            }
            this.lengths.set(s.path,length)
        }
        const travel=crossing(this.chapter,this.w.wave,s)
        if(length>0)m._realValue.resetUseAttr(ATTRTYPE.speed,length/travel)
        return travel
    }

    enter(m:MonsterActor,s:Spawn) {
        const w=this.w,c=this.chapter,tag=s.tag || "normal"
        const mark={tag,path:s.path,born:w.time,hp:s.hp,wave:w.wave,phase:0,crossing:this.pace(m,s)}
        this.marks.set(m,mark)
        if(tag==="boss"){
            this.bossWarning=null
            this.hint=counters[c-1]
            w.notice(bosses[c-1]+" · "+this.hint)
            this.phase(m,mark,1)
        } else if(tag==="coat"){
            w.status(m,"armor",5,.35)
        } else if(tag==="armor"){
            w.status(m,"armor",5,.35)
        } else if(tag==="shears"){
            w.notice(uiCopy.BrushChapter.enter,m.node.getPosition())
        } else if(tag==="lamp" && w.wave<WAVES){
            this.hint=w.plan.rivers?formatCopy(uiCopy.BrushChapter.enter2, tables.progression.parcelSilver):uiCopy.BrushChapter.enter3
        } else if(tag==="ward"){
            if(this.warnedWard!==w.wave){
                this.warnedWard=w.wave
                w.notice(uiCopy.BrushChapter.enter4)
            }
        } else if(tag==="captain"){
            w.notice(uiCopy.BrushChapter.enter5)
            w.status(m,"armor",3.5)
        } else if(tag==="charge"){
            // The horse collects itself before charging. Its own slowdown
            // expires at release; a player's longer restraint can interrupt.
            w.status(m,"slow",2.5,.75)
        } else if(tag==="drummer"){
            mark.phase=1
            w.notice(uiCopy.BrushChapter.enter6,m.node.getPosition())
            w.fx("boss",m.node.getPosition(),m.node.getPosition(),46,3)
        } else if(tag==="letter" && w.wave===WAVES){
            this.stolen=m
            w.silence(8)
            w.status(m,"slow",rules.effects.decreeTime)
        } else if(this.rule==="decree"){
            if(this.decree===0)w.status(m,"slow",rules.effects.decreeTime)
            if(this.decree===1)w.status(m,"armor",rules.effects.decreeTime)
        }
    }

    private shareRage(points:number){
        const heroes=this.w.heroes
        for(const h of heroes)this.w.rage(h,points/heroes.length)
    }

    killed(m:MonsterActor) {
        const a=this.marks.get(m)
        if(!a)return
        this.marks.delete(m)
        const w=this.w
        if(a.tag==="lamp"){
            this.shareRage(rules.rage.parcel)
            if(a.wave<WAVES)w.reward()
            else this.wardUntil=0
        } else if(a.tag==="letter"){
            if(m===this.stolen) {
                w.silence(0)
                this.stolen=null
                w.notice(uiCopy.BrushChapter.killed)
            } else {
                this.shareRage(rules.rage.letter)
                if(a.wave%4===1)w.reward()
            }
        } else if(a.tag==="night"){
            const feast=this.trial?.nightHeal
            this.lightUntil=w.time+(feast?rules.effects.trialLight:rules.effects.light)
            this.shareRage(rules.rage.night)
            if(feast)w.harm(-feast)
            w.notice(feast?uiCopy.BrushChapter.killed2:uiCopy.BrushChapter.killed3)
        } else if(a.tag==="drummer"||a.tag==="retainer"){
            this.shareRage(rules.rage.twin)
            this.marks.forEach((v,enemy)=>{
                if(v.tag==="boss" && live(enemy)) w.status(enemy,"weak",3)
            })
        } else if(a.tag==="twin" || a.tag==="double"){
            this.marks.forEach((v,enemy)=>{
                if(v.tag!==a.tag && (v.tag==="double" || v.tag==="twin" || v.tag==="boss") && live(enemy))
                    w.status(enemy,"weak",3)
            })
        } else if(a.tag==="boss" && this.rule==="lamp"){
            this.hint=uiCopy.BrushChapter.killed4
            w.notice(this.hint)
        } else if(a.tag==="captain" && this.rule==="lamp"){
            if(this.trial?.captainHeal){
                w.harm(-this.trial.captainHeal)
                w.notice(uiCopy.BrushChapter.killed5)
            }else w.notice(a.wave===6 ? uiCopy.BrushChapter.killed6 : uiCopy.BrushChapter.killed7)
        }
        if(this.rule==="decree" && this.decree===3) this.shareRage(rules.rage.decree)
    }

    // Resolve each page of a boss encounter, including when a volley or
    // several delayed hits land on one frame. Never skip the counterplay.
    phaseOf(m:MonsterActor){
        const a=this.marks.get(m)
        return a && a.tag==="boss" ? a.phase : 0
    }
    limitDamage(m:MonsterActor,damage:number){
        const a=this.marks.get(m)
        if(!a||a.tag!=="boss"||a.phase>=3)return damage
        const floor=Math.floor(a.hp*(a.phase===1 ? rules.boss.firstFloor : rules.boss.secondFloor))
        const current=m._realValue.getUseAttr(ATTRTYPE.hp)
        return Math.min(damage,Math.max(0,current-floor))
    }

    guarded(m:MonsterActor){
        const a=this.marks.get(m)
        return a&&a.tag==="ward"&&!a.phase
    }
    breakWard(m:MonsterActor) {
        const a=this.marks.get(m)
        if(!a||a.phase)return
        if(a.tag==="coat"){
            a.phase=1
            this.w.status(m,"armor",0)
            this.w.notice(uiCopy.BrushChapter.breakWard,m.node.getPosition())
            return
        }
        if(a.tag!=="ward")return
        a.phase=1
        const point=m.node.getPosition()
        this.w.fx("shatter",point,point,48,.38)
        this.w.notice(uiCopy.BrushChapter.breakWard2,point)
        this.shareRage(rules.rage.ward)
    }

    multiplier(m:MonsterActor,from:cc.Vec2) {
        const w=this.w,mark=this.marks.get(m)
        if(!mark)return 1
        if(mark.tag==="coat"&&!mark.phase)return rules.effects.coat
        if(mark.tag==="ward"&&!mark.phase)return wardRate
        if(this.rule==="decree" && this.decree===2 && (w.has(m,"freeze") ||
            w.heroes.some(h=>near(h.node,m.node,rules.effects.decreeRange))))return rules.effects.decreeDamage
        if(this.rule==="night" && w.time<this.lightUntil && mark.tag!=="night") return rules.effects.nightDamage
        if(mark.tag!=="boss")return 1
        if(this.rule==="lamp" && w.time<this.wardUntil && !w.has(m,"weak"))return rules.boss.guarded
        if(this.rule==="gate" && mark.phase<3 && !w.has(m,"weak")){
            // The gate itself roots its bearer during phase two. Only a player's
            // restraint can expose his front while he is holding that stance.
            if(w.has(m,"freeze"))return rules.boss.rear
            if(!from)return 1
            const origin=w.point(mark.path,0)
            const next=w.point(mark.path,1)
            const behind=(from.x-m.node.x)*(next.x-origin.x)+(from.y-m.node.y)*(next.y-origin.y)<0
            if(behind)return rules.boss.rear
            return mark.phase===2 ? rules.boss.brace : rules.boss.front
        }
        return 1
    }

    private phase(m:MonsterActor,a:Mark,step:number){
        const w=this.w, c=this.chapter
        a.phase=step
        const p=m.node.getPosition()
        const row=tables.chapters[c-1].phases[step-1]
        w.fx("boss",p,p,68,.85)
        if(row.decree!=null)this.decree=row.decree
        if(row.hint)this.hint=row.hint.replace("{charge}",String(Math.round(rules.boss.charge*100)))
            .replace("{rear}",String(Math.round((rules.boss.rear-1)*100)))
        else if(row.decree!=null)this.hint=decrees[row.decree]
        if(row.ward)this.wardUntil=w.time+rules.boss.ward
        if(row.charge){
            w.fx("boss",p,p,51,rules.boss.alarm)
            a.pressure=0
            this.nextAlarm=w.time+rules.boss.alarm
        }
        if(row.brace){
            w.fx("wall",cc.v2(p.x,p.y-87),cc.v2(p.x,p.y+87),24,4)
            w.status(m,"brace",row.brace)
        }
        if(row.lit!=null)this.lightUntil=row.lit?w.time+rules.effects.light:0
        if(row.shatter)w.fx("shatter",p,p,this.rule==="escort"?130:124,this.rule==="escort"?.85:.9)
        const base=life(w.plan,WAVES)
        for(const unit of row.spawn||[]){
            w.spawn({id:unit.id,path:unit.path??this.lane(unit.lane),tag:unit.tag,hp:Math.round(base*unit.hp),at:0})
        }
        const escort=row.escort
        if(escort)for(let i=0;i<w.heroes.length;i++){
            w.spawn({id:escort.id,path:this.lane(i),tag:i?escort.tag:escort.leader,hp:Math.round(base*escort.hp),at:0})
        }
        if(row.armor)w.status(m,"armor",row.armor)
        if(row.weak)w.status(m,"weak",row.weak)
        if(row.rage)this.shareRage(rules.rage.final)
        if(row.flood!=null){
            this.event=0
            this.clock=row.flood
        }
        if(step>1)w.notice(this.hint)
    }

    // Count actual post-mitigation damage only inside a charge telegraph.
    // Two unique attackers within the same window also work on fixed boards.
    focus(m:MonsterActor,id:number,amount:number){
        const a=this.marks.get(m)
        if(!a||!id||!(amount>0))return
        if((a.tag==="ward"||a.tag==="coat")&&!a.phase){
            if(a.lastHero&&a.lastHero!==id&&this.w.time-a.lastHit<=rules.effects.focus)this.breakWard(m)
            a.lastHero=id
            a.lastHit=this.w.time
        }
        if((a.tag==="charge"&&!a.phase)||(a.tag==="boss"&&this.rule==="charge"&&this.nextAlarm>0))
            a.pressure=(a.pressure||0)+amount
    }
    private charge(m:MonsterActor){
        const w=this.w
        const a=this.marks.get(m)
        if(w.has(m,"slow")||w.has(m,"freeze")||a.pressure>=a.hp*(a.tag==="boss"?rules.boss.charge:rules.effects.charge)) {
            w.status(m,"weak",rules.effects.weakTime)
            w.fx("shatter",m.node.getPosition(),m.node.getPosition(),60,.55)
            w.notice(uiCopy.BrushChapter.charge,m.node.getPosition())
        } else {
            w.status(m,"haste",rules.effects.haste)
            w.fx("echo",w.point(w.origin(m),0),m.node.getPosition(),25,.38)
        }
    }

    private timed(m:MonsterActor,a:Mark){
        const w=this.w, age=w.time-a.born
        if(a.tag==="coat"&&!a.phase&&(w.flanked?.(m)||w.has(m,"freeze"))){
            a.phase=1
            w.status(m,"armor",0)
            w.status(m,"weak",rules.effects.weakTime,rules.effects.weak)
            const p=m.node.getPosition()
            w.fx("shatter",p,p,36,.35)
            w.notice(uiCopy.BrushChapter.breakWard,p)
        }
        if(a.tag==="ward"){
            // Outlast the seal by concentrating fire when no hero has control.
            if(!a.phase&&(w.flanked?.(m)||w.has(m,"freeze")||m._realValue.getUseAttr(ATTRTYPE.hp)<=a.hp*(1-wardRate)))
                this.breakWard(m)
        }
        if(a.tag==="boss"){
            const hp=m._realValue.getUseAttr(ATTRTYPE.hp)/a.hp
            if(a.phase===1 && age>=rules.boss.firstMin && (age>=rules.boss.firstMax || hp<=rules.boss.firstThreshold)) this.phase(m,a,2)
            else if(a.phase===2 && age>=rules.boss.secondMin && (age>=rules.boss.secondMax || hp<=rules.boss.secondThreshold)) this.phase(m,a,3)
            if(this.rule==="charge" && this.nextAlarm>0 && w.time>=this.nextAlarm){
                this.nextAlarm=0
                this.charge(m)
            }
        } else if(a.tag==="drummer" && a.phase===1 && age>=3){
            a.phase=2
            if(w.has(m,"freeze"))w.status(m,"weak",rules.effects.weakTime)
            else this.marks.forEach((other,target)=>{
                if(other.tag!=="boss" || !live(target))return
                const from=m.node.getPosition(),to=target.node.getPosition()
                w.fx("echo",from,to,42,.55)
                w.fx("cross",to,from,40,.6)
                w.status(target,"haste",3)
            })
        } else if(a.phase===0 && age>=2.5 && a.tag==="charge"){
            a.phase=1
            this.charge(m)
        } else if(a.phase===0 && age>=(this.trial?.duplicateAfter??tables.balance.hazard.duplicateAfter) && a.tag==="double"){
            a.phase=1
            const opposite=this.lane(this.lanes.indexOf(a.path)^1)
            w.fx("echo",m.node.getPosition(),w.point(opposite,0),27,.7)
            w.spawn({id:tables.balance.hazard.duplicate,path:opposite,at:0,hp:Math.round(a.hp*rules.effects.duplicate),tag:"twin"})
        } else if(this.rule==="decree" && this.decree===0 && a.phase===0 && age>=rules.effects.decreeTime && a.tag!=="ward" && a.tag!=="coat"){
            a.phase=1
            w.status(m,"haste",2)
        }
        if(this.rule==="night" && a.tag!=="night" && a.tag!=="boss" && w.time>this.lightUntil){
            const radius=(this.trial?.nightHeal?rules.effects.trialRadius:rules.effects.radius)-rules.effects.shrink*w.wave
            for(const h of w.heroes)if(near(m.node,h.node,radius))return
            w.status(m,"blind",rules.effects.blind)
        }
    }

    private flood(){
        const w=this.w
        if(this.tides.length && w.time>=this.tideAt){
            let diverted=false
            for(const m of this.tides){
                if(!this.marks.has(m)||!live(m))continue
                if(w.has(m,"freeze") || w.has(m,"slow")){
                    w.status(m,"weak",rules.effects.weakTime)
                }else {
                    const before=m.node.getPosition()
                    w.redirect(m,this.lane(this.lanes.indexOf(w.origin(m))^2))
                    w.fx("river",before,m.node.getPosition(),32,.65)
                    diverted=true
                }
            }
            this.tides.length=0
            this.hint=diverted?uiCopy.BrushChapter.flood:uiCopy.BrushChapter.flood2
        }
        const flood=this.trial?.flood??tables.balance.hazard.flood
        if(this.event>=flood.count || this.clock<tables.balance.hazard.start+this.event*flood.interval || this.tides.length)return
        // Pick a pair still upstream. A spell can keep either member on its
        // original bank without cancelling the crossing on the other bank.
        const candidates=w.enemies.filter(m=>{
            const a=this.marks.get(m)
            return a && live(m) && a.tag!=="boss" && a.tag!=="skiff" &&
                w.time-a.born+2.5<a.crossing
        })
        const first=candidates[0]
        if(!first)return
        const opposite=this.lane(this.lanes.indexOf(w.origin(first))^2)
        const second=candidates.find(m=>w.origin(m)===opposite)
        this.tides.push(first)
        if(second)this.tides.push(second)
        this.tideAt=w.time+2.5
        this.event++
        for(const m of this.tides){
            const dest=this.lane(this.lanes.indexOf(w.origin(m))^2)
            w.fx("river",m.node.getPosition(),w.landing?.(m,dest)||w.point(dest,0),32,2.5)
        }
        this.hint=uiCopy.BrushChapter.flood3
    }

    private escortLamp(){
        const w=this.w
        const hazard=tables.balance.hazard
        const a=w.point(hazard.startPaths[0],1),b=w.point(hazard.startPaths[1],1)
        const u=(1-Math.cos(w.time*Math.PI/hazard.travel))*.5
        this.escort.x=a.x+(b.x-a.x)*u
        this.escort.y=a.y+(b.y-a.y)*u
        if(this.event || w.time<this.nextAlarm)return
        let nearby=false, danger:MonsterActor
        for(const m of w.enemies){
            if(!live(m)||!near(this.escort,m.node,hazard.range))continue
            nearby=true
            if(!w.has(m,"freeze")){danger=m;break}
        }
        if(!nearby){this.lastHazard=0;return}
        if(!this.lastHazard){
            this.lastHazard=w.time
            w.notice(uiCopy.BrushChapter.escortLamp)
            w.fx("boss",this.escort,this.escort,64,hazard.warning)
        }else if (w.time-this.lastHazard>=hazard.warning){
            const guarded=!danger || w.heroes.some(h=>near(this.escort,h.node,rules.effects.escort))
            if(guarded)this.shareRage(rules.rage.escort)
            else {
                const path=this.lane(this.lanes.indexOf(w.origin(danger))^1)
                for(let i=0;i<2;i++)w.spawn({id:cast[this.chapter-1][i],path,at:0,hp:Math.round(life(this.w.plan,w.wave)*rules.effects.pursuit),tag:"pursuit"})
            }
            this.event++
            w.notice(guarded ? uiCopy.BrushChapter.escortLamp2 : uiCopy.BrushChapter.escortLamp3)
            this.nextAlarm=w.time+7
            this.lastHazard=0
        }
    }

    tick(dt:number){
        if(dt<=0)return
        const w=this.w
        this.clock+=dt
        if(this.bossWarning&&this.bossWarning.at-this.clock<=2.5){
            const boss=this.bossWarning
            this.bossWarning=null
            this.hint=counters[this.chapter-1]
            w.notice(formatCopy(uiCopy.BrushChapter.tick, this.hint))
            w.fx("boss",w.point(boss.path,0),w.point(boss.path,0),56,2.5)
        }
        if(w.time<this.nextDraw)return
        // Tactical markers need only follow their targets at 10 Hz.
        this.nextDraw=w.time+.10
        let show=this.rule==="escort"
        this.marks.forEach((a,m)=>{
            if(!live(m) || w.enemies.indexOf(m)<0)this.marks.delete(m)
            else {
                this.timed(m,a)
                if(a.tag==="letter" || (!a.phase && (a.tag==="double" || a.tag==="charge" || a.tag==="coat" || a.tag==="ward")))show=true
            }
        })
        if(this.rule==="lamp" && w.wave===1 && !this.event && this.clock>=4*this.cadence){
            this.event=1
            this.hint=this.preview(1)
            w.notice(this.hint)
        }
        if(this.rule==="gate" && !this.event && w.wave>=5 && w.wave<WAVES && this.clock>=5*this.cadence){
            this.event=1
            const p=w.point(this.lane(w.wave>=10?3:2),0)
            w.fx("boss",p,p,58,3.5*this.cadence)
            this.hint=uiCopy.BrushChapter.tick2
        }
        if(this.rule==="flood")this.flood()
        if(this.rule==="escort")this.escortLamp()
        if(show || this.tides.length || (this.rule==="gate" && this.event))this.paint()
        else if(this.dirty) {
            this.brush.clear()
            this.dirty=false
        }
    }

    private paint(){
        const c=this.chapter,w=this.w
        if(!this.brush) {
            const n=new cc.Node("BrushChapter")
            w.canvas.addChild(n,UI_ZORDER.hitUpZoder-2)
            this.brush=n.addComponent(cc.Graphics)
        }
        const g=this.brush
        g.clear()
        this.dirty=true
        const {gold,red,blue}=this
        g.lineWidth=2
        if(this.rule==="gate" && this.event) {
            const p=w.point(this.lane(w.wave>=10?3:2),0)
            const length=Math.min(1,Math.max(0,(this.clock/this.cadence-5)/3.5))
            g.strokeColor=blue
            g.moveTo(p.x,p.y)
            g.lineTo(p.x-20*length,p.y+19*length)
            g.lineTo(p.x-31*length,p.y+12*length)
            g.lineTo(p.x-54*length,p.y+28*length)
            g.stroke()
        }
        if(this.rule==="escort") {
            const x=this.escort.x, y=this.escort.y
            g.fillColor=cc.color(240,168,43,55)
            g.circle(x,y,29);g.fill()
            g.fillColor=cc.color(32,43,45,225)
            g.circle(x-9,y+6,5);g.fill()
            g.moveTo(x-8,y+5);g.lineTo(x-19,y-14);g.lineTo(x-2,y-11);g.close();g.fill()
            g.strokeColor=this.lastHazard?red:gold
            g.moveTo(x-11,y-1);g.lineTo(x+8,y+12);g.lineTo(x+15,y+11);g.stroke()
            g.fillColor=this.lastHazard?red:gold
            g.ellipse(x+14,y+3,6,8);g.fill()
            g.fillColor=cc.color(255,239,157,250)
            g.ellipse(x+14,y+3,2,6);g.fill()
        }
        this.marks.forEach((a,m)=>{
            const {x,y}=m.node
            const swept=this.tides.indexOf(m)>=0
            if(swept || (a.tag==="charge" && !a.phase)) {
                g.strokeColor=swept ? blue : red
                const t=swept?this.tideAt-w.time:2.5+a.born-w.time
                g.ellipse(x,y-20,18+t*7,6+t*2);g.stroke()
                if(swept&&w.landing){
                    const dest=this.lane(this.lanes.indexOf(w.origin(m))^2)
                    const q=w.landing(m,dest)
                    g.ellipse(q.x,q.y-18,20,8);g.stroke()
                    g.ellipse(q.x,q.y-18,13,5);g.stroke()
                }
            }
            if(a.tag==="coat" && !a.phase){
                const top=y+m.nsize.height*.5+18
                g.fillColor=blue
                g.moveTo(x-11,top+9);g.lineTo(x+11,top+9);g.lineTo(x+9,top-5);g.lineTo(x,top-13)
                g.lineTo(x-9,top-5);g.close();g.fill()
                g.strokeColor=cc.color(255,240,196)
                g.moveTo(x-7,top+3);g.lineTo(x+7,top+3)
                g.moveTo(x-6,top-2);g.lineTo(x+6,top-2);g.stroke()
            }
            if(a.tag==="ward" && !a.phase){
                const top=y+m.nsize.height*.5+17
                g.fillColor=red
                g.rect(x-9,top-10,18,20)
                g.fill()
                g.strokeColor=cc.color(255,237,183)
                g.rect(x-5,top-3,10,9)
                g.moveTo(x-5,top+1);g.lineTo(x+5,top+1)
                g.moveTo(x,top+6);g.lineTo(x,top-8);g.stroke()
            }
            if(a.tag==="double" && !a.phase){
                const y1=y+m.nsize.height*.5+17
                for(let i=-1;i<=1;i+=2){
                    const x1=x+i*(3+2*(w.time-a.born))
                    g.strokeColor=i<0?blue:red
                    g.moveTo(x1-6,y1);g.lineTo(x1,y1+8)
                    g.lineTo(x1+6,y1);g.lineTo(x1,y1-8);g.close();g.stroke()
                }
            }
            if(a.tag==="letter") {
                const top=y+m.nsize.height*.5+10
                g.fillColor=cc.color(255,234,188,252)
                g.rect(x-12,top,24,14);g.fill()
                g.strokeColor=red
                g.rect(x-12,top,24,14)
                g.moveTo(x-12,top+14);g.lineTo(x,top+6);g.lineTo(x+12,top+14);g.stroke()
            }
        })
    }

    dispose(){
        this.marks.clear()
        this.lengths.clear()
        this.tides.length=0
        this.stolen=null
        if(this.brush && cc.isValid(this.brush.node,true))this.brush.node.destroy()
        this.brush=null
    }
}
