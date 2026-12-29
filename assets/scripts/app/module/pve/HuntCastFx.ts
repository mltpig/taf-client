import {box} from "./BrushUi"
import {InkPen,InkScene,clamp,ease} from "./HuntInk"
import {fields,strips,exposure,weaponPin} from "./HuntSheets"
import {score} from "./HuntCastScore"
import type {skillFx} from "./SkillFx"
import type {Clip} from "../../model/SmithFrames"

type Point={x:number,y:number}
type Style=ReturnType<typeof skillFx>
type Mark=(key:Clip,t:number,x:number,y:number,width:number,angle:number,alpha:number,behind?:boolean,height?:number)=>void
const cuts:Clip[]=["sickle","sickle2","sickle3","sickle4","sickle5"]
// Wrist strokes fan out above and below the sight line, closing back on
// the body. The last, nearly straight needle threads the gap in the fan.
const needles=[34,-22,51,-31,19,-14,43,-26,29,4]
const geese=[48,-27,63,-34,31,9]
const degrees=180/Math.PI

// Sample the launch drawing, not the pose currently being displayed. A
// seek into a flurry must recover the very same ten distinct trajectories.
export function releasePoint(s:InkScene,total:number,age:number,home:Point,dir:number,k:number){
    const strip=strips[s.id],pose=exposure(s,total,strip,age)
    const [x,y]=weaponPin(s.id,pose),[foot,base]=strip.feet[pose]
    return {x:home.x+dir*(x-foot)*k,y:home.y+(base-y)*k}
}

// One moving nib and its wake use the same quadratic. Restrict the curve
// to [a,b] analytically, so the tail cannot pop on pose changes or seeks.
function ribbon(p:InkPen,x:number,y:number,dx:number,dy:number,bend:number,a:number,b:number,
                width:number,color:number,alpha:number){
    if(b<=a)return
    const y0=y+a*dy+4*bend*a*(1-a),y1=y+b*dy+4*bend*b*(1-b)
    p.stroke(x+dx*a,y0,x+dx*(a+b)*.5,(y0+y1)*.5+2*bend*(b-a)**2,x+dx*b,y1,width,color,alpha)
}

export default class HuntCastFx {
    private readonly ground:cc.Graphics
    private readonly wake:cc.Graphics
    private readonly edge:cc.Graphics
    private readonly floor=new InkPen()
    private readonly back=new InkPen()
    private readonly front=new InkPen()

    constructor(board:cc.Node,z:number){
        const layer=(name:string,depth:number)=>{
            const node=box(board,name,0,0,1,1)
            node.active=false
            node.zIndex=depth
            return node.addComponent(cc.Graphics)
        }
        this.ground=layer("castGround",z-4)
        this.wake=layer("castWake",z-2)
        this.edge=layer("castEdge",z+2)
    }

