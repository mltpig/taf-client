import {box,button,plaque,surface,text,theme} from "./BrushUi"
import {lineup,secondary,startButton} from "../main/HomeUi"
import {glyph} from "./BrushGlyph"
import {uiCopy,formatCopy as fmt} from "./ModuTables"
import {ownsHero,refreshRoster} from "./RosterService"
import {currentStory,StoryOp} from "./ShanhaiService"
import {clear,guide,hasBeastSkills,showBeastSkills,veil,key} from "./DuelPages"
import {teamField} from "./MediumGuide"
import {arrange} from "./ShanhaiFormation"
import ShanhaiArt from "./ShanhaiArt"
import ShanhaiBattle from "./ShanhaiBattle"
import {warmView} from "./BattleView"
import {openNotebook} from "./StoryNotebook"

const {ink,muted,jade:teal,gold,white:paper}=theme

export default class ShanhaiCampaign {
    private c=uiCopy.Shanhai
    private readonly service=currentStory()
    private get data(){return this.service.data}
    private arena:ShanhaiBattle
    private deployText:cc.Label
    private skip:cc.Node
    private skills:cc.Node
    private page:cc.Node
    private dock:cc.Node
    private bar:cc.Node
    private title:cc.Label
    private number:cc.Label
    private lord:cc.Label
    private progress:cc.Label
    private mechanic:cc.Label
    private portrait:cc.Node
    private boss=-1

    constructor(private root:cc.Node,home:cc.Node,figure:cc.Node,private face:(id:number)=>void){
        const c=this.c,p=this.page=box(home,"storyRoute",0,0,552,720)
        this.dock=box(figure,"storyDock",0,0,1,1)
        if(!this.service){
            text(p,c.offline,0,0,552,31,ink,true)
            return
        }
        const details=()=>guide(this.root,this.data.rules,this.data.stages[this.shownStage],this.data.beasts)
        const milestone=button(p,"storyProgress",-163,278,226,76,()=>this.map())
        this.progress=text(milestone,"",0,0,226,25,muted,false,true)
        this.skip=button(p,"storySkip",34,278,148,68,()=>this.send("skip"))
        text(this.skip,uiCopy.StoryGuide.skip,0,0,144,24,teal,true)
        this.skills=button(p,"storyBeastSkills",44,278,181,76,()=>
            showBeastSkills(this.root,this.data.stages[this.shownStage],this.data.beasts))
        glyph(this.skills,"fox",-59,0,32,gold,theme.paper)
        text(this.skills,c.beastSkills,17,0,117,25,gold,true)
        this.number=text(p,"",0,176,552,27,teal,true,true)
        this.title=text(p,"",0,104,552,68,gold,true,true)
        const inspect=button(p,"storyMechanic",0,2,552,112,details)
        this.lord=text(inspect,"",0,31,552,29,ink,true,true)
        glyph(inspect,"info",253,31,29,teal)
        this.mechanic=text(inspect,"",0,-22,552,25,muted,false,true)
        this.mechanic.node.height=65
        this.bar=button(p,"storyTeam",0,-121,552,118,()=>this.edit())
        const choose=button(p,"storyStages",-182,-259,188,88,()=>this.map())
        secondary(choose,c.map,"map")
        this.deployText=startButton(p,"storyDeploy",c.deploy,()=>this.fight())
        this.deployText.node.width=260
        this.deployText.node.parent.getChildByName("glyph-swords").x=-130
        button(this.dock,"inspectBoss",0,0,404,388,details)
    }

    private warmTimer: ReturnType<typeof setTimeout>
    show(on:boolean){
        this.page.active=this.dock.active=on
        clearTimeout(this.warmTimer)
        if(on&&this.service)this.refresh()
    }

    private warm(stage:number){
        ShanhaiArt.warm(this.data.formation.team,this.data.stages[stage].foes)
        warmView(stage)
    }

    private get shownStage(){return this.data.room?.stage??this.data.stage}
    get playing(){return this.service?.data.room?.phase==="playing"}
    restore(){if(this.playing&&!this.arena)this.send("profile")}

