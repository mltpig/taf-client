import {box,surface,text,theme} from "./BrushUi"
import {clear,key,ink,wine,teal,paper,faded} from "./DuelPages"
import {formatCopy as fmt,uiCopy} from "./ModuTables"
import type {Order} from "./DuelService"
import {Cadence,Entry,PuzzleState,notebook,puzzle} from "./StoryPracticeService"
import {openReport} from "./StoryPractice"
import {sheet,load,choices,orderName,showLog,totals} from "./StoryPracticePanel"

export function openNotebook(parent:cc.Node,stages:{name:string}[]){
    const p=sheet(parent,"practiceNotebook"),c=uiCopy.StoryPractice
    text(p,c.title,-285,280,237,39,ink,true)
    key(p,"practiceDaily",c.daily,86,280,271,()=>openPuzzle(p,"daily"))
    key(p,"practiceWeekly",c.weekly,400,280,274,()=>openPuzzle(p,"weekly"),"red")
    text(p,c.about,0,199,1096,25,faded)
    let list:cc.Node
    const draw=(entries:Entry[],page:number)=>{
        clear(list)
        list=box(p,"practiceEntries",0,0,1,1)
        if(!entries.length){text(list,c.none,0,0,1070,30,teal,true);return}
        const start=page*4,max=Math.ceil(entries.length/4)
        entries.slice(start,start+4).forEach((e,i)=>{
            const y=116-i*96
            surface(list,0,y,1117,90,i%2?theme.tint:paper,10)
            text(list,stages[e.stage].name,-434,y,225,28,ink,true)
            for(const type of ["official","trial"] as const){
                const proof=e[type],x=type==="official"?-173:108,id="practice"+type+e.stage
                if(proof)key(list,id,fmt(c[type],proof.name),x,y,250,()=>{
                    showLog(p,proof.turn,proof.skills,fmt(c[type],proof.name),fmt(c.challenge,proof.next))
                },type==="official"?"jade":"ink",71)
                else text(list,fmt(c[type],c.unearned),x,y,242,23,faded)
            }
            if(e.id)key(list,"practiceHistory"+e.stage,c.history+"  ›",406,y,218,()=>{
                openReport(p,e,e.official?.id===e.id?e.official.turn.log.round:1,undefined,undefined,()=>refresh(page))
            },"plain")
        })
        if(max>1){
            text(list,fmt(c.page,page+1,max),0,-267,150,27,teal,true)
            for(const d of [-1,1])if(page+d>=0&&page+d<max){
                key(list,d<0?"practicePageBack":"practicePageNext",d<0?"‹":"›",d*184,-266,148,()=>draw(entries,page+d),"ink")
            }
        }
    }
    const refresh=(page:number)=>load(p,notebook,entries=>draw(entries,page),()=>refresh(page))
    refresh(0)
}

function openPuzzle(parent:cc.Node,mode:Cadence){
    const p=sheet(parent,"practicePuzzle"),c=uiCopy.StoryPractice
    let panel:cc.Node
    const refresh=()=>load(p,()=>puzzle(mode),draw,refresh)
    const draw=(state:PuzzleState)=>{
        clear(panel)
        panel=box(p,"practiceBoard",0,0,1,1)
        const v=state.puzzle,b=v.battle,history=b.rounds,last=history[history.length-1]||v.previous
        const send=(action:"order"|"restart"|"current",order?:Order)=>{
            load(p,()=>puzzle(mode,action,state,order),draw,refresh)
        }
        const name=fmt(c.puzzle,c[mode],v.title,v.date)
        text(panel,name,0,287,800,31,ink,true)
        if(state.newPeriod)key(panel,"puzzleCurrent",c.current,488,285,179,()=>send("current"),"ink",70)
        const openers=state.openers.map(o=>orderName(b.units,b.skills,o))
        const record=openers.length?fmt(c.openers,openers.length,openers.slice(-3).join("、")):c.try
        if(!v.done){
            text(panel,v.goal,-288,228,530,27,wine,true)
            text(panel,fmt(c.budget,b.round,v.budget-v.used,v.alive),278,228,555,25,teal,true)
            choices(panel,b.units,v.numbers,b.skills,b.mana[0],o=>send("order",o),v.hint,uiCopy.Duel.lock,v.lord)
            const recent=v.used?fmt(c.lastOrders,...last.orders.map(o=>orderName(last.start,b.skills,o)),totals(last)):undefined
            text(panel,recent||(openers.length?record:c.fixed),0,-182,1100,24,faded,true)
            if(last)key(panel,"puzzleLog",c.record,-419,-262,234,()=>showLog(p,{log:last},b.skills,v.title,totals(last)),"plain")
            if(v.used)key(panel,"puzzleRestart",c.restart,-162,-262,228,()=>send("restart"))
            return
        }
        text(panel,v.won?c.won:c.lost,0,170,620,54,v.won?teal:wine,true)
        text(panel,v.goal,0,95,940,31,ink,true)
        text(panel,fmt(c.complete,v.used,v.alive,b.units.find(u=>u.id===v.lord).hp),0,38,1000,28,teal,true)
        text(panel,record,0,-42,1060,27,ink,true)
        history.forEach((log,i)=>{
            const w=Math.min(287,1060/history.length)
            key(panel,"puzzleRound"+i,fmt(c.round,log.round)+"  ›",(i-(history.length-1)/2)*w,-133,w-15,
                ()=>showLog(p,{log},b.skills,v.title,totals(log)),"ink")
        })
        key(panel,"puzzleRestart",c.restart,0,-252,381,()=>send("restart"),"red")
    }
    refresh()
}
