import {box,surface,text,theme} from "./BrushUi"
import {clear,key,ink,teal,faded} from "./DuelPages"
import {formatCopy as fmt,tables,uiCopy} from "./ModuTables"
import {fieldFor} from "./MediumGuide"
import type {Order} from "./DuelService"
import {Cadence,Entry,PuzzleState,historyRound,notebook,puzzle} from "./StoryPracticeService"
import {sheet,load,choices,orderName,showLog,totals,unitName,move,damage} from "./StoryPracticePanel"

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
            surface(list,0,y,1117,90,i%2?theme.tint:theme.panel,10)
            const stage=stages[e.stage]
            text(list,fmt(uiCopy.Shanhai.level,e.stage+1),-444,y,193,24,teal,true)
            text(list,stage.name,-164,y,342,29,ink,true)
            text(list,uiCopy.Medium.auto,122,y,183,24,faded)
            key(list,"practiceHistory"+e.stage,c.history+"  ›",397,y,246,()=>history(p,stage.name,e),"jade",70)
        })
        if(max>1){
            text(list,fmt(c.page,page+1,max),0,-267,150,27,teal,true)
            for(const d of [-1,1])if(page+d>=0&&page+d<max){
                key(list,d<0?"practicePageBack":"practicePageNext",d<0?"‹":"›",d*184,-266,148,()=>draw(entries,page+d),"ink")
            }
        }
    }
    const refresh=(page:number)=>load(p,notebook,entries=>draw(entries.filter(e=>e.id&&stages[e.stage]),page),()=>refresh(page))
    refresh(0)
}

// One row per action, including multi-target ultimates. A read-only report
// must never send a player command or replace the current campaign state.
function history(parent:cc.Node,title:string,entry:Entry){
    const page=sheet(parent,"practiceLog"),c=uiCopy.StoryPractice,m=uiCopy.Medium
    let body:cc.Node
    const read=(round:number)=>load(page,()=>historyRound(entry,round),data=>{
        clear(body)
        body=box(page,"historyRound",0,0,1,1)
        const t=data.log,actions=t.actions
        text(body,title,-171,281,438,35,ink,true)
        text(body,fmt(uiCopy.Duel.playing,round,data.rounds),267,281,427,27,teal,true)
        const name=(id:number)=>unitName(t.start,id)
        actions.forEach((a,i)=>{
            const y=201-i*39,e=a.events[0]
            const opened=(a.opened||[]).concat(a.preOpened||[])
            const target=a.events.length>1?fmt(m.splash,a.events.length):name(e.target)
            const hit=a.events.reduce((n,event)=>n+damage(event),0)
            const note=opened.length?fmt(m.opened,fieldFor(opened[0]).name):
                e.guard?uiCopy.Duel.guarded:e.dodge?uiCopy.Duel.dodge:e.immune?uiCopy.Duel.immune:
                e.block?uiCopy.Duel.block:e.crit?uiCopy.Duel.crit:""
            surface(body,0,y,1108,38,i%2?theme.panel:theme.tint,4)
            text(body,fmt(c.strike,name(a.actor),move(e,t.start),target),-299,y,470,24,a.actor>0?teal:theme.coral,true,true)
            text(body,fmt(c.castDamage,hit),46,y,193,23,ink)
            text(body,note,253,y,212,23,theme.gold,true)
            text(body,fmt(m.channeling,m.energy,a.value[0],tables.channel[0].threshold),453,y,187,22,faded)
        })
        const survivors=actions[actions.length-1].after.filter(u=>u.hp>0)
        const allies=survivors.filter(u=>u.id>0).length
        text(body,fmt(c.remaining,allies,survivors.length-allies),0,-266,504,25,ink,true)
        if(round>1)key(body,"practicePrevious",c.previous,-413,-266,239,()=>read(round-1),"ink")
        if(round<data.rounds)key(body,"practiceNext",c.next,413,-266,239,()=>read(round+1),"jade")
    },()=>read(round))
    read(1)
}

function openPuzzle(parent:cc.Node,mode:Cadence){
    const p=sheet(parent,"practicePuzzle",undefined,mode==="daily"?2:4),c=uiCopy.StoryPractice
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
        p.getChildByName("battleScenery").active=!state.newPeriod
        if(state.newPeriod)key(panel,"puzzleCurrent",c.current,488,285,179,()=>send("current"),"ink",70)
        const openers=state.openers.map(o=>orderName(b.units,b.skills,o))
        const record=openers.length?fmt(c.openers,openers.length,openers.slice(-3).join("、")):c.try
        if(!v.done){
            text(panel,v.goal,-288,228,530,27,theme.coral,true)
            text(panel,fmt(c.budget,b.round,v.budget-v.used,v.alive),278,228,555,25,teal,true)
            choices(panel,b.units,v.numbers,b.skills,b.mana[0],o=>send("order",o),v.hint,uiCopy.Duel.lock,v.lord)
            const recent=v.used?fmt(c.lastOrders,...last.orders.map(o=>orderName(last.start,b.skills,o)),totals(last)):undefined
            text(panel,recent||(openers.length?record:c.fixed),0,-182,1100,24,faded,true)
            if(last)key(panel,"puzzleLog",c.record,-419,-262,234,()=>showLog(p,{log:last},b.skills,v.title,totals(last)),"plain")
            if(v.used)key(panel,"puzzleRestart",c.restart,-162,-262,228,()=>send("restart"))
            return
        }
        text(panel,v.won?c.won:c.lost,0,170,620,54,v.won?teal:theme.coral,true)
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
