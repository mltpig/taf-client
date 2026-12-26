import {box,text} from "./BrushUi"
import {plate} from "./AtlasUi"
import {formatCopy as fmt,tables,uiCopy} from "./ModuTables"
import {keepPartyForRetry,preparePaper} from "./HuntPaper"
import type {ShanhaiService,StoryOp} from "./ShanhaiService"
import DuelField,{CampaignDuel} from "./DuelField"
import {clear,key,ink,paper,wine} from "./DuelPages"
import ShanhaiArt from "./ShanhaiArt"
import StoryTeaching from "./StoryTeaching"
import {absorbedClips,openReport,resultReview} from "./StoryPractice"
import type {Highlight} from "./StoryPracticeService"

// Playback owns only the scene and the speed setting. The server owns the
// timer, opponent, history, outcomes and progress, including on reconnect.
export default class ShanhaiBattle implements CampaignDuel {
    readonly bodies:Record<number,cc.Node>={}
    private readonly index=this.room.stage
    readonly encounter=this.service.data.stages[this.index]
    get forecast(){return this.room.forecast}
    private readonly team=this.service.data.formation.team
    private readonly c=uiCopy.Shanhai
    private readonly page:cc.Node
    private readonly timer:cc.BlockInputEvents
    private field:DuelField
    private choosing=false
    readonly teaching=new StoryTeaching(this.root,this.service,this.send)
    speed=1
    private get room(){return this.service.data.room}

    constructor(private root:cc.Node,private service:ShanhaiService,
        private send:(op:StoryOp,body?:object,edit?:boolean,onHome?:()=>void)=>void){
        const p=this.page=plate(box(root,"shanhaiBattle",0,0,5000,4000),paper,null,0)
        p.zIndex=100
        this.timer=p.addComponent(cc.BlockInputEvents)
        this.resize()
        root.parent.on(cc.Node.EventType.SIZE_CHANGED,this.resize,this)
        this.load()
    }

    private resize=()=>{
        const screen=this.root.parent
        this.page.scale=Math.min(screen.width/1280,screen.height/720)/Math.min(screen.width/1440,screen.height/720)
    }

    private async load(){
        const c=this.c,p=this.page
        const loading=box(p,"storyLoading",0,0,1,1)
        const label=text(loading,c.loading,0,51,800,37,ink,true)
        const back=key(loading,"storyBack",c.home,0,-90,224,()=>this.leave())
        const enemies=this.room.battle.units.filter(u=>u.id<0)
        try{
            await Promise.all(enemies.map(u=>{
                const n=this.bodies[u.id]=box(p,"body"+u.id,0,-1800,1,1)
                return ShanhaiArt.draw(n,u.id,tables.stage[0].heroHeight*.86,false,true)
            }))
            if(!cc.isValid(p,true))return
            await preparePaper(this.team,[],p)
            if(!cc.isValid(p,true))return
            this.field=new DuelField(p,this.service,o=>{
                if(!this.choosing)return
                this.choosing=false
                this.send("order",{id:this.room.id,round:this.room.battle.round,...o})
            },()=>this.leave(),this)
            clear(loading)
            this.timer.schedule(this.tick,.2)
        }catch(error){
            if(!cc.isValid(p,true))return
            cc.warn("Shanhai",error)
            loading.zIndex=110
            label.string=c.failed
            back.x=-145
            key(loading,"storyRetry",c.refresh,145,-90,224,()=>this.send("profile"),"red")
        }
    }

    beginTurn(){this.choosing=true}

    update(){
        if(this.field)this.field.update()
        else{
            this.page.destroyAllChildren()
            this.load()
        }
    }

    private tick=()=>{
        if(!this.choosing||this.service.writing||this.teaching.paused)return
        const seconds=this.service.remaining
        this.field.tick(seconds)
        if(!seconds){
            this.choosing=false
            this.send("profile")
        }
    }

    portrait(p:cc.Node,id:number,x:number,y:number,size:number){
        const n=box(p,"beastPortrait"+id,x,y-size*.46,1,1)
        const h=id===-5||id===-6?size*.68:size*.94
        ShanhaiArt.draw(n,id,h,true).catch(()=>{if(cc.isValid(n,true))n.active=false})
        return n
    }

    get canPractice(){return !!(this.room as {review?:Highlight}).review}
    practice(p:cc.Node,round:number){
        openReport(p,this.room,round,this.room.battle.rounds[round-1],(t,clip)=>{
            this.field.playPractice(clip?absorbedClips(t,this.service.data.rules.ultimateHoldMs):[t])
        })
    }

    results(p:cc.Node,review:()=>void){
        const c=this.c,i=this.index,stages=this.service.data.stages,b=this.room.battle,won=b.winner===0
        const last=i===stages.length-1,next=won&&!last
        const summary=won?last?c.clear:fmt(c.unlocked,stages[i+1].name):this.encounter.tip
        resultReview(p,this.room,summary,n=>this.practice(p,n))
        if(b.rounds.length)key(p,"duelReview",uiCopy.Duel.history,-368,-222,222,review)
        key(p,"duelFinish",c.home,-126,-222,208,()=>this.leave(),"ink")
        key(p,"storyRetry",c.retry,108,-222,208,()=>this.restart(i))
        key(p,next?"storyNext":"storyArrange",next?c.next:c.team,362,-222,249,()=>{
            if(next)this.restart(i+1)
            else this.leave(true)
        },"red",88)
    }

    close(){
        this.root.parent?.off(cc.Node.EventType.SIZE_CHANGED,this.resize,this)
        this.timer.unscheduleAllCallbacks()
        if(this.field){
            keepPartyForRetry(this.team)
            this.field.destroy()
        }
        clear(this.page)
    }
    private leave(edit=false){
        this.choosing=false
        this.send("leave",{id:this.room.id},edit)
    }
    private restart(stage:number){
        this.send("start",{stage})
    }
}
