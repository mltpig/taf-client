// 百灯照夜. The corolla is a single lamp suspended above the formation.
// Each ray belongs to a reported target and each pulse to a reported beat.
import type {SpellView} from "./SpellScene"

type Pen=CanvasRenderingContext2D
type Seat=SpellView["targets"][number]
const gold="#ffe299",white="#fffceb",ink="#351827"
const {min,max,sin,PI}=Math
function ease(t:number){
    t=max(0,min(1,t))
    return t*t*(3-2*t)
}

function glow(c:Pen,x:number,y:number,w:number,h:number,colour:string){
    c.save()
    c.translate(x,y)
    c.scale(w,h)
    const g=c.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,colour)
    g.addColorStop(1,"rgba(255,124,71,0)")
    c.fillStyle=g;c.fillRect(-1,-1,2,2)
    c.restore()
}
function trace(c:Pen,colour:string,w:number){
    c.lineWidth=w;c.strokeStyle=colour;c.stroke()
}
function dot(c:Pen,x:number,y:number,r:number,colour:string){
    c.beginPath();c.arc(x,y,r,0,2*PI);c.fillStyle=colour;c.fill()
}

// A curved, folded petal. The pale ridge of the fold catches the wick,
// while the dry vein of each outward-facing petal is nearly black at its tip.
function petal(c:Pen,x:number,y:number,breadth:number,roll:number,near:boolean){
    c.save()
    c.rotate(Math.atan2(y,x))
    c.scale(Math.sqrt(x*x+y*y)/100,breadth/20)
    const rim=c.createLinearGradient(0,0,98,-7)
    rim.addColorStop(0,near?"#721c38":"#ffae57")
    rim.addColorStop(.47,near?"#e86769":"#fff3ce")
    rim.addColorStop(.78,near?"#ffd2b4":"#f99f97")
    rim.addColorStop(1,"#b21e47")
    c.beginPath();c.moveTo(-5,0)
    c.bezierCurveTo(24,-5+roll,43,-33+roll,100,0)
    c.bezierCurveTo(85,-5,62,37+roll,-5,0)
    c.fillStyle=rim;c.fill()
    trace(c,ink,2.8)
    c.beginPath();c.moveTo(0,-1)
    c.bezierCurveTo(24,-5+roll,46,-33+roll,100,0)
    trace(c,"#fff5cc",2.4)
    c.bezierCurveTo(78,-5,61,12+roll,0,-1)
    c.fillStyle="rgba(255,251,205,.28)";c.fill()
    c.beginPath();c.moveTo(6,1)
    c.bezierCurveTo(45,roll+9,74,-6,99,0)
    c.bezierCurveTo(58,-10,43,roll+7,6,1)
    c.fillStyle=near?"#9b254b":"#ce354d";c.fill()
    c.beginPath();c.moveTo(41,roll-10)
    c.quadraticCurveTo(61,roll-15,86,-5)
    trace(c,white,1)
    // Broken dry lines on the shadow side, aligned with the folded edge.
    c.beginPath();c.moveTo(16,3)
    c.bezierCurveTo(39,roll+14,61,9,88,4)
    c.bezierCurveTo(52,11,41,roll+14,16,3)
    c.fillStyle="#70243b";c.fill()
    c.beginPath();c.moveTo(33,8+roll*.6)
    c.quadraticCurveTo(57,roll+10,76,5)
    trace(c,"#ffd6ab",1.2)
    c.beginPath();c.moveTo(75,-8);c.quadraticCurveTo(96,-5,104,2)
    trace(c,ink,1.45)
    c.restore()
}

