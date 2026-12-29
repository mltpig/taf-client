// 千翎燎原. Each column belongs to an actual strike. Its small outlying
// embers burn out in the air and never create contacts of their own.
import type {SpellView} from "./SpellScene"

type Canvas=CanvasRenderingContext2D
type Seat=SpellView["targets"][number]
const {sin,cos,PI,max,min}=Math
const sat=(x:number)=>max(0,min(1,x))
function grain(i:number){
    const p=21578.14*sin(i*53.712+8.82)
    return p-Math.floor(p)
}
function wash(c:Canvas,r:number,inside:string,mid:string){
    const g=c.createRadialGradient(0,0,0,0,0,r)
    g.addColorStop(0,inside);g.addColorStop(.52,mid);g.addColorStop(1,"rgba(236,63,5,0)")
    c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r)
}
function fleck(c:Canvas,x:number,y:number,w:number,h:number,a:number,color:string){
    c.beginPath();c.ellipse(x,y,w,h,a,0,2*PI)
    c.fillStyle=color;c.fill()
}

// Paint the hot centre, split flame and broken dry-brush grain once.
// A travelling tongue of flame and embers are drawn separately each frame.
const brushes:HTMLCanvasElement[]=[]
function brush(variant:number){
    if(brushes[variant])return brushes[variant]
    const sheet=document.createElement("canvas")
    sheet.width=240;sheet.height=600
    const c=sheet.getContext("2d")
    c.translate(120,480)
    c.scale(2,2)
    const fill=(d:string,color:string|CanvasGradient)=>{
        c.fillStyle=color
        c.fill(new Path2D(d))
    }
    const pigment=(a:string,b:string,z:string)=>{
        const g=c.createLinearGradient(0,-229,0,22)
        g.addColorStop(0,"rgba(21,13,22,0)")
        g.addColorStop(.37,a);g.addColorStop(.8,b);g.addColorStop(1,z)
        return g
    }
    const soot=pigment("#20172183","#23141b","#4f1719")
    const cinnabar=pigment("#66201999","#bc2516","#f96315")
    const fire=pigment("#aa271225","#fa5317","#ffcd50")
    const gold=pigment("#ed4b0711","#ffad29","#fff4a4")
    c.save()
    if(variant%2)c.scale(-1,1)
    c.transform(1,0,.03*(variant-1),1,0,0)
    fill("M-23 2Q-30 -7 -25 -45L-31 -29C-36 -50 -23 -83 -31 -119Q-23 -112 -20 -92L-24 -177Q-7 -131 -13 -66C-5 -106 -16 -202 -2 -235Q-2 -154 12 -134L16 -183C25 -133 10 -101 25 -87Q31 -111 27 -139Q40 -95 27 -51L38 -74C30 -42 32 -7 22 10Z",soot)
    fill("M-26 -43Q-25 -19 -20 -20C-26 -66 -9 -79 -20 -143Q-13 -134 -11 -102Q-4 -137 -6 -196Q3 -153 0 -122L10 -154Q4 -110 14 -84L14 -135C26 -116 17 -71 27 -51L30 -80Q37 -35 23 -12C30 23 -23 39 -26 -4Z",cinnabar)
    for(let i=0;i<112;i++){
        const k=i+variant*319,t=grain(k),x=(1-i%2*2)*(12+27*grain(k+1))
        fleck(c,x,-4-191*t,.2+1.1*grain(k+3)**3,1+grain(k+5)**4*27,-.06+.12*grain(k+7),
            i%5?"rgba(29,18,26,.56)":"rgba(205,43,4,.86)")
    }
    fill("M-22 -30L-16 -21Q-25 -61 -12 -106Q-17 -72 -10 -55C-6 -77 -8 -115 -4 -118Q-4 -91 4 -90C9 -103 3 -136 8 -157C20 -101 2 -72 16 -53Q20 -63 21 -90Q29 -76 21 -34L27 -50C26 -22 22 -17 24 -7C27 25 -16 35 -23 4Q-27 -19 -22 -30Z",fire)
    fill("M-18 5C-24 -9 -15 -27 -18 -47Q-10 -43 -12 -26C0 -60 -10 -64 -3 -101Q-4 -68 7 -57L6 -74Q19 -52 15 -40L21 -45Q14 -21 21 -12C25 15 -7 33 -18 5Z",gold)
    fill("M-4 -19Q-14 -48 -7 -74Q-10 -44 -4 -36Q4 -63 0 -80C9 -57 3 -36 9 -32L11 -48Q17 -23 12 -16Z","#fff3a5")
    c.restore()
    // Faded ink tendrils at the cold end soften the entry into the sky.
    const smoke=c.createLinearGradient(0,-235,0,-133)
    smoke.addColorStop(0,"#23171d00");smoke.addColorStop(.41,"#32242c5e")
    smoke.addColorStop(1,"#6e271a00")
    fill("M-32 -118C-36 -159 -18 -176 -27 -198Q-17 -188 -21 -162C-24 -192 -4 -198 -12 -228Q3 -207 -12 -181Q8 -213 3 -239C23 -207 6 -196 9 -171Q28 -211 20 -234C40 -195 10 -171 27 -146Z",smoke)
    c.globalCompositeOperation="destination-in"
    const edge=c.createLinearGradient(0,-240,0,-127)
    edge.addColorStop(0,"#0000");edge.addColorStop(1,"#000")
    c.fillStyle=edge;c.fillRect(-60,-240,120,300)
    c.globalCompositeOperation="source-over"
    wash(c,60,"#ffbc21b0","#ff561053")
    const core=c.createRadialGradient(-3,4,2,0,0,22)
    core.addColorStop(0,"#fffef0");core.addColorStop(.47,"#fffac9")
    core.addColorStop(.76,"#ffdc61");core.addColorStop(1,"#ff6b0f")
    fleck(c,0,0,21,21,0,"#fff2a1")
    c.fillStyle=core;c.fill()
    fill("M-13 -2C-15 -11 -3 -16 -6 -29Q-1 -24 0 -16Q7 -19 8 -25Q7 -15 12 -7C14 9 -9 17 -13 -2Z","#fffde0")
    fill("M-24 -20C-29 0 -18 20 -4 21Q-25 23 -24 -20M0 23Q27 18 23 -9Q28 20 0 23M-18 4Q-15 17 2 16Q-12 19 -18 4","#fffce7")
    for(let i=0;i<63;i++){
        const k=i+variant*741,x=(1-i%2*2)*(17+16*grain(k))
        fleck(c,x,6-164*grain(k+1),.24+.84*grain(k+2),.6+grain(k+3)**4*12,-.09+.18*grain(k+4),
            i%3?"#fa652086":"#fff9b8ce")
    }
    return brushes[variant]=sheet
}

