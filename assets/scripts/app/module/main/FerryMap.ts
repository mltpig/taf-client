import {bossForRegion,tables,uiCopy,formatCopy} from "../pve/ModuTables"
import {availableTeam} from "../../model/SmithRoster"
import GameUtils from "../../other/GameUtils"
import {books,BrushPlan,loadout,preferred,WAVES,best,pacts} from "../pve/BrushTypes"
import {openEvolution,openHunt} from "../pve/BrushEvolution"
import {loadFormation,openHuntRules} from "../pve/HuntFormation"
import {ledger,onlineJade} from "../pve/InkEvolution"
import {openRoster} from "../pve/RosterPanel"
import RosterDraw from "../pve/RosterDraw"
import {deployable,teamField} from "../pve/MediumGuide"
import {ownedCount,ownsHero,rosterProfile,rosterRules,subscribeRoster} from "../pve/RosterService"
import {huntRules,pendingBattle} from "../pve/JadeService"
import {openDuel} from "../pve/DuelRoom"
import ShanhaiArt from "../pve/ShanhaiArt"
import ShanhaiCampaign from "../pve/ShanhaiCampaign"
import {currentStory} from "../pve/ShanhaiService"
import {openNotebook} from "../pve/StoryNotebook"
import {bodyFont,box,button,surface,text,theme} from "../pve/BrushUi"
import {glyph} from "../pve/BrushGlyph"
import {chooseTeam,help,portrait,takeSelection,tone,towerPortrait} from "../pve/AtlasUi"
import {deep,FerryIcons,ferryBoat,fitScenery,lineup,pale,secondary,splitScreen,spotlight,startButton} from "./HomeUi"

const {ink,muted,jade,white,gold,line}=theme
type Mode="story"|"hunt"|"tower"

export default class FerryMap {
    private root:cc.Node
    private unsubscribe:()=>void
    private icons=new FerryIcons()
    dispose(){this.unsubscribe?.();this.icons.dispose()}
    private teamBar:cc.Node
    private face:cc.Node
    private pins:{active:cc.Node,label:cc.Label}[]=[]
    private tag:cc.Label
    private place:cc.Label
    private draft=takeSelection()
    private selected=this.draft?.chapter||preferred()
    private saved=this.draft||loadout()
    private team=this.saved?availableTeam(this.saved.team):tables.progression.starters.slice()
    private pact=this.saved?.pact||"none"

