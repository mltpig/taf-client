// Bake the original side portrait with its own costume, cuffs and hands.
// The sheet retains a single RGBA crop and foot / grip / missile pins.
const {createCanvas,Path2D}=require('../../medium-roster/deps.cjs')('@napi-rs/canvas')
const {draw}=require('../../jade-film-render.cjs')
const sample=require('./score.cjs'),cut=require('./paper.cjs')
const cache=new WeakMap()
const rad=Math.PI/180,clamp=t=>Math.min(1,Math.max(0,t))
const smooth=t=>clamp(t)**2*(3-2*clamp(t))
const shift=([x,y],dx,dy)=>[x+dx,y+dy]
const rotate=([x,y],a,[cx,cy]=[0,0])=>{
    const c=Math.cos(a*rad),s=Math.sin(a*rad)
    return [cx+c*(x-cx)-s*(y-cy),cy+s*(x-cx)+c*(y-cy)]
}
const mix=(a,b,t)=>a.map((v,i)=>v+t*(b[i]-v))
const end=(p,dx,dy,a)=>rotate(shift(p,dx,dy),a,p)
const angle=(p,q)=>Math.atan2(q[1]-p[1],q[0]-p[0])/rad
const surface=createCanvas(760,640).getContext('2d')

// Counter-rotate at the neck. Set the trailing hair, ribbons and wide hem
// against the accelerating chest, then pin the feet unless hovering.
function dress(c,k,p,hover){
    const [,dx,dy,lean,gaze,wind]=p,{hip,neck,base:{width,height}}=k
    const collar=rotate(neck,lean,hip)
    function to(x,y){
        const spine=rotate([x,y],lean,hip)
        const head=rotate(shift([x,y],collar[0]-neck[0],collar[1]-neck[1]),gaze,collar)
        // Widen the bend out towards the ends of the hair. A sharp neck
        // transition here folds long horizontal strands over themselves.
        const spread=115*smooth((neck[0]-x-28)/75)
        const upper=mix(spine,head,smooth((neck[1]+12+spread*.55-y)/(33+spread)))
        const body=mix([x,y],upper,smooth((hip[1]+38-y)/62))
        const train=smooth((k.hem[0]-x)/72)*smooth((y-neck[1]+51)/104)
        const hem=smooth((y-hip[1])/185)
        const foot=hover?0:smooth((y-hip[1])/(height-hip[1]-9))
        return shift(body,dx*(1-foot)-wind*(.45*train+.12*hem),dy*(1-foot)-wind*(.27*train+.06*hem))
    }
    const points=[],faces=[],cols=Math.ceil(width/10),rows=Math.ceil(height/10)
    for(let r=0;r<=rows;r++)for(let i=0;i<=cols;i++){
        const u=width*i/cols,t=height*r/rows,[x,y]=to(u,t)
        const a=points.push({u,t,x,y})-1,b=a+cols+1
        if(r<rows&&i<cols)faces.push(a,a+1,b,b,b+1,a+1)
    }
    const cel=draw([{points,faces}],k.base,[0,0])
    const tex=createCanvas(cel.width,cel.height).getContext('2d')
    const img=tex.createImageData(cel.width,cel.height)
    img.data.set(cel.pixels);tex.putImageData(img,0,0)
    return {to,paint:()=>c.drawImage(tex.canvas,-cel.marks[0],-cel.marks[1])}
}
function at(c,p,a,fn){
    c.save();c.translate(...p);c.rotate(rad*a);fn();c.restore()
}
function part(c,img,pivot,p,a){
    at(c,p,a,()=>c.drawImage(img,-pivot[0],-pivot[1]))
}
function path(c,d,fill,stroke,w){
    const shape=new Path2D(d)
    if(fill){c.fillStyle=fill;c.fill(shape)}
    if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke(shape)}
}
// Only reveal the inside of the elbow as the original sleeve unfolds.
// The outer cuff and its flower remain a painted piece of the costume.
function fold(c,k,from,to,high=false){
    const [ink,cloth,trim]=k.trim,d=Math.hypot(to[0]-from[0],to[1]-from[1])
    const bend=(high?-1:1)*Math.min(23,d*.34,Math.max(0,128-d)*.55)
    const elbow=shift(mix(from,to,.49),high?-bend*.55:-bend*.32,bend)
    function segment(a,b,w,v){
        const len=Math.hypot(b[0]-a[0],b[1]-a[1])
        at(c,a,angle(a,b),()=>{
            path(c,'M0 '+(-w)+'Q-12 0 0 '+w+'L'+[len,v]+'Q'+[len+9,0,len,-v]+'Z',cloth,ink,2)
            path(c,'M0 '+(w-5)+'Q'+[len*.37,w,len,v-4],null,trim,2.4)
        })
    }
    segment(from,elbow,13,18);segment(elbow,to,17,7)
}
function cast(c,k,p,art,body,load){
    const [time,,,,,,gx,gy,a,lag]=p,g=[gx,gy]
    const moving=q=>end(g,q[0]-k.grip[0],q[1]-k.grip[1],a)
    const wrist=moving(k.wrist)
    fold(c,k,body.to(...k.shoulder),wrist)
    part(c,k.sleeve,k.wrist,wrist,lag)
    body.paint()
    let tip,grip=g
    c.save();c.globalAlpha=load
    if(art==='wheel'){
        // Rigid solar disc. Register its centre, with the heel of the
        // supporting palm as the grip. The flame tips turn over the palm.
        tip=moving([193,37]);grip=moving([181,77])
        part(c,k.prop,[193,37],tip,time*13)
    }else if(art==='needle'){
        // Turn the fan into the line of flight and expose the full shafts.
        const axis=a-90,extend=smooth(time/8)*smooth((24-time)/5)
        tip=end(g,46,0,axis)
        at(c,g,axis,()=>{
            c.scale(1+.94*extend,1-.25*extend)
            part(c,k.prop,k.grip,[0,0],90)
        })
    }else{
        tip=moving([182,41])
        part(c,k.prop,k.grip,g,a)
    }
    c.restore()
    part(c,k.hand,k.grip,g,a)
    return [...grip,...tip]
}
function shoot(c,k,p,body,load){
    const [time,,,,,,x,y,aim,lag,ox,oy]=p,g=[x,y]
    const raised=smooth((time-1)/4)*smooth((23-time)/5)
    const tilt=aim+raised*11,nock=[ox,oy]
    const draw=Math.min(155,Math.max(32,x-ox))
    const tension=load?draw:time<12?draw*.48:time===12?13:time===13?34:25
    const axis=(d,h)=>end(g,d,h,aim)
    const hand=time<12?mix(nock,axis(-draw,-11),raised):nock
    const sleeveAngle=lag-10*raised
    const w=end(hand,0,23,67*raised)
    fold(c,k,body.to(...k.shoulder),w,true)
    part(c,k.sleeve,[198,77],w,sleeveAngle)
    const support=body.to(115,93),joint=end(g,19-39*raised,-13+9*raised,tilt)
    if(raised>.25)fold(c,k,support,joint)
    body.paint()
    // The bow arm crosses the chest. Its hanging silk trails the wrist.
    const forward=joint[0]>support[0],turn=angle(support,joint)-(forward?55:125)
    const fore=Math.min(1.4,Math.max(.58,Math.hypot(joint[0]-support[0],joint[1]-support[1])/103))
    c.save()
    if(forward){
        // Fold the loose point back inside the line of the bowstring.
        c.clip(new Path2D('M-80 -100H'+(x-5)+'V'+(y+11)+'L'+[x-61,y+52,-80,430]+'Z'))
    }
    at(c,joint,turn+lag*.12,()=>{
        c.scale(forward?-1:1,1)
        c.rotate(-55*rad);c.scale(fore,1);c.rotate(55*rad)
        c.drawImage(k.front,-55,-178)
    })
    c.restore()
    if(forward){
        const a=angle(joint,g),len=Math.hypot(x-joint[0],y-joint[1])
        at(c,joint,a,()=>path(c,'M-6 -7L'+[len,-5,len,5,-6,6]+'Z','#ffe0c4','#342020',2))
    }
    const top=end(g,-30,-122,tilt),bottom=end(g,23,148,tilt)
    const loop=axis(-tension,-11)
    if(raised){
        c.save();c.globalAlpha=raised
        path(c,'M'+top+'L'+loop+'L'+bottom,null,'#482e26',3)
        path(c,'M'+top+'L'+loop+'L'+bottom,null,'#fff2cd',1.55)
        c.restore()
    }
    part(c,k.bow,k.grip,g,tilt)
    // Match the live arrow's 91 px head-to-nock length on the release
    // drawing. After release, only the bow and its vibrating string remain.
    const a=-110+(aim+110)*raised,len=52+80*raised+50*smooth((time-5)/3)*smooth((21-time)/4)
    const tip=end(hand,len,0,a)
    if(load)at(c,hand,a,()=>{
        c.globalAlpha=load
        path(c,'M0 -2L'+[len-9,-2,len-9,2,0,2]+'Z','#e7aa48','#341f18',2)
        if(raised>.2)path(c,'M-2 -9H15L34 0L15 9H-2L4 0Z','#fff2ce','#341f18',2)
        path(c,'M'+[len-22,-7,len,0,len-22,7,len-18,0]+'Z','#efbf69','#341f18',2)
        path(c,'M0 0L'+[len-4,0],null,'#fff2ce',1.4)
    })
    part(c,k.hand,[198,56],hand,67*raised)
    // While the arrow is still being brought across, the drawing hand
    // owns its pin. The bow hand takes over once the shaft is nocked.
    if(!load&&time>11)return [...g,...axis(37,-11)]
    return [...(raised===1?g:hand),...tip]
}

function render({actor,style,clip,phase,t}){
    const time=phase==='in'?11*t:phase==='hit'?11+4*t:15+9*t
    if(time===0||time===24)return actor.frame('idle',0)
    const art=style.art
    if(!cache.has(actor))cache.set(actor,cut(actor,art))
    const k=cache.get(actor),pose=sample(clip,time)
    const c=surface,{width:w,height:h}=c.canvas,cx=w/2,cy=h-98
    c.clearRect(0,0,w,h)
    c.save();c.lineJoin=c.lineCap='round'
    c.translate(cx-k.origin[0],cy-k.origin[1])
    const body=dress(c,k,pose,art==='seal')
    const load=phase==='in'?1:smooth((time-20.5)/3)
    const marks=art==='arrow'?shoot(c,k,pose,body,load):cast(c,k,pose,art,body,load)
    c.restore()
    const scale=style.filmHeight/348
    const points=[[0,0],[w,0],[0,h],[w,h]].map(([u,t])=>({u,t,x:(u-cx)*scale,y:(t-cy)*scale}))
    return draw([{points,faces:[0,1,2,1,3,2]}],c.getImageData(0,0,w,h),
        [0,0,...marks.map((v,i)=>(v-k.origin[i%2])*scale)])
}
module.exports=render