    private refresh(){
        const stage=this.shownStage
        const {formation:{team},best,rules,stages,beasts,room}=this.data,s=stages[stage],id=s.foes[0]
        const c=uiCopy.StoryGuide,goal=this.data.goal?.copy
        const guard=team.find((hero,i)=>rules.numbers[this.data.formation.cells[i]]===rules.guardSeat&&
            rules.heroes.find(u=>u.id===hero)?.guard)
        const name=rules.heroes.find(u=>u.id===guard)?.name
        const subject=goal==="defend"?name:room?room.battle.round:goal==="lord"||goal==="restrain"?beasts[id]:s.name
        this.deployText.string=goal==="defend"&&!name?c.noGuard:c[goal]?fmt(c[goal],subject):room?this.c.rejoin:this.c.deploy
        this.skip.active=!!this.data.canSkip
        this.skills.active=!this.skip.active&&hasBeastSkills(s)
        const guests=team.filter(id=>!ownsHero(id))
        this.number.string=fmt(room&&!room.equipped?c.fixed:c.growth,stage+1)+
            (guests.length?"  ·  "+fmt(uiCopy.RosterCombat.borrowed,guests.length):"")
        this.title.string=s.name
        this.lord.string=fmt(this.c.lord,beasts[id],s.mechanic)
        // Fit short rules on one line so the final word never sits on its own.
        this.mechanic.enableWrapText=s.hint.length>25
        this.mechanic.string=s.hint
        this.progress.string=fmt(this.c.progress,best.length,stages.length)
        if(id!==this.boss){
            this.portrait?.destroy()
            this.boss=id
            const p=this.portrait=box(this.dock,"storyBoss",id===0?-22:0,-145,1,1)
            ShanhaiArt.draw(p,-id-1,id===4||id===5?268:334).catch(()=>{
                if(this.portrait===p)this.boss=-1
            })
        }
        lineup(this.bar,team,this.c.team,teamField(team)?.name||uiCopy.Medium.free)
        this.face(team[0])
        // Also follow map selections and formation edits. Leave the network
        // to the foreground mode if a roster update arrives under an overlay.
        clearTimeout(this.warmTimer)
        this.warmTimer=setTimeout(()=>{
            if(!cc.isValid(this.page,true)||!this.page.activeInHierarchy||this.arena||this.service.writing||
                this.root.getChildByName("duel")||this.root.getChildByName("jadeJourneyPanel"))return
            this.warm(this.shownStage)
        },500)
    }

    private edit(launch=false){
        if(this.data.room)return this.fight()
        const {rules,formation,danger,goal}=this.data
        arrange(this.root,rules,formation,draft=>this.send("save",draft,false,launch?()=>this.start():undefined),
            danger,goal?.copy==="defend",launch)
    }

