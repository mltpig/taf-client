// Whole-body Shen and Lu drawings. The time source is always the committed
// attack, including at double speed and when the hit lands between frames.
import type {BattleAction} from "./JadeService"
import type {PaperActor} from "./HuntPaper"

type Blade={id:string,wind:number,loft:number,holdMs:number,returnAt:number,glintMs:number,trail:number,accent:string}
type Reaction={step:number,guardReach:number,leadMs:number,lockMs:number,hurtMs:number,guardMs:number,crackMs:number,restMs:number,jolt:number,recoil:number}
export type SwordBook={
    film:{height:number,pages:number,frames:number[][],clips:Record<string,number[]>},
    reaction:Reaction,blades:Blade[]
}
type Seat={height:number,foot:cc.Vec2}
const clamp=(t:number)=>Math.min(1,Math.max(0,t))
const ease=(t:number)=>{t=clamp(t);return t*t*(3-2*t)}
const mix=(x:number,y:number,t:number)=>x+(y-x)*t

// Keep the director's wind-up, pause, stepping and ink trail. The body now
// comes from Shen's own film, including the first and last idle exposure.
const cuts:Record<string,string>={sweep:"shenWheel",rise:"shenRise",thrust:"shenPierce"}
export function swordPose(paper:PaperActor,home:Seat,to:Seat,dir:number,e:BattleAction,now:number,
    clip:string,interceptor:boolean){
    const book=paper.sword
    if(!book||!to||e.kind!=="normal")return null
    const {reaction,blades}=book,ordinal=e.frame?.normalIndex
    const weapon=ordinal==null?blades.find(b=>cuts[b.id]===clip):blades[1+ordinal%(blades.length-1)]
    if(!weapon)return null
    const cut=cuts[weapon.id],hit=e.hits[0].at
    const lead=clamp((now-e.at)/Math.max(1,hit-e.at))
    const advance=ease((lead-weapon.wind)/(1-weapon.wind))
    const back=clamp((now-hit)/Math.max(1,e.end-hit))
    const retreat=ease((back-weapon.returnAt)/(1-weapon.returnAt))
    const arrival=advance*(1-retreat)
    const hold=Math.min(weapon.holdMs,(e.end-hit)*.4)
    const t=now<hit?lead:clamp((now-hit-hold)/Math.max(1,e.end-hit-hold))
    const phase=now<hit?0:t<.3?1:2
    const progress=phase===0?lead:phase===1?t/.3:(t-.3)/.7
    const guarded=interceptor&&e.guard
    const meet=to.foot.x-dir*(guarded?reaction.step+to.height*reaction.guardReach:0)
    const tip=paper.bladeTip(cut,home.height)
    const x=mix(home.foot.x,meet-dir*tip.x,arrival)
    const y=mix(home.foot.y,to.foot.y,arrival)+weapon.loft*Math.sin(Math.PI*(retreat||advance))
    return {x,y,clip:cut+phase,progress,advance:arrival,weapon,meet,contactY:to.foot.y+tip.y}
}

// A registered guard moves ahead of the strike. Do not use the final damage
// or the end-of-cast shield to decide a reaction before the contact.
export function defendPose(paper:PaperActor,seat:Seat,id:number,dir:number,e:BattleAction,now:number,broken:number){
    const book=paper.sword
    if(!book||!e||e.kind!=="normal"||e.target!==id||now>=e.end)return null
    const {film,reaction:r}=book
    const hit=e.hits[0],age=now-hit.at,move=e.guard?r.step:0
    let key:string,t:number,step:number
    if(age<0){
        if(!e.guard||-age>r.leadMs)return null
        t=1+age/Math.max(1,Math.min(r.leadMs,hit.at-e.at))
        key="step";step=move*ease(t)
    }else{
        if(!hit.damage&&!hit.absorbed)return null
        const crack=broken>=hit.at&&broken<=now
        const power=crack?"crack":e.block?"lock":e.guard?"guard":"hurt"
        const span=r[power+"Ms"],elapsed=crack?now-broken:age
        const recover=clamp((elapsed-span)/r.restMs)
        if(recover>=1)return null
        const kneel=crack||power==="hurt"
        const push=power==="lock"?r.jolt*Math.sin(Math.PI*clamp(age/r.lockMs)):
            (kneel?r.recoil+move:r.jolt)*ease(elapsed*1.6/span)
        step=(move-push)*(1-ease(recover))
        key=recover>0?(kneel?"stand":"recover"):power
        t=recover||clamp(elapsed/span)
    }
    if(paper.illustrated){
        // Keep Lu's guard timing and footwork on his new costume. The four
        // impact drawings live in the same film as his hammer swings.
        paper.sample("defend_"+key,t)
    }else{
        const strip=film.clips[key]
        paper.drawSword(strip[Math.round(clamp(t)*(strip.length-1))])
    }
    return {x:seat.foot.x+dir*step,y:seat.foot.y}
}

export function swordTrail(g:cc.Graphics,pose:ReturnType<typeof swordPose>,dir:number,dt:number,height:number){
    const {weapon:w,meet:x,contactY:y}=pose
    if(dt< -48||dt>w.glintMs)return
    const t=clamp(dt/w.glintMs),opacity=dt<0?1+dt/48:1-t*t
    const k=height/150,l=w.trail*k
    const angle=w.id==="rise"?1.14:w.id==="thrust"?0:-.12
    const c=Math.cos(angle),s=Math.sin(angle)
    const px=(a:number,b:number)=>x+dir*(a*c-b*s),py=(a:number,b:number)=>y+a*s+b*c
    const bend=w.id==="thrust"?0:(w.id==="rise"?66:26)*k*(1+t*.32)
    for(let i=0;i<3;i++){
        const color=[w.accent,"#FFB350","#FFFCE2"][i]
        const width=[19,9,4][i]*k*(w.id==="thrust"?.5:1)
        const ink=new cc.Color().fromHEX(color)
        ink.a=Math.round(opacity*(i?232:146))
        g.fillColor=ink
        const a=-l*.73,b=-bend,u=l*(.41+t*.16),v=-bend*.21
        const p=-l*.14,q=bend*.63
        g.moveTo(px(a,b),py(a,b))
        g.quadraticCurveTo(px(p,q+width),py(p,q+width),px(u,v),py(u,v))
        g.quadraticCurveTo(px(p,q-width),py(p,q-width),px(a,b),py(a,b))
        g.fill()
    }
}
