// 千叶回风. A rising gust gathers loose leaves into three volleys. Each
// sword inherits its own seat's report time, even when the lead has fallen.
import type {SpellView} from "./SpellScene"

type Canvas=CanvasRenderingContext2D
type Seat=SpellView["targets"][number]
const {sin,cos,PI,min,max}=Math
const paper="#f6ffdb",jade="#77dcb2",ink="#092726"
const clamp=(t:number)=>min(1,max(0,t))
const ease=(t:number)=>clamp(t)**2*(3-2*clamp(t))
const seed=(i:number)=>{const n=sin(i*31.18+11.94)*86172.39;return n-Math.floor(n)}

function fill(c:Canvas,color:string|CanvasGradient){
    c.fillStyle=color;c.fill()
}
function stroke(c:Canvas,color:string,width:number){
    c.lineWidth=width;c.strokeStyle=color;c.stroke()
}

// The brush lifts at both ends. Alternating the fold exposes the light side
// of a twisting leaf. Small, distant leaves need only one pass.
function leaf(c:Canvas,x:number,y:number,angle:number,size:number,fold:number,k:number,lit=false){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(size*.01,size*.01*fold)
    const a=k%5
    c.beginPath();c.moveTo(-52,10)
    c.bezierCurveTo(-29,-14,-8,-16,11,-12)
    c.quadraticCurveTo(32,-9,50,-12)
    c.bezierCurveTo(19,-4,11,12,-24,6)
    c.quadraticCurveTo(-40,5,-52,10)
    fill(c,lit?paper:[ink,"#246348","#bcdfa2","#163a32","#59b48d"][a])
    if(size>24){
        c.beginPath();c.moveTo(-49,8)
        c.bezierCurveTo(-18,-4,5,-6,46,-11)
        c.bezierCurveTo(14,-1,5,10,-24,6);c.quadraticCurveTo(-37,6,-49,8)
        fill(c,lit?jade:a===2?"#438757":"#18745e")
        c.beginPath();c.moveTo(-60,14);c.bezierCurveTo(-25,-4,-6,-2,41,-10)
        stroke(c,a===2?ink:paper,1.8)
        if(size>46){
            c.beginPath();c.moveTo(-39,0);c.quadraticCurveTo(-24,-12,1,-12)
            c.moveTo(-20,-1);c.lineTo(-1,-9)
            c.moveTo(-9,-2);c.lineTo(13,-8)
            stroke(c,"#d9ffc5",1.2)
        }
    }
    c.restore()
}

// A curved wash pulls the eye up past the caster's shoulder. The individual
// blades orbit the tangent rather than translating as a single texture.
function gust(v:SpellView,scale:number){
    const {c,ms,at,first,last,wind,source,sign}=v
    const start=source.x*sign,base=source.y-source.height*.36
    const crest=min(base-66*scale,max(72*scale,base*.26))
    const ahead=min(...v.targets.map(p=>p.x*sign))
    const end=max(start+130*scale,ahead-66*scale)
    const age=(ms-at)/1000,launch=ease((wind-.03)/.9)
    const flow=(ms-at)/max(1,first-at)*.84
    const release=ease((ms-(last-170))/209)
    const power=ease(wind*4)*(1-release)
    if(!power)return
    const path=(t:number,offset:number)=>{
        const u=1-t
        const x=start-150*scale*u+(end-start)*t+scale*22*sin(2*PI*t)
        const y=base-(base-crest)*ease(t*1.37)+scale*(65*t*t*t+offset*sin(PI*t)*1.22)
        return {x,y}
    }
    c.save();c.globalAlpha*=power
    const alpha=c.globalAlpha
    for(let i=0;i<12;i++){
        const band=(seed(i)*56-28)+12*cos(i+age*7)
        c.globalAlpha=alpha*(i<3?.075:.32)
        c.beginPath()
        for(let j=0;j<=22;j++){
            const p=path((.13*seed(i)+j*.035)*launch,band)
            c.lineTo(p.x,p.y)
        }
        stroke(c,i<3?jade:i%3?"#bdeec6":ink,(i<3?25:seed(i)*1.9+.36)*scale)
    }
    for(let i=0;i<110;i++){
        const n=seed(i+3),depth=seed(i+23)
        const t=(n+flow*(.64+depth*.31))%1
        const ratio=ease((launch-t)*7)*ease(t*7)*(1-ease((t-.8)*5))
        if(!ratio)continue
        const spread=sin(age*8+i*2.1)*(34+65*seed(i+8))
        const p=path(t,spread),q=path(t+.01,spread)
        const theta=Math.atan2(q.y-p.y,q.x-p.x)+sin(i+age*7)*(.25+.94*(1-wind))
        const tilt=sin(i+age*9)
        c.globalAlpha=alpha*ratio*(.46+.54*depth)
        leaf(c,p.x,p.y,theta,(15+68*depth**3)*scale,(tilt>0?1:-1)*(.42+.9*Math.abs(tilt)),i,i%7===0)
    }
    c.restore()
}

