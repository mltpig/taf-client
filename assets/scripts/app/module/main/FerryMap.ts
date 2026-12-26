import {bossForRegion,tables,uiCopy,formatCopy} from "../pve/ModuTables"
import {availableTeam} from "../../model/SmithRoster"
import GameUtils from "../../other/GameUtils"
import {books,BrushPlan,loadout,preferred,WAVES,best,pacts} from "../pve/BrushTypes"
import {openEvolution,openHunt} from "../pve/BrushEvolution"
import {loadFormation,openHuntRules} from "../pve/HuntFormation"
import {ledger,onlineJade} from "../pve/InkEvolution"
import {pendingBattle} from "../pve/JadeService"
import {openDuel} from "../pve/DuelRoom"
import ShanhaiArt from "../pve/ShanhaiArt"
import ShanhaiCampaign from "../pve/ShanhaiCampaign"
import {bodyFont,box,button,picture,surface,text,theme} from "../pve/BrushUi"
import {glyph} from "../pve/BrushGlyph"
import {chooseTeam,help,portrait,takeSelection,tone} from "../pve/AtlasUi"
import {deep,lineup,pale,secondary,splitScreen,spotlight,startButton} from "./HomeUi"

const {ink,muted,jade,white}=theme
type Mode="story"|"hunt"|"tower"

export default class FerryMap {
    private root:cc.Node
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
        this.shortcuts(online)
        const modeRail=box(root,"modes",-566,0,238,400)
        const home=box(root,"destination",396,0,552,720)
        const figure=box(root,"figure",-180,0,442,440)
        spotlight(figure,0,0)
        const story=new ShanhaiCampaign(root,home,figure,id=>this.refreshFace(id))
        const tower=box(home,"towerRoute",0,0,552,720)
        const boat=picture(figure,"boat",0,-54,416,174)
        this.tower(tower,manuals)
        const turn=box(home,"turnRoute",0,0,552,720)
        const huntArt=box(figure,"huntBoss",0,-145,1,1)
        const hunt=(formation=false)=>openHunt(root,this.plan(),this.enter,formation)
        const refreshHunt=online?this.abyss(turn,huntArt,hunt):null
        const how=button(home,"atlasHelp",211,278,138,76,()=>help(root,tower.active))
        glyph(how,"info",-37,0,28,jade)
        text(how,uiCopy.LoginScene.instructions,17,0,76,26,jade,true)
        const choice:{mode:Mode,selected:cc.Node,icon:cc.Node,label:cc.Label}[]=[]
        const show=(mode:Mode)=>{
            for(const item of choice){
                const on=item.selected.active=item.mode===mode
                item.icon.active=!on
                item.label.node.color=tone(on?deep:white)
                item.label.enableBold=on
            }
            tower.active=boat.active=mode==="tower"
            turn.active=huntArt.active=mode==="hunt"
            how.active=!turn.active
            story.show(mode==="story")
            if(tower.active)this.refreshFace(this.team[0])
            if(turn.active)refreshHunt()
        }
        const option=(name:string,i:number,title:string,icon:string,tap:()=>void,locked=false,mode?:Mode)=>{
            const n=button(modeRail,name,0,150-i*100,236,84,tap)
            const mint="#A9E1CD"
            const selected=surface(n,0,0,236,84,mint)
            glyph(selected,icon,-80,0,36,deep,mint)
            selected.active=false
            const symbol=glyph(n,icon,-80,0,36,white,deep)
            const label=text(n,title,14,0,138,29,white)
            if(locked){
                n.opacity=165
                glyph(n,"lock",97,1,21,pale)
            }
            if(mode)choice.push({mode,selected,icon:symbol,label})
        }
        option("storyMenu",0,uiCopy.Shanhai.tab,"swords",()=>online?show("story"):GameUtils.messageHint(uiCopy.Shanhai.offline),!online,"story")
        option(online?"turnHome":"huntMenu",1,uiCopy.Hunt.title,"fox",()=>online?show("hunt"):hunt(),!online,"hunt")
        option("towerMenu",2,c.towerRoute,"pagoda",()=>show("tower"),false,"tower")
        if(online){
            option("duelMenu",3,c.duel,"flag",()=>openDuel(root))
            text(modeRail,uiCopy.StoryGuide.more,0,223,230,23,pale)
        }
        else modeRail.y=-50
        show(!online?"tower":story.playing?"story":pendingBattle()?"hunt":this.draft?"tower":"story")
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
        const label=(id:string,x:number,y:number,width:number,size:number,color:string)=>{
            const n=this.move(id,header,x,y,width,size+12)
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
        glyph(button(header,"profileSettings",-232,0,277,92,settings),"tune",115,20,26,pale)
        this.node("coin").active=this.node("soulIcon").active=this.node("talkIcon").active=false
        glyph(header,"coin",-35,0,33,"#F2C378")
        label("goldTitle",19,0,56,22,pale)
        label("coinLabel",90,0,94,26,white)
        glyph(header,"fire",154,0,32,"#F68F72")
        label("soulTitle",233,0,106,22,pale)
        label("soulLabel",324,0,89,26,white)
    }

