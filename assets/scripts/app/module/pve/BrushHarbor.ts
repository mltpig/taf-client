import {onTables,tables,uiCopy,formatCopy} from "./ModuTables"
import BrushScene from "./BrushScene"
import BrushLamp from "./BrushLamp"
import {distance,pos} from "./BrushField"
import {Spawn} from "./BrushTypes"
import {ATTRTYPE,STATETYPE} from "../../other/FightEnum"
import MonsterActor from "../../model/monster/MonsterActor"

let rules:typeof tables.combat.harbor
onTables(({combat})=>rules=combat.harbor)

// Each map has one physical ferry. The two sides of the hull share a queue,
// so simultaneous crossings can never silently take several lights in one step.
let berths:number[][]
onTables(t=>berths=t.chapters.map(c=>c.berth))
const cargo=(a:Spawn)=>a.id===tables.balance.cargo||a.tag==="letter"||a.tag==="skiff"
type Damage = {at:number,source:string,gate:string,cost:number,left:number}
export default class BrushHarbor {
    boat:cc.Vec2
    routes:cc.Vec2[][]=[]
    private lamp:BrushLamp
    private queue:MonsterActor[]=[]
    active:MonsterActor=null
    private started=0
    private duration=0
    private restUntil=0
    private pending=0
    private startHp=0
    private lastLight=-10
    private warned=new WeakSet<MonsterActor>()
    private cuts=new WeakSet<MonsterActor>()
    private warningTime=0
    chains=0
    anchorProgress=0
    prevented=0
    hits:Damage[]=[]
    warning=""
    get progress(){return this.active ? Math.min(1,(this.s.time-this.started)/this.duration):0}
    get windup(){return this.duration}
    get damage(){return this.pending}
    constructor(private s:BrushScene) {
        const a=berths[s.plan.chapter-1]
        this.boat=cc.v2(a[0],a[1])
        this.lamp=new BrushLamp(s.canvas,s.plan.chapter,this.boat)
        if(s.plan.hunt)this.lamp.hide()
    }
    setup(){
        const s=this.s,b=this.boat,c=s.plan.chapter
        s.paths.forEach((path,i)=>{
            const cargoLane=tables.chapters[c-1].paths?.indexOf(path)===-1
            const ids:number[]=JSON.parse(s.fm.getCacheMap(String(path)).data)
            const pts=ids.map(id=>pos(s.fm.getCachPos(id)))
            if(!cargoLane){
                // Preserve loops but peel off the last corner to an open gangway.
                const tail=pts[pts.length-1]
                const side=c===1||c===2?1:c===4?-1:tail.x===b.x?(i%2?1:-1):tail.x>b.x?1:-1
                const end=cc.v2(b.x+side*63,b.y+(i%4-1.5)*18+10)
                if(tables.chapters[c-1].shore==="trim")pts.pop()
                if(tables.chapters[c-1].shore==="extend") {
                    const shore=cc.v2(c===4?-677:228,b.y+(tail.y>=b.y?54:-41))
                    if(distance(tail,shore)>36)pts.push(shore)
                }
                if(distance(pts[pts.length-1],end)>4)pts.push(end)
                else pts[pts.length-1]=end
            }
            s.field.put(path,pts)
            if(!cargoLane)this.routes.push(pts)
        })
        this.lamp.routes(this.routes)
        this.redraw(0)
    }
    showCoverage(){
        const w=this.s.workshop
        this.lamp.showCoverage(w.open?p=>w.covered(p):null)
    }
    gate(m:MonsterActor){
        return this.gateForPath(this.s.origin(m))
    }
    gateForPath(path:number){
        const p=this.s.point(path,0)
        const side=p.x< -375?uiCopy.BrushHarbor.gateForPath:p.x> -50?uiCopy.BrushHarbor.gateForPath2:uiCopy.BrushHarbor.gateForPath3
        return side+(p.y>=25?uiCopy.BrushHarbor.gateForPath4:uiCopy.BrushHarbor.gateForPath5)
    }
    private remove(m:MonsterActor) {
        this.s.telemetry?.gone(m)
        m.isDead=true
        m.state=STATETYPE.finish
    }
    arrive(m:MonsterActor,row:Spawn){
        if(cargo(row)){
            if(row.tag==="skiff")this.s.notice(uiCopy.BrushHarbor.arrive)
            this.remove(m)
            return
        }
        if(this.queue.indexOf(m)<0)this.queue.push(m)
    }
    cut(m:MonsterActor) {
        if(!m||m.isDead||this.s.field.get(m)?.spec.tag!=="boss")return
        if(this.active!==m){
            this.cuts.add(m)
            return
        }
        if(this.chains>0) {
            this.chains--
            if(this.chains)this.s.notice(uiCopy.BrushHarbor.cut,pos(m.node))
            else this.interrupt(m,true)
        }
    }
    repel(m:MonsterActor){
        if(m!==this.active)return
        if(this.chains)this.cut(m)
        else this.interrupt(m,false)
    }
    private free(){
        this.active=null
        this.pending=this.chains=this.anchorProgress=0
        this.warning=""
        this.warningTime=0
    }
    private interrupt(m:MonsterActor,anchor:boolean){
        this.free()
        this.prevented++
        this.s.field.back(m,anchor?rules.anchorPush:rules.push)
        this.s.status(m,"weak",anchor?rules.anchorWeak:rules.weak,rules.weakBonus)
        const p=pos(m.node)
        this.s.fx("shatter",p,p,48,.4)
        this.s.notice(anchor?uiCopy.BrushHarbor.interrupt:uiCopy.BrushHarbor.interrupt2,p)
        this.restUntil=this.s.time+rules.interruptRest
    }
    private start(m:MonsterActor){
        const s=this.s,spec=s.field.get(m).spec
        const boss=spec.tag==="boss",heavy=spec.tag==="captain"
        this.active=m
        this.started=s.time
        this.pending=heavy||boss?rules.eliteDamage:rules.damage
        this.duration=boss?rules.bossTime:heavy?rules.heavyTime:rules.time
        this.chains=boss?(this.cuts.has(m)?1:2):0
        this.cuts.delete(m)
        this.startHp=m._realValue.getUseAttr(ATTRTYPE.hp)
        this.alert(m)
    }
    private alert(m:MonsterActor){
        if(this.warned.has(m))return
        this.warned.add(m)
        if(this.s.safeSpeed&&this.s.speed>1){
            this.s.speed=1
            this.s.fm.setTimeScale(1)
        }
    }
    private strike(m:MonsterActor){
        const s=this.s, name=m.data.name
        const gate=this.gate(m),cost=this.pending,boss=this.chains>0
        this.free()
        if(s.shield){
            s.shield=false
            s.notice(uiCopy.BrushHarbor.strike,this.boat)
            s.fx("chord",this.boat,this.boat,91,.6)
        }else{
            s.harm(cost)
            this.hits.push({at:s.time,source:name,gate,cost,left:s.life})
            this.lamp.strike(s.life)
            s.notice(formatCopy(uiCopy.BrushHarbor.strike3, gate, name, cost),this.boat)
            this.lastLight=s.time
        }
        // A boss stays aboard and is still targetable after its strike.
        if(boss)this.restUntil=s.time+rules.bossRest
        else this.remove(m)
    }
    tick(dt:number){
        const s=this.s,t=s.time
        for(let i=this.queue.length-1;i>=0;i--){
            const m=this.queue[i]
            if(m.isDead||!s.field.get(m)?.docked||s.enemies.indexOf(m)<0){
                if(this.active===m){this.prevented++;this.free()}
                this.queue.splice(i,1)
            }
        }
        if(!this.active&&t>=this.restUntil) {
            const m=this.queue.find(e=>!s.has(e,"freeze"))
            if(m)this.start(m)
        }
        let hit=this.active
        if(hit){
            if(this.chains){
                const loss=this.startHp-hit._realValue.getUseAttr(ATTRTYPE.hp)
                this.anchorProgress=Math.max(0,loss)/(s.field.get(hit).spec.hp*rules.interruptRatio)
                if(this.anchorProgress>=1)this.interrupt(hit,true)
            } else if(s.has(hit,"freeze"))this.interrupt(hit,false)
            if(this.active&&t-this.started+1e-7>=this.duration)this.strike(hit)
        }
        hit=this.active
        if(hit){
            const left=Math.max(.1,this.duration-(t-this.started)).toFixed(1)
            this.warning=(this.chains?formatCopy(uiCopy.BrushHarbor.tick, Math.floor(100*this.anchorProgress)):formatCopy(uiCopy.BrushHarbor.tick2, this.gate(hit)))+" · "+left+uiCopy.BrushHarbor.tick3+this.pending
            this.warningTime=t+.15
        }else if(t>=this.warningTime){
            this.warning=""
            this.warningTime=t+.15
            let lead:MonsterActor,soon=3
            for(const m of s.enemies){
                if(m.isDead||cargo(s.field.get(m).spec)||s.has(m,"freeze")||s.has(m,"brace"))continue
                const tag=s.field.get(m).spec.tag
                const eta=s.field.remaining(m)/Math.max(1,m._realValue.getUseAttr(ATTRTYPE.speed))+(tag==="captain"?2:tag==="boss"?3:1.5)
                if(eta<soon){soon=eta;lead=m}
            }
            if(lead){this.alert(lead);this.warning=formatCopy(uiCopy.BrushHarbor.tick4, this.gate(lead))}
            else if(t-this.lastLight<1.1)this.warning=formatCopy(uiCopy.BrushHarbor.tick5, s.life)
        }
        this.redraw(dt)
    }
    redraw(dt:number){
        this.lamp.tick(dt,this.s.life,this.active?this.active.node:null,this.progress,this.pending,this.chains)
    }
    heal(){this.lamp.heal(this.s.life)}
    finish(win:boolean){this.lamp.finish(win)}
    dispose(){this.lamp.dispose();this.queue.length=0}
}
