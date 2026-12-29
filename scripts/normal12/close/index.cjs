// The action score is in 240 high stage units. The painted parts below are
// measured on the 348 high idle costume. Build them once per source, then
// resolve shoulder, hip, both shoes and the held object before rasterisation.
const assert=require('node:assert/strict')
const {Path2D,createCanvas,ImageData}=require('../../medium-roster/deps.cjs')('@napi-rs/canvas')
const sample=require('./keys.cjs')
const paint={rain:require('./shen.cjs'),hammer:require('./lu.cjs'),fist:require('./tang.cjs')}
const sourceParts=new WeakMap()
function costume(actor){
    if(sourceParts.has(actor))return sourceParts.get(actor)
    const {layers,texture}=actor.rest()
    const parts={}
    for(const {slot,points} of layers){
        const us=points.map(p=>p.u),vs=points.map(p=>p.t)
        const x=Math.round(Math.min(...us)),y=Math.round(Math.min(...vs))
        const w=Math.round(Math.max(...us))-x,h=Math.round(Math.max(...vs))-y
        const paper=createCanvas(w,h),pixels=new Uint8ClampedArray(w*h*4)
        for(let j=0;j<h;j++){
            const o=4*((y+j)*texture.width+x)
            pixels.set(texture.data.subarray(o,o+w*4),4*j*w)
        }
        paper.getContext('2d').putImageData(new ImageData(pixels,w,h),0,0)
        parts[slot]=paper
    }
    assert.equal(parts.body.height,348)
    sourceParts.set(actor,parts)
    return parts
}

const unit=348/240,deg=Math.PI/180
const add=([x,y],a,l)=>[x+l*Math.cos(a*deg),y+l*Math.sin(a*deg)]
const mix=(a,b,f)=>a+(b-a)*f
const towards=(a,b,f)=>a.map((v,i)=>mix(v,b[i],f))
const angle=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0])/deg
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const project=(a,b,rot,dx,dy)=>add(add(a,rot,dx-b[0]),rot+90,dy-b[1])
const ink='#281a1b',skin='#ffe4cb',gold='#edb864',cream='#fff1cf'
const blit=createCanvas(1200,940).getContext('2d')
const paper=createCanvas(600,470).getContext('2d')
const base=300,ground=386
function stage(c,parts){
    c.lineCap=c.lineJoin='round'
    function path(d,color,stroke=ink,width=2){
        const p=new Path2D(d)
        if(color){c.fillStyle=color;c.fill(p)}
        if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p)}
    }
    const line=(d,col=ink,w=1.6)=>path(d,null,col,w)
    function at([x,y],rotation,fn){
        c.save();c.translate(x,y);c.rotate(rotation*deg);fn();c.restore()
    }
    function part(key,d,from,to,r=0,sx=1,sy=1){
        at(to,r,()=>{
            c.scale(sx,sy);c.translate(-from[0],-from[1])
            c.clip(new Path2D(d));c.drawImage(parts[key],0,0)
        })
    }
    const body=(...args)=>part('body',...args)
    const link=(a,b,fn)=>at(a,angle(a,b),()=>fn(dist(a,b)))
    // Torso leans about the belt. The trailing and leading soles are keyed
    // independently so the robe is free to swing without dragging a foot.
    function stance(p,n,origin,hip0,readyY){
        const t=Math.min(1,n/3,(24-n)/3),weight=t*t*(3-2*t)
        const [a,b]=hip0
        const hip=[mix(a-origin,p[0]*unit,weight),b-348+(p[1]-readyY)*1.22]
        const tilt=p[2]*weight
        const torso=(x,y)=>project(hip,hip0,tilt,x,y)
        const key=(i,x,y)=>towards([x-origin,y-348],[p[i]*unit,p[i+1]*unit],weight)
        const step=(x,y,z)=>[key(3,x,y),key(5,z,y)]
        return {hip,tilt,torso,key,step,weight,hip0}
    }
    return {c,at,path,line,body,part,link,stance,towards,add,dist,mix,unit,ink,skin,gold,cream}
}

function render({style,clip,phase,t,actor}){
    const n=phase==='in'?11*t:phase==='hit'?11+4*t:15+9*t
    if(n===0||n===24)return actor.frame('idle',0)
    const pose=sample(clip,phase,t),scale=style.filmHeight/348
    blit.clearRect(0,0,blit.canvas.width,blit.canvas.height)
    blit.save()
    blit.translate(2*base,2*ground);blit.scale(2*scale,2*scale)
    const {grip,tip}=paint[style.art](stage(blit,costume(actor)),pose,n,clip)
    blit.restore()
    const w=paper.canvas.width,h=paper.canvas.height
    paper.clearRect(0,0,w,h)
    paper.drawImage(blit.canvas,0,0,w,h)
    const scan=paper.getImageData(0,0,w,h).data
    let left=w,top=h,right=0,bottom=0
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        if(scan[4*(y*w+x)+3]<4)continue
        left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)
    }
    assert(left>0&&top>0&&right<w-1&&bottom<h-1&&right>left,clip+' clipped')
    const width=right-left+1,height=bottom-top+1
    const pixels=Buffer.from(paper.getImageData(left,top,width,height).data)
    const marks=[0,0,...grip,...tip].map((v,i)=>+(v*scale+(i%2?ground-top:base-left)).toFixed(2))
    return {width,height,pixels,marks}
}
module.exports=render