function meteor(c:Canvas,x:number,y:number,angle:number,r:number,seed:number,phase:number,alpha:number){
    if(alpha<=0||y<=4)return
    c.save()
    c.translate(x,y);c.rotate(angle)
    const scale=r/22*sat((y-4)/(r*6.6))
    c.scale(scale,scale)
    c.globalAlpha*=alpha*sat((y-4)/50)
    // Grow the ragged tail into available sky, leaving the orb circular.
    // The plane begins below the top of the display so a clipped tip shows.
    const ink=brush(seed%3)
    const length=min(191+34*grain(seed)+13*sin(18*phase+seed),
        ((y-4)/scale-34)/cos(angle)-40)
    c.drawImage(ink,0,0,240,401,-60,-40-length,120,length+1)
    c.drawImage(ink,0,400,240,200,-60,-40,120,100)
    if(r>10){
        for(let i=0;i<12;i++){
            const p=(grain(seed+i)+phase*1.8)%1
            const s=(i%2?1:-1)*(20+26*p*grain(i+seed+7))
            fleck(c,s+4*sin(i+17*p),8-p*(length*.75+12),.95*(1-p)+.21,2+8*grain(i)*p,
                .16*sin(i+9*p),i%4?"#ff9d3a":"#fff3b4")
        }
    }
    c.restore()
}

