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

// Both stages draw in foot space. A diffuse patch grounds loose sleeves,
// while the little contact core stays underneath the planted feet.
export function drawShadow(g:cc.Graphics,r:number){
    for(let i=0;i<12;i++){
        const size=1.08-i*.075
        g.fillColor=cc.color(9,18,26,Math.round(3+27*(i/11)**1.4))
        g.ellipse(-r*.09*size,1,r*size,r*.218*size)
        g.fill()
    }
}

export function drawFocus(g:cc.Graphics,r:number,ally:boolean){
    g.fillColor=ally?cc.color(41,218,170,67):cc.color(253,91,43,75)
    g.ellipse(0,0,r,r*.25);g.fill()
    for(const width of [5,2]){
        g.strokeColor=width===2?cc.color(255,233,151):cc.color(64,36,18,192)
        g.lineWidth=width
        g.ellipse(0,0,r,r*.25);g.stroke()
    }
    g.fillColor=cc.color(255,237,156)
    for(const side of [-1,1]){
        const x=side*(r+6)
        g.moveTo(x,6);g.lineTo(x+9,0);g.lineTo(x,-6);g.lineTo(x-9,0)
        g.close();g.fill()
    }
}

// Mirror the badge, never the values. The cut-out shield and crescent
// identify the guard and the medium even against a similar team colour.
export function drawVitals(g:cc.Graphics,w:number,ally:boolean,unit:{guard?:boolean,ranged:boolean},medium:boolean,
    hp:number,trail:number,shield:number,rage:number){
    const left=-w*.5,edge=ally?-1:1
    const jade=cc.color(84,233,158),vermilion=cc.color(255,103,78)
    const color=ally?jade:vermilion
    const gold=cc.color(255,228,118)
    const dark=cc.color(12,22,31,247)
    const fill=(n:number,y:number,h:number,c:cc.Color)=>{
        if(n<=0)return
        g.fillColor=c;g.rect(left,y,w*clamp(n),h);g.fill()
    }
    g.fillColor=dark
    g.roundRect(left-2,-8,w+4,17,3);g.fill()
    fill(1,0,7,cc.color(70,61,55))
    if(trail>hp)fill(trail,0,7,cc.color(255,200,117))
    fill(hp,0,7,color)
    fill(hp,5,2,cc.color(255,255,241,83))
    fill(shield,4,3,cc.color(255,249,198))
    fill(1,-6,4,cc.color(52,62,71))
    fill(rage,-6,4,rage>=1?gold:cc.color(255,177,55))
    // Keep the gold ready badge while a second charge fills over the first.
    // Only the painted width saturates. The label shows the full balance.
    if(rage>1)fill(rage-1,-6,4,cc.color(255,133,79))
    g.fillColor=dark
    for(let i=1;i<4;i++)g.rect(left+i*w/4-.8,-6,1.6,4)
    g.fill()
    const x=edge*(w/2+6)
    const disc=(dx:number,r:number,c:cc.Color)=>{
        g.fillColor=c;g.circle(x+dx,0,r);g.fill()
    }
    disc(0,12,dark)
    disc(0,10,rage>=1?gold:color)
    disc(0,8,dark)
    g.fillColor=rage>=1?gold:cc.Color.WHITE
    if(unit.guard){
        g.moveTo(x,5.5);g.lineTo(x+5,3.8);g.lineTo(x+4,-2)
        g.lineTo(x,-6);g.lineTo(x-4,-2);g.lineTo(x-5,3.8)
        g.close();g.fill()
    }else if(medium){
        disc(0,5.9,g.fillColor)
        disc(2.6,4.8,dark)
    }else if(unit.ranged){
        g.moveTo(x-edge*6,0);g.lineTo(x+edge*4,5);g.lineTo(x+edge*2,0);g.lineTo(x+edge*4,-5)
        g.close();g.fill()
    }else{
        g.moveTo(x,6);g.lineTo(x+4,0);g.lineTo(x,-6);g.lineTo(x-4,0)
        g.close();g.fill()
    }
}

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