function lantern(c:Pen,t:number,bloom:number,flash:number){
    glow(c,0,-12,137,82,"rgba(255,125,82,.40)")
    const width=.45+.55*bloom
    for(const side of [-1,1]){
        c.save();c.scale(side,1)
        petal(c,28*width,-53+5*bloom,15,0,false)
        petal(c,58*width,-48+9*bloom,21,2,false)
        petal(c,91*width,-42+26*bloom,27,6,false)
        for(let i=0;i<4;i++){
            const x=width*(10+i*9),y=-14-23*bloom+i*4
            c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(14,-17,x,y)
            trace(c,"#d16836",1.45)
            dot(c,x,y,2,gold)
        }
        c.restore()
    }
    // Bright wick reflected in the oil. The outside flame leans and the
    // white heart stays pinned just above the mouth of the vessel.
    glow(c,0,-19,59,45,"rgba(255,204,71,.98)")
    const lean=7*sin(t*21)-2
    c.save();c.scale(1+.14*flash,1+.065*sin(t*28))
    c.beginPath();c.moveTo(0,0)
    c.bezierCurveTo(-33,-10,6,-44,lean,-64)
    c.bezierCurveTo(lean+1,-44,32,-16,0,0)
    const flame=c.createLinearGradient(0,0,0,-64)
    flame.addColorStop(0,"#fffecc");flame.addColorStop(.48,"#ffb025")
    flame.addColorStop(1,"#e95e25")
    c.fillStyle=flame;c.fill();trace(c,"#fff6ae",2)
    c.beginPath();c.moveTo(0,-3);c.quadraticCurveTo(-15,-16,lean*.44,-43)
    c.quadraticCurveTo(15,-14,0,-3)
    c.fillStyle="#fffef5";c.fill()
    c.restore()
    // Gilt foot, hanging beads and two loose cords.
    for(const side of [-1,1]){
        c.save();c.scale(side,1)
        for(let i=0;i<2;i++){
            const x=21+i*20,drift=sin(t*11+i)*5
            c.beginPath();c.moveTo(x,5)
            c.quadraticCurveTo(x,24,x+drift,35-i*8)
            trace(c,ink,2);trace(c,gold,.93)
            dot(c,x+drift,35-i*8,2.2,gold)
        }
        petal(c,99*width,-18+26*bloom+side*4*sin(9*t),19,-7,true)
        petal(c,73*width,-24+20*bloom,25,-5,true)
        petal(c,46*width,-28+12*bloom,21,1,true)
        c.restore()
    }
    c.beginPath();c.moveTo(-33,11);c.quadraticCurveTo(0,21,33,11)
    c.quadraticCurveTo(22,26,0,25);c.quadraticCurveTo(-22,26,-33,11)
    c.fillStyle=ink;c.fill();trace(c,gold,1.7)
    c.beginPath();c.moveTo(-19,18);c.quadraticCurveTo(-6,24,19,18)
    trace(c,"#ce7746",2)
    c.save();c.translate(0,17);petal(c,0,-31,16,0,true);c.restore()
    dot(c,0,26,4,"#fff8bd")
    glow(c,0,26,18+23*flash,15+24*flash,"rgba(255,206,86,.85)")
    // Detached rose tips lift in the heat. Their spacing is a function of
    // report time, including during a pause or a direct seek.
    for(let i=0;i<14;i++){
        const side=i%2?1:-1,u=(.59*i+t*1.27)%1
        const x=side*(39+65*u+16*sin(i*47+u*4)),y=-9-u*(31+18*sin(i*14))
        c.save();c.globalAlpha*=sin(PI*u)*bloom
        if(i%3)dot(c,x,y,1+(i%4)*.22,gold)
        else{
            c.translate(x,y);c.rotate(u*4+i)
            c.beginPath();c.moveTo(-6,1);c.quadraticCurveTo(0,-7,5,0)
            c.quadraticCurveTo(-2,3,-6,1);c.fillStyle="#da7180";c.fill()
            trace(c,"#ffdbc2",.9)
        }
        c.restore()
    }
}

function beam(c:Pen,x:number,y:number,dx:number,dy:number,reach:number,power:number,pulse:number){
    if(reach<=0)return
    const l=Math.sqrt(dx*dx+dy*dy)*reach
    c.save()
    c.translate(x,y)
    c.rotate(Math.atan2(dy,dx))
    const half=17+power*16
    const light=c.createLinearGradient(0,-half,0,half)
    light.addColorStop(0,"rgba(244,123,59,0)")
    light.addColorStop(.4,"rgba(255,161,73,.43)")
    light.addColorStop(.5,"rgba(255,242,159,.89)")
    light.addColorStop(.6,"rgba(255,171,82,.48)")
    light.addColorStop(1,"rgba(230,124,62,0)")
    c.fillStyle=light;c.fillRect(0,-half,l,2*half)
    c.beginPath();c.moveTo(0,0);c.lineTo(l,0)
    trace(c,"#ffd070",5+power*4);trace(c,white,2.4+power*2.2)
    for(const d of [-1,1]){
        c.beginPath();c.moveTo(0,0);c.lineTo(l,d*half*.59)
        trace(c,"#ffe6a3",.9)
        c.beginPath();c.moveTo(.24*l,d*5);c.lineTo(.78*l,d*7)
        c.lineTo(l*.67,d*5);c.fillStyle="#ed943d";c.fill()
    }
    glow(c,l,0,29,14,"rgba(255,234,133,.88)")
    if(pulse>0){
        // A soft pulse rides the thread instead of a second projectile.
        const n=l*pulse
        c.globalAlpha*=sin(PI*pulse)
        glow(c,n,0,l*.21,half*1.24,"rgba(255,207,109,.87)")
        glow(c,n,0,l*.16,12,"rgba(255,254,216,1)")
    }
    c.restore()
}

