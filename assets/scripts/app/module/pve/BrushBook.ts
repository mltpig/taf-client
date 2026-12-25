import {tables,contract,startLife,onTables,uiCopy,formatCopy} from "./ModuTables"
import {availableTeam} from "../../model/SmithRoster"
import {school} from "./BrushSchools"
import {heroGlyph} from "./BrushPreview"
import {openEvolution} from "./BrushEvolution"
import {glyph} from "./BrushGlyph"
import {route,routeKey,round,voyage,embark,wash,RouteView} from "./BrushRoute"
import {rankOf} from "./InkEvolution"
import {box,picture,text,button} from "./BrushUi"
import HeroManager from "../../manager/HeroManager"
import { challenge, medalCount, books, pacts, best, victims, BrushPlan, Pact, WAVES, trials, loadout } from "./BrushTypes"
import { UI_ZORDER } from "../../../framework/utils/Enumer"

const teal="#0B6055", ink = "#172343", red = "#8F291F", pine = "#13473F", ivory = "#FFF3CC", gold = "#F1CD85"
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

interface BookOptions {
    party?:Pick<BrushPlan,"pact"|"team">
    rivers?:boolean
    chapter?:number
    page?:"chapters"|"home"|"tickets"|"trials"|"evolution"
    trial?:number
    classic?:(dream:boolean)=>void
}

// The battle receives a copy only on confirmation. Editing never modifies the
// player's roster or the deployment stored for the original story mode.
export default class BrushBook {
    private root:cc.Node
    private page:cc.Node
    private course:RouteView
    private lastStory=1
    private lastTrial?:number
    private chapter=1
    private trial?:number
    private pact:Pact="none"
    private team=starters.slice()
    private closed=false

    constructor(private canvas:cc.Node, private onStart:(plan:BrushPlan)=>void, private options?:BookOptions) {
        const root=this.root=box(canvas,"BrushBook",0,0,6000,6000)
        root.zIndex=UI_ZORDER.popupLayer
        root.addComponent(cc.BlockInputEvents)
        picture(root,"riverAtlas",0,0,1,1)
        this.resize()
        canvas.on(cc.Node.EventType.SIZE_CHANGED,this.resize,this)
        if (options) {
            this.lastStory=books[options.chapter-1]?options.chapter:1
            const trial=trials.find(t=>t.id===options.trial)
            if (trial) {
                this.chapter=trial.chapter
                this.trial=trial.id
            } else if (books[options.chapter-1]) this.chapter=options.chapter
            const saved=options.party||loadout()
            if (saved) {
                // A solo run only records two heroes. Leave two distinct reserves
                // ready for a switch back to a four-person pact.
                const team=availableTeam(saved.team)
                this.team=team.concat(starters.filter(id=>team.indexOf(id)<0)).slice(0,4)
                this.pact=saved.pact
            }
        }
        const page=options && options.page
        if(page==="trials"&&!this.trial)this.trial=trials.find(t=>!best(t.id).wins)?.id||trials[0].id
        if(page==="chapters")this.trial=undefined
        if(page==="tickets")this.tickets()
        else this.home()
        if(page==="evolution")openEvolution(this.page,this.team.slice(0,this.count),()=>this.close(),this.team[0],()=>this.start())
    }

    private resize() {
        const {width,height}=cc.winSize
        this.root.children[0].setContentSize(width,height)
        if(!this.page)return
        const scale=this.page.scale=Math.min(width/1440,height/720)
        if(this.course){
            const h=height/scale
            this.course.resize(width/scale,h)
            this.page.getChildByName("mapHead").y=h/2-60
            this.page.getChildByName("mapFoot").y=79-h/2
        }
    }

