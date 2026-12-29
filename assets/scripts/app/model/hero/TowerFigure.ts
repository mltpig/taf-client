import {idleActor, PaperActor} from "../../module/pve/HuntPaper"
import {HuntStyle,tables} from "../../module/pve/ModuTables"
import {costumeId} from "../SmithRoster"
import {inkBeats,inkLengths} from "./InkBeats"

// The tower owns the clock and the hit. The shared paper actor only samples
// drawings. Its foot stays at -height/2, the centre of the placement seal.
@cc._decorator.ccclass
export default class TowerFigure extends cc.Component {
    private paper:PaperActor
    private serial=0
    private style:HuntStyle
    private idle=0
    private age=0
    private duration=0
    private contact=0
    private index=0
    private next=0
    private major=false
    private mode:"idle"|"wind"|"strike"|"hurt"|"fall"="idle"

    async dress(id:number,height:number,seed:number,preview=false){
        this.dispose()
        const request=this.serial
        this.style=tables.styles.find(s=>s.id===id)
        this.index=this.next=0
        this.idle=seed%1
        this.mode="idle"
        this.age=0
        const actor=await idleActor(this.node,id,height,preview?false:"tower").catch(err=>{
            if(cc.isValid(this,true)&&request===this.serial)throw err
            return undefined
        })
        if(!actor)return
        if(!cc.isValid(this,true)||this.serial!==request){
            actor.dispose()
            return
        }
        this.paper=actor
        this.paint()
        if(preview)this.schedule(this.sample,0)
        return actor.node.getComponent(cc.Sprite)
    }

    get progress(){
        return this.mode==="strike"?Math.max(0,1-this.age/this.duration):0
    }

    // Wind-up is driven by the existing queued normal attack. If its
    // target disappears, expire the pose without emitting a false hit.
    wind(seconds:number){
        if(!this.style||seconds<=0||this.mode==="fall"||this.casting)return
        this.mode="wind"
        this.index=this.next
        this.age=0
        this.duration=seconds
        this.paint()
    }

    private get casting(){return this.major&&this.progress>.23}

    strike(major:boolean){
        if(this.mode==="fall"||!major&&this.casting)return
        const wind=this.mode==="wind"&&!major
        this.major=major
        if(!major){
            this.index=this.next
            this.next=(this.next+1)%this.style.routine.length
        }
        this.mode="strike"
        const key=costumeId(this.style.id)
        const move=major?"cast":this.index%2?"returnCut":"strike"
        const lengths=inkLengths[key],beats=inkBeats[key]
        this.duration=(lengths[move]||lengths.cast)/30
        this.contact=(beats[move]||beats.cast)/30
        this.age=wind?this.contact:0
        this.paint()
    }

    release(){
        if(this.mode!=="strike"||this.major)return
        this.age=Math.max(this.age,this.contact)
        this.paint()
        if(this.paper)return this
    }

    grip(plane:cc.Node){
        if(this.mode==="strike"&&this.paper)return this.paper.grip(plane,this.style.pin)
    }

    hit(){
        if(this.mode==="fall"||this.mode==="hurt"||this.mode==="strike"&&this.major)return
        this.mode="hurt"
        this.duration=tables.stage[0].hurtMs/1000
        this.age=0
        this.paint()
    }

    sample(dt:number){
        this.idle=(this.idle+dt*1000/tables.stage[0].breathMs)%1
        this.age+=dt
        if(this.mode!=="idle"&&this.mode!=="fall"&&this.age>=this.duration+(this.mode==="wind"?.1:0)){
            this.mode="idle"
        }
        this.paint()
    }

    private paint(){
        const actor=this.paper
        if(!actor)return
        if(this.mode==="idle")return actor.sample("breath",this.idle)
        const t=Math.min(1,this.age/this.duration)
        if(this.mode==="fall"||this.mode==="hurt")return actor.sample(this.mode==="hurt"?"flinch":"fall",t)
        const routine=this.style.routine
        if(this.mode==="wind")return actor.sample(routine[this.index%routine.length]+"0",t)
        const clip=this.major?this.style.finisher:routine[this.index%routine.length]
        const follow=this.contact+(this.duration-this.contact)*.4
        if(this.age<this.contact)actor.sample(clip+"0",this.age/this.contact)
        else if(this.age<follow)actor.sample(clip+"1",(this.age-this.contact)/(follow-this.contact))
        else actor.sample(clip+"2",(this.age-follow)/(this.duration-follow))
    }

    // The remnant is detached from the pooled unit. Do not apply the
    // skeletal death squash or turn the painted body a second time.
    depart(){
        this.mode="fall"
        this.age=0
        this.duration=tables.stage[0].fallMs/1000
        this.paint()
        this.schedule(this.land,0)
    }

    private land(dt:number){
        this.sample(dt)
        const t=Math.min(1,this.age/this.duration)
        this.node.opacity=255*(1-t*t)
        if(t>=1)this.node.parent.destroy()
    }

    dispose(){
        this.serial++
        this.style=null
        this.unschedule(this.sample)
        this.unschedule(this.land)
        this.paper?.dispose()
        this.paper=null
    }
    onDestroy(){this.dispose()}
}
