import {tables,onTables,uiCopy,formatCopy} from "./ModuTables"
import {TRAINED} from "./BrushGrowth"
import BrushScene from "./BrushScene"
import {school} from "./BrushSchools"
import {distance, pos} from "./BrushField"
import {WAVES} from "./BrushTypes"

export interface RiverSave {
    places:{id:number,x:number,y:number,branch:number}[]
    silver:number
    rushes:number
}
export let stops:number[]
let rushWaves:number[]
onTables(({progression})=>{
    stops=progression.stops
    rushWaves=progression.rushWaves
})
export default class BrushWorkshop {
    silver=tables.progression.silver
    open=false
    repaired=false
    rushes=0
    private newTraining=0
    private history:(()=>void)[]=[]
    constructor(private s:BrushScene){}
    get next(){return this.s.wave+1}
    get hint(){
        return this.s.chapter.preview(this.next)
    }
    get undoable(){return this.history.length>0}
    get stopsHere(){return stops.indexOf(this.next)>=0}
    get nextStop(){return stops.find(n=>n>this.s.wave)}
    covered(p:{x:number,y:number},required=1){
        const s=this.s
        for(let i=0;i<s.heroes.length;i++){
            const h=s.heroes[i],role=school(+h.pid),branch=s.schools.branches[i]
            const reach=(role.branches[branch-1]||role).reach
            const x=h.node.x-p.x,y=h.node.y-p.y
            if(x*x+y*y<=reach*reach&&--required===0)return true
        }
        return false
    }
    fee(i:number){
        const prices=tables.progression.recruit
        return prices[Math.min(this.s.heroes.length,prices.length-1)]
    }
    trainCost(i:number){return tables.progression.train}
    private spend(cost:number,undo:()=>void){
        this.silver-=cost
        this.history.push(()=>{this.silver+=cost;undo()})
        this.s.harbor.showCoverage()
        return ""
    }
    position(p:cc.Vec2,ignore=-1){
        const s=this.s
        if(!p||!Number.isFinite(p.x+p.y)||p.x< -682||p.x>246||p.y< -191||p.y>235)return uiCopy.BrushWorkshop.position
        if(distance(s.boat,p)<tables.progression.radii.boat)return uiCopy.BrushWorkshop.position2
        if(s.routePoints.some(lane=>distance(lane[0],p)<tables.progression.radii.gate||distance(lane[lane.length-1],p)<tables.progression.radii.gate))
            return uiCopy.BrushWorkshop.position3
        if(s.heroes.some((h,i)=>i!==ignore&&distance(p,h.node)<tables.progression.radii.hero))return uiCopy.BrushWorkshop.position4
        return ""
    }
    recruit(i:number,p:cc.Vec2){
        const s=this.s,id=s.plan.team[i],cost=this.fee(i)
        if(!this.open||!id)return uiCopy.BrushWorkshop.recruit
        if(s.heroes.some(h=>+h.pid===id))return uiCopy.BrushWorkshop.recruit2
        if(this.silver<cost)return formatCopy(uiCopy.BrushWorkshop.recruit3, (cost-this.silver))
        const error=this.position(p)
        if(error)return error
        const h=s.arrange(id,p,this.next)
        if(!h)return uiCopy.BrushWorkshop.recruit4
        s.schools.branches.push(0)
        return this.spend(cost,()=>{
            s.schools.branches.pop()
            s.dismiss(h)
        })
    }
    move(i:number,p:cc.Vec2){
        const h=this.s.heroes[i]
        if(!this.open||!h)return uiCopy.BrushWorkshop.move
        const error=this.position(p,i)
        if(error)return error
        const old=pos(h.node)
        if(distance(old,p)<1)return ""
        this.setPosition(i,p)
        return this.spend(0,()=>this.setPosition(i,old))
    }
    setPosition(i:number,target:cc.Vec2){
        const h=this.s.heroes[i]
        h.startPos=pos(target)
        h.node.setPosition(target)
    }
    train(i:number,branch:number){
        const cost=this.trainCost(i),b=this.s.schools.branches
        if(!this.open||!this.s.heroes[i]||!(branch===1||branch===2))return uiCopy.BrushWorkshop.train
        if(b[i])return uiCopy.BrushWorkshop.train2
        if(this.silver<cost)return formatCopy(uiCopy.BrushWorkshop.train3, (cost-this.silver))
        b[i]=branch
        this.newTraining++
        return this.spend(cost,()=>{this.newTraining--;b[i]=0})
    }
    repair(){
        if(!this.open||this.repaired||this.s.life>=tables.progression.life||this.s.heroes.length!==this.s.plan.team.length)return uiCopy.BrushWorkshop.repair
        const {repair}=tables.progression
        if(this.silver<repair)return formatCopy(uiCopy.BrushWorkshop.repair2, (repair-this.silver))
        this.s.harm(-1)
        this.repaired=true
        return this.spend(repair,()=>{
            this.s.harm(1)
            this.repaired=false
            this.s.harbor.redraw(0)
        })
    }
    undo(){
        if(!this.open||!this.undoable)return
        this.history.pop()()
        this.s.harbor.showCoverage()
    }
    // Rank dense crossings over isolated corners, then spread out the team.
    // This is an explicit shortcut. A player can undo each placement before sailing.
    recommend(){
        if(!this.open)return uiCopy.BrushWorkshop.recommend
        const s=this.s,targets:cc.Vec2[]=[]
        for(const path of s.routePoints)for(let i=1;i<path.length;i++){
            const a=path[i-1],b=path[i],n=Math.ceil(distance(a,b)/54)
            for(let j=0;j<n;j++)targets.push(cc.v2(a.x+(b.x-a.x)*j/n,a.y+(b.y-a.y)*j/n))
        }
        let change=false
        for(let i=0;i<s.plan.team.length;i++){
            if(s.heroes.some(h=>+h.pid===s.plan.team[i])||this.silver<this.fee(i))continue
            let chosen:cc.Vec2,best=-Infinity
            for(let y=-152;y<=205;y+=56)for(let x=-612;x<=206;x+=58){
                const p=cc.v2(x,y)
                if(this.position(p))continue
                let score=-.012*distance(p,s.boat)
                for(const t of targets){
                    const d=distance(t,p)
                    if(d<200)score+=1-d/200
                }
                for(const h of s.heroes)score-=Math.max(0,260-distance(h.node,p))*.084
                if(score>best){chosen=p;best=score}
            }
            if(chosen&&!this.recruit(i,chosen))change=true
        }
        return change?"":s.heroes.length===s.plan.team.length?uiCopy.BrushWorkshop.recommend2:uiCopy.BrushWorkshop.recommend3
    }
    go(){
        if(!this.open)return uiCopy.BrushWorkshop.go
        if(!this.s.heroes.length)return uiCopy.BrushWorkshop.go2
        this.open=false
        this.repaired=false
        this.s.harbor.showCoverage()
        if(this.newTraining)this.s.telemetry?.upgrade(1,TRAINED)
        this.newTraining=0
        this.history.length=0
        this.s.march()
        return ""
    }
    // A tide can be called only once in a pair of waves. A camp or a captain
    // in progress is never skipped.
    get rushable(){
        const s=this.s
        return s.started&&!s.ended&&!this.open&&!s.practice&&s.wave<WAVES&&
            rushWaves.indexOf(s.wave)>=0&&!this.stopsHere
    }
    get worth(){return tables.progression.rushBase+Math.min(tables.progression.rushLimit,this.s.remaining)}
    earn(tag:string){this.silver+=tables.progression.kill[tag]??tables.progression.commonKill}
    clear(){this.silver+=tables.progression.clear}
    save():RiverSave{
        const s=this.s
        return {places:s.heroes.map((h,i)=>({id:+h.pid,x:h.node.x,y:h.node.y,branch:s.schools.branches[i]})),
            silver:this.silver,
            rushes:this.rushes}
    }
    restore(cp:RiverSave,wave:number){
        const s=this.s
        for(const p of cp.places)s.arrange(p.id,cc.v2(p.x,p.y),wave)
        s.schools.branches=cp.places.map(p=>p.branch)
        this.silver=cp.silver
        this.rushes=cp.rushes
    }
}
