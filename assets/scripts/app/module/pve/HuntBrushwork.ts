import type HuntFighter from "./HuntFighter"
import type {BattleAction,BattleHit} from "./JadeService"
import type BrushScene from "./BrushScene"
import PlayerManager from "../../manager/PlayerManager"
import {tables} from "./ModuTables"

const ink=0x201821,oxblood=0x681321,scarlet=0xe72428,leaf=0xb71024
const gold=0xffbd4f,ivory=0xfff9cf
const clamp=(u:number)=>Math.min(1,Math.max(0,u))
const ease=(u:number)=>u*(2-u)

// Graphics copies the color when a fill is submitted.
let dye:cc.Color
function stamp(g:cc.Graphics,rgb:number,alpha:number){
    const c=dye||(dye=cc.color())
    c.r=rgb>>16;c.g=(rgb>>8)&255;c.b=rgb&255;c.a=Math.round(255*clamp(alpha))
    g.fillColor=c
    g.fill()
}

// Keep the dry edge in the incoming direction, also for the last tangent of
// a ranged shot. A split brush opens at the contact and sheds ink forwards.
export function impactInk(g:cc.Graphics,x:number,y:number,angle:number,age:number,size:number,edge:number,accent:number){
    if(age<0||age>=1||size<=0)return
    const ux=Math.cos(angle)*size,uy=Math.sin(angle)*size
    const fade=1-age,travel=ease(age),pressure=fade*fade
    // Local x follows the force. Uneven lengths leave strips of paper visible.
    const bristle=(start:number,end:number,offset:number,rise:number,width:number)=>{
        const ax=x+ux*start-uy*offset,ay=y+uy*start+ux*offset
        const bx=x+ux*end-uy*(offset+rise),by=y+uy*end+ux*(offset+rise)
        const mx=ax+(bx-ax)*.36,my=ay+(by-ay)*.36
        g.moveTo(ax,ay)
        g.lineTo(mx-uy*width,my+ux*width)
        g.lineTo(bx,by)
        g.lineTo(mx+uy*width*.8,my-ux*width*.8)
        g.close()
    }
    const toe=18+14*travel,heel=-9*pressure+10*travel
    bristle(heel,toe,0,1,5.3*fade)
    bristle(heel+2,toe-4,-3,-4,1.8*fade)
    bristle(heel+4,toe+6,4,3,1.15*fade)
    stamp(g,edge,.93*fade)
    bristle(heel-4,toe+3,0,1,3.3*fade)
    bristle(heel,toe*.62,2,10,1.4*fade)
    stamp(g,accent,fade)
    if(pressure>.04){
        bristle(heel-2,toe,0,.6,1.8*pressure)
        bristle(0,-6*pressure,0,-9*pressure,1.1*pressure)
        stamp(g,ivory,pressure)
    }
    for(let i=0;i<4;i++){
        const sign=i%2?-1:1
        const at=7+(20+i*4)*travel
        bristle(at,at+(4+i)*fade,sign*(3+i*2+11*travel),sign*(5-i)*fade,(1+i%3*.62)*fade)
    }
    stamp(g,edge,fade)
}

// Each visible edge belongs to one reported contact. Retain only the sampled
// anchors so a hit can finish on the paper while its owner starts recovering.
export default class HuntBrushwork {
    private readonly rain:boolean
    private readonly illustrated:boolean
    private readonly major:boolean
    private readonly pierce:boolean
    private readonly reap:boolean
    private readonly slam:boolean
    private readonly finishing:boolean
    private readonly side:number
    private readonly rainAngle:number
    private readonly swing:number
    private readonly lead:number
    private readonly life:number
    private readonly size:number
    private landed=false
    private x=0
    private y=0
    private foot=0
    private gx=0
    private gy=0
    private tx=0
    private ty=0
    private tailX=0
    private tailY=0
    private sampled=-1