    private shortcuts(online:boolean){
        const c=uiCopy.FerryMap
        const dock=box(this.root,"partyDock",-324,-292,750,98)
        surface(dock,0,59,712,2,"#365352",0)
        const item=(id:string,index:number,icon:string,title:string)=>{
            const x=(index-2)*146
            const n=id==="chatPanel"?this.move(id,dock,x,0,142,92):this.control(id,dock,x,0,142,92)
            if(id==="chatPanel"){
                n.getComponent(cc.Sprite).enabled=false
                n.children[0].setContentSize(142,92)
            }
            const locked=!online&&(id==="awardBtn"||id==="chatPanel")
            glyph(n,icon,-36,0,33,locked?"#87AAA3":"#A9D6CB",deep)
            text(n,title,18,0,72,25,locked?pale:white)
            if(locked)glyph(n,"lock",57,15,18,pale,deep)
        }
        item("bookBtn",0,"folio",c.book)
        item("adBtn",1,"lantern",c.market)
        item("awardBtn",2,"ticket",c.tasks)
        item("chatPanel",3,"chat",uiCopy.WorldChat.chat)
        item("moreBtn",4,"more",c.more)
        const dot=this.node("awardRed")
        dot.getComponent(cc.Sprite).enabled=false
        surface(dot,0,0,14,14,"#FF795C",7)
        dot.setPosition(52,20)
        dot.setContentSize(15,15)
        dot.setSiblingIndex(-1)
        this.node("moreRed").active=false
    }

    private tower(panel:cc.Node,manuals:()=>void){
        const c=uiCopy.FerryMap
        const index=this.control("mapBtn",panel,-210,278,146,76)
        glyph(index,"map",-42,0,32,jade)
        text(index,c.story,12,0,86,27,jade,true)
        const detail=this.control("chapterBtn",panel,0,179,552,110)
        this.place=text(detail,"",0,0,552,63,ink,true,true)
        glyph(detail,"info",246,0,34,jade)
        this.tag=text(panel,"",0,103,552,26,muted,false,true)
        books.forEach((_,i)=>{
            const id=i+1,record=best(id)
            const pin=button(panel,"ferryPin"+id,(i-(books.length-1)/2)*62,38,62,74,()=>this.choose(id))
            surface(pin,0,0,54,60,theme.paper,10)
            const active=surface(pin,0,0,54,60,jade,10)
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
        }))
        const go=button(panel,"ferryDeploy",0,-259,552,88,()=>this.enter(this.plan()))
        surface(go,0,0,552,88,theme.red)
        glyph(go,"play",-65,0,32,white)
        text(go,c.prepare,23,0,160,32,white,true)
        this.refreshTeam()
        this.choose(this.selected)
    }

    private abyss(panel:cc.Node,art:cc.Node,hunt:(formation?:boolean)=>void){
        const c=uiCopy.FerryMap,formation=()=>pendingBattle()||loadFormation()
        const status=text(panel,"",-78,278,396,25,muted,false,true)
        const rules=button(panel,"huntRulesMenu",202,278,166,76,()=>openHuntRules(this.root))
        glyph(rules,"info",-58,0,27,jade)
        text(rules,uiCopy.Hunt.rules,20,0,120,25,jade,true)
        text(panel,uiCopy.Hunt.title,0,150,552,68,ink,true,true)
        const hint=text(panel,"",0,64,552,27,muted,false,true)
        text(panel,c.party,0,-30,552,26,jade,true,true)
        const party=button(panel,"turnTeam",0,-121,552,118,()=>hunt(true))
        const jadeButton=button(panel,"inkMenuBtn",-182,-259,188,88,()=>openEvolution(this.root,formation().team))
        secondary(jadeButton,c.evolve,"jade")
        const action=startButton(panel,"huntMenu","",()=>hunt())
        let shown=-1
        const refresh=()=>{
            const current=pendingBattle(),f=formation(),abyss=tables.abyss,best=ledger().best
            const count=abyss.regions.filter((_,i)=>best[i]>0).length
            hint.string=current?uiCopy.Hunt.rejoin:c.huntHint
            status.string=current?formatCopy(c.progress,abyss.regions[current.region].name,
                bossForRegion(current.region).name,abyss.tiers[current.tier].name):formatCopy(c.bosses,count,abyss.regions.length)
            action.string=current?c.resume:c.hunt
            lineup(party,f.team,uiCopy.Formation.open,"",!!current)
            this.refreshFace(f.team[0])
            const id=bossForRegion(current?.region||0).id
            if(shown!==id){
                shown=id
                art.destroyAllChildren()
                ShanhaiArt.raidPreview(art,id).catch(()=>{shown=-1})
            }
        }
        this.root.on(cc.Node.EventType.CHILD_REMOVED,(n:cc.Node)=>{
            if(n.name==="hunt"&&panel.activeInHierarchy)refresh()
        })
        return refresh
    }

    plan():BrushPlan{return {chapter:this.selected,team:this.team.slice(),pact:this.pact,rivers:true}}

    private refreshFace(id:number){
        this.face.destroyAllChildren()
        portrait(this.face,id,0,0,78)
    }

    private refreshTeam(){
        this.refreshFace(this.team[0])
        lineup(this.teamBar,this.team,uiCopy.FerryMap.formation)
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
        const w=width/scale,h=height/scale
        this.root.getChildByName("mapHeader").setPosition(36-w/4,h/2-69)
        this.root.getChildByName("partyDock").setPosition(36-w/4,-h/2+68)
        this.root.getChildByName("destination").x=36+w/4
        this.root.getChildByName("modes").x=154-w/2
        this.root.getChildByName("figure").x=180-w/4
    }
}
