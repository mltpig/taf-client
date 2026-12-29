import {tables,contract,startLife,onTables,uiCopy,formatCopy} from "./ModuTables"
import {availableTeam} from "../../model/SmithRoster"
import {school} from "./BrushSchools"
import {heroGlyph} from "./BrushPreview"
import {towerPortrait} from "./AtlasUi"
import RosterDraw from "./RosterDraw"
import {glyph} from "./BrushGlyph"
import {route,routeDialog,routeKey,round,voyage,embark} from "./BrushRoute"
import ClassicRoute from "./ClassicRoute"
import {rankOf} from "./MartialKit"
import {box,picture,plaque,surface,text,button,theme} from "./BrushUi"
import HeroManager from "../../manager/HeroManager"
import { challenge, medalCount, books, pacts, best, victims, BrushPlan, Pact, WAVES, trials, loadout } from "./BrushTypes"
import { UI_ZORDER } from "../../../framework/utils/Enumer"

const {jade:teal,ink,muted:pine,white:ivory,tint}=theme
const numerals = "一二三四五六七八九"
let starters:number[],arrivals:string[],letters:string[][],pairs:[number,number,string][]
onTables(({progression,chapters})=>{
    starters=progression.starters
    arrivals=progression.arrivals.map(n=>n===1?uiCopy.BrushBook.label:formatCopy(uiCopy.BrushBook.label2, n))
    letters=chapters.map(c=>c.letter)
    pairs=progression.pairs
})
function caption(chapter:number) {
    const score=best(chapter)
    return score.wave ? formatCopy(uiCopy.BrushBook.caption, score.wave, score.kills, score.wins) : uiCopy.BrushBook.caption2
}

function hero(id:number) { return HeroManager.getHeroDataById(String(id)) }

function assign<T>(items:T[],slot:number,value:T) {
    const old=items.indexOf(value)
    if (old>=0) items[old]=items[slot]
    items[slot]=value
}

function rulings(p:cc.Node,xs:number[],ys:number[],w:number,h:number){
    const g=box(p,"rulings",0,0,w,h).addComponent(cc.Graphics)
    g.strokeColor=new cc.Color().fromHEX(theme.line)
    g.lineWidth=2
    for(const x of xs){g.moveTo(x,-h/2);g.lineTo(x,h/2)}
    for(const y of ys){g.moveTo(-w/2,y);g.lineTo(w/2,y)}
    g.stroke()
}

type Catalogue="chapters"|"trials"|"classic"

interface BookOptions {
    party?:Pick<BrushPlan,"pact"|"team">
    rivers?:boolean
    chapter?:number
    page?:"chapters"|"home"|"tickets"|"trials"|"manuals"
    trial?:number
    classic?:(scene:SCENEDATA,runeType:number)=>void
}

// The battle receives a copy only on confirmation. Editing never modifies the
// player's roster or the deployment stored for the original story mode.
export default class BrushBook {
    private root:cc.Node
    private page:cc.Node
    private classic:ClassicRoute
    private mode:Catalogue="chapters"
    private story=1
    private selectedTrial?:typeof trials[number]
    private pact:Pact="none"
    private team=starters.slice()
    private closed=false

    constructor(private canvas:cc.Node, private onStart:(plan:BrushPlan)=>void, private options?:BookOptions) {
        const root=this.root=box(canvas,"BrushBook",0,0,6000,6000)
        root.zIndex=UI_ZORDER.popupLayer
        root.addComponent(cc.BlockInputEvents)
        plaque(root,0,0,6000,4000,"paper")
        canvas.on(cc.Node.EventType.SIZE_CHANGED,this.resize,this)
        if (options) {
            if(books[options.chapter-1])this.story=options.chapter
            this.selectedTrial=trials.find(t=>t.id===options.trial)
            if(options.page==="trials"||(options.page!=="chapters"&&this.selectedTrial))this.mode="trials"
            const saved=options.party||loadout()
            if (saved) {
                // A solo run only records two heroes. Leave two distinct reserves
                // ready for a switch back to a four-person pact.
                const team=availableTeam(saved.team)
                this.team=team.concat(starters.filter(id=>team.indexOf(id)<0)).slice(0,4)
                this.pact=saved.pact
            }
        }
        if(options?.page==="manuals"&&options.classic){
            this.classic=new ClassicRoute(this.story)
            this.classic.manuals(this.sheet("classic"),()=>this.home("classic"),()=>this.close())
        }else if(options?.page==="tickets")this.tickets()
        else this.home()
    }