    constructor(private actor:HuntFighter,private target:HuntFighter,private action:BattleAction,
        private hit:BattleHit,private index:number,private echo=false){
        const stage=tables.stage[0]
        this.rain=actor.style.art==="rain"
        this.illustrated=actor.soloRain
        this.major=action.kind==="ultimate"
        this.pierce=actor.clip==="shenPierce"||actor.clip==="thrust"
        const tide=!this.rain&&this.major
        // A cancelled finisher may report only its opening sweeps. Never
        // promote the last surviving sweep to the ground-breaking blow.
        const last=this.rain?tables.units.find(u=>u.id===actor.unit.id)?.beats:
            tables.enemies.find(u=>-u.id===actor.unit.id)?.beats
        this.finishing=this.major&&index+1===last
        this.slam=actor.clip==="lordBreak"||tide&&this.finishing
        this.reap=actor.clip==="lordReap"||actor.clip==="lordTurn"||tide&&!this.slam
        this.side=Math.sign(target.center().x-actor.center().x)||(actor.hero?1:-1)
        // The portrait exits on the rising point. Two falling swords cross
        // it, then the fourth blow follows the low cut of Shen's last cel.
        const pitch=this.finishing?-.24:!index?.24:index%2?-.85:-2.16
        this.rainAngle=this.side>0?pitch:Math.PI-pitch
        const backhand=actor.clip==="shenWheel"||actor.clip==="lordTurn"||actor.alternate
        this.swing=this.slam?this.side:this.side*(this.rain?-1:1)*(backhand?-1:1)*(index%2?-1:1)
        this.size=actor.height/(this.rain?108:143)
        // Echo and equipment hits are interleaved. Only a previous main
        // stroke can open the window for the next falling sword.
        const previous=this.rain?actor.beats[index-1]:action.hits[index-1]
        const gap=this.major&&previous?hit.at-previous.at:hit.at-action.at
        this.lead=Math.max(1,this.major&&index?
            Math.min(this.rain?stage.hurtMs:stage.holdMs,gap*(this.rain?.74:.62)):Math.min(stage.hurtMs,gap*.46))
        this.life=this.slam?stage.fallMs+stage.holdMs:this.finishing?stage.hurtMs:index?stage.holdMs:
            this.rain?stage.fallMs+stage.hurtMs:stage.hurtMs
    }

    private fill(g:cc.Graphics,color:number,opacity:number){
        if(this.echo){
            color=color===ivory?0xa2cec2:color===gold?0x427c78:0x152d32
            opacity*=.56
        }
        stamp(g,color,opacity)
    }

    private fleck(g:cc.Graphics,x:number,y:number,dx:number,dy:number,w:number){
        const n=w/Math.max(.1,Math.hypot(dx,dy))
        g.moveTo(x,y)
        g.lineTo(x-dx*.4-dy*n,y-dy*.4+dx*n)
        g.lineTo(x-dx,y-dy)
        g.lineTo(x-dx*.4+dy*n,y-dy*.4-dx*n)
        g.close()
    }

    private sample(now:number){
        const {actor,target,hit}=this
        this.x=target.node.x
        this.y=target.node.y
        if(this.echo)this.x-=this.size*16
        this.foot=target.foot.y
        if(this.rain&&this.major){
            this.y+=target.height*(this.finishing?-.21:!this.index?.1:this.index%2?.035:-.04)
            if(this.illustrated)return
            if(this.index){
                this.x+=this.side*(this.finishing?0:this.index%2?-7:7)*this.size
                return
            }
        }
        const grip=actor.grip(this.echo),tip=actor.tip(this.echo)
        this.gx=grip.x;this.gy=grip.y
        if(tip){
            this.tx=tip.x;this.ty=tip.y
        }else{
            // A hidden weapon slot must not put the charge on the victim.
            const reach=clamp(1+(now-hit.at)/this.lead)
            this.tx=grip.x+(this.x-grip.x)*(.4+.6*reach)
            this.ty=grip.y+(this.y-grip.y)*reach+(1-reach)*this.actor.height*.23
        }
        // A time-based lag keeps the dry end of the brush on the previous
        // sword path at both full speed and slow playback.
        if(this.sampled<0){
            this.tailX=this.tx;this.tailY=this.ty
        }else{
            const k=1-Math.exp(-(now-this.sampled)/tables.stage[0].holdMs)
            this.tailX+=(this.tx-this.tailX)*k
            this.tailY+=(this.ty-this.tailY)*k
        }
        this.sampled=now
        if(now<hit.at||this.rain&&this.major)return
        // Pick the closest point on the real blade inside the target's chest.
        const dx=this.tx-grip.x,dy=this.ty-grip.y
        const k=clamp(((this.x-grip.x)*dx+(this.y-grip.y)*dy)/Math.max(1,dx*dx+dy*dy))
        const ex=grip.x+dx*k-this.x,ey=grip.y+dy*k-this.y
        const reach=Math.min(1,target.height*.31/Math.max(1,Math.hypot(ex,ey)))
        this.x+=ex*reach;this.y+=ey*reach
    }

