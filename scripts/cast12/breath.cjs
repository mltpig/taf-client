// Rest-space joints, in pixels on the first exposure. Each actor has a
// torso (left, right, chin, sternum, belt, forward lean in degrees), a
// rigid prop and one or two trailing locks, scarves or panels of cloth.
// A prop follows its wrist as a unit. With no travel it stays planted.
// Props: axis endpoints, radius, optional wrist dx, dy and turn in degrees.
// Cloth: attachment, free end, half width, swing in degrees.
const rigs={
    10001:{body:[86,151,46,65,86,1.5],prop:[145,121,188,220,16,1,-2,-2.6],
        tails:[[95,35,10,65,32,5.5],[90,58,32,137,35,3.7]]},
    10002:{body:[50,119,34,53,86,1.1],prop:[53,129,53,229,13],
        tails:[[91,15,14,45,39,6.4]]},
    10003:{body:[49,101,49,69,99,1.2],prop:[108,38,111,75,8,2,3,1],
        tails:[[64,49,13,117,27,5],[58,135,24,207,27,3]]},
    10004:{body:[52,126,48,67,98,1],prop:[151,34,133,97,21,1,2,1.4],
        tails:[[80,25,17,69,35,5.8],[55,117,8,157,19,3.3]]},
    10006:{body:[77,142,45,67,96,1.6],prop:[168,62,157,98,25,1,4,-1.2],
        tails:[[83,42,23,154,45,4.3],[87,155,40,217,26,3.6]]},
    10007:{body:[71,151,52,73,108,1.4],prop:[45,5,53,242,12],
        tails:[[110,50,66,82,21,3.6],[83,114,13,189,36,3.8]]},
    10009:{body:[76,117,60,78,104,1.1],prop:[126,77,126,115,17,1,3,1],
        tails:[[94,51,20,102,40,5.1],[81,130,30,197,36,3.8]]},
    10010:{body:[78,140,42,60,88,1.3],prop:[140,117,149,146,10,2,-2,-2],
        tails:[[73,52,13,116,38,6.2],[74,134,22,193,34,4.6]]},
    10011:{body:[38,125,49,69,98,1.6],prop:[72,123,172,231,15,1,-2,-2.2],
        tails:[[74,40,17,95,28,4.2],[56,135,17,204,25,3.4]]},
    10017:{body:[48,131,47,66,96,1.3],prop:[151,101,152,203,11],
        bow:[3,75,66,218,18],tails:[[78,17,26,41,18,6.5],[66,120,24,199,22,3.8]]},
    10018:{body:[50,144,46,69,100,1.6],prop:[154,4,154,244,12],
        tails:[[86,26,23,65,31,6],[78,106,21,189,38,3.5]]},
    10019:{body:[64,161,55,74,105,.95],prop:[38,2,38,236,13],
        tails:[[108,29,64,55,21,4.6],[36,92,9,147,14,4.4]]},
    10021:{body:[64,120,54,73,100,1.25],prop:[141,68,119,109,13,1,3,2.7],
        tails:[[77,54,23,126,37,4.8],[67,134,29,201,35,3.6]]},
    10023:{body:[75,136,51,66,94,1.1],prop:[150,55,148,88,8,2,3,-1],
        tails:[[92,71,10,138,29,4.4],[83,130,34,189,24,3.4]]},
    10024:{body:[55,129,43,69,100,1.35],prop:[160,56,166,187,19,1,2,2.5],
        tails:[[72,47,17,109,34,5.4],[73,135,22,194,32,3.6]]},
    10025:{body:[77,124,54,71,96,1.6],prop:[139,83,139,120,16,1,4,-1.5],
        tails:[[91,39,20,97,36,5.7],[87,81,44,158,24,3.6]]},
    10027:{body:[65,178,53,74,99,1.05],prop:[26,94,25,185,23,0,2,-2.5],
        tails:[[118,39,54,67,23,5.8],[153,119,181,188,19,-3.7]]},
    10029:{body:[68,111,45,63,90,1.65],prop:[122,49,125,79,10,2,3,1.4],
        tails:[[78,33,14,99,36,5.2],[70,102,18,155,24,4.1]]},
    10030:{body:[71,118,42,60,89,1.1],prop:[157,14,111,104,19,1,2,1.2],
        tails:[[76,44,18,112,31,5.1],[80,111,17,183,38,4.1]]}
}

const rad=Math.PI/180
function ease(t){
    t=Math.min(1,Math.max(0,t))
    return t*t*(3-2*t)
}

// Echo a periodic driver with a phase delay. Subtract its starting position
// so every joint meets the original attack/return pose at the loop seam.
function cycle(a,lag){
    return .5*(Math.cos(lag)-Math.cos(a-lag))
}

function bone(x,y,u,v,radius){
    const dx=u-x,dy=v-y,length=dx*dx+dy*dy
    return (i,j)=>{
        const d=Math.max(0,Math.min(1,((i-x)*dx+(j-y)*dy)/length))
        const distance=Math.hypot(i-x-d*dx,j-y-d*dy)
        return ease((radius+16-distance)/16)
    }
}

function turn(x,y,dx,dy,degrees){
    const a=degrees*rad,c=Math.cos(a),s=Math.sin(a)
    // Inverse rigid transform for sampling the rest drawing once.
    return (i,j)=>{
        const u=i-x-dx,v=j-y-dy
        return [x+c*u+s*v,y-s*u+c*v]
    }
}