    private resize() {
        const {width,height}=cc.winSize
        this.page.scale=Math.min(width/1440,height/720)
    }

    private sheet(name:string) {
        if (this.page) {
            this.page.active=false
            this.page.destroy()
        }
        const p=this.page=box(this.root,name,0,0,1440,720)
        this.resize()
        if(name==="chapters"||name==="trials"||name==="classic")return p
        const team=name==="roster"
        routeKey(p,"brushDone",team?"check":"back",team?uiCopy.BrushBook.sheet:uiCopy.BrushBook.back,
            team?595:-595,267,164,76,()=>this.home(),team)
        return p
    }

    private close() {
        if (this.closed) return
        this.closed=true
        this.canvas.off(cc.Node.EventType.SIZE_CHANGED,this.resize,this)
        this.root.active=false
        this.root.destroy()
    }

    private get rivers(){return !!this.options?.rivers}
    private get count() { return contract(this.pact).seats }
    private get trial(){return this.mode==="trials"?this.selectedTrial?.id:undefined}
    private get chapter(){return this.trial?this.selectedTrial.chapter:this.story}

    private depart(plan:BrushPlan) {
        if (this.closed) return
        this.close()
        this.onStart(plan)
    }

    private start(){
        const plan:BrushPlan={chapter:this.chapter,pact:this.pact,team:this.team.slice(0,this.count)}
        if(this.trial)plan.trial=this.trial
        if(this.rivers)plan.rivers=true
        this.depart(plan)
    }

    private home(mode:Catalogue=this.mode){
        // Match the originating map on the first visit only. All three
        // catalogues retain their own selections until the book closes.
        if(mode==="classic"&&!this.classic)this.classic=new ClassicRoute(this.story,this.trial)
        this.mode=mode
        const p=this.sheet(mode)
        const bar=box(p,"mapHead",0,296,1440,90)
        const dock=box(p,"mapFoot",0,-295,1440,110)
        surface(dock,0,0,1340,102,theme.panel,14,theme.line)
        glyph(button(bar,"brushBack",-628,0,94,88,()=>this.close()),"back",0,0,40,ink)
        const tab=(key:string,page:Catalogue,x:number,label:string)=>{
            const active=mode===page
            const n=button(bar,key,x,0,143,86,()=>{
                if(active||this.closed)return
                this.home(page)
            })
            text(n,label,0,0,123,32,active?teal:pine,active)
            if(active)surface(n,0,-35,89,5,teal,2)
        }
        tab("brushChapters","chapters",-494,uiCopy.BrushBook.story)
        tab("brushTrials","trials",-340,uiCopy.BrushBook.trial)
        if(this.options?.classic)tab("brushClassic","classic",-186,uiCopy.BrushBook.home)

        const classic=mode==="classic"
        const start=button(dock,"brushStart",512,0,294,82,()=>{
            if(this.closed)return
            if(!classic)return this.start()
            const scene=this.classic.deployment()
            if(!scene)return
            this.close()
            this.options.classic(scene,this.classic.runeType)
        })
        const showOffline=embark(start,classic||this.rivers?uiCopy.BrushBook.prepare:uiCopy.BrushBook.home6)
        if(classic)this.classic.draw(p,bar,dock,()=>this.home(),showOffline)
        else this.chapters(p,bar,dock,mode==="trials")
    }