    // Bands share a sharp leading point at the live sword tip. The outside
    // lip is narrow enough to leave a strip of gold between ink and ivory.
    private band(g:cc.Graphics,x:number,y:number,cx:number,cy:number,ex:number,ey:number,
        nx:number,ny:number,lo:number,hi:number,color:number,alpha:number){
        g.moveTo(x,y)
        g.quadraticCurveTo(cx+nx*lo,cy+ny*lo,ex,ey)
        g.quadraticCurveTo(cx+nx*hi,cy+ny*hi,x,y)
        g.close()
        this.fill(g,color,alpha)
    }

    private blade(g:cc.Graphics,u:number,age:number){
        const dx=this.tx-this.gx,dy=this.ty-this.gy
        const dist=Math.max(1,Math.hypot(dx,dy))
        const ux=dx/dist,uy=dy/dist,vx=-uy*this.swing,vy=ux*this.swing
        // The backswing can put the sword an entire body width behind its
        // owner. Hold the broad cutting edge until the blade turns forward.
        if(ux*this.side<=0)return
        const alpha=clamp(u*1.55)*clamp(ux*this.side*2.75)*(1-age),p=u*(.5+.5*u)
        const r=Math.min(dist*(this.rain?1.63:1.18),this.actor.height*.69)
        const edge=(this.rain?2.5:4.3)*this.size
        const half=(this.pierce?6:this.rain?14:19)*(this.slam?1.24:this.index?.72:this.major?.88:1)*this.size
        const w=Math.min(r*.64,half)*alpha
        if(w<.1)return
        if(this.pierce){
            const len=dist*(.23+.77*p),thrust=dist*.43*p
            const px=this.tx+ux*thrust,py=this.ty+uy*thrust
            this.fleck(g,px,py,ux*(len+thrust),uy*(len+thrust),w)
            this.fill(g,scarlet,alpha)
            this.fleck(g,px,py,ux*(len+thrust),uy*(len+thrust),w*.35)
            this.fill(g,ivory,alpha)
            for(let j=-1;j<=1;j+=2){
                const x=this.tx+j*vx*w*1.26,y=this.ty+j*vy*w*1.26
                this.fleck(g,x,y,ux*len*.7,uy*len*.7,1.3)
            }
            this.fill(g,gold,alpha)
            return
        }
        const span=(this.rain?1.64:1.94)*(.19+.81*p)*(1-age*.79)
        const chord=r*(Math.cos(span)-1),lift=r*Math.sin(span)*(this.reap?.46:1)
        const pull=r*Math.tan(span*.5)*(this.reap?.46:1)
        let x=this.tx+ux*chord+vx*lift,y=this.ty+uy*chord+vy*lift
        const lag=clamp(((this.tailX-this.tx)*vx+(this.tailY-this.ty)*vy)/r)*.44
        x+=(this.tailX-x)*lag;y+=(this.tailY-y)*lag
        const floor=this.foot+3
        if(y<floor)y+=(floor-y)*.45
        const cx=this.tx+vx*pull
        let cy=this.ty+vy*pull
        if(cy<floor)cy+=(floor-cy)*.45
        const nx=(ux*Math.cos(span*.5)+vx*Math.sin(span*.5))*w
        const ny=(uy*Math.cos(span*.5)+vy*Math.sin(span*.5))*w
        const core=this.rain?scarlet:ink
        this.band(g,x,y,cx,cy,this.tx,this.ty,nx,ny,-1.38,1.06,this.rain?oxblood:ink,alpha*.93)
        this.band(g,x,y,cx,cy,this.tx,this.ty,nx,ny,-.9,.96,core,alpha)
        this.band(g,x,y,cx,cy,this.tx,this.ty,nx,ny,.16,.93,this.rain?gold:scarlet,alpha)
        this.band(g,x,y,cx,cy,this.tx,this.ty,nx,ny,.53,.9,this.rain?ivory:gold,alpha)
        // Two thin, unequal split bristles on the trailing side.
        this.band(g,x-vx*w*.65,y-vy*w*.65,cx,cy,this.tx,this.ty,nx,ny,1.27,1.43,core,alpha*.92)
        this.band(g,x-ux*w*.4,y-uy*w*.4,cx,cy,this.tx,this.ty,nx,ny,-1.86,-1.58,core,alpha*.74)
        // Broken ink at the heel of the arc, with the flecks following the
        // same curvature as the broad stroke.
        for(let i=0;i<5;i++){
            const t=.11+i*.115,q=1-t,k=(i%2?-1.04:.83)+age*.39
            const px=x*q*q+cx*2*q*t+this.tx*t*t+nx*k
            const py=y*q*q+cy*2*q*t+this.ty*t*t+ny*k
            const scale=(i%3+1)*.024
            this.fleck(g,px,py,(this.tx-x)*scale,(this.ty-y)*scale,1+i%3*.55)
        }
        this.fill(g,core,alpha*.82)
        this.fleck(g,this.tx,this.ty,dx*.91,dy*.91,edge)
        this.fill(g,this.rain?ivory:gold,alpha)
    }