    constructor(private screen:cc.Node,private node:(key:string)=>cc.Node,private enter:(plan:BrushPlan)=>void,
                manuals:()=>void,settings:()=>void){
        const root=this.root=box(screen,"FerryMap",0,0,1440,720)
        root.setSiblingIndex(node("moreMenu").getSiblingIndex())
        node("gameBg").active=false
        splitScreen(root)
        const c=uiCopy.FerryMap,online=onlineJade()
        this.profile(settings)
        const {switchDock,refresh}=this.shortcuts(online)
        const modeRail=box(root,"modes",-566,0,238,400)
        const home=box(root,"destination",396,0,552,720)
        surface(home,0,230,550,2,line,0)
        surface(home,0,230,10,10,gold,0).angle=45
        const figure=box(root,"figure",-180,-47,442,440)
        const rock=spotlight(figure,0,0)
        const story=new ShanhaiCampaign(root,home,figure,id=>this.refreshFace(id))
        const tower=box(home,"towerRoute",0,0,552,720)
        const boat=ferryBoat(figure,0,14)
        this.tower(tower,manuals)
        const turn=box(home,"turnRoute",0,0,552,720)
        const huntArt=box(figure,"huntBoss",0,-145,1,1)
        const hunt=(formation=false)=>openHunt(root,this.plan(),this.enter,formation)
        const refreshHunt=online?this.abyss(turn,huntArt,hunt):null
        if(online)this.unsubscribe=subscribeRoster(()=>{
            if(!cc.isValid(root,true))return
            refresh()
            if(turn.active)refreshHunt()
            else if(!tower.active)story.show(true)
        })
        const how=button(home,"atlasHelp",211,278,138,76,()=>help(root,tower.active))
        glyph(how,"info",-37,0,28,jade)
        text(how,uiCopy.LoginScene.instructions,17,0,76,26,jade,true)
        const choice:{mode:Mode,selected:cc.Node,label:cc.Label}[]=[]
        const show=(mode:Mode)=>{
            for(const item of choice){
                const on=item.selected.active=item.mode===mode
                item.label.node.color=tone(on?gold:ink)
                item.label.enableBold=on
            }
            tower.active=boat.active=mode==="tower"
            rock.active=!tower.active
            switchDock(tower.active)
            turn.active=huntArt.active=mode==="hunt"
            how.active=!turn.active
            story.show(mode==="story")
            if(tower.active)this.refreshFace(this.team[0],towerPortrait)
            if(turn.active)refreshHunt()
        }
        const option=(name:string,i:number,title:string,icon:string,tap:()=>void,locked=false,mode?:Mode)=>{
            const n=button(modeRail,name,0,150-i*100,236,84,tap)
            surface(n,0,0,236,82,deep,12,line,223)
            const selected=surface(n,0,0,236,82,"#713024",12,gold)
            surface(selected,116,0,14,14,gold,0).angle=45
            selected.active=false
            this.icons.add(n,icon,-78,0,57)
            const label=text(n,title,23,0,138,30,ink)
            if(locked){
                n.opacity=201
                glyph(n,"lock",98,1,20,pale,deep)
            }
            if(mode)choice.push({mode,selected,label})
        }
        option("storyMenu",0,uiCopy.Shanhai.tab,"swords",()=>online?show("story"):GameUtils.messageHint(uiCopy.Shanhai.offline),!online,"story")
        option(online?"turnHome":"huntMenu",1,uiCopy.Hunt.title,"fox",()=>online?show("hunt"):hunt(),!online,"hunt")
        option("towerMenu",online?3:2,uiCopy.Roster.tower,"pagoda",()=>show("tower"),false,"tower")
        if(online){
            option("duelMenu",2,c.duel,"flag",()=>openDuel(root))
        }
        else modeRail.y=-50
        show(!online?"tower":story.playing?"story":pendingBattle()?"hunt":this.draft?"tower":"story")
        this.icons.load()
        this.resize()
        if(online&&story.playing)story.restore()
    }

    // Retain the listeners and live values from main.fire when repositioning.
    private move(id:string,p:cc.Node,x:number,y:number,w:number,h:number){
        const n=this.node(id)
        n.parent=p
        n.setPosition(x,y)
        n.setContentSize(w,h)
        return n
    }
    private control(id:string,p:cc.Node,x:number,y:number,w:number,h:number){
        const n=this.move(id,p,x,y,w,h)
        n.children.forEach(child=>{if(child.name!=="awardRed")child.active=false})
        const sprite=n.getComponent(cc.Sprite)
        if(sprite)sprite.enabled=false
        return n
    }

    private profile(settings:()=>void){
        const header=box(this.root,"mapHeader",-324,291,740,98)
        surface(header,-210,0,312,94,deep,12,line,223)
        const label=(id:string,x:number,y:number,width:number,size:number,color:string,parent=header)=>{
            const n=this.move(id,parent,x,y,width,size+12)
            n.color=tone(color)
            const l=n.getComponent(cc.Label)
            bodyFont(l)
            l.fontSize=size
            l.lineHeight=size+6
            l.horizontalAlign=cc.Label.HorizontalAlign.LEFT
            l.verticalAlign=cc.Label.VerticalAlign.CENTER
            l.overflow=cc.Label.Overflow.SHRINK
            l.enableWrapText=false
        }
        this.face=box(header,"face",-318,0,78,78)
        label("playerName",-180,19,169,27,white)
        label("countLabel",-172,-18,185,21,pale)
        glyph(button(header,"profileSettings",-210,0,312,94,settings),"tune",125,18,28,gold)
        this.node("coin").active=this.node("soulIcon").active=this.node("talkIcon").active=false
        const funds=box(header,"towerFunds",269,0,244,94)
        surface(funds,0,0,244,94,deep,12,line,223)
        glyph(funds,"coin",-97,20,28,gold)
        label("goldTitle",-28,20,94,21,pale,funds)
        label("coinLabel",66,20,88,24,white,funds)
        glyph(funds,"fire",-97,-20,28,theme.coral)
        label("soulTitle",-28,-20,94,21,pale,funds)
        label("soulLabel",66,-20,88,24,white,funds)
    }