    private chapters(p:cc.Node,bar:cc.Node,dock:cc.Node,dream:boolean){
        const items=(dream?trials:books.map(b=>({id:b.id,chapter:b.id,name:b.name,hint:b.tactic||b.hint})))
            .map(({id,chapter,name,hint})=>{
                const score=best(id)
                return {id,chapter,name,hint,cleared:!!score.ticket||score.wins>0}
            })
        const id=dream?this.trial:this.story
        const selected=Math.max(0,items.findIndex(t=>id?t.id===id:!t.cleared))
        const team=this.team.slice(0,this.count)
        const chosen=pacts.find(v=>v.id===this.pact)
        const earned=books.filter((_,i)=>best(i+1).ticket).length
        const utility=(key:string,x:number,icon:string,title:string,click:()=>void)=>{
            const n=button(bar,key,x,0,208,85,click)
            glyph(n,icon,-71,0,32,teal)
            text(n,title,23,0,146,27,ink,false,true)
        }
        utility("brushPacts",146,"tune",this.pact==="none"?uiCopy.BrushBook.home2:chosen.name,()=>this.contracts())
        utility("brushTickets",362,"ticket",formatCopy(uiCopy.BrushBook.home3,earned),()=>this.tickets())

        route(p,bar,dream?"trial":"chapter",items,selected,()=>this.guide(p),(index,paper)=>{
            const card=items[index]
            if(dream)this.selectedTrial=trials[index]
            else this.story=card.chapter
            voyage(paper,card.chapter,startLife(this.trial),WAVES)
        })

        const group=button(dock,"brushTeam",-436,0,458,92,()=>this.roster())
        team.forEach((id,i)=>towerPortrait(group,id,-174+i*69,0,61))
        const end=-157+team.length*69
        glyph(group,"swap",end,0,30,teal)
        text(group,uiCopy.AtlasUi.switchTeam,end+68,0,93,27,teal,true)
        text(dock,formatCopy(uiCopy.Tower.study,tables.martial.waves[0]),71,0,513,25,pine)
    }

    private guide(parent:cc.Node){
        if(parent.getChildByName("chapterGuide"))return
        const chapter=books[this.chapter-1],trial=trials.find(t=>t.id===this.trial)
        const b=best(this.trial||this.chapter)
        const title=formatCopy(uiCopy.BrushBook.guide,trial?trial.name:chapter.name,victims[this.chapter-1])
        const {page:p}=routeDialog(parent,"chapterGuide","brushInfoBack",title)
        const hint=trial?trial.hint:this.rivers&&this.chapter===1?formatCopy(uiCopy.BrushBook.guide2, tables.progression.parcelSilver):chapter.hint
        const rule=pacts.find(v=>v.id===this.pact)
        const life=startLife(this.trial)
        rulings(p,[],[144,-180],920,0)
        const line=(icon:string,y:number,msg:string)=>{
            glyph(p,icon,-433,y,35,teal)
            text(p,msg,45,y,830,29,ink,false,true)
        }
        line("heart",93,formatCopy(uiCopy.BrushBook.guide3, WAVES, life))
        line("target",15,hint)
        line("team",-63,this.rivers?uiCopy.BrushBook.guide4:this.count===2?uiCopy.BrushBook.guide5:formatCopy(uiCopy.BrushBook.guide6, tables.progression.arrivals[2], tables.progression.arrivals[3]))
        line("tune",-141,rule.name+" · "+rule.desc)
        line("trophy",-219,caption(this.trial||this.chapter)+(this.rivers?formatCopy(uiCopy.BrushBook.guide7, medalCount(b), challenge(this.chapter).name):""))
    }