    private map(){
        if(this.data.room)return this.fight()
        if(this.root.getChildByName("storyMap"))return
        const {stage,best,stages,beasts}=this.data,c=this.c
        const mask=veil(this.root,"storyMap",208)
        mask.zIndex=100
        const p=plaque(mask,0,0,1340,676,"paper")
        const close=()=>clear(mask)
        text(p,c.heading,-469,279,307,40,ink,true,true)
        const hint=text(p,"",-51,279,501,26,teal)
        hint.enableWrapText=true
        hint.node.height=94
        key(p,"storyNotebook",uiCopy.StoryPractice.book,373,279,306,()=>openNotebook(mask,stages))
        glyph(button(p,"storyMapClose",591,279,96,84,close),"close",0,0,40,ink)
        const perPage=6,count=Math.ceil(stages.length/perPage)
        // Reserve a full touch target for each arrow outside the page keys.
        const pitch=Math.min(118,972/count),arrow=count*pitch/2+78
        let list:cc.Node
        const draw=(page:number)=>{
            clear(list)
            list=box(p,"storyList",0,0,1,1)
            hint.string=fmt(c.progress,best.length,stages.length)
            const start=page*perPage,visible=stages.slice(start,start+perPage)
            const tall=visible.length<=3,h=tall?408:199
            visible.forEach((s,j)=>{
                const i=start+j,id=s.foes[0],locked=i>best.length
                const x=(tall?j-(visible.length-1)/2:j%3-1)*424
                const tile=button(list,"storyStage"+i,x,tall?19:j<3?124:-85,412,h,()=>{
                    if(locked){hint.string=fmt(c.sealed,i,s.mechanic,s.hint);return}
                    close()
                    this.send("select",{stage:i})
                })
                surface(tile,0,0,400,h-15,i===stage?theme.tint:theme.panel,14,i===stage?teal:theme.line)
                const color=locked?muted:ink,mark=locked?muted:teal
                const image=box(tile,"beast",tall?0:-105,tall?-40:-60,1,1)
                ShanhaiArt.draw(image,-id-1,tall?172:id===4||id===5?100:124,true).catch(()=>{if(cc.isValid(image,true))image.active=false})
                if(locked)image.opacity=150
                const levelY=tall?161:61,labelX=tall?0:76
                glyph(tile,locked?"lock":best[i]?"check":"flag",tall?-61:5,levelY,24,mark)
                text(tile,fmt(c.level,i+1),tall?17:83,levelY,124,24,mark,true)
                text(tile,s.name,labelX,tall?-73:21,213,tall?38:32,color,true)
                text(tile,fmt(c.vs,beasts[id],s.mechanic),labelX,tall?-119:-21,215,23,color,true)
                text(tile,best[i]?fmt(c.best,best[i]):locked?c.locked:c.open,labelX,tall?-160:-60,220,23,mark)
            })
            for(let i=0;i<count;i++){
                const n=button(list,"storyPage"+i,(i-(count-1)/2)*pitch,-258,pitch-8,86,()=>draw(i))
                if(i===page)plaque(n,0,0,91,67,"jade")
                text(n,String(i+1),0,0,80,32,i===page?paper:ink,true)
            }
            for(const d of [-1,1]){
                const next=page+d
                const n=button(list,d<0?"storyPageBack":"storyPageNext",d*arrow,-258,126,91,()=>{
                    if(next>=0&&next<count)draw(next)
                })
                glyph(n,d<0?"back":"arrow",0,0,48,teal)
                if(next<0||next>=count){n.opacity=66;n.getComponent(cc.Button).interactable=false}
            }
        }
        draw(Math.floor(stage/perPage))
    }

    private fight(){
        if(this.arena)return
        if(this.data.room)this.send("profile")
        else if(this.data.danger)this.edit(true)
        else this.start()
    }
    private start(){this.send("start",{stage:this.data.stage})}

    // One controller owns all transitions, including a restored match, a
    // changed account revision and a response lost after the SQL commit.
    private send=async(op:StoryOp,body:object={},edit=false,onHome?:()=>void)=>{
        if(this.service.writing||!cc.isValid(this.root,true))return
        if(op==="start"&&this.data.arrangeNext&&(body as {stage:number}).stage===this.data.stage){
            return this.send("leave",{id:this.data.room.id},false,()=>this.edit(true))
        }
        const wait=veil(this.root,"storySending",70)
        wait.zIndex=150
        if(op==="order")wait.opacity=0
        const badge=plaque(wait,0,0,420,80,"ink")
        text(badge,this.c.sync,0,0,377,28,paper,true)
        const previous=this.data.room
        if(op==="start"||op==="profile"&&previous){
            clearTimeout(this.warmTimer)
            this.warm((body as {stage?:number}).stage??this.shownStage)
        }
        try{
            await this.service.send(op,body)
        }catch(e){
            if(!cc.isValid(this.root,true))return
            wait.opacity=255
            clear(badge)
            wait.name="storyInterrupted"
            plaque(wait,0,0,812,255,"paper")
            const message=e.status===409?this.c.changed:e.status===400?e.message:this.c.reconnect
            text(wait,message,0,50,755,30,ink,true)
            key(wait,"storyReconnect",this.c.refresh,0,-48,276,()=>{
                clear(wait)
                this.send("profile")
            },"red")
            return
        }
        if(!cc.isValid(this.root,true))return
        clear(wait)
        const room=this.data.room
        if(previous?.phase==="playing"&&room?.phase==="done"&&room.battle.winner===0)refreshRoster().catch(()=>{})
        if(room&&this.arena&&room.id===previous?.id){
            this.arena.update()
            return
        }
        this.arena?.close()
        this.arena=undefined
        if(room)this.arena=new ShanhaiBattle(this.root,this.service,this.send)
        else{
            this.refresh()
            if(edit)this.edit()
            else onHome?.()
        }
    }
}
