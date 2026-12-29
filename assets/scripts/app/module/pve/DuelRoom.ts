import {prepareView,arenaView,warmView} from "./BattleView"
import {openRoster} from "./RosterPanel"
import {rosterProfile,refreshRoster} from "./RosterService"
import PlayerManager from "../../manager/PlayerManager"
import {box,plaque,text,theme} from "./BrushUi"
import {plate} from "./AtlasUi"
import {keepPartyForRetry,preparePaper,warmPaper} from "./HuntPaper"
import {uiCopy} from "./ModuTables"
import {DuelService,Op,owns} from "./DuelService"
import DuelField from "./DuelField"
import DuelPractice from "./DuelPractice"
import {adjustDuel,clear,formation,ink,key,lobby,paper} from "./DuelPages"

export function openDuel(root:cc.Node){
    if(root.getChildByName("duel")||PlayerManager.isOutLine)return
    new DuelRoom(root)
}

// The campaign keeps its own cursor underneath this independent overlay.
export function openDuelPractice(root:cc.Node):boolean{
    if(!cc.isValid(root,true)||!root.activeInHierarchy||root.getChildByName("duel")||PlayerManager.isOutLine)return false
    new DuelRoom(root,true)
    return true
}

class DuelRoom {
    private readonly service=new DuelService()
    private readonly c=uiCopy.Duel
    private readonly root=plate(box(this.parent,"duel",0,0,5600,4000),theme.paper,null,0)
    private readonly timer=this.root.addComponent(cc.BlockInputEvents)
    private page:cc.Node
    private field:DuelField
    private drill:DuelPractice
    private party:number[]
    private arenaId:string
    private adjusting:string
    private updateClock:(seconds:number)=>void
    private pollAt=0
    private note:cc.Node
    private editing=false
    private get room(){return this.service.data?.room}
    private get alive(){return cc.isValid(this.root,true)&&this.root.activeInHierarchy}

    constructor(private parent:cc.Node,private directPractice=false){
        this.root.zIndex=100
        this.timer.schedule(this.tick,.2)
        this.loading(this.c.sync)
        this.send("profile")
    }

    private tick=()=>{
        const seconds=this.service.remaining
        if(this.updateClock)this.updateClock(seconds)
        if(this.field||this.drill||this.adjusting){
            this.field?.tick(seconds)
            const screen=this.parent.parent
            this.page.scale=Math.min(screen.width/1280,screen.height/720)/this.parent.scale
        }
        const queued=this.service.data?.queue
        if(this.service.data&&!this.room&&!queued||this.room?.phase==="done"&&!this.room.again||this.service.reading||this.service.writing)return
        if(Date.now()<this.pollAt)return
        this.pollAt=Date.now()+(this.room?850:queued?queued.pollMs:3500)
        this.send("profile")
    }

    private close=()=>{
        if(this.service.writing)return
        this.timer.unscheduleAllCallbacks()
        this.releaseStage()
        clear(this.root)
    }

    private releaseStage(){
        // Keep only our five fighters for a short retry. The service can
        // already hold a different room by the time the old page closes.
        if(this.party)keepPartyForRetry(this.party)
        this.party=undefined
        this.field?.destroy()
        this.field=undefined
        this.drill?.destroy()
        this.drill=undefined
    }

    private fresh(name:string){
        this.updateClock=undefined
        this.editing=false
        this.releaseStage()
        this.arenaId=undefined
        this.adjusting=undefined
        clear(this.page)
        return this.page=box(this.root,name,0,0,1,1)
    }
    private notice(message:string){
        clear(this.note)
        const n=this.note=plaque(this.root,0,173,760,77,"ink")
        n.zIndex=110
        text(n,message,0,0,705,27,paper,true)
        this.timer.scheduleOnce(()=>clear(n),2.5)
    }

    private loading(message:string,retry?:()=>void,label=this.c.retry){
        const p=this.fresh("duelLoading")
        text(p,message,0,48,820,36,ink,true)
        if(retry)key(p,"duelRetry",label,0,-54,215,retry,"red")
        if(!this.room||retry)key(p,"duelClose",this.c.back,0,-164,215,this.close,"plain")
        return p
    }