    private tickets() {
        const p=this.sheet("tickets")
        const scores=books.map((_,i)=>best(i+1))
        const total=scores.filter(b=>b.ticket).length
        text(p,uiCopy.BrushBook.tickets,-344,268,256,47,ink,true)
        text(p,formatCopy(uiCopy.BrushBook.tickets2, total, books.length)+(total===books.length?uiCopy.BrushBook.tickets3:uiCopy.BrushBook.tickets4),208,267,855,29,pine)

        // Leaf through the tickets without changing the active voyage.
        let selected=this.chapter-1
        let panel:cc.Node
        const ledger=surface(p,-317,-10,698,468,theme.panel,16,theme.line)
        rulings(ledger,[-111,111],[-73,73],660,427)
        const seals=books.map((book,i)=>{
            const id=i+1, earned=scores[i].ticket
            const card=button(ledger,"ticket"+id,(i%3-1)*222,146-Math.floor(i/3)*146,220,144,()=>show(i))
            const focus=plaque(card,0,1,156,48,"jade")
            text(card,formatCopy(uiCopy.BrushBook.tickets5,numerals[i]||String(i+1),book.name),0,43,188,25,ink,true)
            const name=text(card,victims[i],0,1,154,33,ink,true)
            glyph(card,earned?"check":"lock",-47,-43,24,earned?teal:pine)
            text(card,earned?uiCopy.BrushBook.tickets6:uiCopy.BrushBook.tickets7,15,-43,115,23,earned?teal:pine)
            return {focus,name}
        })
        const show=(i:number)=>{
            selected=i
            seals.forEach(({focus,name},j)=>{
                focus.active=i===j
                name.node.color=new cc.Color().fromHEX(focus.active?ivory:scores[j].ticket?teal:ink)
            })
            if(panel){panel.active=false;panel.destroy()}
            panel=box(p,"halfTicket",364,-10,604,468)
            surface(panel,0,0,604,468,theme.panel,16,theme.line)
            const done=scores[i].ticket
            const card=box(panel,"landscape",0,119,574,200)
            card.addComponent(cc.Mask).type=cc.Mask.Type.RECT
            picture(card,"inkStage/passage"+(i+1),0,-43,574,287)
            plaque(card,-174,-46,185,64)
            text(card,books[i].name,-174,-46,163,36,ivory,true)
            text(panel,formatCopy(uiCopy.BrushBook.show,victims[i]),0,-12,524,34,ink,true)
            text(panel,letters[i][0],0,-62,552,27,ink)
            text(panel,done?letters[i][1]:uiCopy.BrushBook.show2,0,-103,552,27,done?teal:pine)
            const go=button(panel,"ticketVoyage",0,-173,282,72,()=>{
                this.story=selected+1
                this.home("chapters")
            })
            plaque(go,0,0,282,72,"red")
            text(go,(done?uiCopy.BrushBook.show3:uiCopy.BrushBook.show4)+books[i].name,0,0,238,30,ivory,true)
        }
        show(selected)
        text(p,uiCopy.BrushBook.tickets8,0,-296,1230,27,pine)
    }

    private contracts() {
        const p=this.sheet("contracts")
        text(p,uiCopy.BrushBook.home2,0,268,323,50,ink,true)
        const icons:Record<Pact,string>={none:"shield",solo:"team",blood:"swords",resolve:"target",sky:"bolt"}
        pacts.forEach((item,i)=>{
            const x=(i-(pacts.length-1)/2)*267
            const current=item.id===this.pact
            const n=button(p,"pact-"+item.id,x,0,248,358,()=>{
                this.pact=item.id
                this.home()
            })
            surface(n,0,0,248,358,current?tint:theme.panel,16,current?teal:theme.line)
            glyph(n,icons[item.id],0,98,56,current?teal:ink)
            text(n,item.name,0,25,212,32,current?teal:ink,true)
            const description=text(n,item.desc.replace("，","\n"),0,-59,223,24,pine)
            description.enableWrapText=true
            description.node.setContentSize(223,88)
            if(current)glyph(n,"check",0,-132,33,teal)
        })
        text(p,uiCopy.BrushBook.contracts,0,-296,1150,29,pine)
    }

