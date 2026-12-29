import {prepareView} from "./BattleView"
import {box,button,plaque,surface,text,theme} from "./BrushUi"
import {glyph} from "./BrushGlyph"
import {portrait} from "./AtlasUi"
import {teamField} from "./MediumGuide"
import {clear,hasBeastSkills,showBeastSkills,key,veil,ink,teal,faded} from "./DuelPages"
import DuelField,{CampaignDuel} from "./DuelField"
import {keepPartyForRetry,preparePaper} from "./HuntPaper"
import {uiCopy,formatCopy as fmt,tables} from "./ModuTables"
import ShanhaiArt from "./ShanhaiArt"
import {refreshJade} from "./JadeService"
import {JadeRematchService,RematchOp} from "./JadeRematchService"

export function openJadeRematch(parent:cc.Node,onClose?:()=>void){
    if(!parent.activeInHierarchy||parent.getChildByName("jadeRematchPanel"))return
    new JadeRematch(veil(parent,"jadeRematchPanel",245),onClose)
}

// Share the stage, order picker, speed controls and read-only review. Only
// this controller knows about the rematch book and its separate rewards.
class JadeRematch implements CampaignDuel {
    readonly bodies:Record<number,cc.Node>={}
    readonly canvasWidth=1440
    get sceneIndex(){return this.room.stage}
    speed=1
    private readonly service=new JadeRematchService()
    private readonly c=uiCopy.JadeRematch
    private readonly story=uiCopy.Shanhai
    private field:DuelField
    private party:number[]
    private page:cc.Node
    private choosing=false
    private busy=false
    private get data(){return this.service.data}
    private get room(){return this.data.room}
    get encounter(){return this.data.stages[this.room.stage]}

    constructor(private root:cc.Node,private onClose?:()=>void){
        root.zIndex=120
        root.getComponent(cc.BlockInputEvents).schedule(this.tick,.2)
        this.send("profile")
    }

    private disposePage(){
        this.choosing=false
        if(this.field){
            keepPartyForRetry(this.party)
            this.field.destroy()
            this.field=undefined
        }
        clear(this.page)
    }
    private close=()=>{
        this.disposePage()
        this.root.getComponent(cc.BlockInputEvents).unschedule(this.tick)
        clear(this.root)
        this.onClose?.()
    }
    private record(index:number){
        const {best,rewardDust}=this.data
        return best[index]?fmt(this.c.best,best[index]):fmt(this.c.first,rewardDust)
    }

    private map(page:number){
        const {nextFormation:f,stages,best}=this.data,c=this.c
        this.disposePage()
        const p=this.page=plaque(this.root,0,0,1340,680,"paper")
        text(p,c.title,-477,278,260,44,ink,true,true)
        text(p,c.rules,28,278,748,28,teal,true)
        key(p,"rematchBack",c.back,513,278,206,this.close,"plain")
        if(!stages.length){
            glyph(p,"lock",0,77,88,teal)
            text(p,c.empty,0,-36,1060,32,ink,true)
            key(p,"rematchRefresh",this.story.refresh,0,-195,260,()=>this.send("profile"))
            return
        }
        surface(p,0,185,1218,87,theme.tint)
        f.team.forEach((id,i)=>portrait(p,id,-548+i*75,185,64))
        text(p,fmt(c.party,teamField(f.team)?.name||uiCopy.Medium.free),-16,185,359,26,ink,true)
        text(p,c.lock,375,185,447,24,faded)
        const start=page*6,count=Math.ceil(stages.length/6),visible=stages.slice(start,start+6)
        // Newly unlocked stages get a full-height card until the map fills
        // its second row. Keep the title and reward away from wide beasts.
        const tall=visible.length<=3,h=tall?321:157
        visible.forEach((s,j)=>{
            const i=start+j,foe=-s.foes[0]-1
            const x=tall?(j-(visible.length-1)/2)*414:(j%3-1)*414
            const tile=button(p,"rematchStage"+i,x,tall?-45:j<3?41:-131,396,h,()=>this.preview(i))
            surface(tile,0,0,396,h,theme.panel,14,i===this.data.stage?teal:theme.line)
            this.portrait(tile,foe,tall?0:-111,tall?78:0,tall?130:113)
            const labelX=tall?0:69
            text(tile,fmt(this.story.vs,fmt(this.story.level,i+1),s.mechanic),labelX,tall?-13:46,234,23,faded)
            text(tile,s.name,labelX,tall?-62:3,219,tall?40:34,ink,true)
            text(tile,this.record(i),labelX,tall?-119:-44,227,tall?27:25,best[i]?teal:theme.coral,true)
        })
        text(p,fmt(this.story.progress,best.filter(Boolean).length,stages.length),-468,-270,250,26,teal,true)
        if(count>1)text(p,fmt(c.page,page+1,count),0,-270,240,26,ink,true)
        for(const d of [-1,1]){
            const next=page+d
            if(next<0||next>=count)continue
            const turn=button(p,d<0?"rematchPrev":"rematchNext",d*188,-270,120,84,()=>this.map(next))
            glyph(turn,d<0?"back":"arrow",0,0,42,teal)
        }
        key(p,"rematchRefresh",this.story.refresh,468,-270,233,()=>this.send("profile"),"ink")
    }

