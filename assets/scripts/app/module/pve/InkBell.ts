// 夜幕沉钟. Local X follows the casting hand. All motion is sampled from
// report time, including flying drops, so seeking and hit stops agree.
import {mediumSheet} from "./HuntPaper"
import {bell,clamp,Contact,Point,smooth,SpiritFrame} from "./SpiritFx"

type Canvas=CanvasRenderingContext2D
type Seat=Point&{height:number,tip?:Point}
type Room={left:number,right:number,up:number,down:number}
const black="#24113e",amethyst="#8644dc",lilac="#cd93ff",paper="#fff2ff",pi=Math.PI
function seed(i:number){
    const n=Math.sin(i*73.41+52.971)*15463.143
    return n-Math.floor(n)
}
function sheet(w:number,h:number){
    const cv=document.createElement("canvas")
    cv.width=w;cv.height=h
    return cv.getContext("2d")
}

// Drag the brush once for the wet body and split the edges into dry hairs.
// Vary pressure along the stroke as well as across it, leaving paper gaps.
function brush(c:Canvas,color:string,size:number,bend:(u:number,d:number)=>Point,k:number){
    c.fillStyle=c.strokeStyle=color
    c.lineJoin="round"
    const pressure=(u:number)=>Math.sin(pi*u)*(.64+.23*Math.sin(u*15+k)+.14*Math.sin(u*37+k))
    for(let j=0;j<24;j++){
        const n=k+11*j,wet=j<3
        const edge=seed(n)*2-1
        c.globalAlpha=wet?.56:.24+.68*seed(n+1)
        const lo=seed(n+2)*(wet?.07:.4)
        const span=(1-lo)*(1-(wet?.13:.48)*seed(n+4))
        c.beginPath()
        for(let i=0;i<=(wet?96:48);i++){
            const u=lo+span*(i<=48?i:96-i)/48
            const flow=pressure(u)
            const d=wet?edge*.27+(i<=48?1:-1)*(.51+seed(n*83+i)*.47)
                :edge*1.74+.26*Math.sin(u*19+n)+.14*seed(n*83+i)
            const a=bend(u,d*size*(flow+.08))
            if(!wet&&seed(i*131+n)<.095)c.moveTo(a.x,a.y)
            else c.lineTo(a.x,a.y)
        }
        if(wet)c.fill()
        else{
            c.lineWidth=.52+Math.pow(seed(n+3),3)*.18*size
            c.stroke()
        }
    }
    c.globalAlpha=1
}

function ripple(front:boolean){
    const c=sheet(768,118)
    c.translate(384,8)
    const arc=(u:number,d:number)=>{
        const angle=pi*u,w=Math.sin(angle)
        const r=307+d*1.62+4*Math.sin(angle*7)+1.3*Math.sin(angle*24)
        return {x:r*Math.cos(angle),y:w*(65+d*.76+3*Math.sin(u*15)+1.6*Math.cos(u*62))}
    }
    const side=front?1:-1
    brush(c,black,31,arc,front?17:79)
    brush(c,amethyst,21,arc,front?48:77)
    brush(c,lilac,12,arc,front?29:86)
    brush(c,black,9,(u,d)=>arc(.13+u*.74,d-29),57)
    brush(c,paper,9,(u,d)=>arc(.05+u*.68,d+14*Math.sin(u*12)*side),front?29:35)
    brush(c,lilac,6,(u,d)=>arc(.49+u*.49,d-14+11*u),16)
    brush(c,paper,3,(u,d)=>arc(.34+u*.59,d+33),21)
    for(let j=0;j<380;j++){
        const n=j*9+4,u=seed(n),p=arc(u,(seed(n+1)-.5)*88)
        const r=.36+Math.pow(seed(n+3),4)*3.7
        c.fillStyle=j%3?j%2?amethyst:lilac:paper
        c.beginPath()
        c.ellipse(p.x,p.y,r*(1+4*seed(n+2)),r*.58,.1*Math.cos(u*pi),0,2*pi)
        c.fill()
    }
    return c.canvas
}