    private gather(g:cc.Graphics,u:number){
        // Wind-up runs from the registered grip to the cutting point.
        const dx=this.tx-this.gx,dy=this.ty-this.gy
        const a=Math.sin(Math.PI*u),p=.22+.78*ease(u)
        const x=this.gx+p*dx,y=this.gy+p*dy
        this.fleck(g,x,y,dx*.36,dy*.36,3.3*this.size*a)
        this.fill(g,oxblood,a)
        this.fleck(g,x,y,dx*.28,dy*.28,1.55*this.size*a)
        this.fill(g,gold,a)
    }

    // Keep the broad, broken wash behind the actors. Only the narrow cutting
    // edge passes in front of the bodies, reaching the chest at u = 1.
    private thrust(floor:cc.Graphics,g:cc.Graphics,u:number,age:number){
        const last=this.finishing,k=this.size,fade=1-age
        const ux=Math.cos(this.rainAngle),uy=Math.sin(this.rainAngle)
        // While the point is high it belongs to the sword. Only let the
        // brush run beyond the tip as the last airborne cel levels the blade.
        if(!last&&u<.8){
            this.gather(g,u/.8)
            return
        }
        const reach=last?u*u:((u-.8)*5)**2
        const advance=(last?109:47)*k*ease(age)
        const x=this.x+ux*advance,y=this.y+uy*advance
        const ax=last?this.x-ux*51*k:this.tx,ay=last?this.y-uy*51*k:this.ty
        const px=ax+(x-ax)*reach,py=ay+(y-ay)*reach
        const alpha=(last?clamp(2*u):clamp(2*reach))*fade
        const length=k*(last?116:97)*(.28+.72*reach)*fade
        const width=k*(last?9:6)*alpha
        if(this.echo){
            this.fleck(floor,px,py,ux*length,uy*length,width*.55)
            this.fill(floor,ivory,alpha)
            return
        }
        const bx=px-ux*length,by=py-uy*length
        const cx=px-ux*length*.62,cy=py-uy*length*.62
        const nx=-uy*width,ny=ux*width
        this.band(floor,bx,by,cx,cy,px,py,nx,ny,-1.7,2.8,oxblood,alpha*.84)
        this.band(floor,bx,by,cx,cy,px,py,nx,ny,-.9,1.6,scarlet,alpha*.78)
        for(let i=0;i<5;i++){
            const s=i%2?-1:1,offset=s*(.56+i*.36),span=length*(.52+i*.12)
            this.fleck(floor,px+nx*offset,py+ny*offset,ux*span+nx*s,uy*span+ny*s,width*(.26-i*.04))
        }
        this.fill(floor,scarlet,alpha*.85)
        // The first stroke grows from the moving weapon rather than from a
        // second blade hanging above the victim.
        if(!last){
            this.fleck(g,this.tx,this.ty,this.tx-this.gx,this.ty-this.gy,width*.38)
            this.fill(g,scarlet,alpha)
        }
        const dx=(px-ax)*fade,dy=(py-ay)*fade
        this.fleck(g,px,py,dx,dy,width*.55)
        this.fill(g,scarlet,alpha)
        this.fleck(g,px,py,dx,dy,width*.22)
        this.fill(g,ivory,alpha)
    }