    private roster() {
        const p=this.sheet("roster")
        const inspect=RosterDraw.towerViewer(p,-579,267)
        routeKey(p,"brushDefault","reset",uiCopy.BrushBook.roster,411,267,164,76,()=>{
            this.team=starters.slice()
            refresh(0)
        })
        surface(p,0,-18,1340,440,theme.panel,16,theme.line)
        // Keep every portrait and name alive while reordering. Only the four
        // stamps move, including when an existing party member swaps seats.
        let slot=0
        const seats=this.team.slice(0,this.count).map((_,i)=>{
            const n=button(p,"slot"+i,(i-(this.count-1)/2)*192-92,267,182,92,()=>refresh(i))
            surface(n,0,0,182,92,theme.panel,12,theme.line)
            const focus=surface(n,0,0,182,92,tint,12,teal)
            const name=text(n,"",35,17,97,27,ink,true)
            text(n,this.rivers?formatCopy(uiCopy.BrushBook.roster2, (i+1)):arrivals[i],35,-17,95,23,pine)
            // A drag outside a Cocos button delivers TOUCH_CANCEL to the source.
            n.on(cc.Node.EventType.TOUCH_CANCEL,(e:cc.Event.EventTouch)=>{
                const point=e.getLocation()
                const dest=seats.findIndex(s=>s.n.getBoundingBoxToWorld().contains(point))
                if(dest<0 || dest===i)return
                assign(this.team,dest,this.team[i])
                refresh(dest)
            })
            const face=box(n,"face",-49,0,64,64)
            const seal=round(p,0,0,18,theme.strong,teal)
            text(seal,String(i+1),0,0,33,25,ivory,true)
            return {focus,face,name,seal,n}
        })
        const portraits:Record<number,cc.Label>={}
        const roster=HeroManager.heroData, cols=Math.min(8,Math.ceil(roster.length/(roster.length<=21?3:4)))
        roster.forEach((h,i)=>{
            const id=+h.id, row=Math.floor(i/cols)
            const width=Math.min(cols,roster.length-row*cols)
            const pitch=cols<=7?142:106
            const n=button(p,"hero"+id,(i%cols-(width-1)/2)*Math.min(184,1296/cols),124-row*pitch,150,pitch-3,()=>{
                assign(this.team,slot,id)
                refresh((slot+1)%this.count,id)
            })
            const size=cols<=7?88:68
            towerPortrait(n,id,0,16,size)
            const skill=round(n,-size*.41,-7,16,theme.deep)
            glyph(skill,heroGlyph(id,0,0),0,0,23,ivory)
            portraits[id]=text(n,h.name,0,-size/2,139,26,ink)
        })
        const guide=text(p,"",-338,-296,582,27,ink)
        const tip=text(p,"",310,-296,660,26,teal)
        const plain=new cc.Color().fromHEX(ink), marked=new cc.Color().fromHEX(teal)
        const refresh=(next:number,shown=this.team[next])=>{
            slot=next
            inspect(hero(shown))
            const selected=this.team.slice(0,this.count)
            for (const id in portraits) portraits[id].node.color=plain
            seats.forEach(({focus,face,name,seal},i)=>{
                const label=portraits[selected[i]]
                const n=label.node.parent
                label.node.color=marked
                focus.active=i===slot
                if(name.string!==label.string){
                    name.string=label.string
                    // Do not let a late asynchronous frame replace a new seat.
                    const old=face.getChildByName("portrait")
                    if(old){old.removeFromParent(false);old.destroy()}
                    const thumb=towerPortrait(face,selected[i],0,0,64)
                    thumb.name="portrait"
                }
                seal.setPosition(n.x+41,n.y+35)
                seal.setSiblingIndex(-1)
            })
            const linked=pairs.filter(([a,b])=>selected.includes(a)&&selected.includes(b))
            const match=pairs.find(([a,b])=>a===selected[slot]||b===selected[slot])
            tip.string=linked.length?linked.map(([a,b,name])=>(rankOf(a)>=2&&rankOf(b)>=2?uiCopy.BrushBook.refresh:uiCopy.BrushBook.refresh2)+name).join("　"):
                match ? formatCopy(uiCopy.BrushBook.refresh3, hero(match[0]).name, hero(match[1]).name, match[2]) : school(selected[slot]).desc
            guide.string=formatCopy(uiCopy.BrushBook.refresh4, hero(selected[slot]).name)
        }
        refresh(0)
    }
}