// One broad upstroke breaking into dry, hooked splashes along the bank.
function crest(){
    const c=sheet(480,228)
    const stroke=(u:number,d:number)=>({
        x:12+433*u-d*u*.4,
        y:203-14*u-176*u*u*u+d*(1.2-u)+6*Math.sin(u*13)
    })
    brush(c,black,47,stroke,14)
    brush(c,amethyst,34,stroke,13)
    brush(c,black,13,(u,d)=>stroke(u*.81,d-118*u*u),18)
    brush(c,paper,16,(u,d)=>stroke(u,d+7-24*Math.sin(u*5)),76)
    brush(c,lilac,16,(u,d)=>stroke(u*.86,d+51*u),11)
    brush(c,paper,6,(u,d)=>stroke(.34+u*.45,d-110*u*u),65)
    for(let i=0;i<400;i++){
        const n=i*5
        const p=stroke(seed(n),(seed(n+1)-.5)*197)
        const r=.58+Math.pow(seed(n+2),5)*7
        c.fillStyle=i%4?amethyst:paper
        c.beginPath()
        c.ellipse(p.x,p.y,r*1.7,r*.64,-.07-.74*seed(n+4),0,pi*2)
        c.fill()
    }
    return c.canvas
}

// The matte slides over the bell twice. Ragged capillary edges arrive at
// different heights and withdraw into drips, without reading canvas pixels.
function bleed(){
    const c=sheet(448,1152)
    c.fillStyle=black
    for(let x=0;x<c.canvas.width;x++){
        const y=572+79*Math.sin(x*.009+1)+22*Math.sin(x*.046)+12*Math.sin(x*.137)+4*Math.sin(x*.63)
        c.globalAlpha=1
        c.fillRect(x,y+7,1,660)
        c.globalAlpha=.55
        c.fillRect(x,y-23*seed(x),1,47)
        c.globalAlpha=.23
        c.fillRect(x,y-69*seed(x+4),1,90)
        if(seed(x+3)<.24)c.fillRect(x,y-83,1,11+22*seed(x+6))
    }
    return c.canvas
}

let art:ReturnType<typeof brushes>
function brushes(){
    return {near:ripple(true),far:ripple(false),wash:bleed(),crest:crest(),mask:sheet(448,448)}
}
// Light the engraved bell from the left and below. Screen preserves the
// highlights and dry brushwork. The original alpha is the final silhouette.
// The generated texture lives only as long as its source page.
const enamels=new WeakMap<object,HTMLCanvasElement>()
function enamel(){
    const page=mediumSheet(bell,"bell")?.getHtmlElementObj()
    if(!page)return
    const cached=enamels.get(page)
    if(cached)return cached
    const n=640,c=sheet(n,n)
    const pigment=c.createLinearGradient(0,0,n,.18*n)
    for(const [u,col] of [
        [0,"#8f51f8"],[.17,"#391072"],[.27,"#8744e7"],[.38,"#48108a"],
        [.53,"#240748"],[.70,"#520c9d"],[.86,"#8e3dff"],[1,"#db95ff"]
    ] as [number,string][])pigment.addColorStop(u,col)
    c.fillStyle=pigment;c.fillRect(0,0,n,n)
    const rim=c.createLinearGradient(0,n*.63,0,n)
    rim.addColorStop(0,"rgba(158,88,255,0)")
    rim.addColorStop(.56,"rgba(144,70,246,.26)")
    rim.addColorStop(.74,"rgba(213,147,255,.78)")
    rim.addColorStop(.87,"rgba(90,35,211,.77)")
    rim.addColorStop(1,"#270350")
    c.fillStyle=rim;c.fillRect(0,0,n,n)
    c.globalCompositeOperation="screen"
    c.drawImage(page,0,0,n,n)
    c.globalCompositeOperation="destination-in"
    c.drawImage(page,0,0,n,n)
    enamels.set(page,c.canvas)
    return c.canvas
}
// Prepare during scene setup instead of dropping the first frame of the cast.
export function prepareInkBell(){
    if(!art)art=brushes()
    enamel()
}
function swell(c:Canvas,front:boolean,r:number,h:number,opacity:number,flip=false){
    if(opacity<=0)return
    c.save()
    c.globalAlpha*=clamp(opacity)
    c.scale((flip?-1:1)*r/307,(front?1:-1)*h/65)
    c.drawImage(front?art.near:art.far,-384,-8)
    c.restore()
}