    // Each sword reaches the target on its own hit timestamp. Shorten the
    // descending blade near the top lane rather than crossing the HUD.
    private sword(g:cc.Graphics,u:number,age:number){
        const k=this.size*.85
        const x=this.x,y=this.y
        const top=tables.abyss.enemy[1]+tables.board[0].lanes[0]+tables.stage[0].lordHeight
        const space=Math.max(40,Math.min(top-y,148*k))
        const dx=Math.cos(this.rainAngle),dy=-Math.sin(this.rainAngle)
        const h=space*.58*(1-u*u)-age*15*k
        const length=Math.min(65*k,space*.64)*(u<1?.41+.59*u:1-age*.35)
        const a=clamp(u*3)*(1-age),px=x-dx*h,py=y+dy*h
        const hx=px-dx*length,hy=py+dy*length
        // A split red wake converges on each point. Its tail stays clear
        // of the top lane's numbers and disappears with its own blade.
        if(!this.echo){
            for(let j=0;j<4;j++){
                const offset=(j%2?-1:1)*(5+j*1.8)*k
                const span=length*(1.41-j*.21)
                this.fleck(g,px+dy*offset,py+dx*offset,dx*span+dy*offset,-dy*span+dx*offset,(2.6-j*.55)*k)
            }
            this.fill(g,scarlet,a*.84)
        }
        this.fleck(g,px,py,dx*length*1.54,-dy*length*1.54,7*k)
        this.fill(g,scarlet,a*.4)
        // The two faces meet on a long bevel. A short guard, grip and pommel
        // distinguish each falling sword from a second volley of arrows.
        const w=3.55*k
        g.moveTo(px,py)
        g.lineTo(px-dx*10-dy*w,py+dy*10-dx*w)
        g.lineTo(hx-dy*w,hy-dx*w)
        g.lineTo(hx+dy*w,hy+dx*w)
        g.lineTo(px-dx*10+dy*w,py+dy*10+dx*w)
        g.close()
        this.fill(g,oxblood,a)
        g.moveTo(px,py)
        g.lineTo(hx-dy*w*.77,hy-dx*w*.77)
        g.lineTo(hx+dy*w*.37,hy+dx*w*.37)
        g.lineTo(px-dx*10+dy*w*.43,py+dy*10+dx*w*.43)
        g.close()
        this.fill(g,ivory,a)
        this.fleck(g,hx,hy,dx*13*k,-dy*13*k,2.5*k)
        this.fill(g,leaf,a)
        for(let j=-1;j<=1;j+=2){
            const ex=dy*11*k*j-dx*3,ey=dx*11*k*j+dy*3
            this.fleck(g,hx+ex,hy+ey,ex,ey,2.4*k)
        }
        this.fleck(g,hx-dx*16*k,hy+dy*16*k,-dx*5*k,dy*5*k,2.1*k)
        this.fill(g,gold,a)
    }