    // All distances below are in hundredths of field height, relative to
    // the defender's feet. The sprite callback projects the same space.
    draw(s:InkScene,total:number,dir:number,home:Point,hand:Point,to:Point,k:number,u:number,
         alpha:number,fx:Style,mark:Mark){
        const {id,age,end,hits}=s,{dark,light}=score[id]
        const scale=u/100,front=this.front,back=this.back,floor=this.floor
        this.ground.clear();this.wake.clear();this.edge.clear()
        floor.bind(this.ground,to.x,to.y,scale,dir,alpha*fx.groundAlpha)
        back.bind(this.wake,to.x,to.y,scale,dir,alpha)
        front.bind(this.edge,to.x,to.y,scale,dir,alpha)
        const hx=dir*(hand.x-to.x)/scale,hy=(hand.y-to.y)/scale
        const blocked=s.blocked,aux=fx.auxAlpha,trail=fx.trailAlpha
        const bow=id===10017,dart=bow||id===10003,sword=id===10019,fall=sword||id===10010
        const wind=fields[id].flight?.[0]||(id===10025?166:id===10006?134:185)
        const tether=id===10021
        if(tether&&age>=-wind){
            const reach=Math.pow(clamp(1+age/wind),fx.flightPower)*(1-ease(end/90))
            const slack=5+14*ease(s.dt/90)
            const span=Math.hypot(hx,43-hy)*reach
            if(span>0)mark("laserCore",.25+.45*clamp(s.dt/100),hx*(1-reach*.5),hy+(43-hy)*reach*.5,
                span,Math.atan2(43-hy,-hx)*degrees,aux,true,13)
            for(let j=-1;j<=1;j++){
                const dy=43-hy+j*7,bend=j*slack
                ribbon(back,hx,hy,-hx,dy,bend,0,reach,4,dark,trail)
                ribbon(front,hx,hy,-hx,dy,bend,0,reach,1.1,light,.68)
            }
        }
        if(id===10025&&age>=-130){
            const open=ease((age+130)/252),p=.38*open+.31*clamp(age/290)+.3*clamp(end/189)
            mark("higan",p,-54,19,120,0,open*aux*1.8,true)
            mark("higan",p-.09,52,16,108,0,open*aux*1.8,true)
            mark("higan",p-.16,0,0,74,0,open*aux)
        }
        const dash=fields[id].dash
        if(dash&&age<0&&age>=-dash[0]){
            // A planted heel and a short brush under the moving weapon.
            const q=ease(1+age/dash[0]),x=dir*(home.x-to.x)/scale,y=(home.y-to.y)/scale
            const sweep=4*q*(1-q)
            back.stroke(x,y+34,(x+hx)*.5,(y+hy)*.5+dash[1]*.4,hx,hy,8,dark,sweep*trail)
            back.stroke(x,y+31,(x+hx)*.5,(y+hy)*.5+dash[1]*.4,hx,hy,1.7,light,sweep*aux)
            floor.line(x-46*q,y,x+29*q,y+1,6,sweep>.5?light:dark,sweep)
        }
        for(let j=0;j<hits.length;j++){
            const dt=age-hits[j]
            const travel=fall?(sword?102:148):wind
            if(dt< -travel||dt>=fx.impactMs)continue
            const side=j%2?1:-1,last=j===total-1&&j===hits.length-1
            const t=clamp(dt/fx.impactMs),fade=(1-t)**2
            const q=Math.pow(clamp(1+dt/travel),fx.flightPower)
            const weight=blocked?.5:last?1:.72
            const strength=aux*weight
            const near=side>0||last
            const x=blocked?-14:fall?((j*7)%11-5)*6:dart?side*(j%3)*3:0
            const y=fall?(sword?14:31):dart?43+((j*3)%5-2)*5:43
            const air=near?front:back
            const endOfTrail=dt<0?0:ease(t*2.7)
            if(dart||fall){
                const bend=fall?side*4:bow?geese[j%geese.length]:needles[j%needles.length]
                let ox=x+side*12,oy=y+(sword?137:113)
                if(!fall){
                    const release=releasePoint(s,total,hits[j]-travel,home,dir,k)
                    ox=dir*(release.x-to.x)/scale;oy=(release.y-to.y)/scale
                }
                const dx=x-ox,dy=y-oy,tx=dx,ty=dy+4*bend*(1-2*q)
                const angle=Math.atan2(ty,tx),cs=Math.cos(angle),sn=Math.sin(angle)
                const px=ox+q*dx,py=oy+q*dy+4*q*(1-q)*bend
                const start=Math.max(0,q-(fall?.38:bow?.33:.26)*(1-endOfTrail))
                const intensity=ease((dt+travel)/19)*(1-endOfTrail)
                ribbon(air,ox,oy,dx,dy,bend,start,q,fall?6:4.2,dark,trail*intensity)
                ribbon(air,ox,oy,dx,dy,bend,start,q,1.15,light,aux*intensity)
                if(dt<0){
                    // The shaft emerges from the wrist. Even across the
                    // shortest lane its tail cannot stick out behind it.
                    const open=Math.hypot(px-ox,py-oy)
                    const length=Math.min(open,fall?27:bow?41:27)*intensity
                    const w=(fall?2.8:bow?2:1.45)*intensity
                    air.line(px-cs*length,py-sn*length,px,py,w*2.3,dark,.82)
                    air.line(px-cs*length,py-sn*length,px,py,w,light,.98)
                    air.line(px-cs*length*.46,py-sn*length*.46,px,py,w*.7,0xffffff,.96)
                    const span=Math.min(open,fall?sword?52:38:bow?56:31)
                    const clip=fall?sword?"smite":"hail":bow?"fletch":"needleJet"
                    mark(clip,q*.76,px-cs*span*.5,py-sn*span*.5,sword?span*.46:span,
                        angle*degrees+(fall?90:0),aux*1.9*intensity,!near,id===10003?span*.17:undefined)
                    if(!fall&&q<.18)front.dot(ox,oy,2.8*(1-q/.18),light,aux*1.8)
                }else if(!fall){
                    this.spark(px,py,blocked?2.26:angle,t,weight,last&&!blocked,light,aux)
                }
            }else if(dt<0&&!dash&&!tether){
                const grip=releasePoint(s,total,hits[j]-travel,home,dir,k)
                const ox=dir*(grip.x-to.x)/scale,oy=(grip.y-to.y)/scale
                const bend=id===10006?(j===1?-21:50):id===10024?-36:id===10025?29:side*18
                const a=ease(q*6)*(1-ease((q-.76)*4.17))
                const px=ox*(1-q),py=oy+(y-oy)*q+4*bend*q*(1-q)
                ribbon(air,ox,oy,-ox,y-oy,bend,Math.max(0,q-.43),q,6,dark,trail*a)
                ribbon(air,ox,oy,-ox,y-oy,bend,Math.max(0,q-.29),q,1.6,light,aux*a*1.7)
                if(id===10004)mark("roar",.23+.48*q,px,py,92,side*9,aux*a*1.64,!near)
                if(id===10006)mark("fire",.2+.5*q,px,py,75,192*q*side,aux*a*2)
                if(id===10007)mark(cuts[j%5],.27+.39*q,px,py,88,side*21,aux*a*2,!near)
                if(id===10024)mark("rift",.35+.36*q,px,py,61,side*190*q,aux*a*1.7,!near)
                if(id===10025)mark("pistil",q,px,py,40,0,aux*a*1.75,!near)
                if(id===10027)mark("delayCut",.26+.35*q,px,py,67,side*26,aux*a*1.7,!near)
                if(id===10030){
                    ribbon(back,ox,oy,-ox,y-oy,-bend,Math.max(0,q-.65),q,3.2,light,aux*a)
                    mark("cross",.18+.47*q,px,py,96,48*q,aux*a*1.6)
                }
            }
            if(dt<0)continue
            const spread=1-fade
            if(!dart){
                if(fall)this.spark(x,y,blocked?2.29:1.45+side*.39,t,weight,last&&!blocked,light,aux)
                if(id===10007)mark(cuts[j%5],t,x,y,118,side*9,strength*1.8)
                if(id===10011)mark("claw",t,x,y,112,0,strength*1.7)
                if(id===10021)mark("flare",t,x,y,68,0,strength*1.8)
                if(id===10023)mark("barrage",t,x,y,154,0,strength*1.6)
                if(id===10025)mark("pistil",t,side*(23+j*6),19+j%3*11,61,0,strength*2,!near)
                if(id===10027)mark("delayCut",t,x+side*26,y+(j%3-1)*22,92,side*11,strength*1.8)
                if(id===10002||id===10029||id===10011||id===10019){
                    // Hammer, thunder, cinnabar and the heavy blade split
                    // the ground locally; light rain only leaves ripples.
                    const n=id===10019&&!last?1:5
                    for(let m=0;m<n;m++){
                        const reach=(m%2?-1:1)*(17+m*10)*weight*(.3+.7*spread)
                        floor.stroke(x,0,x+reach*.52,7-m*3,x+reach,m*3-8,3.3,light,fade*2)
                    }
                }else if(id===10009||id===10024||id===10018||id===10006){
                    const radius=(18+spread*38)*weight,angle=side*(.7+spread*2.3)
                    back.arc(x,18,radius,radius*.52,angle,angle+3.9,6,dark,trail*fade)
                    front.arc(x,18,radius,radius*.52,angle+.1,angle+3.8,1.7,light,strength*fade)
                }else if(id===10023||id===10027||id===10004||id===10030||id===10007){
                    const slant=side*(id===10023?6:24)*weight
                    front.stroke(x-47,y-slant,x+1,y+slant*.34,x+52,y+slant,2.7,light,strength*fade)
                }
            }else mark(bow?"strike_amber":"strike_blue",t,x,y,last?52:32,side*29,strength*1.7)
            const radius=(9+(dart?24:46)*spread)*weight
            floor.arc(x,1,radius,radius*.22,.17,2.98,2.6,dark,fade)
            floor.arc(x,1,radius,radius*.22,3.26,5.97,last?4:1.8,light,fade*(last?2:1))
        }
        this.ground.node.active=!!floor.count
        this.wake.node.active=!!back.count
        this.edge.node.active=!!front.count
    }

    private spark(x:number,y:number,angle:number,t:number,weight:number,last:boolean,light:number,aux:number){
        const p=this.front,n=last?7:3
        const fade=(1-t)**2,dist=(1-fade)*(last?45:22)*weight
        for(let j=0;j<n;j++){
            const turn=angle+(j-(n-1)*.5)*(last?.48:.61)
            const dx=Math.cos(turn),dy=Math.sin(turn)
            const a=3+dist*(j%2?.8:1),b=a+(j%2?11:18)*weight*fade
            p.line(x+a*dx,y+a*dy,x+b*dx,y+b*dy-t*t*9,(last?2.8:1.6)*weight,j%2?light:0xfffcf5,fade*aux*2.7)
        }
    }

    hide(){
        this.ground.node.active=this.wake.node.active=this.edge.node.active=false
    }
    dispose(){
        for(const g of [this.ground,this.wake,this.edge])if(cc.isValid(g.node,true))g.node.destroy()
    }
}