    private sheet(name:string) {
        if (this.page) {
            this.page.active=false
            this.page.destroy()
        }
        this.course=undefined
        const p=this.page=box(this.root,name,0,0,1440,720)
        this.resize()
        if(name==="chapters"||name==="trials")return p
        picture(p,"plainXuan",0,0,3000,1500)
        picture(p,"riverAtlas",0,0,1880,940).opacity=25
        wash(p,0,-310,1640,84)
        const team=name==="roster"
        routeKey(p,"brushDone",team?"check":"back",team?uiCopy.BrushBook.sheet:uiCopy.BrushBook.back,540,243,176,75,()=>this.home(),team?"moonSeal":"moonTab")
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

    private home(){
        const dream=!!this.trial
        const p=this.sheet(dream?"trials":"chapters")
        const items=dream?trials:books.map(({name,hint},i)=>({id:i+1,chapter:i+1,name,hint}))
        const scores=items.map(t=>best(t.id))
        const cleared=scores.map(r=>!!r.ticket||r.wins>0)
        const stamps=cleared.filter(Boolean).length
        const team=this.team.slice(0,this.count)
        const selected=items.findIndex(t=>t.id===(this.trial||this.chapter))
        const bar=box(p,"mapHead",0,0,1440,90)
        wash(bar,-443,0,474,75)
        const nav=(key:string,x:number,w:number,icon:string,title:string,click:()=>void,on=true)=>{
            const n=button(bar,key,x,0,w,88,click)
            const c=on?ivory:"#C0C9BE"
            glyph(n,icon,title?24-w/2:0,0,36,on?gold:c)
            if(title)text(n,title,20,0,w-45,30,c,true)
            return n
        }
        nav("brushBack",-632,77,"back","",()=>this.close())
        const tab=(trial:boolean,x:number)=>{
            nav(trial?"brushTrials":"brushChapters",x,152,trial?"boss":"map",trial?uiCopy.BrushBook.trial:uiCopy.BrushBook.story,()=>{
                if(trial===dream)return
                this.trial=trial?this.lastTrial||trials.find(t=>!best(t.id).wins)?.id||trials[0].id:undefined
                this.chapter=trial?trials.find(t=>t.id===this.trial).chapter:this.lastStory
                this.home()
            },trial===dream)
        }
        tab(false,-495)
        tab(true,-318)
        const chosen=pacts.find(v=>v.id===this.pact)
        const earned=books.filter((_,i)=>best(i+1).ticket).length
        wash(bar,318,0,738,74)
        if(this.options?.classic){
            nav("brushClassic",42,126,"flag",uiCopy.BrushBook.home,()=>{
                if(this.closed)return
                this.close()
                this.options.classic(dream)
            })
        }
        nav("brushPacts",194,152,"tune",this.pact==="none"?uiCopy.BrushBook.home2:chosen.name,()=>this.contracts())
        nav("brushTickets",374,192,"ticket",formatCopy(uiCopy.BrushBook.home3, earned),()=>this.tickets())
        nav("brushRecord",572,188,"trophy",(dream?uiCopy.BrushBook.trial:uiCopy.BrushBook.home4)+" "+stamps+"/9",()=>this.guide(p))

        const dock=box(p,"mapFoot",0,0,1440,150)
        wash(dock,-427,0,516,100)
        wash(dock,287,0,265,104)
        const d=box(dock,"chapterPreview",-21,0,342,124)
        d.scale=.92
        const more=button(dock,"brushInfo",287,0,257,116,()=>this.guide(p))
        glyph(more,"info",99,10,33,ivory)
        const title=text(more,"",-15,17,181,41,ivory,true)
        text(more,formatCopy(uiCopy.BrushBook.home5, WAVES),-3,-25,224,23,gold,true)
        const update=(index:number)=>{
            const card=items[index]
            this.chapter=card.chapter
            if(dream)this.trial=this.lastTrial=card.id
            else this.lastStory=card.chapter
            title.string=card.name
            const old=d.getChildByName("voyage")
            if(old){old.removeFromParent();old.destroy()}
            voyage(d,card.chapter,startLife(this.trial))
        }
        this.course=route(p,dream,items,cleared,selected,update)
        this.resize()
        update(selected)
        const group=button(dock,"brushTeam",-505,0,335,100,()=>this.roster())
        team.forEach((id,i)=>{
            const x=(i-(team.length-1)/2)*70-21
            picture(group,"icon/hero/"+hero(id).res,x,0,68,68)
        })
        glyph(group,"swap",136,0,36,gold)

        const upgrade=button(dock,"brushEvolution",-258,0,158,99,()=>{
            openEvolution(p,team,()=>this.home(),team[0],()=>this.start())
        })
        glyph(upgrade,"drop",-40,0,36,gold)
        text(upgrade,uiCopy.BrushBook.evolve,15,0,78,33,ivory,true)
        embark(button(dock,"brushStart",557,0,249,107,()=>this.start()),this.rivers?uiCopy.BrushBook.prepare:uiCopy.BrushBook.home6)
    }

    private guide(parent:cc.Node){
        if(parent.getChildByName("chapterGuide"))return
        const n=box(parent,"chapterGuide",0,0,6000,4000)
        n.addComponent(cc.BlockInputEvents)
        const wash=n.addComponent(cc.Graphics)
        wash.fillColor=cc.color(8,18,37,197);wash.rect(-3000,-2000,6000,4000);wash.fill()
        const p=picture(n,"plainXuan",0,0,996,550)
        const chapter=books[this.chapter-1],trial=trials.find(t=>t.id===this.trial)
        const b=best(this.trial||this.chapter)
        const quit=button(p,"brushInfoBack",385,188,94,88,()=>{
            n.active=false;n.removeFromParent(false);n.destroy()
        })
        glyph(quit,"close",0,0,55,ink)
        text(p,formatCopy(uiCopy.BrushBook.guide, (trial?trial.name:chapter.name), victims[this.chapter-1]),0,189,661,41,red,true)
        const hint=trial?trial.hint:this.rivers&&this.chapter===1?formatCopy(uiCopy.BrushBook.guide2, tables.progression.parcelSilver):chapter.hint
        const rule=pacts.find(v=>v.id===this.pact)
        const life=startLife(this.trial)
        const line=(icon:string,y:number,msg:string)=>{
            glyph(p,icon,-376,y,43,icon==="heart"?red:teal)
            text(p,msg,55,y,778,29,ink,false,true)
        }
        line("heart",109,formatCopy(uiCopy.BrushBook.guide3, WAVES, life))
        line("target",42,hint)
        line("team",-24,this.rivers?uiCopy.BrushBook.guide4:this.count===2?uiCopy.BrushBook.guide5:formatCopy(uiCopy.BrushBook.guide6, tables.progression.arrivals[2], tables.progression.arrivals[3]))
        line("tune",-91,rule.name+" · "+rule.desc)
        line("trophy",-161,caption(this.trial||this.chapter)+(this.rivers?formatCopy(uiCopy.BrushBook.guide7, medalCount(b), challenge(this.chapter).name):""))
    }


    private tickets() {
        const p=this.sheet("tickets")
        const scores=books.map((_,i)=>best(i+1))
        const total=scores.filter(b=>b.ticket).length
        text(p,uiCopy.BrushBook.tickets,-482,245,323,40,red,true)
        text(p,formatCopy(uiCopy.BrushBook.tickets2, total, books.length)+(total===books.length?uiCopy.BrushBook.tickets3:uiCopy.BrushBook.tickets4),65,242,773,27)

        // Leaf through the tickets without changing the active voyage.
        let selected=this.chapter-1
        let panel:cc.Node
        const seals=books.map((book,i)=>{
            const id=i+1, earned=scores[i].ticket
            const card=button(p,"ticket"+id,-519+(i%3)*219,122-Math.floor(i/3)*152,207,142,()=>show(i))
            const focus=wash(card,0,-59,160,7,red)
            text(card,formatCopy(uiCopy.BrushBook.tickets5, numerals[i]||String(i+1), book.name),0,39,169,24,ink,true)
            text(card,victims[i],0,0,170,34,earned?red:ink,true)
            glyph(card,earned?"check":"lock",-48,-36,26,earned?teal:ink)
            text(card,earned?uiCopy.BrushBook.tickets6:uiCopy.BrushBook.tickets7,17,-36,122,23,earned?teal:ink)
            return focus
        })
        const show=(i:number)=>{
            selected=i
            seals.forEach((focus,j)=>focus.active=i===j)
            if(panel){panel.active=false;panel.destroy()}
            panel=box(p,"halfTicket",343,-23,544,439)
            const done=scores[i].ticket
            const card=picture(panel,"inkScroll/river"+(i+1),0,116,535,215)
            picture(card,"stageFrame",0,0,544,224)
            picture(card,"soot",-126,-54,267,79)
            text(card,books[i].name,-129,-53,203,39,ivory,true)
            const seal=picture(card,done?"sealRed":"jade",201,47,100,100)
            text(seal,done?uiCopy.BrushBook.tickets6:uiCopy.BrushBook.tickets7,0,0,83,29,ivory,true)
            text(panel,formatCopy(uiCopy.BrushBook.show, victims[i]),0,-31,524,33,red,true)
            text(panel,letters[i][0],0,-80,552,26,ink)
            text(panel,done?letters[i][1]:uiCopy.BrushBook.show2,0,-118,552,26,done?red:pine)
            const go=button(panel,"ticketVoyage",0,-182,272,68,()=>{
                this.chapter=selected+1
                this.trial=undefined
                this.home()
            })
            wash(go,0,0,272,68,red)
            text(go,(done?uiCopy.BrushBook.show3:uiCopy.BrushBook.show4)+books[i].name,0,0,238,30,ivory,true)
        }
        show(selected)
        text(p,uiCopy.BrushBook.tickets8,0,-318,1230,26,gold)
    }

    private contracts() {
        const p=this.sheet("contracts")
        text(p,uiCopy.BrushBook.home2,-518,242,203,41,red,true)
        
        const icons:Record<Pact,string>={none:"shield",solo:"team",blood:"swords",resolve:"target",sky:"bolt"}
        pacts.forEach((item,i)=>{
            const x=i%2?312:i===pacts.length-1?0:-312
            const n=button(p,"pact-"+item.id,x,145-Math.floor(i/2)*114,604,103,()=>{
                this.pact=item.id
                this.home()
            })
            const current=item.id===this.pact
            if(current)wash(n,0,0,570,102)
            glyph(n,icons[item.id],-232,1,56,current?gold:red)
            text(n,item.name,41,20,428,33,current?ivory:ink,true,true)
            text(n,item.desc,49,-20,449,26,current?ivory:pine,false,true)
            if(current)glyph(n,"check",232,19,42,gold)
        })
        text(p,uiCopy.BrushBook.contracts,0,-312,1150,29,gold)
    }

    private roster() {
        const p=this.sheet("roster")
        routeKey(p,"brushEvolution","drop",uiCopy.BrushBook.evolve,-533,244,176,76,()=>{
            openEvolution(p,this.team.slice(0,this.count),()=>refresh(slot),this.team[slot],()=>this.start())
        })
        routeKey(p,"brushDefault","reset",uiCopy.BrushBook.roster,351,244,168,76,()=>{
            this.team=starters.slice()
            refresh(0)
        })
        // Keep every portrait and name alive while reordering. Only the four
        // stamps move, including when an existing party member swaps seats.
        let slot=0
        const seats=this.team.slice(0,this.count).map((_,i)=>{
            const n=button(p,"slot"+i,(i-(this.count-1)/2)*169-87,241,161,94,()=>refresh(i))
            wash(n,0,0,152,88)
            const focus=wash(n,0,0,152,88,red)
            const arrow=glyph(n,"down",0,-55,35,red)
            const name=text(n,"",30,17,88,27,ivory,true)
            text(n,this.rivers?formatCopy(uiCopy.BrushBook.roster2, (i+1)):arrivals[i],30,-16,85,21,gold,true)
            // A drag outside a Cocos button delivers TOUCH_CANCEL to the source.
            n.on(cc.Node.EventType.TOUCH_CANCEL,(e:cc.Event.EventTouch)=>{
                const point=e.getLocation()
                const dest=seats.findIndex(s=>s.n.getBoundingBoxToWorld().contains(point))
                if(dest<0 || dest===i)return
                assign(this.team,dest,this.team[i])
                refresh(dest)
            })
            const face=box(n,"face",-46,0,62,62)
            const seal=round(p,0,0,22,teal,"#FFF2C2")
            text(seal,String(i+1),0,0,37,29,ivory,true)
            return {focus,arrow,face,name,seal,n}
        })
        const portraits:Record<number,cc.Label>={}
        const roster=HeroManager.heroData, cols=Math.min(8,Math.ceil(roster.length/(roster.length<=21?3:4)))
        roster.forEach((h,i)=>{
            const id=+h.id, row=Math.floor(i/cols)
            const width=Math.min(cols,roster.length-row*cols)
            const n=button(p,"hero"+id,(i%cols-(width-1)/2)*(cols===6?182:155),123-row*(cols<=7?144:113),145,112,()=>{
                assign(this.team,slot,id)
                refresh((slot+1)%this.count)
            })
            picture(n,"icon/hero/"+h.res,0,14,88,88)
            const skill=round(n,-39,-6,17,ink)
            glyph(skill,heroGlyph(id,0,0),0,0,26,ivory)
            portraits[id]=text(n,h.name,0,-46,139,27,ink,true)
        })
        const guide=text(p,"",-330,-309,570,27,ivory)
        const tip=text(p,"",291,-309,677,25,gold)
        const plain=new cc.Color().fromHEX(ink), marked=new cc.Color().fromHEX(red)
        const refresh=(next:number)=>{
            slot=next
            const selected=this.team.slice(0,this.count)
            for (const id in portraits) portraits[id].node.color=plain
            seats.forEach(({focus,arrow,face,name,seal},i)=>{
                const label=portraits[selected[i]]
                const n=label.node.parent
                label.node.color=marked
                focus.active=arrow.active=i===slot
                if(name.string!==label.string){
                    name.string=label.string
                    // Do not let a late asynchronous frame replace a new seat.
                    const old=face.getChildByName("portrait")
                    if(old){old.removeFromParent(false);old.destroy()}
                    const thumb=picture(face,"icon/hero/"+hero(selected[i]).res,0,0,62,62)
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