    private shortcuts(online:boolean){
        const c=uiCopy.FerryMap
        const dock=box(this.root,"partyDock",-324,-292,750,98)
        surface(dock,0,0,736,106,deep,12,line,231)
        const old=box(dock,"towerTools",-68,0,604,98)
        const turns=box(dock,"turnTools",-68,0,604,98)
        const row=(n:cc.Node,icon:string,title:string,locked=false)=>{
            const symbol=this.icons.add(n,icon,0,17,54)
            if(locked)symbol.opacity=143
            text(n,title,0,-27,n.width-8,24,locked?pale:ink,true)
            if(locked)glyph(n,"lock",38,18,18,pale,deep)
        }
        const r=uiCopy.Roster
        const more=this.control("moreBtn",dock,299,0,131,92)
        row(more,"more",c.more)
        const legacy=[
            ["bookBtn","folio",c.book],["adBtn","lantern",c.market],["exchangeBtn","swap",r.exchange],
            ["awardBtn","tasks",c.tasks],["rankBtn","trophy",r.rank]
        ]
        legacy.forEach(([key,icon,title],i)=>{
            row(this.control(key,old,(i-2)*119,0,117,92),icon,title,!online&&i>=3)
        })
        const dot=this.node("awardRed")
        dot.getComponent(cc.Sprite).enabled=false
        surface(dot,0,0,14,14,"#FF795C",7)
        dot.setPosition(24,32)
        dot.setContentSize(15,15)
        dot.setSiblingIndex(-1)
        const unread=this.node("moreRed")
        unread.getComponent(cc.Sprite).enabled=false
        surface(unread,0,0,14,14,"#FF795C",7)
        unread.setPosition(24,32)
        unread.active=false
        const message=this.move("chatPanel",this.node("morePaper"),-185,20,350,112)
        message.getComponent(cc.Sprite).enabled=false
        message.children[0].setContentSize(350,112)
        message.children[0].on("click",()=>this.node("moreMenu").active=false)
        message.children[0].getChildByName("unread").setPosition(120,0)
        surface(message,0,0,350,112,theme.panel,14,line).setSiblingIndex(0)
        glyph(message,"chat",-118,0,38,jade)
        text(message,uiCopy.WorldChat.chat,29,0,210,28,ink,true,true)
        const book=button(this.node("morePaper"),"homeNotebook",185,20,350,112,()=>{
            const stages=currentStory()?.data.stages
            if(!stages)return GameUtils.messageHint(uiCopy.Shanhai.offline)
            this.node("moreMenu").active=false
            openNotebook(this.root,stages)
        })
        surface(book,0,0,350,112,theme.panel,14,line)
        glyph(book,"folio",-118,0,38,jade)
        text(book,r.notebook,29,0,210,28,ink,true,true)
        if(!online)book.opacity=142
        const header=this.root.getChildByName("mapHeader")
        const stats=box(header,"turnProfile",0,0,740,98)
        const count=text(stats,"",-175,-18,190,22,pale,false,true)
        const tickets=button(stats,"rosterTickets",271,0,232,77,()=>openRoster(this.root,"draw"))
        surface(tickets,0,0,232,75,deep,12,line,223)
        this.icons.add(tickets,"ticket",-75,0,52)
        const currency=text(tickets,"",30,0,151,26,gold,true)
        const welcome=text(tickets,uiCopy.RosterCombat.welcome,30,-16,151,19,jade,true)
        welcome.node.name="startingGift"
        const actions=[
            ()=>openRoster(this.root,"heroes"),()=>openRoster(this.root,"draw"),
            ()=>openEvolution(this.root,this.jadeTeam()),()=>openRoster(this.root,"tasks")
        ]
        const entries=[["rosterHeroes","team",r.heroes],["rosterDraw","ticket",r.draw],
            ["rosterJade","jade",r.jade],["rosterTasks","tasks",r.tasks]]
        const buttons=entries.map(([key,icon,title],i)=>{
            const n=button(turns,key,(i-1.5)*149,0,147,92,actions[i])
            row(n,icon,title)
            return n
        })
        const sign=surface(buttons[3],24,32,14,14,"#FF795C",7)
        const choice=surface(buttons[1],24,32,14,14,"#FF795C",7)
        const refresh=()=>{
            const p=rosterProfile()
            count.string=formatCopy(r.collected,ownedCount(),rosterRules()?.pool.length||0)
            currency.string=formatCopy(r.tickets,p?.tickets||0)
            welcome.node.active=p?.draws===0&&rosterRules().initialTickets>0
            currency.node.y=welcome.node.active?13:0
            sign.active=p?.signin===0
            choice.active=!!(p?.choices||p?.wishes||p?.tickets)
        }
        if(online)refresh()
        const switchDock=(tower:boolean)=>{
            turns.active=stats.active=!tower
            old.active=tower
            this.node("countLabel").active=tower
            header.getChildByName("towerFunds").active=tower
        }
        return {switchDock,refresh}
    }