// A wash on the ground behind the target and a few sparks in front of
// the hem keep the beam readable without drawing through the face.
function ripple(c:Pen,p:Seat,front:boolean,sign:number){
    const {age,alpha,order}=p.hit
    const expand=1-(1-age)**3,r=(p.main?74:58)*(.39+.61*expand)
    c.save()
    c.translate(p.x,p.y-4);c.scale(sign,1)
    c.globalAlpha*=alpha*(1-.65*age)
    if(!front){
        glow(c,0,-8,r*1.6,r*.8,"rgba(255,187,58,.95)")
        c.beginPath();c.ellipse(0,0,r,12,0,PI,2*PI)
        trace(c,ink,7);trace(c,gold,2)
    }else{
        c.beginPath();c.ellipse(0,0,r,13,0,.1,3)
        trace(c,"#7a2631",4);trace(c,gold,2)
    }
    for(let j=0;j<9;j++){
        const dx=sin(j*16.89+order)*r
        const dy=-(.25+.5*(1+sin(j*31.91+order)))*(front?24:56)*(.24+expand)
        c.beginPath();c.moveTo(.68*dx,.52*dy);c.lineTo(dx,dy);c.lineTo(.71*dx+4,.59*dy)
        c.fillStyle=j%3?white:"#ffa849";c.fill()
        dot(c,dx*1.1,dy*1.2,1.4,gold)
    }
    c.restore()
}

export function drawLotus(v:SpellView){
    const {c,sign,targets,ms,at,wind,front,last}=v
    const live=targets.filter(p=>p.active)
    if(!live.length)return
    if(front){
        for(const p of live)if(p.hit)ripple(c,p,true,sign)
        return
    }
    const rise=ease((wind-.06)/.56),bloom=ease((wind-.19)/.64)
    if(!rise)return
    const t=(ms-at)*.001,close=ease((ms-last)/154)
    // Freeze the origin across partial knockouts. Place it closer to the
    // middle of the battlefield so the top UI cannot obscure the flame.
    const edge=min(...targets.map(p=>sign*p.x))
    const span=max(...targets.map(p=>sign*p.x))-edge
    const aim=sign*(edge+min(span*.16,56))
    // Keep the flame in the opening between the round counter and the
    // opponent's top ribbon, even if only their rear row remains.
    const x=v.width>=1100?max(433,min(v.width-433,aim)):aim
    const space=min(...targets.map(p=>p.y-p.height))
    const scale=min(1,max(.52,space/144))
    const y=max(69*scale,min(space*.62,98))+(1-rise)*40+3*sin(9*t)-8*close
    let peak=0
    for(const p of live){
        const next=p.beats.find(a=>a>ms)
        const reach=p.hit?1:next===undefined?0:ease((ms-next+162)/162)
        if(!reach)continue
        const pulse=p.hit&&next!==undefined?ease((ms-next+90)/90):0
        const power=p.hit?1-ease(p.hit.age*1.98):reach*.4
        peak=max(peak,power)
        c.save()
        c.globalAlpha*=(p.main?.88:.66)+power*.12
        beam(c,x,y+20*scale,p.x-x,p.y-p.height*.17-y-20*scale,reach,power,pulse)
        c.restore()
        if(p.hit)ripple(c,p,false,sign)
    }
    c.save()
    c.translate(x,y)
    const size=scale*(.57+.43*rise+.034*peak-.24*close)
    c.scale(sign*size,size);c.globalAlpha*=rise
    lantern(c,t,bloom*(1-close*.52),peak)
    c.restore()
}