function rain(v:SpellView,p:Seat,key:number,near:boolean){
    const {c,sign,ms,at,first}=v
    const h=p.height
    for(let j=p.beats.length-1;j>=0;j--){
        const until=p.beats[j]-ms
        if(until<=0)continue
        const seed=key*109+j*17
        const duration=max(1,min(410,first-at)*(j?.84:1)*(.92+.16*grain(seed+12)))
        // Gravity increases the speed over the final few body lengths.
        for(let i=near?0:1;i<(near?1:5);i++){
            const k=seed+i*5
            const age=1-(until-(i?grain(k+8)*130-65:0))/duration
            if(age<=0||age>=1)continue
            const t=age*(.54+.46*age)
            const angle=.36+.15*grain(k+4)+.07*j
            const dy=(1-t)*(p.y+8)+h*(i?.42+.54*grain(k+1):.1)
            const x=p.x-sign*(Math.tan(angle)*dy+(i?(grain(k+2)-.5)*h*1.55:0))
            const y=p.y-dy
            const r=h*(i?.024+.046*grain(k+3):p.main?.238:.145+.024*grain(k+14))*(.68+.36*t)
            const a=i?.57*sat((1-age)*5):p.main?1:.84
            meteor(c,x,y,-sign*angle,r,k,age,a*sat(age*6))
        }
    }
}

function erupt(v:SpellView,p:Seat,index:number){
    const {c,front,sign}=v
    const hit=p.hit
    const t=hit.age,q=1-(1-t)**3
    const seed=hit.order*47+index*19
    const scale=p.height/144*(p.main?1:.72)
    c.save();c.translate(p.x,p.y-2);c.scale(scale*sign,scale)
    c.globalAlpha*=hit.alpha*(1-.46*t*t)
    if(!front){
        c.save();c.scale(1,.23)
        wash(c,144,"#fff8b6","#ff741795")
        for(let i=0;i<19;i++){
            const a=2*PI*i/19,reach=(43+89*grain(i+seed))*(.39+.61*q)
            const x=cos(a)*reach,y=sin(a)*reach*.75
            c.beginPath()
            c.moveTo(0,0);c.lineTo(x*.47+10,y*.65);c.lineTo(x,y)
            c.lineTo(x*.48-3,y*.8);c.lineTo(x*.29,y*.34)
            c.fillStyle=i%3?"#31171ba8":"#f8550a";c.fill()
            fleck(c,x,y,1.9,4.1,a-PI/2,i%2?"#181018":"#ffce68")
        }
        c.restore()
        c.save();c.translate(0,-19)
        // The falling column fans out and disperses over the first 60ms.
        if(t<.48){
            c.save()
            c.globalAlpha*=1-t/.48
            c.rotate(-.42);c.scale(1+t,.91-t)
            c.drawImage(brush(seed%3),-60,-240,120,300)
            c.restore()
        }
        wash(c,106*(1-.47*t),"#fffacd","#ff641587")
        c.restore()
    }
    for(let i=0;i<(front?8:16);i++){
        const k=i+seed,d=(i%2?1:-1)
        const x=d*(21+83*grain(k))*(.32+.8*q)
        const y=-(front?27:99)*(1.19-.69*t)*(.38+grain(k+1))*(.7+.3*q)
        const root=x*.47
        const w=d*(7+14*grain(k+4))*(1-.86*t)
        c.beginPath()
        c.moveTo(root-w,2)
        c.bezierCurveTo(root+w,y*.46,x-w*.65,y*.49,x,y)
        c.bezierCurveTo(x-w*.04,y*.53,root+2*w,y*.42,root+w,2)
        c.fillStyle=i%4<2?"#b83010":i%4===2?"#ff8c1a":"#fff197";c.fill()
        const r=.54+1.65*grain(k+2)
        fleck(c,x*1.17,y*1.23,r,r*2.8,.53*d,i%3?"#ffac30":"#fff8c7")
        if(!front){
            const f=grain(k+15)
            fleck(c,x*1.31,y*(.3+.57*f),r,r*4.5,.71*d,"#221319")
            fleck(c,x*.74,y*(.58+f),r*.64,r*2,.42*d,"#fff4a6")
        }
    }
    c.save();c.scale(1,.26)
    wash(c,84*(1-.45*t),"#fffce5","#ffb31391")
    c.restore()
    c.restore()
}

export function drawFirefall(v:SpellView){
    const {targets,front}=v
    if(!front){
        for(const near of [false,true]){
            targets.forEach((p,i)=>{if(p.active)rain(v,p,i,near)})
        }
    }
    targets.forEach((p,i)=>{if(p.active&&p.hit)erupt(v,p,i)})
}