    private jadeTeam(){
        const active=(pendingBattle()||loadFormation()).team.filter(ownsHero)
        const size=huntRules().team.length
        if(active.length===size)return active
        return deployable(rosterRules()?.pool.filter(ownsHero)||[]).slice(0,size)
    }

    private tower(panel:cc.Node,manuals:()=>void){
        const c=uiCopy.FerryMap
        const index=this.control("mapBtn",panel,-210,278,146,76)
        glyph(index,"map",-42,0,32,jade)
        text(index,c.story,12,0,86,27,jade,true)
        const detail=this.control("chapterBtn",panel,0,179,552,110)
        this.place=text(detail,"",0,0,552,63,gold,true,true)
        glyph(detail,"info",246,0,34,jade)
        this.tag=text(panel,"",0,103,552,26,muted,false,true)
        books.forEach((_,i)=>{
            const id=i+1,record=best(id)
            const pin=button(panel,"ferryPin"+id,(i-(books.length-1)/2)*62,38,62,74,()=>this.choose(id))
            surface(pin,0,0,54,60,theme.panel,8)
            const active=surface(pin,0,0,54,60,theme.strong,8)
            active.name="moonSeal"
            const label=text(pin,String(id),0,0,48,28,ink,true)
            if(record.ticket||record.wins>0)glyph(pin,"check",18,23,19,"#CA8C29")
            this.pins.push({active,label})
        })
        const trial=this.control("worldBtn",panel,-192,-40,161,64)
        const fixed=this.control("brushBtn",panel,0,-40,199,64)
        const manual=button(panel,"towerManuals",192,-40,161,64,manuals)
        secondary(trial,c.trial,"flag")
        secondary(fixed,c.fixed,"pagoda")
        secondary(manual,uiCopy.RuneSelectLayer.showSelectRune,"fan")
        this.teamBar=button(panel,"ferryTeam",0,-143,552,118,()=>chooseTeam(this.root,this.team,ids=>{
            this.team=ids
            this.refreshTeam()
        },false,RosterDraw.towerViewer))
        const go=button(panel,"ferryDeploy",0,-259,552,88,()=>this.enter(this.plan()))
        surface(go,0,0,552,88,theme.red)
        glyph(go,"play",-65,0,32,white)
        text(go,c.prepare,23,0,160,32,white,true)
        this.refreshTeam()
        this.choose(this.selected)
    }

