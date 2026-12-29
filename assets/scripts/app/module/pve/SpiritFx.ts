// All times are report times. A seat that is absent from later beats must
// never inherit the duration (or the painted subject) of a surviving seat.
import type {BattleAction} from "./JadeService"
import {skillFx} from "./SkillFx"

export const tide=10034,fire=10035,bell=10036,leaf=10037,bolt=10038,lamp=10039
export const clamp=(t:number)=>Math.min(1,Math.max(0,t))
export function smooth(t:number){
    t=clamp(t)
    return t*t*(3-2*t)
}

export function releaseAt(e:BattleAction){
    const first=e.hits[0].at
    return first-(first-e.at)*.41
}

export type Contact={
    target:number,main:boolean,at:number,age:number,alpha:number,order:number
}
export type Point={x:number,y:number}
export type SpiritFrame=ReturnType<typeof spiritFrame>

export function spiritFrame(e:BattleAction,ms:number){
    if(!e?.hits.length||ms<e.at||ms>=e.end)return null
    const big=e.kind==="ultimate",id=Math.abs(e.hero),fx=skillFx(id)
    const first=e.hits[0].at,last=e.hits[e.hits.length-1].at
    const release=releaseAt(e)
    const flight=(ms-release)/Math.max(1,first-release)
    const contacts:Contact[]=[]
    const volleys:{target:number,beats:number[]}[]=big&&(id===fire||id===leaf||id===lamp)?[]:null
    // Each event retains its own dodge and immunity. The flattened array
    // supplies the authoritative beat order including simultaneous contacts.
    const events=e.frame?.events
    let order=-1,beat=-1
    for(const h of e.hits){
        if(h.at>ms&&!volleys)break
        if(h.at!==beat){order++;beat=h.at}
        if(!h.damage&&!h.absorbed)continue
        const target=h.target
        const event=events?.find(a=>a.target===target)??e
        if(event.immune||event.dodge)continue
        // A single telegraph and trajectory per seat and time, even when
        // the report splits a strike into several damage components.
        if(volleys){
            let volley=volleys.find(v=>v.target===target)
            if(!volley)volleys.push(volley={target,beats:[]})
            const times=volley.beats
            if(times[times.length-1]!==h.at)times.push(h.at)
        }
        const elapsed=ms-h.at
        if(elapsed<0||elapsed>=fx.impactMs)continue
        const main=target===e.target
        const next=!h.hp&&e.hits.find(other=>other.at>h.at)
        const span=next?Math.min(next.at-h.at,fx.impactMs):fx.impactMs
        if(elapsed>=span)continue
        const age=elapsed/fx.impactMs
        const alpha=(main?1:fx.auxAlpha)*(1-smooth((elapsed/span-.68)/.32))
        // Keep only the newest strike at each seat. A shield and an HP
        // component at the same timestamp are one visual contact.
        const prior=contacts.findIndex(c=>c.target===target)
        const contact={target,main,at:h.at,age,alpha,order}
        if(prior<0)contacts.push(contact)
        else contacts[prior]=contact
    }
    const progress=clamp((ms-first)/(last-first+fx.impactMs))
    const wind=clamp((ms-e.at)/Math.max(1,first-e.at))
    return {id,big,fx,flight,contacts,progress,wind,last,ms,action:e,volleys}
}

// The brief initial pull follows the hand; the tip then accelerates into
// the reported impact. Coordinates are local to the tip, Y down, X forward.
export function trajectory(frame:SpiritFrame,dx:number,dy:number,t:number){
    const {id,big,fx}=frame
    const u=Math.pow(clamp(t),fx.flightPower)
    const high=id===fire?(big?Math.min(110,Math.abs(dx)*.19):42):id===lamp?31:id===leaf?21:id===tide?10:0
    const arc=4*u*(1-u)
    // On the upper lane a straight shot to the centre seat passes under
    // the front row's nameplate. Drop early and level out at the torso.
    const dive=big?0:smooth(dy/78)
    let y=dy*u+arc*((31+high*.34)*dive-high*(1-dive))
    if(id===leaf)y+=Math.sin(u*Math.PI*2)*16*arc
    if(id===bolt)y+=arc*10*Math.sin(5*u*Math.PI)
    return {x:dx*u,y}
}