function spray(c:Canvas,front:boolean,t:number,r:number,order:number,main:boolean){
    c.save()
    c.globalAlpha*=1-smooth((t-.64)/.36)
    for(let j=0;j<(main?69:20);j++){
        const n=order*67+j*13+(front?11:53),s=j%2?1:-1
        const speed=seed(n),u=.08+t*.92
        const x=s*r*(.28+seed(n+2)*.29+u*(.3+.8*speed))
        const y=r*(front?.13:-.03)-r*u*((front?.21:.62)*seed(n+1)-u*.22)
        const d=(.004+.019*Math.pow(seed(n+3),4))*r*(1-t*.73)
        c.beginPath()
        c.ellipse(x,y,d*(1.3+speed*2),d,s*(u*.5-(front?.31:.72)*seed(n+1)),0,2*pi)
        c.fillStyle=j%3?j%2?amethyst:lilac:paper;c.fill()
    }
    c.restore()
}

function echo(c:Canvas,front:boolean,hit:Contact,final:boolean,age:number,room:Room){
    const t=hit.age,u=1-(1-t)*(1-t)
    const r=(152+178*u)*(final?1.22:1+hit.order*.035)
    c.save()
    // Broad waves run behind the nearer row. Only the lip breaking over
    // the struck foot and a short fan of spray cross the actor plane.
    if(front){
        c.translate(86,0)
        swell(c,true,76+47*u,13+18*u,.94-t*.42,!!(hit.order%2))
        spray(c,true,t,76,hit.order,true)
        c.restore()
        return
    }
    // One leading edge keeps travelling between beats. The near bank
    // flattens the ellipse if a target stands beside a canvas boundary.
    const outer=154+251*(1-Math.pow(1-age,4))
    // The bristles extend to 384 / 307 of the nominal brush radius.
    // Fit the entire bitmap before displacing the centre towards mid-field.
    const l=Math.min(outer*1.26,room.left),b=Math.min(outer*1.26,room.right)
    const radius=(l+b)/2.52,height=Math.min(outer*.179,room.down*.57)
    c.save()
    c.translate((b-l)*.5,0)
    swell(c,true,radius,height,1-age*.36)
    swell(c,false,radius,height*.94,.81-age*.43,true)
    c.restore()
    const pulse=1-smooth(t/(final?1:.64))
    const inner=Math.min(r*.74,room.left*.79,room.right*.79)
    swell(c,true,inner,inner*.16,pulse*.75,!!(hit.order%2))
    for(const d of [-1,1]){
        c.save()
        c.scale(d,1)
        c.rotate(-.035*hit.order)
        c.globalAlpha*=pulse
        const strong=final||!hit.order||d===(hit.order%2?-1:1)
        const h=(d===-1?154:114)*(final?1.41:strong?1:.54)*(1-.38*t)
        const reach=Math.min(r*(strong?1:.79),(d===-1?room.left:room.right)*.66)
        c.drawImage(art.crest,reach*.18,-h*.91,reach*1.22,h)
        c.rotate(.14)
        c.drawImage(art.crest,reach*.44,-h*.76,reach*.98,h*.63)
        c.restore()
    }
    spray(c,front,t,Math.min(r*.88,room.left*.55,room.right*.55),hit.order,true)
    c.restore()
}

// A secondary impact never borrows the subject from the principal seat.
function small(c:Canvas,front:boolean,hit:Contact,final:boolean){
    const t=hit.age
    c.save()
    c.globalAlpha*=hit.alpha
    const r=(52+47*(1-(1-t)*(1-t)))*(final?1.18:1)
    swell(c,front,r,r*.26,1,!!(hit.order%2))
    if(!front){
        c.scale(hit.order%2?-1:1,1)
        c.drawImage(art.crest,-r*.53,-r*.84,r*1.76,r*.88)
        c.scale(-1,1)
        c.drawImage(art.crest,-r*.27,-r*.46,r*1.52,r*.51)
    }
    spray(c,front,t,r,hit.order,false)
    c.restore()
}

