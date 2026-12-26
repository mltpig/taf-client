import {box,button,plaque,surface,text,theme} from "./BrushUi"
import {clear,key,veil,ink,wine,teal,paper,faded} from "./DuelPages"
import {formatCopy as fmt,uiCopy} from "./ModuTables"
import type {Attack,Order,Round,Skill,Unit} from "./DuelService"
import type {EventTurn} from "./StoryPracticeService"

export function sheet(parent:cc.Node,name:string,back?:()=>void){
    const p=veil(parent,name)
    p.zIndex=180
    plaque(p,0,0,1220,674,"paper")
    key(p,"practiceBack",uiCopy.Duel.back,-512,278,145,()=>{clear(p);back?.()},"plain",80)
    return p
}

export async function load<T>(parent:cc.Node,job:()=>Promise<T>,done:(data:T)=>void,retry?:()=>void){
    if(parent.getChildByName("practiceBusy"))return
    const c=uiCopy.StoryPractice,p=veil(parent,"practiceBusy",150)
    p.zIndex=200
    const badge=plaque(p,0,0,738,218,"paper")
    const title=text(badge,c.loading,0,15,680,30,ink,true)
    let data:T
    try{data=await job()}
    catch(e){
        if(!cc.isValid(p,true))return
        title.string=e.status===400?e.message:e.status===409?(retry?c.refresh:c.old):c.failed
        title.node.y=43
        key(badge,"practiceDismiss",uiCopy.Duel.back,retry?-152:0,-47,222,()=>clear(p))
        if(retry)key(badge,"practiceReload",c.retry,152,-47,245,()=>{clear(p);retry()},"red")
        return
    }
    if(!cc.isValid(p,true))return
    clear(p)
    done(data)
}

export function unitName(units:Unit[],id:number){return units.find(u=>u.id===id)?.name||""}
export function orderName(units:Unit[],skills:Skill[],o:Order,auto=false){
    const d=uiCopy.Duel
    return auto?d.skipped:o.skill?fmt(uiCopy.StoryPractice.selected,skills.find(s=>s.id===o.skill)?.name,unitName(units,o.target)):d.pass
}
export const damage=(e:Attack)=>e.hits.reduce((n,h)=>n+h.damage,0)
export const shield=(e:Attack)=>e.hits.reduce((n,h)=>n+(h.absorbed||0),0)
export const last=(e:Attack)=>e.hits[e.hits.length-1]
export const move=(e:Attack,units:Unit[])=>e.kind==="ultimate"?units.find(u=>u.id===e.hero).ultimate:uiCopy.Duel.basic

// Read only published end values. Never roll effects or infer the next opening.
export function endOf(t:Round,u:Unit){
    let {hp,rage}=u
    for(const e of t.events){
        if(e.hero===u.id)rage=e.rage
        if(e.target===u.id){hp=last(e).hp;rage=last(e).rage}
    }
    return {hp,rage}
}
export function totals(t:Round){
    const alive=t.start.filter(u=>endOf(t,u).hp>0),allies=alive.filter(u=>u.id>0).length
    const incoming=t.events.filter(e=>e.target>0)
    return fmt(uiCopy.StoryPractice.survived,allies,alive.length-allies,
        incoming.reduce((n,e)=>n+damage(e),0),incoming.reduce((n,e)=>n+shield(e),0))
}

