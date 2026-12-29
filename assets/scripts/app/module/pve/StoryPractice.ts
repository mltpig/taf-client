import {box,button,surface,text,theme} from "./BrushUi"
import {clear,key,ink,wine,teal,paper,faded} from "./DuelPages"
import {formatCopy as fmt,uiCopy} from "./ModuTables"
import type {Room,Round} from "./DuelService"
import {Comparison,Highlight,ReportRef,getReport} from "./StoryPracticeService"
import {sheet,load,choices,orderName,unitName,damage,shield,last,move,endOf,totals,explain,showLog} from "./StoryPracticePanel"

type Playback=(round:Round,onlyAbsorption:boolean)=>void

export function resultReview(p:cc.Node,room:Room&{review?:Highlight},summary:string,run:(n:number)=>void){
    const c=uiCopy.StoryPractice,h=room.review,t=room.battle.rounds[h?.round-1],a=t?.events[h.index]
    if(!a){
        text(p,summary,0,145,997,27,theme.coral,true)
        if(room.battle.rounds.length)text(p,c.old,270,221,351,25,faded,true)
        return
    }
    const name=(id:number)=>unitName(t.start,id)
    const o=t.orders[0],ward=room.battle.skills.some(s=>s.id===o.skill&&s.mode==="ward")
    const amount=ward&&t.events.filter(e=>e.target===o.target).reduce((n,e)=>n+shield(e),0)
    let line=fmt(c.line,t.round,name(a.hero),move(a,t.start),name(a.target),damage(a),last(a).hp?"":c.ko)
    if(amount&&room.battle.winner===0){
        const hp=endOf(t,t.start.find(u=>u.id===o.target)).hp
        line=h.protected&&a.target===o.target?fmt(c.guarded,t.round,name(o.target),name(h.protected),name(a.hero),amount,hp):
            fmt(c.ward,t.round,name(o.target),amount,hp)
    }
    const tip=text(p,summary,-276,248,425,26,ink,true)
    if(summary.length>16){
        tip.enableWrapText=true
        tip.node.y=255
        tip.node.height=66
    }
    text(p,h.sealRound?fmt(c.earned,h.sealRound,h.name):fmt(c.goal,h.name,h.goal),-276,201,426,24,teal,true)
    text(p,line,0,146,990,28,theme.coral,true).node.name="practiceHighlight"
    key(p,"practiceReturn",h.rescueRound?fmt(c.rescue,h.rescueRound):c.change,280,225,321,()=>run(h.rescueRound||t.round))
}

export function openReport(parent:cc.Node,ref:ReportRef,round:number,known?:Round,play?:Playback,onClose?:()=>void){
    const c=uiCopy.StoryPractice
    const read=()=>getReport(ref,round,undefined,known)
    load(parent,read,data=>{
        if(data.readOnly)return showLog(parent,{log:data.log},data.skills,c.old,totals(data.log))
        const a=data.comparison,t=a.original.log,p=sheet(parent,"practiceChoose",onClose,0)
        const order=(i:number)=>orderName(t.start,a.skills,t.orders[i],t.auto[i])
        text(p,fmt(c.choose,round),0,283,690,35,ink,true)
        text(p,fmt(c.choice,order(0),order(1)),0,227,1090,25,theme.coral,true)
        key(p,"practiceLogOpen",uiCopy.Duel.history,463,282,221,()=>showLog(p,a.original,a.skills,c.history,totals(t)),"plain")
        choices(p,a.before,a.numbers,a.skills,a.mana,order=>{
            load(p,()=>getReport(ref,round,order,t),response=>{
                compare(p,response.comparison,play)
            })
        },c.tip,c.commit)
        const goal=a.original.seal?fmt(c.challenge,a.rule.next):fmt(c.goal,a.rule.name,a.rule.goal)
        text(p,goal,0,-183,1086,26,teal,true)
        if(!known)for(const d of [-1,1]){
            if(round+d<1||round+d>data.rounds)continue
            key(p,d<0?"practicePrevious":"practiceNext",d<0?c.previous:c.next,-306+d*126,-265,212,()=>{
                clear(p)
                openReport(parent,ref,round+d,undefined,undefined,onClose)
            },"plain")
        }
    })
}

