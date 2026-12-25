import {tables,uiCopy,formatCopy} from "../pve/ModuTables"
import {availableTeam} from "../../model/SmithRoster"
import {books,BrushPlan,loadout,preferred,WAVES,best,pacts} from "../pve/BrushTypes"
import {openHunt} from "../pve/BrushEvolution"
import {box,button,text} from "../pve/BrushUi"
import {glyph} from "../pve/BrushGlyph"
import {chooseTeam,cream,help,portrait,takeSelection} from "../pve/AtlasUi"
import {embark,route,RouteView,wash} from "../pve/BrushRoute"

const ink="#142F32",sand="#F7D792"

// The landing scene is playable. More detailed rules live one level deeper
// so returning from a draft never forces another trip through a menu.
export default class FerryMap {
    private root:cc.Node
    private map:RouteView
    private teamBar:cc.Node
    private tag:cc.Label
    private place:cc.Label
    private draft=takeSelection()
    private selected=this.draft?.chapter||preferred()
    private saved=this.draft||loadout()
    private team=this.saved?availableTeam(this.saved.team):tables.progression.starters.slice()
    private pact=this.saved?.pact||"none"

    constructor(private screen:cc.Node,private node:(key:string)=>cc.Node,private enter:(plan:BrushPlan)=>void,upgrade:()=>void){
        const root=this.root=box(screen,"FerryMap",0,0,1440,720)
        root.setSiblingIndex(node("moreMenu").getSiblingIndex())
        const reuse=(id:string,p:cc.Node,x:number,y:number,w:number,h:number)=>{
            const n=node(id)
            n.parent=p
            n.setPosition(x,y)
            n.setContentSize(w,h)
            n.children.forEach(c=>c.active=false)
            const sprite=n.getComponent(cc.Sprite)
            if(sprite)sprite.enabled=false
            return n
        }
        const items=books.map((b,i)=>({name:b.name,id:i+1,chapter:i+1}))
        this.map=route(root,false,items,items.map(b=>!!(best(b.id).ticket||best(b.id).wins)),
            this.selected-1,i=>this.choose(i+1),true)

        const header=box(root,"mapHeader",0,0,1,1)
        wash(header,333,0,665,74)
        const hunt=button(header,"huntMenu",576,0,149,86,()=>openHunt(root,this.plan(),this.enter))
        glyph(hunt,"swords",-44,0,38,sand)
        text(hunt,uiCopy.Hunt.name,14,1,92,35,cream,true)
        const story=reuse("mapBtn",header,90,0,156,86)
        glyph(story,"map",-46,0,38,sand)
        text(story,uiCopy.FerryMap.story,14,1,95,35,cream,true)
        const trial=reuse("worldBtn",header,239,0,145,86)
        glyph(trial,"boss",-43,0,37,sand)
        text(trial,uiCopy.FerryMap.trial,18,1,90,33,cream,true)
        const tools=box(root,"mapTools",0,0,1,1)
        const how=button(tools,"atlasHelp",-126,0,78,82,()=>help(root))
        text(how,"?",0,0,52,46,ink,true)
        const menu=reuse("moreBtn",tools,-43,0,81,82)
        const g=box(menu,"bars",0,0,52,52).addComponent(cc.Graphics)
        g.fillColor=new cc.Color().fromHEX(ink)
        for(let i=-1;i<=1;i++){
            g.roundRect(-20,i*13-3,i===-1?29:41,6,3);g.fill()
        }
        const dot=node("moreRed")
        dot.active=node("awardRed").active
        dot.setPosition(25,16);dot.setSiblingIndex(-1)

        const dock=box(root,"partyDock",0,0,1,1)
        wash(dock,250,0,502,96)
        this.teamBar=button(dock,"ferryTeam",174,0,343,102,()=>chooseTeam(root,this.team,ids=>{
            this.team=ids
            this.refreshTeam()
        }))
        const evo=button(dock,"inkMenuBtn",417,0,143,101,upgrade)
        glyph(evo,"drop",-38,0,41,sand)
        text(evo,uiCopy.FerryMap.evolve,18,0,81,33,cream,true)

        const fixed=reuse("brushBtn",header,408,0,180,86)
        glyph(fixed,"shield",-60,0,34,sand)
        text(fixed,uiCopy.FerryMap.fixed,19,1,121,28,cream,true)

        const panel=box(root,"destination",0,0,1,1)
        wash(panel,-391,0,266,102)
        const detail=reuse("chapterBtn",panel,-391,0,258,111)
        glyph(detail,"info",87,6,33,cream)
        this.place=text(detail,"",-18,17,190,44,cream,true)
        this.tag=text(detail,"",-15,-26,209,25,sand,true)
        const go=button(panel,"ferryDeploy",-132,0,248,108,()=>this.enter(this.plan()))
        embark(go,uiCopy.FerryMap.prepare)
        this.refreshTeam()
        this.choose(this.selected)
        this.resize()
    }

    plan():BrushPlan{return {chapter:this.selected,team:this.team.slice(),pact:this.pact,rivers:true}}

    private refreshTeam(){
        this.teamBar.destroyAllChildren()
        this.team.forEach((id,i)=>portrait(this.teamBar,id,(i-(this.team.length-1)/2)*70-20,0,68))
        glyph(this.teamBar,"swap",141,0,36,sand)
    }

    private choose(chapter:number){
        this.selected=chapter
        this.place.string=books[chapter-1].name
        this.tag.string=this.pact==="none"?formatCopy(uiCopy.FerryMap.choose, WAVES):formatCopy(uiCopy.FerryMap.choose2, pacts.find(p=>p.id===this.pact).name, WAVES)
    }

    resize(){
        const {width,height}=this.screen
        const scale=Math.min(width/1440,height/720)
        this.root.scale=scale
        const w=width/scale,h=height/scale
        this.node("gameBg").setScale(1)
        this.node("gameBg").setContentSize(width,height)
        this.map.resize(w,h)
        this.root.getChildByName("mapHeader").setPosition(-w/2+33,h/2-62)
        this.root.getChildByName("mapTools").setPosition(w/2-26,h/2-49)
        this.root.getChildByName("destination").setPosition(w/2-35,-h/2+77)
        this.teamBar.parent.setPosition(-w/2+35,-h/2+77)
    }
}