// Both past-turn practice and timed questions select only an intent. Server
// unit ids (including negative enemies), positions and costs stay intact.
export function choices(p:cc.Node,units:Unit[],numbers:number[],skills:Skill[],mana:number,
    send:(order:Order)=>void,help:string,submit:string,lord?:number){
    const c=uiCopy.StoryPractice,d=uiCopy.Duel
    let content:cc.Node
    const draw=(s?:Skill,target=0)=>{
        clear(content)
        const panel=content=box(p,"practiceOrders",0,0,1,1)
        const color=(id:number)=>id>0?teal:wine
        for(const side of [1,-1]){
            const allies=side===1
            const y=allies?62:159
            text(panel,allies?d.ally:d.enemy,-539,y,71,24,color(side),true)
            units.filter(u=>side*u.id>0).sort((a,b)=>numbers[a.cell]-numbers[b.cell]).forEach((u,i)=>{
                const can=!!s&&u.hp>0&&(s.aim==="ally")===allies,active=target===u.id
                const tile=button(panel,"practiceUnit"+u.id,-395+i*215,y,206,89,()=>{if(can)draw(s,active?0:u.id)})
                surface(tile,0,0,201,85,active?color(side):can?theme.tint:paper,10,can?color(side):undefined)
                const name=fmt(c.seat,numbers[u.cell],u.name)
                text(tile,u.id===lord?fmt(c.lord,name):name,0,18,191,25,active?paper:color(side),true)
                text(tile,u.hp?fmt(c.stats,u.hp,u.rage):c.fallen,0,-17,194,22,active?paper:ink)
                if(!u.hp)tile.opacity=116
            })
        }
        const info=s?fmt(c.selected,s.hint,target?unitName(units,target):s.aim==="ally"?fmt(d.target,d.ally):c.foe):help
        text(panel,info,0,-19,1114,25,s?teal:ink,true)
        text(panel,fmt(c.mana,mana),-479,-96,173,26,teal,true)
        skills.forEach((v,i)=>{
            const on=v===s,ok=v.cost<=mana,w=944/skills.length
            const n=button(panel,"practiceSkill"+v.id,96+(i-(skills.length-1)/2)*w,-96,w-12,85,()=>{if(ok)draw(on?undefined:v)})
            surface(n,0,0,w-15,79,on?teal:paper,13,ok?teal:theme.line)
            text(n,fmt(c.cost,v.name,v.cost),0,0,w-23,27,on?paper:ok?ink:faded,true)
            if(!ok)n.opacity=128
        })
        key(panel,"practicePass",d.pass,81,-263,185,()=>send({skill:0,target:0}),"ink")
        const go=key(panel,"practiceSubmit",submit,391,-263,330,()=>{if(s&&target)send({skill:s.id,target})},"red")
        go.getComponent(cc.Button).interactable=!!target
        if(!target)go.opacity=113
    }
    draw()
}

export function explain(turn:EventTurn){
    const c=uiCopy.StoryPractice,t=turn.log,seal=turn.seal,base=seal?.baseline
    const name=(id:number)=>unitName(t.start,id)
    if(base)return fmt(c.baseline,name(base.hero),name(base.target),move(base,t.start))
    const index=t.events.findIndex((e,i)=>turn.protected?.[i]&&(!seal||shield(e)>0))
    if(index>=0){
        const e=t.events[index]
        return fmt(c.guard,name(e.target),name(turn.protected[index]),name(e.hero),damage(e),shield(e))
    }
    return ""
}

export function showLog(parent:cc.Node,turn:EventTurn,skills:Skill[],heading:string,foot:string){
    const p=sheet(parent,"practiceLog"),c=uiCopy.StoryPractice,t=turn.log
    text(p,heading,17,281,840,32,ink,true)
    const orders=t.orders.map((o,i)=>orderName(t.start,skills,o,t.auto[i]))
    text(p,fmt(c.log,t.round,...orders),0,222,1120,25,teal,true)
    t.events.forEach((e,i)=>{
        const y=174-i*38,on=i===turn.seal?.index,origin=turn.protected?.[i]
        if(on||!(i%2))surface(p,0,y,1110,38,on?theme.tint:paper,4)
        const name=(id:number)=>unitName(t.start,id)
        const defense=origin?fmt(c.protected,name(origin)):e.guard?uiCopy.Duel.guarded:""
        text(p,fmt(c.strike,name(e.hero),move(e,t.start),name(e.target)),-313,y,453,24,e.hero>0?teal:wine,true,true)
        text(p,defense,42,y,217,22,faded,true)
        text(p,fmt(c.impact,damage(e),shield(e),last(e).hp?fmt(c.rage,last(e).rage):c.out),337,y,399,24,ink,true)
    })
    const note=explain(turn)||totals(t)
    if(note!==foot)text(p,note,0,-231,1080,26,teal,true)
    text(p,foot,0,-286,1080,25,ink)
}
