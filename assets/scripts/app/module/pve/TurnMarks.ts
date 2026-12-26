import type {Effect,Passive} from "./DuelService"
import type {BattleAction} from "./JadeService"

// The banner only describes the committed cast. Accumulation and immunity
// are always taken from the server's next targetMeter and immune fields.
export function opensBloom(u:{id:number,passive?:Passive},a:BattleAction){
    return u.passive?.condition==="afterBloom"&&a.hero===u.id&&a.kind==="ultimate"&&!a.immune&&!a.dodge
}
export function bloomReady(u:{id:number,passive?:Passive},previous:BattleAction[]){
    if(u.passive?.condition!=="afterBloom")return false
    for(let i=previous.length-1;i>=0;i--){
        const a=previous[i]
        if(a.target===u.id)return false
        if(opensBloom(u,a))return true
    }
    return false
}

const clamp=(v:number)=>Math.min(1,Math.max(0,v))
const ease=(v:number)=>{const t=clamp(v);return t*t*(3-2*t)}
const meterInk={block:"#A5D7FF",dodge:"#70FFEF",immune:"#DCADFF",crit:"#FF8579"}

// All positions are local to the caller's gauge. The notch is where one
// qualifying action can trigger the passive, including any duel bonus.
export function drawMeter(g:cc.Graphics,effect:Effect,meter:number,max:number,gain:number,w:number,y:number){
    const left=-w/2,ready=meter+gain>=max
    g.fillColor=cc.color(12,20,27,232)
    g.rect(left-1,y-1,w+2,7);g.fill()
    if(meter>0){
        g.fillColor=new cc.Color().fromHEX(meterInk[effect])
        g.rect(left,y,w*clamp(meter/max),4);g.fill()
    }
    g.fillColor=ready?cc.color(255,231,138):cc.color(255,251,240)
    const x=left+w*(1-gain/max)
    g.rect(x-1,y-1,2,7);g.fill()
    if(ready){g.circle(w/2+6,y+4,4);g.fill()}
}

// A single reaction lasts from the first to the last committed contact.
// The caller supplies the body's current centre, including any camera cut.
export function drawCounter(g:cc.Graphics,e:BattleAction,now:number,x:number,y:number,h:number,face:number){
    if(!(e.immune||e.dodge||e.block||e.crit))return
    const start=now-e.hits[0].at,end=now-e.hits[e.hits.length-1].at
    if(start< -60||end>=186)return
    const k=ease((start+60)/65)*ease(1-end/186)
    const a=Math.round(228*k)
    if(e.immune){
        // An unbroken seal, distinct from a ward that loses durability.
        for(const i of [-1,1]){
            g.strokeColor=cc.color(213,192,255,a)
            g.lineWidth=i<0?2:4
            g.ellipse(x,y,h*(.47+i*.044),h*(.61+i*.044));g.stroke()
        }
    }else if(e.dodge){
        for(const i of [-1,0,1]){
            g.strokeColor=cc.color(141,255,239,a)
            g.lineWidth=i?2:4
            g.moveTo(x,y+i*h*.17)
            g.lineTo(x+face*h*(i ? .72 : 1),y+i*h*.17-12);g.stroke()
        }
    }else{
        if(e.block){
            const b=x+face*h*.34
            g.strokeColor=cc.color(255,220,117,a)
            g.lineWidth=7
            g.moveTo(b,y-.44*h)
            g.quadraticCurveTo(b+face*h*.4,y,b,y+.46*h);g.stroke()
        }
        if(e.crit){
            const r=h*(.4+.31*clamp(start/120))
            for(let i=0;i<8;i++){
                const dx=Math.cos(i*Math.PI/4+.28),dy=Math.sin(i*Math.PI/4+.28)
                g.fillColor=cc.color(255,161,71,a)
                g.moveTo(x+r*dx,y+r*dy)
                g.lineTo(x+r*.55*dx-4*dy,y+r*.55*dy+4*dx)
                g.lineTo(x+r*.55*dx+4*dy,y+r*.55*dy-4*dx)
                g.close();g.fill()
            }
        }
    }
}