// One long cut: translucent edge, dark ink spine and split dry-brush streaks.
function sword(c:Canvas,x:number,y:number,length:number,w:number,k:number){
    c.save();c.translate(x,y);c.scale(length/200,w/16)
    const wash=c.createLinearGradient(-200,0,0,0)
    wash.addColorStop(0,"rgba(51,159,137,0)")
    wash.addColorStop(.58,"rgba(68,221,165,.46)")
    wash.addColorStop(.88,"#aeffd2")
    wash.addColorStop(1,paper)
    c.beginPath();c.moveTo(-200,-15)
    c.quadraticCurveTo(-67,-31,4,0);c.quadraticCurveTo(-53,29,-200,8)
    fill(c,wash)
    // Keep the spine thin so the silhouette reads as a rolled leaf even
    // among the hairs of the brush.
    c.beginPath();c.moveTo(-148,12)
    c.bezierCurveTo(-98,12,-108,-25,-37,-8)
    c.quadraticCurveTo(-14,-1,5,0)
    c.bezierCurveTo(-77,21,-99,-1,-148,12)
    fill(c,"#0b4035")
    c.beginPath();c.moveTo(-136,9)
    c.bezierCurveTo(-93,-9,-86,-8,6,0)
    c.quadraticCurveTo(-63,8,-102,4)
    fill(c,"#78ce95")
    c.beginPath();c.moveTo(-179,14)
    c.bezierCurveTo(-96,6,-118,-18,9,0)
    c.quadraticCurveTo(-80,-7,-123,4)
    fill(c,paper)
    c.beginPath();c.moveTo(-113,-3);c.quadraticCurveTo(-86,-19,-34,-7)
    c.moveTo(-94,-3);c.lineTo(-63,-11)
    c.moveTo(-71,-5);c.lineTo(-51,-9)
    c.moveTo(-78,-1);c.lineTo(-60,5)
    stroke(c,"#e3ffda",1)
    for(let j=0;j<5;j++){
        const d=j%2?1:-1
        c.beginPath();c.moveTo(-117-81*seed(j+k),d*(7+13*seed(j+38+k)))
        c.lineTo(-11-88*seed(j+2+k),d*(1+6*seed(j+19)))
        stroke(c,j%3?paper:ink,.5+seed(j)*.9)
    }
    c.restore()
}