    private abyss(panel:cc.Node,art:cc.Node,hunt:(formation?:boolean)=>void){
        const c=uiCopy.FerryMap
        const status=text(panel,"",-78,278,396,25,muted,false,true)
        const rules=button(panel,"huntRulesMenu",202,278,166,76,()=>openHuntRules(this.root))
        glyph(rules,"info",-58,0,27,jade)
        text(rules,uiCopy.Hunt.rules,20,0,120,25,jade,true)
        text(panel,uiCopy.Hunt.title,0,150,552,68,gold,true,true)
        const hint=text(panel,"",0,64,552,27,muted,false,true)
        text(panel,c.party,0,-30,552,26,jade,true,true)
        const party=button(panel,"turnTeam",0,-121,552,118,()=>hunt(true))
        const jadeButton=button(panel,"inkMenuBtn",-182,-259,188,88,()=>openEvolution(this.root,this.jadeTeam()))
        secondary(jadeButton,c.evolve,"jade")
        const action=startButton(panel,"huntMenu","",()=>hunt())
        let shown=-1
        const refresh=()=>{
            const current=pendingBattle(),abyss=tables.abyss,best=ledger().best
            const count=abyss.regions.filter((_,i)=>best[i]>0).length
            hint.string=current?uiCopy.Hunt.rejoin:c.huntHint
            status.string=current?formatCopy(c.progress,abyss.regions[current.region].name,
                bossForRegion(current.region).name,abyss.tiers[current.tier].name):formatCopy(c.bosses,count,abyss.regions.length)
            action.string=current?c.resume:c.hunt
            const team=current?.team||this.jadeTeam()
            if(team.length<huntRules().team.length)hint.string=formatCopy(uiCopy.Roster.signHint,rosterRules().firstStage)
            lineup(party,team,uiCopy.Formation.open,teamField(team)?.name||"",!!current)
            if(team.length)this.refreshFace(team[0])
            const id=bossForRegion(current?.region||0).id
            if(shown!==id){
                shown=id
                art.destroyAllChildren()
                ShanhaiArt.raidPreview(art,id).catch(()=>{shown=-1})
            }
        }
        this.root.on(cc.Node.EventType.CHILD_REMOVED,(n:cc.Node)=>{
            if((n.name==="hunt"||n.name==="rosterPanel")&&panel.activeInHierarchy)refresh()
        })
        return refresh
    }

    plan():BrushPlan{return {chapter:this.selected,team:this.team.slice(),pact:this.pact,rivers:true}}

    private refreshFace(id:number,drawFace=portrait){
        this.face.destroyAllChildren()
        drawFace(this.face,id,0,0,78)
    }

    private refreshTeam(){
        this.refreshFace(this.team[0],towerPortrait)
        lineup(this.teamBar,this.team,uiCopy.FerryMap.formation,"",false,towerPortrait)
    }

    private choose(chapter:number){
        this.selected=chapter
        this.pins.forEach(({active,label},i)=>{
            active.active=i===chapter-1
            label.node.color=tone(active.active?white:ink)
        })
        this.place.string=books[chapter-1].name
        this.tag.string=this.pact==="none"?formatCopy(uiCopy.FerryMap.choose,WAVES):formatCopy(uiCopy.FerryMap.choose2,pacts.find(p=>p.id===this.pact).name,WAVES)
    }

    resize(){
        const {width,height}=this.screen
        const scale=this.root.scale=Math.min(width/1440,height/720)
        fitScenery(this.root)
        const w=width/scale,h=height/scale
        const header=this.root.getChildByName("mapHeader")
        header.setPosition(36-w/4,h/2-71)
        header.getChildByName("towerFunds").x=w/4-90
        header.getChildByName("turnProfile").getChildByName("rosterTickets").x=w/4-90
        this.root.getChildByName("partyDock").setPosition(36-w/4,-h/2+70)
        this.root.getChildByName("modes").x=154-w/2
        this.root.getChildByName("figure").x=180-w/4
    }
}
