// Normal attacks follow the weapon tip. The three formation-wide spells
// have separate trajectories on the same two paint planes.
import {bell,bolt,Contact,fire,lamp,leaf,smooth,SpiritFrame,tide,trajectory} from "./SpiritFx"
import {inkStroke,drop,spray,fold} from "./CinemaCast"
import {Seat,spellView} from "./SpellScene"
import {drawLotus} from "./InkLotus"
import {drawLeaves} from "./InkLeaves"
import {drawFirefall} from "./InkFirefall"

type Canvas=CanvasRenderingContext2D
const pi=Math.PI,soot="#090910",paper="#fffdf3"
function noise(i:number){
    const n=Math.sin(i*51.76+11.2)*5628.72
    return n-Math.floor(n)
}
function line(c:Canvas,color:string,width:number){
    c.strokeStyle=color
    c.lineWidth=width
    c.stroke()
}

// Two passes of a loaded brush. The tip lifts to a point, leaving a broken
// paper vein between the halves. Positive bend rolls the blade downwards.
function blade(c:Canvas,x:number,y:number,angle:number,length:number,w:number,bend:number,feather=false){
    c.save()
    c.translate(x,y);c.rotate(angle);c.scale(length/100,w/20)
    c.beginPath();c.moveTo(0,0)
    c.quadraticCurveTo(23,bend-25,66,bend*.45-7)
    if(feather){c.lineTo(51,bend*.56-2);c.lineTo(77,bend*.41-5)}
    c.quadraticCurveTo(84,bend*.29-2,100,0)
    c.quadraticCurveTo(61,bend+7,44,bend*.48+10)
    if(feather){c.lineTo(58,bend*.47+3);c.lineTo(32,bend*.35+11)}
    c.quadraticCurveTo(9,bend*.3+11,0,0);c.fillStyle=soot;c.fill()
    c.beginPath();c.moveTo(-6,0);c.quadraticCurveTo(32,bend*.92,89,0)
    line(c,paper,1.77)
    if(feather){
        for(let j=0;j<8;j++){
            const u=.16+j*.071,b=2*bend*u*(1-u)
            c.beginPath();c.moveTo(u*100,b)
            c.quadraticCurveTo(u*100+7,b-2,100*u+16,b+(j%2?9:-9))
            line(c,paper,j%3?.91:1.52)
        }
    }
    c.restore()
}

function flame(c:Canvas,x:number,y:number,k:number){
    c.save()
    c.translate(x,y)
    c.beginPath();c.moveTo(0,2)
    c.bezierCurveTo(-21,-5,9,-20,k,-34)
    c.bezierCurveTo(3,-23,19,-5,0,2)
    c.fillStyle=soot;c.fill()
    c.beginPath();c.moveTo(0,1)
    c.quadraticCurveTo(-7,-5,k*.39,-17)
    c.quadraticCurveTo(8,-6,0,1)
    c.fillStyle=paper;c.fill()
    c.restore()
}

function projectile(c:Canvas,id:number,t:number){
    if(id===fire)blade(c,-32,9,-.25,65,22,-8,true)
    if(id===leaf){
        blade(c,-18,5,-.48,47,17,4)
        blade(c,-26,9,.21,28,10,4)
    }
    if(id===lamp){
        c.rotate(pi/2)
        flame(c,0,-4,Math.sin(t*7)*7)
        flame(c,7,18,-5)
    }
    if(id===bell){
        for(let i=0;i<3;i++){
            const r=11+i*5+t*5
            c.beginPath();c.moveTo(-18+i*9,-r)
            c.quadraticCurveTo(14+i*9,0,-18+i*9,r)
            line(c,soot,6-i*.5);line(c,paper,1.15)
        }
    }
    if(id===tide){
        c.beginPath();c.moveTo(-32,9)
        c.bezierCurveTo(-7,6,0,-30,22,-8)
        c.bezierCurveTo(6,-16,17,6,29,5)
        c.quadraticCurveTo(5,16,-32,9);c.fillStyle=soot;c.fill()
        line(c,paper,1.7);inkStroke(c,7,-14,-37,7,11,3)
    }
    if(id===bolt){
        fold(c,-34,6,7,-8,10,4)
        fold(c,7,-8,-2,5,9,1)
        fold(c,-2,5,29,-3,12,2)
    }
}