function pose(id,home,t){
    const {body,prop,tails,bow}=rigs[id]
    const [left,right,chin,chest,belt,lean]=body
    const [fx,fy,gx,gy,tx,ty]=home.marks
    const mid=(left+right)/2
    // Relax slowly from the open-chested pose, then inhale. The pelvis
    // stays over the supporting foot, or on the folded legs of 10004.
    const phase=2*Math.PI*t,a=phase-.19*(1-Math.cos(phase))
    const breath=cycle(a,0),settle=cycle(a,.31)
    const spine=turn(mid,belt,0,1.55*breath,lean*settle)
    const [,,,,,dx=0,dy=0,angle=0]=prop
    const lift=cycle(a,.6)
    const swing=cycle(a,id===10024||id===10027?1.12:.78)
    const wrist=turn(gx,gy,dx*lift,dy*lift,angle*swing)
    const pin=turn(gx+dx*lift,gy+dy*lift,-dx*lift,-dy*lift,-angle*swing)
    const shaft=bone(...prop),bowString=bow&&bone(...bow)
    const loose=tails.map(([x,y,u,v,r,deg],j)=>{
        const weight=bone(x,y,u,v,r)
        const length2=(u-x)**2+(v-y)**2
        // A two-link follow-through. The end catches up after the root
        // and is still settling when the chest changes direction.
        const lag=.43+.31*j
        const upper=turn(x,y,0,0,deg*.55*cycle(a,lag))
        const lower=turn((x+u)/2,(y+v)/2,0,0,deg*.9*cycle(a,lag+.76))
        return (i,k)=>{
            const s=((i-x)*(u-x)+(k-y)*(v-y))/length2
            const w=weight(i,k)*ease(s*2)
            if(!w)return [i,k]
            const [p,q]=upper(i,k),[l,m]=lower(p,q)
            const f=ease((s-.4)*3)
            return [i+w*(p-i+f*(l-p)),k+w*(q-k+f*(m-q))]
        }
    })
    function source(x,y){
        const follow=shaft(x,y)
        if(follow===1)return wrist(x,y)
        const still=bowString?bowString(x,y):0
        if(still===1)return [x,y]
        let u=x,v=y
        for(const hair of loose)[u,v]=hair(u,v)
        const weight=ease((belt+26-v)/(belt+26-chest))
        const [i,j]=spine(u,v)
        const ribs=ease(Math.min((v-chin)/(chest-chin),(belt-v)/(belt-chest)))*
            ease(4*Math.min(u-left,right-u)/(right-left))
        u+=(i-u)*weight+breath*ribs*.75
        v+=(j-v)*weight-breath*ribs*1.35
        const [p,q]=wrist(x,y)
        const free=(1-follow)*(1-still)*ease((Math.min(fy,home.height)-15-y)/25)
        return [x+free*(u-x)+follow*(p-x),y+free*(v-y)+follow*(q-y)]
    }
    // Allow loose ribbons and lifted blades to leave the tightly trimmed
    // neutral cell. Register the added transparent margin in sole space.
    const margin=10,top=6,width=home.width+2*margin,height=home.height+top
    const pixels=Buffer.alloc(width*height*4)
    for(let y=-top;y<home.height;y++)for(let x=-margin;x<home.width+margin;x++){
        const [u,v]=source(x,y)
        paint(home,pixels,4*((y+top)*width+x+margin),u,v)
    }
    const marks=[fx,fy,...pin(gx,gy),...pin(tx,ty)].map((n,i)=>Math.round(n)+(i%2?top:margin))
    return {width,height,pixels,marks}
}

// Catmull-Rom in premultiplied colour keeps ink strokes and translucent
// hair sharp. Never resample a previously posed drawing.
function kernel(t){
    t=Math.abs(t)
    return t<1?1+t*t*(1.5*t-2.5):.5*(2-t)**2*(1-t)
}
function paint({pixels:src,width:w,height:h},dst,p,x,y){
    if(x<=-2||y<=-2||x>=w+1||y>=h+1)return
    const i=Math.floor(x),j=Math.floor(y)
    if(i===x&&j===y){
        if(i>=0&&j>=0&&i<w&&j<h)dst.writeUInt32LE(src.readUInt32LE(4*(j*w+i)),p)
        return
    }
    let alpha=0,r=0,g=0,b=0
    for(let v=Math.max(0,j-1);v<=Math.min(h-1,j+2);v++){
        const row=kernel(y-v)
        for(let u=Math.max(0,i-1);u<=Math.min(w-1,i+2);u++){
            const q=4*(v*w+u),k=row*kernel(x-u)*src[q+3]
            alpha+=k
            r+=src[q]*k
            g+=src[q+1]*k
            b+=src[q+2]*k
        }
    }
    if(alpha<.5)return
    dst[p+3]=Math.min(255,Math.round(alpha))
    dst[p]=Math.min(255,Math.max(0,Math.round(r/alpha)))
    dst[p+1]=Math.min(255,Math.max(0,Math.round(g/alpha)))
    dst[p+2]=Math.min(255,Math.max(0,Math.round(b/alpha)))
}

module.exports=function breathe(id,home){
    const cels=[home]
    for(let i=1;i<16;i++)cels.push(pose(id,home,i/16))
    return cels
}