    private async send(op:Op,body:object={},afterCancel=false){
        if(this.service.writing)return
        const old=this.room,queue=this.service.data?.queue
        const wait=op==="order"||op==="profile"&&!this.drill&&!this.service.data?.archive?null:box(this.root,"duelSending",0,0,5000,4000)
        if(wait){
            wait.addComponent(cc.BlockInputEvents)
            const badge=plaque(wait,0,0,312,72)
            text(badge,this.c.send,0,0,264,28,paper)
        }
        let changed=false
        try{
            changed=await this.service.send(op,body)
        }catch(e){
            if(!this.alive)return
            if(!this.service.data){
                this.loading(this.c.offline,()=>this.send("profile"))
                return
            }
            const ref=this.service.data.drillRef
            if(op==="drill"&&e.status===422&&ref){
                this.loading(e.message,()=>this.send("drillReset",ref),uiCopy.DuelPractice.restart)
                return
            }
            this.notice(e.status>=400&&e.status<500?e.message:this.c.offline)
            // Reconcile a possibly committed write with the authoritative
            // profile. Never send a cancellation as a playing-phase leave.
            if(op!=="profile"&&(this.room||e.status===409||!e.status||e.status>=500))this.send("profile")
            return
        }finally{clear(wait)}
        if(!changed||!this.alive)return
        if(op==="drillOrder"||op==="leave"||old?.again&&old.id!==this.room?.id)refreshRoster().catch(()=>{})
        const enter=this.directPractice||afterCancel
        this.directPractice=false
        const data=this.service.data
        if(data.drill){
            this.practice(op==="drillOrder")
            return
        }
        if(data.queue){
            if(queue?.id!==data.queue.id){
                clear(this.note)
                this.home()
            }
            return
        }
        if(!this.room){
            if(!this.editing||op==="save")this.home()
            if(enter)this.send("drill")
            if(op==="save")this.notice(this.c.saved)
            if(old?.phase==="waiting"&&op==="profile")this.notice(this.c.expired)
        }else if(this.room.phase==="waiting")this.home()
        else if(this.room.again?.accepted.every(v=>v)){
            if(this.adjusting!==this.room.id){
                const page=this.fresh("duelBlind")
                this.adjusting=this.room.id
                this.updateClock=adjustDuel(page,()=>this.service.data,(cells,spirit)=>this.send("adjust",{id:this.room.id,cells,spirit}),this.leave)
                this.tick()
            }
        }else if(this.arenaId!==this.room.id)this.arena()
        else this.field?.update()
    }

    private leave=()=>{
        if(this.service.data.archive){
            this.send("profile")
            return
        }
        const r=this.room
        this.send("leave",{id:r.id,phase:r.phase})
    }

    private home=()=>{
        const p=this.fresh("duelLobby")
        warmView(arenaView)
        warmPaper(this.service.data.formation.team)
        this.updateClock=lobby(p,this.service.data,String(PlayerManager.uid),this.close,()=>{
            // A previous save confirmation otherwise covers the copy source tabs.
            clear(this.note)
            const editor=this.fresh("duelEditPage")
            this.editing=true
            formation(editor,this.service.data,draft=>this.send("save",draft),this.home)
        },()=>this.send("create"),code=>this.send("join",{code}),this.leave,{
            recruit:()=>{
                this.close()
                openRoster(this.parent,rosterProfile()?.signin===0?"tasks":"draw")
            },
            practice:()=>this.send("drill"),match:()=>this.send("match"),record:()=>this.send("record"),
            cancel:enter=>this.send("cancel",{id:this.service.data.queue.id},enter),now:()=>this.service.now
        })
        this.updateClock(this.service.remaining)
    }

    private practice=async(play:boolean)=>{
        const data=this.service.data
        if(play&&this.drill?.revealOrder(data.drill,data.rules))return
        const page=this.loading(this.c.film)
        const {units}=data.drill.battle
        try{
            await Promise.all([prepareView(arenaView),preparePaper(units.map(u=>Math.abs(u.id)),[],page)])
        }catch(_){
            if(this.alive&&this.page===page&&this.service.data===data)this.loading(this.c.filmError,()=>this.practice(play))
            return
        }
        if(!this.alive||this.page!==page||this.service.data!==data)return
        this.drill=new DuelPractice(this.fresh("duelDrill"),data.drill,data.rules,(op,body)=>this.send(op,body),play)
        this.party=units.filter(u=>owns(data.drill.side,u.id)).map(u=>Math.abs(u.id))
        this.tick()
    }

    private arena=async()=>{
        const page=this.loading(this.c.film)
        const id=this.arenaId=this.room.id
        const {units}=this.room.battle
        try{
            await Promise.all([prepareView(arenaView),preparePaper(units.map(u=>Math.abs(u.id)),[],page)])
        }catch(_){
            if(this.alive&&this.page===page&&this.arenaId===id)this.loading(this.c.filmError,this.arena)
            return
        }
        if(!this.alive||this.page!==page||this.room?.id!==id)return
        const p=this.fresh("duelArena")
        this.arenaId=id
        this.field=new DuelField(p,this.service,o=>{
            const r=this.room
            this.send("order",{id:r.id,round:r.battle.round,...o})
        },this.leave,undefined,()=>this.send("again",{id:this.room.id}))
        this.party=units.filter(u=>owns(this.room.side,u.id)).map(u=>Math.abs(u.id))
        this.tick()
    }
}
