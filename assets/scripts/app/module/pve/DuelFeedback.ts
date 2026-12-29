import type {Attack} from "./DuelService"
import {clamp,ease,InkPen,InkScene} from "./HuntInk"
import {score} from "./HuntCastScore"

// Bite, follow-through, catch the weight, then a small counter-movement.
// The time comes from the hit, so a held report also holds the recoil.
export function recoilWeight(t:number){
    if(t<0||t>=1)return 0
    if(t<.16)return .62+.38*ease(t/.16)
    if(t<.74)return 1-1.065*ease((t-.16)/.58)
    return -.065*(1-ease((t-.74)/.26))
}

const dyes:Record<string,{dark:number,light:number}>={
    river:{dark:0x176375,light:0x96ffef},storm:{dark:0x3844a0,light:0xbde5ff},
    wildfire:{dark:0xb4331c,light:0xffbb54},chord:{dark:0x893566,light:0xffb5de},
    venom:{dark:0x2f6451,light:0xccf48c},echo:{dark:0x86532e,light:0xffed9e},
    cross:{dark:0x93202c,light:0xff9974},shatter:{dark:0x653f36,light:0xffcc76}
}

// A second, fine brush follows the eight large painted spell keys. Each
// entry is radius in hundredths of standing height, sweep and ink pressure.
// The first five close on the target. Key 5 is exactly the first contact.
const wash=[
    [64,.17,0],[58,.28,.16],[51,.37,.32],[43,.5,.52],[31,.48,.68],
    [14,.33,1],[27,.49,.96],[39,.56,.88],[48,.55,.74],[54,.47,.64],
    [58,.4,.56],[61,.32,.48],[64,.26,.36],[66,.19,.25],[68,.13,.13],[69,.08,0]
]

// Reuse the stage's graphics and one pen. The extra ink has no timer, sprite
// allocation, random state or history that can survive a seek or a rematch.
export class DuelWash {
    private readonly pen=new InkPen()

    // A single release splits into brush strokes. Every tip reaches its
    // own seat on the first beat, then each remaining beat bursts locally.
    spread(g:cc.Graphics,s:InkScene,e:Attack,face:number,from:cc.Vec2,foot:cc.Vec2,h:number,alpha:number){
        if(s.index>=e.hits.length||s.end>=175||!alpha)return
        const p=this.pen,dye=score[s.id]||dyes[e.hits[0].fx]||dyes.echo
        const flight=s.flight,fade=1-ease(s.age/118),arc=44
        if(flight&&fade){
            const x=from.x+face*h*.37,y=from.y+h*.54
            const dx=foot.x-x,dy=foot.y+h*.51-y
            const t=flight,u=clamp(1+s.age/s.flightMs-.67)
            const ax=x+u*dx,ay=y+u*dy+4*u*(1-u)*arc
            const bx=x+t*dx,by=y+t*dy+4*t*(1-t)*arc
            const cx=(ax+bx)*.5,cy=(ay+by)*.5+2*(t-u)**2*arc
            p.bind(g,0,0,1,1,alpha*fade)
            p.stroke(ax,ay,cx,cy,bx,by,16,dye.dark,.84,e.target)
            p.stroke(ax,ay,cx,cy,bx,by,7,dye.light,.96,e.target)
            p.stroke(ax,ay,cx,cy,bx,by,2,0xfff8e4)
            p.dot(bx,by,6,dye.light)
            p.dot(bx,by,3,0xffffff)
        }
        if(e.immune||e.dodge||s.index<0||s.dt>=144)return
        const t=s.dt/144,r=11+42*ease(t)
        p.bind(g,foot.x,foot.y+h*.51,h*.01,face,alpha*(1-t)*(e.block?.6:1))
        for(let i=0;i<6;i++){
            const a=i*Math.PI/3+s.index*.7+e.target
            const x=Math.cos(a),y=Math.sin(a),size=i%2?1.24:.85
            p.line(x*r*.5,y*r*.5,x*(r+22)*size,y*(r+22)*size,7,dye.dark)
            p.line(x*r*.32,y*r*.32,x*(r+21)*size,y*(r+21)*size,4,dye.light)
        }
        p.dot(0,0,14*(1-t),dye.light,.74)
        p.dot(0,0,9*(1-t),0xfff8e4)
    }

    draw(g:cc.Graphics,s:InkScene,attack:Attack,face:number,foot:cc.Vec2,h:number,alpha:number,
        kick?:[number,number,number]){
        const lead=156,tail=175
        if(s.age<=-lead||s.end>=tail||!alpha||attack.immune||attack.dodge)return
        const phase=s.age<0?5*(1+s.age/lead):5+10*clamp(s.age/(s.hits[s.hits.length-1]+tail))
        const i=Math.min(14,Math.floor(phase)),a=wash[i],b=wash[i+1],u=phase-i
        const radius=(a[0]+(b[0]-a[0])*u)*.01
        const sweep=a[1]+(b[1]-a[1])*u
        const pressure=a[2]+(b[2]-a[2])*u
        const kind=attack.hits[0].fx
        const dye=score[s.id]||dyes[kind]||dyes.echo
        const p=this.pen,blocked=!!attack.block
        const weight=blocked?.62:attack.crit?1.12:1
        const open=1-ease(s.dt/92)
        const angle=s.id*.71+phase*.108
        p.bind(g,foot.x,foot.y+h*.51,h*.01,face,alpha*pressure*weight)
        // Two broken arcs leave the face and the damage counter unobscured.
        // The trailing brush thins as the outer rim catches the moving tip.
        for(let j=0;j<2;j++){
            const r=radius*(j?89:100)*weight
            const start=angle+j*Math.PI,end=start+sweep*(j?1.22:1.7)
            const height=r*(kind==="river"?.62:.9)
            p.arc(0,0,r,height,start,end,2.6,dye.dark,.64)
            p.arc(0,0,r,height,start+.04,end+.08,1.35,dye.light,.94)
        }
        if(!kick||s.index<0||s.dt>=140)return
        // An actual impact fans out along its own force vector. Blocking
        // deflects these flecks upward instead of through the defender.
        const dt=s.dt/140,travel=1-(1-dt)**2
        const axis=blocked?2.08:Math.atan2(kick[1],kick[0])
        for(let j=0;j<5;j++){
            const turn=axis+(j-2)*.55+Math.sin(s.id+j*7+s.index)*.22
            const speed=weight*(j%2?47:63)
            const x=Math.cos(turn),y=Math.sin(turn)
            const r=10+speed*travel,trail=2+11*open
            const drop=dt*dt*(kind==="wildfire"?-12:17)
            p.line(x*(r-trail),y*(r-trail)-drop,x*r,y*r-drop,
                1.1+open*1.65,j%2?dye.light:0xfff5cf,1-dt)
        }
    }
}