function compare(parent:cc.Node,a:Comparison,play?:Playback){
    const c=uiCopy.StoryPractice,p=sheet(parent,"practiceCompare"),t=a.trial.log,orig=a.original.log
    const name=(id:number)=>unitName(t.start,id)
    const enemy=orderName(t.start,a.skills,t.orders[1],t.auto[1])
    text(p,fmt(c.compare,t.round,enemy),0,285,769,30,ink,true)
    const same=t.orders[0].skill===orig.orders[0].skill&&t.orders[0].target===orig.orders[0].target
    const seal=a.trial.seal
    const verdict=same?c.same:seal?fmt(c.mark,fmt(c.selected,a.rule.name,c[seal.kind])):fmt(c.goal,a.rule.name,a.rule.goal)
    const blocked=t.orders.find(o=>a.skills.some(s=>s.id===o.skill&&s.aim==="enemy")&&t.start.some(u=>u.id===o.target&&u.shield>0))
    const own=t.orders[0],skill=a.skills.find(s=>s.id===own.skill)
    const refilled=skill?.mode==="drain"&&t.start.find(u=>u.id===own.target).rage<a.rageMax&&
        t.events.some(e=>e.hero===own.target&&e.kind==="ultimate")
    const unused=skill?.mode==="ward"&&!t.events.some(e=>e.target===own.target&&shield(e))
    const note=blocked?fmt(c.blocked,name(blocked.target),a.skills.find(s=>s.id===blocked.skill).name):
        refilled?fmt(c.resisted,name(own.target)):unused?fmt(c.missed,name(own.target)):explain(a.trial)||explain(a.original)

    // Align by actor even if a defeat removed an action in one timeline.
    const ids=Array.from(new Set([...orig.events,...t.events].map(e=>e.hero)))
    const hasEnd=!!(a.result&&a.projection)
    let rows:cc.Node,ending=hasEnd&&!same
    const draw=(state:boolean)=>{
        clear(rows)
        rows=box(p,state?"practiceStatus":"practiceActions",0,0,1,1)
        if(ending){
            text(rows,a.projection.skipped?fmt(c.changedEnd,a.projection.skipped):c.projectionHelp,0,-205,1130,23,faded,true)
        }else{
            text(rows,verdict,-300,-205,549,24,teal,true)
            text(rows,note||fmt(c.challenge,a.rule.next),280,-205,581,24,theme.coral,true)
        }
        key(rows,"practiceToggle",state?c.steps:c.state,465,281,231,()=>draw(!state),"plain")
        for(const turn of [a.original,a.trial]){
            const log=turn.log,trial=turn===a.trial,x=trial?291:-291,color=trial?teal:theme.coral
            const title=fmt(trial?c.newOrder:c.oldOrder,orderName(log.start,a.skills,log.orders[0],log.auto[0]))
            const label=button(rows,trial?"trialLog":"officialLog",x,229,551,57,()=>showLog(p,turn,a.skills,title,totals(log)))
            surface(label,0,0,551,53,trial?theme.strong:wine,9)
            text(label,title+"  ›",0,0,520,27,paper,true)
            const list=state?a.before.map(u=>u.id):ids
            list.forEach((id,i)=>{
                const y=179-i*35
                const e=log.events.find(e=>e.hero===id),other=(trial?orig:t).events.find(e=>e.hero===id)
                const before=a.before.find(u=>u.id===id)
                const end=endOf(log,log.start.find(u=>u.id===id))
                const peer=endOf(trial?orig:t,(trial?orig:t).start.find(u=>u.id===id))
                const changed=state?end.hp!==peer.hp||end.rage!==peer.rage:!other||!e||e.target!==other.target||
                    e.kind!==other.kind||damage(e)!==damage(other)||shield(e)!==shield(other)||last(e).rage!==last(other).rage
                if(changed||i%2===0)surface(rows,x,y,556,35,changed?theme.tint:theme.panel,4)
                if(state||!e){
                    const line=state?fmt(c.detail,before.name,before.hp,end.hp,before.rage,end.rage):fmt(c.noMove,name(id))
                    text(rows,line,x,y,535,23,changed?color:faded,changed)
                    return
                }
                const line=fmt(c.strike,name(id),move(e,log.start),name(e.target))
                const impact=fmt(c.impact,damage(e),shield(e),last(e).hp?fmt(c.rage,last(e).rage):c.out)
                text(rows,line,x-119,y,302,23,changed?color:ink,changed,true)
                text(rows,impact,x+153,y,236,23,changed?color:ink,changed)
            })
            const end=trial?a.projection:a.result
            const info=ending?fmt(c.ending,trial?c.guessEnd:c.originalEnd,end.rounds,
                end.winner===0?c.endWin:end.winner===1?c.endLoss:c.tied,end.alive[0],end.hp[0]):totals(log)
            text(rows,info,x,-169,551,24,color,true)
        }
        if(hasEnd){
            key(rows,"practiceEnding",ending?c.currentRound:c.project,play?0:-193,-271,286,()=>{
                ending=!ending
                draw(state)
            },"ink",70)
        }
    }
    draw(false)
    const clip=t.events.some(e=>e.target>0&&shield(e)>0)
    if(play)key(p,"practicePlay",clip?c.clip:c.play,hasEnd?-365:-195,-271,327,()=>play(t,clip))
    key(p,"practiceAgain",c.again,hasEnd?(play?365:193):(play?195:0),-271,330,()=>clear(p),"red")
}

// Clip at action boundaries. Each cut starts with the exact public hit,
// meter and rage changes preceding it. Keep the original timing within a hit.
export function absorbedClips(t:Round,hold:number){
    const units=t.start.map(u=>({...u})),clips:Round[]=[]
    for(const e of t.events){
        const hero=units.find(u=>u.id===e.hero),target=units.find(u=>u.id===e.target)
        if(target.id>0&&shield(e)){
            const durationMs=e.end-e.at
            clips.push({...t,start:units.map(u=>({...u})),durationMs,
                playbackMs:durationMs+(e.kind==="ultimate"?hold:0),
                events:[{...e,at:0,end:durationMs,hits:e.hits.map(h=>({...h,at:h.at-e.at}))}]})
        }
        hero.rage=e.rage
        target.hp=last(e).hp
        target.rage=last(e).rage
        target.shield-=shield(e)
        if(e.heroMeter!=null)hero.meter=e.heroMeter
        if(e.targetMeter!=null)target.meter=e.targetMeter
    }
    return clips
}