function volley(v:SpellView,p:Seat,beat:number,n:number,scale:number){
    const {c,ms,front,sign}=v
    const age=ms-beat,final=beat===v.last
    const span=n===0?275:179
    if(age < -span||age>=124)return
    const theta=(n%3===1?.47:n%3===2?1.06:.81)+.09*sin(Math.abs(p.id))
    const dx=p.x*sign,dy=p.y-p.height*.36
    const length=max(55*scale,min((p.main?344:289)*scale,(dy-55*scale)/sin(theta)))
    const t=clamp(1+age/span),u=clamp(age/124)
    const tail=1-ease(u)
    const weight=(p.main?1:.8)*(final?1.15:1)
    c.save();c.translate(dx,dy)
    if(front){
        if(!p.hit||p.hit.at!==beat){c.restore();return}
        // The point can pass the body but never cuts across an ally's face.
        c.beginPath();c.rect(-112*scale,-p.height*.085,254*scale,p.height*.82);c.clip()
    }
    const size=.40+.60*ease((t-.22)/.65)
    const a=c.globalAlpha*ease(t*2.7)*tail*(front&&!p.main?.75:1)
    // Reach the contact centre exactly at the reported beat. The leading
    // halves spend their remaining energy flying out to the other side.
    const travel=-length*(1-t*t)*.82+scale*(113-66*Number(!p.main))*(1-(1-u)**2)
    // Fan the first volley out of the shared crest before the leaves
    // straighten. The arc dissolves into the final, seat-specific tangent.
    if(n===0&&t<.78){
        const gather=1-ease((t-.34)/.44)
        const x=dx+travel*cos(theta),y=dy+travel*sin(theta)
        const from=sign*v.source.x
        const tx=from+(dx-from)*.68+(dy-350*scale)*.24-35*scale
        const ty=min(v.source.y,dy)*.26+42*scale
        c.translate((tx-x)*gather,(ty-y)*gather)
    }
    c.rotate(theta)
    if(!front){
        for(let j=0;j<15;j++){
            const k=n*93+j+Math.abs(p.id)
            const q=(j+seed(k)*.61)/15
            const f=sin(k+age*.012)
            const y=(j%2?1:-1)*(23+(j%4<2?8:45)*q+seed(k+161)*15)*scale
            const x=travel-q*length*(.34+.39*t)
            c.globalAlpha=a*(.56+.42*seed(k+4))
            leaf(c,x,y,.16+f*q*.53,(23+seed(k+11)**2*68)*scale*(1-q*.33),.99*sin(k+age*.008),k,j%6===4)
        }
    }
    c.globalAlpha=a
    const width=scale*weight*(.25+.75*size)
    const spanPx=front?min(length,scale*84+travel):length*size
    sword(c,travel,0,spanPx,front?12*width:20*width,n)
    if(!front){
        // Smaller blades slipstream either side of the leading point.
        const side=n%2?1:-1
        c.globalAlpha=a*.77
        c.rotate(side*.115)
        sword(c,travel-13*scale,side*19*scale,spanPx*.61,7*width,n+4)
        c.rotate(-side*.21)
        sword(c,travel-43*scale,-side*15*scale,spanPx*.49,5*width,n+2)
    }
    c.restore()
}

function fragments(v:SpellView,p:Seat,scale:number){
    const {c,sign,front}=v,h=p.hit
    if(!h)return
    const t=h.age,u=1-(1-t)**3
    const s=scale*(p.main?1:.79)*(h.at===v.last?1.23:1)
    c.save();c.translate(sign*p.x,p.y)
    const a=c.globalAlpha*(1-ease((t-.5)*2))*(p.main?1:.8)
    if(!front){
        c.globalAlpha=a
        const g=c.createRadialGradient(0,-27,0,0,-27,s*96)
        g.addColorStop(0,"rgba(236,255,210,.8)");g.addColorStop(.32,"rgba(115,207,147,.44)")
        g.addColorStop(1,"rgba(0,190,132,0)")
        c.fillStyle=g;c.fillRect(-96*s,-27-96*s,192*s,192*s)
    }
    for(let i=0;i<(front?10:9);i++){
        const k=i+Math.abs(p.id)+h.order*17+(front?37:0)
        const x=(seed(k)-.4)*(78+146*u)*s
        // Keep even the longest near leaf below the waist on the last beat.
        const y=s*((front?8:-15)-(front?27:95)*sin(PI*t)*seed(k+4))
        c.globalAlpha=a*(.52+.48*seed(k+8))
        if(i<6)leaf(c,x,y,i*1.8+u*2.7,(21+31*seed(k+2))*s,i%2?.8:-.81,k,i%3===0)
        else{
            c.beginPath();c.ellipse(x,y,4*s,1.5*s,k,0,2*PI)
            fill(c,k%3?ink:paper)
        }
    }
    c.restore()
}

export function drawLeaves(v:SpellView){
    if(!v.targets.some(p=>p.active))return
    const {c,sign}=v
    c.save();c.scale(sign,1)
    if(!v.front)gust(v,min(1.08,v.source.height/140))
    for(const p of v.targets){
        if(!p.active)continue
        const scale=min(1.09,p.height/140)
        for(let i=0;i<p.beats.length;i++)volley(v,p,p.beats[i],i,scale)
        fragments(v,p,scale)
    }
    c.restore()
}