    // The point opens on contact, then the ink and chips keep travelling
    // along that blade's tangent after the white core has burnt out.
    private rainImpact(g:cc.Graphics,t:number){
        const {x,y,index,finishing:last,side,rainAngle:angle}=this
        const k=this.size*(last?1.18:!index?.94:index===1?.79:.87)
        const u=ease(t),fade=1-t,hot=clamp(1-t/(last?.34:.46))
        const dx=Math.cos(angle)*k,dy=Math.sin(angle)*k
        const tip=36+21*u,span=(tip+22)*(1-u*.66)
        this.fleck(g,x+dx*tip,y+dy*tip,dx*span,dy*span,7*k*fade)
        this.fleck(g,x+dx*tip-dy*13,y+dy*tip+dx*13,dx*span*.72-dy*9,dy*span*.72+dx*9,2*k*fade)
        this.fill(g,ink,fade)
        this.fleck(g,x+dx*tip,y+dy*tip,dx*span,dy*span,5*k*fade)
        this.fleck(g,x+dx*tip+dy*7,y+dy*tip-dx*7,dx*span*.56+dy*5,dy*span*.56-dx*5,1.7*k*fade)
        this.fill(g,scarlet,fade)

        if(hot>0){
            // Long needle on the thrust, opposing forks on the two falls,
            // a broad broken star on the low cut.
            const cross=last?1.36:!index?1.63:index===1?1.08:-1.21
            const reach=k*(1+.38*(1-hot))
            for(let layer=0;layer<3;layer++){
                const w=k*hot*(layer===0?1.6:layer===1?1.19:1)
                const ray=(a:number,len:number,width:number)=>{
                    const vx=Math.cos(angle+side*a)*reach,vy=Math.sin(angle+side*a)*reach
                    const head=len*(1.2-layer*.1)
                    this.fleck(g,x+vx*head,y+vy*head,vx*head*1.94,vy*head*1.94,width*w)
                }
                ray(0,index?48:65,2.3)
                ray(cross,index?36:24,2.1)
                ray(.17,24,10)
                ray(cross-.22,17,9)
                if(last){
                    ray(-.63,44,3)
                    ray(.78,29,5)
                }
                this.fill(g,layer===0?0xff2863:layer===1?gold:0xfffef4,hot*(layer===0?.42:1))
            }
        }

        // Fixed angles keep the fragments stationary through hit stop.
        const count=last?9:5
        for(let pass=0;pass<3;pass++){
            const spark=pass===2
            for(let i=0;i<count;i++){
                const seed=i+index*3+(spark?7:0)
                const a=angle+side*((i%2?1:-1)*(.23+(seed*5%13)*.17)+(spark?.19:0))
                const vx=Math.cos(a)*k,vy=Math.sin(a)*k
                const r=18+seed%5*3+(22+seed%7*2)*u
                const len=(spark?17:pass?7:10)*(1+seed%3*.27)*fade
                const w=(spark?1.45:pass?2.5:3.3)*k*fade
                this.fleck(g,x+vx*r,y+vy*r-12*k*t*t,vx*len,vy*len,w)
            }
            this.fill(g,spark?ivory:pass?ink:scarlet,1-t*t)
        }
    }

    private flash(g:cc.Graphics,t:number){
        if(this.rain&&this.major)return this.rainImpact(g,t)
        const force=this.slam||this.finishing?1.32:this.index?.65:this.major?.9:1
        const angle=Math.atan2(this.ty-this.gy,this.tx-this.gx)
        impactInk(g,this.x,this.y,angle,t,this.size*force,this.rain?oxblood:ink,this.rain?scarlet:gold)
    }

    private leaves(g:cc.Graphics,t:number){
        const count=this.major?3:2,k=this.size
        for(let i=0;i<count;i++){
            const u=clamp(t*(1+.12*(i%3)))
            if(u>=1)continue
            const fall=66*u*u,drift=Math.sin(7*u+i*2.1)
            const x=this.x+k*(this.side*(i%2?-1:1)*(24+i*8)*ease(u)+drift*8)
            const y=this.y+k*((12+i%3*17)*Math.sin(Math.PI*ease(u))-fall+7*i)
            const r=k*(i%2?6:8),angle=i*2.13+u*(i%2?4:-5)
            const dx=Math.cos(angle)*r,dy=Math.sin(angle)*r
            const roll=.45+.55*Math.abs(Math.cos(i+u*6))
            for(let j=0;j<maple.length;j+=2){
                const h=maple[j]*roll,v=maple[j+1]
                const px=x+dx*h-dy*v,py=y+dy*h+dx*v
                if(j===0)g.moveTo(px,py)
                else g.lineTo(px,py)
            }
            g.close()
            this.fill(g,i%2?scarlet:leaf,clamp((1-u)*3)*clamp(t*11))
            this.fleck(g,x+dy,y-dx,dy*1.65,-dx*1.65,.65*k)
            this.fill(g,gold,(1-u)*.92*clamp(t*11))
        }
    }