function flight(c:Canvas,frame:SpiritFrame,front:boolean,a:Seat,b:Seat,sign:number){
    const {id,fx,flight:t}=frame
    const tip=a.tip
    if(!tip||t<-.34||t>=1)return
    c.save();c.translate(tip.x,tip.y);c.scale(sign,1)
    if(front&&t<.15){
        const wind=smooth((t+.34)/.34)*(1-smooth(t/.15))
        inkStroke(c,0,0,-38*wind,-18*wind,11,3)
        drop(c,0,0,4.6*wind)
        drop(c,1,0,2*wind,paper)
    }
    if(front&&t>=0){
        const dx=sign*(b.x-tip.x),dy=b.y-tip.y-b.height*.52
        const point=(u:number)=>trajectory(frame,dx,dy,u)
        const head=point(t)
        const tail=Math.max(0,t-.34)
        // Drag uninterrupted strands along the sampled trajectory.
        // Repeating the brush bitmap at every sample leaves sawteeth.
        c.save()
        for(let j=0;j<9;j++){
            c.globalAlpha=fx.trailAlpha*(1.3+noise(j+1)*1.9)
            const d=(noise(j)-.5)*26
            const span=(t-tail)*(1-.39*noise(j+6))
            c.beginPath()
            for(let i=0;i<=16;i++){
                const u=t-span*i/16,p=point(u)
                const y=p.y+Math.sin(i*pi/17)*(d+2*Math.sin(i*.63+j))
                if(i&&noise(i*41+j)<.079)c.moveTo(p.x,y)
                else c.lineTo(p.x,y)
            }
            line(c,j%4?soot:paper,.58+noise(j+4)**3*3)
        }
        c.restore()
        const p=point(t-.018)
        c.translate(head.x,head.y);c.rotate(Math.atan2(head.y-p.y,head.x-p.x))
        projectile(c,id,t)
        spray(c,-17,1,26,.24+t*.45,id)
    }
    c.restore()
}

function splash(c:Canvas,frame:SpiritFrame,h:Contact,front:boolean){
    const {id}=frame,{main,age:t,order}=h
    const u=1-.74*(1-t)**2,r=(main?67:37)*(1+.63*u)
    const k=Math.abs(h.target)%7+order
    const foot=front?.24:.68
    for(let i=0;i<6;i++){
        const d=i%2?1:-1
        const x=d*r*(.39+.83*noise(i+5))
        const y=r*foot*((front?.44:0)-noise(i+2))
        inkStroke(c,0,0,x,y,(i<2?18:8)*(1-.57*t),i+k)
    }
    spray(c,0,0,r*(front?.29:.83),t,k)
    if(!front)return
    if(id===leaf||id===fire)for(let j=0;j<(main?6:3);j++){
        const x=(j%2?1:-1)*r*(.35+noise(j+k)*u)
        const y=-r*(.11+.24*noise(k-j))*u
        blade(c,x,y,j*.78+k+2*u,17,7,5,id===fire)
    }
    if(id===lamp){
        for(let i=0;i<(main?3:1);i++){
            const x=(main?(i-1)*39:(k%2?1:-1)*25)+Math.sin(6*t+i)*5
            flame(c,x,-3-13*u,5*Math.sin(5*t+k))
        }
    }
    if(id===bolt)fold(c,-24,-r*.44,2,0,10,4)
    if(id===tide)inkStroke(c,3,0,r*.56,-r*.53,17,5)
    if(id===bell)for(let i=0;i<2;i++){
        c.beginPath();c.ellipse(0,0,r+i*15,(r+i*15)*.19,0,.05,pi-.12)
        line(c,soot,6-i*2);line(c,paper,1.1)
    }
}

export function drawSpirit(c:Canvas,frame:SpiritFrame,front:boolean,party:Record<number,Seat>,
                           hero:number,target:number,dir:number,width=c.canvas.width,height=c.canvas.height){
    if(!frame)return
    if(frame.big){
        const v=spellView(c,front,frame,party,dir,width,height)
        if(!v)return
        c.save()
        c.lineJoin=c.lineCap="round"
        c.globalAlpha*=v.fade
        if(frame.id===lamp)drawLotus(v)
        if(frame.id===leaf)drawLeaves(v)
        if(frame.id===fire)drawFirefall(v)
        c.restore()
        return
    }
    const sign=Math.sign(hero),a=party[hero],p=party[target]
    if(!a||!p)return
    c.save()
    c.lineJoin=c.lineCap="round"
    flight(c,frame,front,a,p,sign)
    for(const h of frame.contacts){
        const seat=party[h.target*dir]
        if(!seat)continue
        const scale=Math.min(1,seat.height/134)*.59
        c.save()
        c.translate(seat.x,seat.y-seat.height*.52)
        c.scale(sign*scale,scale);c.globalAlpha*=h.alpha
        splash(c,frame,h,front)
        c.restore()
    }
    c.restore()
}