function leaves(c:Canvas,q:number,age:number,room:Room){
    for(let i=0;i<16;i++){
        const k=i*11.4
        const u=clamp((q-.07-seed(k)*.36)*1.48)
        const a=i*2.4+u*2.3+age*.9
        const x=Math.cos(a)*(203-84*u+67*seed(k+2)+170*age)
        const y=-45-(175*seed(k+1)+63)*u+Math.sin(a)*42-95*age+154*age*age
        const edge=smooth(Math.min(room.left+x,room.right-x)/39)
        const scale=edge*(.32+.62*seed(k+5))*smooth(u*4)*(1-age*.54)
        if(!scale)continue
        c.save()
        c.translate(x,y);c.rotate(a*1.5+2*age)
        c.scale(scale,scale*(.24+.94*Math.abs(Math.sin(4*a))))
        c.fillStyle=i%4?amethyst:paper
        c.beginPath()
        c.moveTo(-14,2);c.quadraticCurveTo(-9,-5,-1,-6)
        c.lineTo(-5,-3);c.quadraticCurveTo(5,-7,13,-4)
        c.quadraticCurveTo(5,8,-14,2);c.fill()
        c.beginPath()
        c.moveTo(-18,3);c.quadraticCurveTo(-1,0,8,-3)
        c.strokeStyle=i%4?paper:black;c.lineWidth=.88;c.stroke()
        c.restore()
    }
}

// A wet ribbon is drawn from the exact bell in the current actor cel.
// Contract from the wrist before the downstroke. Only the hand paints
// in front, so the ribbon can pass behind a nearer fighter in any lane.
function wind(c:Canvas,front:boolean,a:Seat,p:Seat,sign:number,q:number){
    const tip=a.tip
    if(!tip||q>=.98||q<=.015)return
    const gain=smooth(q*4)*(1-smooth((q-.57)/.41))
    c.save()
    c.translate(tip.x,tip.y);c.scale(sign,1)
    c.globalAlpha*=gain
    if(front){
        c.rotate(pi*.51-q*3.4)
        swell(c,true,19+41*q,17+27*q,.97)
        swell(c,false,14+32*q,13+29*q,.59)
    }else{
        const dx=(p.x-tip.x)*sign-72,dy=p.y-tip.y-115
        const u=smooth((q-.045)/.44)
        const endX=dx*u,endY=dy*u
        c.rotate(Math.atan2(endY,endX))
        const span=Math.hypot(endX,endY)
        c.rotate(.12)
        c.drawImage(art.crest,0,-82*u,span,94*u)
        c.rotate(-.067)
        c.globalAlpha*=.6
        c.drawImage(art.crest,2,-104*u,span*.86,131*u)
    }
    c.restore()
}

// The impression is partitioned by the moving matte only during the
// two ink transitions. The full exposure uses the cached enamel directly.
function impression(c:Canvas,show:number,w:number,h:number,ghost:number,trail:number){
    if(show<=0)return
    const page=enamel()
    if(!page)return
    let ink:CanvasImageSource=page
    if(show<1){
        const {mask,wash}=art
        mask.clearRect(0,0,448,448)
        mask.drawImage(page,0,0,448,448)
        mask.globalCompositeOperation="destination-in"
        mask.drawImage(wash,0,-704*show)
        mask.globalCompositeOperation="source-over"
        ink=mask.canvas
    }
    if(ghost>0){
        c.save()
        c.globalAlpha*=ghost
        c.drawImage(ink,-w*.53,-h-trail,w*1.06,h)
        c.drawImage(ink,-w*.51,-h-trail*.49,w*1.02,h)
        c.restore()
    }
    c.drawImage(ink,-w*.5,-h,w,h)
    // A narrow reflection follows the mouth, even during recoil.
    c.save()
    c.globalAlpha*=show
    c.translate(0,-h*.055);c.scale(w*.58,h*.19)
    const glow=c.createRadialGradient(0,0,0,0,0,1)
    glow.addColorStop(0,"rgba(241,198,255,.83)")
    glow.addColorStop(.39,"rgba(197,107,255,.61)")
    glow.addColorStop(1,"rgba(141,66,255,0)")
    c.fillStyle=glow;c.fillRect(-1,-1,2,2)
    c.restore()
}