    private fracture(floor:cc.Graphics,g:cc.Graphics,t:number){
        const k=this.size*(this.major?1.22:.86),x=this.x,y=this.foot+3
        const scale=k*ease(clamp(.1+t*4.5)),fade=clamp((1-t)*2)
        // Flatten the split along the foot plane. The rear layer also keeps
        // silhouettes, life bars and adjacent lanes clear.
        for(let pass=0;pass<2;pass++){
            const width=k*(pass?1.23:3.5)
            for(let i=0;i<6;i++){
                const a=i*1.047+.27,dx=scale*Math.cos(a),dy=scale*Math.sin(a)
                const x1=x+dx*21-dy*7,y1=y+dy*7+dx*2
                const x2=x+dx*30+dy*4,y2=y+dy*10-dx*2
                const reach=44+i%3*9
                floor.moveTo(x-dy*width,y+dx*width)
                floor.lineTo(x1-dy*width,y1+dx*width*.59)
                floor.lineTo(x2-dy*width*.38,y2+dx*width*.42)
                floor.lineTo(x+dx*reach,y+dy*reach*.33)
                floor.lineTo(x2+dy*width*.45,y2-dx*width*.32)
                floor.lineTo(x1+dy*width,y1-dx*width*.53)
                floor.lineTo(x+dy*width,y-dx*width)
                floor.close()
            }
            this.fill(floor,pass?scarlet:ink,pass?fade*(1-t):fade)
        }
        if(t<.52){
            const a=1-t/.52
            for(let i=0;i<7;i++){
                const u=(i-3)/3,dx=u*(23+16*a)*k,dy=(1-u*u)*k*(19+i%3*9)*a
                this.fleck(g,x+dx,y+dy,dx,dy,3*k*a)
            }
            this.fill(g,ink,a)
        }
        for(let i=0;i<(this.major?5:3);i++){
            const u=clamp(t*(1+.18*(i%3)))
            if(u>=1)continue
            const x0=x+(i%2?1:-1)*(11+(i*13%45)*ease(u))*k
            const y0=y+k*(21+i%4*10)*4*u*(1-u)
            const a=i*1.73+u*4,r=(i%3+2.1)*k*(1-u*.5)
            const dx=r*Math.cos(a),dy=r*Math.sin(a)
            g.moveTo(x0-dx,y0-dy)
            g.lineTo(x0-dy,y0+dx)
            g.lineTo(x0+dx*1.38,y0+dy*1.38)
            g.lineTo(x0+dy*.7,y0-dx*.7)
            g.close();this.fill(g,ink,fade)
            g.moveTo(x0-dx,y0-dy)
            g.lineTo(x0-dy,y0+dx)
            g.lineTo(x0+dx,y0+dy)
            g.close();this.fill(g,i%2?oxblood:gold,fade*.85)
        }
    }

    paint(_s:BrushScene,g:cc.Graphics,now:number,floor:cc.Graphics){
        const {holdMs,hurtMs}=tables.stage[0],elapsed=now-this.hit.at
        if(elapsed>=this.life||this.illustrated&&this.echo)return false
        if(PlayerManager.isForbidEffect)return elapsed<0
        const charge=Math.min(this.hit.at-this.action.at,hurtMs*(this.major?2:1.46))
        // Only the impact belongs to this layer when the portrait swings.
        // The echo shares the target's single visible contact and total.
        const start=this.illustrated?0:!this.rain&&!this.index?charge:this.lead
        if(elapsed< -start)return true
        if(!this.landed)this.sample(now)
        const age=Math.max(0,elapsed)
        const fade=age/(this.index&&!this.slam?holdMs:hurtMs)
        if(!this.rain&&!this.index&&elapsed<0)this.gather(g,1+elapsed/charge)
        if(this.rain&&this.major&&!this.illustrated){
            const u=clamp(1+elapsed/this.lead)
            if(!this.index||this.finishing){
                if(age<hurtMs)this.thrust(floor,g,u,age/hurtMs)
            }else if(age<holdMs)this.sword(floor,u,age/holdMs)
        }else if(!this.illustrated&&elapsed> -this.lead&&fade<1){
            this.blade(g,clamp(1+elapsed/this.lead),fade)
        }
        if(elapsed<0)return true
        this.landed=true
        const impactMs=this.finishing?hurtMs:holdMs
        if(!this.echo&&age<impactMs)this.flash(g,age/impactMs)
        if(!this.echo&&this.rain&&!this.index)this.leaves(g,age/this.life)
        if(this.slam)this.fracture(floor,g,age/this.life)
        return true
    }
}

// Narrow lobes and a long stem keep the maple silhouette legible in motion.
const maple=[0,-1.28,-.1,-.5,-.77,-.53,-.5,-.22,-1,.11,-.54,.1,
    -.69,.8,-.25,.4,0,1.19,.25,.4,.69,.8,.54,.1,1,.11,.5,-.22,.77,-.53,.1,-.5]