    private preview(index:number){
        const s=this.data.stages[index],p=veil(this.page,"rematchPreview")
        plaque(p,0,0,1050,505,"paper")
        text(p,fmt(this.story.vs,s.name,s.mechanic),0,178,900,40,ink,true)
        text(p,s.hint,0,102,930,28,teal,true)
        text(p,s.tip,0,43,930,26,faded)
        const scale=this.data.difficulty?.[index]
        if(scale)text(p,fmt(this.c.difficulty,scale.hpPct,scale.damagePct),0,-11,920,26,ink,true)
        text(p,this.record(index),0,scale?-66:-41,700,31,theme.coral,true)
        const skills=hasBeastSkills(s),dx=skills?317:177
        key(p,"rematchCancel",uiCopy.Duel.back,-dx,-151,269,()=>clear(p))
        if(skills)key(p,"rematchBeastSkills",this.story.beastSkills,0,-151,269,()=>
            showBeastSkills(p,s,this.data.beasts),"ink")
        key(p,"rematchStart",this.c.start,dx,-151,289,()=>this.send("start",{stage:index}),"red",88)
    }

    private async send(op:RematchOp,body:object={}){
        if(this.busy||!cc.isValid(this.root,true))return
        this.busy=true
        this.choosing=false
        const previous=this.data?.room,mask=veil(this.root,"rematchSending",154)
        mask.zIndex=150
        if(op==="order")mask.opacity=0
        const badge=plaque(mask,0,0,511,91,"ink")
        const loading=text(badge,this.c.sync,0,0,460,30,theme.white,true)
        try{
            await this.service.send(op,body)
            if(!cc.isValid(this.root,true))return
            // Rewards are already committed. Replace the account mirror,
            // including on reconnect, without ever adding the dust locally.
            if(this.data.dust)await refreshJade()
            if(!cc.isValid(this.root,true))return
            if(!this.room)this.map(Math.floor(this.data.stage/6))
            else if(this.field&&previous?.id===this.room.id)this.field.update()
            else{
                this.disposePage()
                loading.string=this.story.loading
                const p=this.page=surface(this.root,0,0,5000,4000,theme.paper,0)
                this.party=this.data.formation.team
                const enemies=this.room.battle.units.filter(u=>u.id<0)
                await Promise.all(enemies.map(u=>{
                    const n=this.bodies[u.id]=box(p,"body"+u.id,0,-1800,1,1)
                    return ShanhaiArt.draw(n,u.id,tables.stage[0].heroHeight*1.22,false,true)
                }))
                if(!cc.isValid(p,true))return
                await Promise.all([prepareView(this.sceneIndex),preparePaper(this.party,[],p)])
                if(!cc.isValid(p,true))return
                this.field=new DuelField(p,this.service,o=>{
                    if(this.choosing)this.send("order",{id:this.room.id,round:this.room.battle.round,...o})
                },this.leave,this)
            }
            clear(mask)
        }catch(e){
            if(!cc.isValid(mask,true))return
            const loadingParty=loading.string===this.story.loading
            mask.opacity=255
            clear(badge)
            mask.name="rematchInterrupted"
            plaque(mask,0,0,891,278,"paper")
            const message=e.status===409?this.c.changed:e.status===400?e.message:
                loadingParty?this.story.failed:this.c.offline
            text(mask,message,0,61,810,29,ink,true)
            key(mask,"rematchClose",this.c.back,-166,-53,244,this.close,"ink")
            key(mask,"rematchReconnect",this.story.refresh,166,-53,258,()=>{
                clear(mask)
                this.send("profile")
            },"red")
        }finally{this.busy=false}
    }

    beginTurn(){this.choosing=true}
    private tick=()=>{
        if(!this.choosing||this.busy)return
        const seconds=this.service.remaining
        this.field.tick(seconds)
        if(!seconds)this.send("profile")
    }
    private leave=()=>this.send("leave",{id:this.room.id})
    portrait(p:cc.Node,id:number,x:number,y:number,size:number){
        const n=box(p,"beastPortrait"+id,x,y-size*.46,1,1)
        const h=id===-5||id===-6?size*.68:size*.94
        ShanhaiArt.draw(n,id,h,true).catch(()=>{if(cc.isValid(n,true))n.active=false})
        return n
    }

    results(p:cc.Node,review:()=>void){
        const {dust,room}=this.data,b=room.battle,c=this.c
        let hits=0,damage=0
        for(const round of b.rounds)for(const e of round.events){
            if(e.hero<0)continue
            for(const h of e.hits)if(h.kind==="jade"){hits++;damage+=h.damage}
        }
        const reward=dust?fmt(c.won,dust):b.winner===0?c.done:c.lost
        const summary=[c.title,reward]
        if(hits)summary.push(fmt(c.chase,hits,damage))
        text(p,summary.join("　·　"),0,145,987,26,teal,true).node.name="rematchReward"
        if(b.rounds.length)key(p,"duelReview",uiCopy.Duel.history,-309,-222,242,review)
        key(p,"rematchSelect",c.map,0,-222,242,this.leave,"ink")
        key(p,"rematchAgain",this.story.retry,309,-222,242,()=>this.send("start",{stage:room.stage}),"red",88)
    }
}