function subject(c:Canvas,front:boolean,q:number,hit:Contact,frame:SpiritFrame,final:boolean,room:Room){
    const form=smooth((q-.17)/.5)
    if(!form)return
    const drop=Math.pow(clamp((q-.69)/.31),2.8)
    const t=hit?.age||0,order=hit?.order||0
    const release=final?smooth((t-.18)/.82):0
    // A killing blow can be shorter than one normal impact. Recede on
    // that seat's own alpha instead of waiting for the survivors' last hit.
    const gain=hit?.alpha??1
    const show=form*(1-release)*gain
    const recoil=hit?Math.sin(t*2*pi)*Math.exp(-t*3.4):0
    const rise=(1-drop)*(38+9*form)
    const weight=hit?(final?1.27:.89+.08*order):0
    const pulse=Math.exp(-t*7)*weight
    const h=Math.min(room.up-rise-26,(254+86*form-20*pulse+20*recoil)*(1+release*.09))
    const w=(227+121*form+22*pulse-19*recoil)*(1+.026*order+release*.065)
    c.save()
    c.globalAlpha*=gain
    c.translate(-86,0)
    if(!front){
        swell(c,true,148+33*form+22*pulse,24+11*form,.57*form*(1-release))
        swell(c,false,151+33*form+22*pulse,22+11*form,.37*form*(1-release),true)
        leaves(c,q,frame.progress,room)
        c.save()
        c.translate(-23-18*(1-drop)+13*recoil,-rise-16*recoil-12*release+6)
        c.rotate(.19*(1-drop)+.048*Math.cos(order*pi)*weight-.13*recoil)
        c.globalAlpha*=smooth(form*4)*(1-release*.57)
        const ghost=hit?1-smooth(t*2):smooth((q-.72)/.22)
        impression(c,show,w,h,ghost*frame.fx.trailAlpha,6+46*drop)
        c.restore()
    }
    if(hit)echo(c,front,hit,final,frame.progress,room)
    c.restore()
}

export function drawInkBell(v:any,front:boolean,frame:SpiritFrame,dir:number):void{
    const {f:{e},ms,party}=v,c:Canvas=v.c
    if(!frame?.big||frame.id!==bell||!e.hits.length)return
    const a:Seat=party[e.hero],p:Seat=party[e.target],sign=Math.sign(e.hero)
    if(!p||!a)return
    const first=e.hits[0].at,last=e.hits[e.hits.length-1].at
    const q=clamp((ms-e.at)/Math.max(1,first-e.at))
    const main=frame.contacts.find(h=>h.main&&h.target*dir===e.target)
    if(!art)prepareInkBell()
    if(ms<first)wind(c,front,a,p,sign,q)
    if(ms<first||main){
        const scale=Math.min(1.14,p.height/134,p.y/400)
        const width=v.W||c.canvas.width
        const room={left:(sign>0?p.x:width-p.x)/scale-86,right:(sign>0?width-p.x:p.x)/scale+86,
            up:p.y/scale,down:((v.H||c.canvas.height)-p.y)/scale}
        c.save()
        c.translate(p.x,p.y);c.scale(sign*scale,scale)
        subject(c,front,q,main,frame,main?.at===last,room)
        c.restore()
    }
    for(const hit of frame.contacts){
        if(hit.main)continue
        const b:Seat=party[hit.target*dir]
        if(!b)continue
        const s=Math.min(1,b.height/134)
        c.save()
        c.translate(b.x,b.y)
        c.scale(sign*s,s)
        small(c,front,hit,hit.at===last)
        c.restore()
    }
}
