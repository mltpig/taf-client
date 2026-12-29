// Ink12. Register whole drawings in sole space. Playback reuses existing
// stage counts, attack keys, release times and detached projectile art.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {PNG}=require('pngjs')
const {createCanvas,ImageData}=require('../medium-roster/deps.cjs')('@napi-rs/canvas')
const marks=require('./marks.json')
const breathe=require('./breath.cjs')
const root='docs/modu/journey/12-art/'
const height=244
const at=(array,t)=>array[Math.round(t*(array.length-1))]
const launched=new Set(['arrow','needle','wheel','seal'])
const median=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)]
function file(id,key,group=marks[id].group){
    return root+group+'/'+id+'-'+key+'.png'
}
// Coordinates in marks.json are relative to the tight source crop. Use a
// painted point on the hand/weapon even for diagonal and foreshortened props.
function register(raw,edit={}){
    const {width:w,height:h,pixels}=raw
    const alpha=(x,y)=>pixels[(y*w+x)*4+3]
    let bottom=h-1
    while(bottom>=0&&!pixels.subarray(bottom*w*4,(bottom+1)*w*4).some((a,i)=>i%4===3&&a>144))bottom--
    assert(bottom>3,'empty character')
    const floor=edit.foot?.[1]??bottom+1,soles=[]
    for(let y=Math.max(0,bottom-Math.round(h*.043));y<=bottom;y++){
        for(let x=0;x<w;x++)if(alpha(x,y)>135)soles.push(x)
    }
    // A trailing train or a hammer on the floor can be wider than both
    // boots. Anchor the weight-bearing part of the lower body instead.
    const mass=[]
    for(let y=Math.floor(h*.46);y<h*.82;y+=2)
        for(let x=0;x<w;x+=2)if(alpha(x,y)>144)mass.push(x)
    const waist=mass.length?median(mass):w/2
    const support=soles.filter(x=>Math.abs(x-waist)<h*.29)
    const px=edit.foot?.[0]??Math.round(waist*.72+(support.length?median(support):waist)*.28)
    function ink(point,edge=false){
        let distance=Infinity,best
        for(let j=0;j<h;j++)for(let i=0;i<w;i++){
            if(alpha(i,j)<122)continue
            const loss=edge?(w-i)+.55*Math.abs(j-point[1]):(i-point[0])**2+(j-point[1])**2
            if(loss<distance){distance=loss;best=[i,j]}
        }
        return best
    }
    const tip=ink(edit.tip||[w,floor-h*.55],!edit.tip)
    const grip=ink(edit.grip||[px+(tip[0]-px)*.51,floor-h*.63])
    return {raw,foot:[px,floor],grip,tip,edit}
}
function sizeFor(p,scale){
    const {raw}=p
    const k=scale*(p.edit.scale??1)
    return [Math.max(1,Math.round(raw.width*k)),Math.max(1,Math.round(raw.height*k))]
}
function raster(p,scale){
    const {raw,foot,grip,tip}=p
    const [w,h]=sizeFor(p,scale)
    const from=createCanvas(raw.width,raw.height)
    from.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(raw.pixels),raw.width,raw.height),0,0)
    const cv=createCanvas(w,h),c=cv.getContext('2d')
    c.imageSmoothingQuality='high'
    c.drawImage(from,0,0,w,h)
    const pixels=Buffer.from(c.getImageData(0,0,w,h).data)
    const marks=[...foot,...grip,...tip].map((x,i)=>Math.round(x*(i%2?h/raw.height:w/raw.width)))
    return pinToInk({width:w,height:h,pixels,marks})
}
// Register after each rasterisation. Rounding a moving point can put it
// just outside the ink, particularly along the inside of the sun wheel.
function pinToInk({width:w,height:h,pixels,marks:[px,py,gx,gy,tx,ty]}){
    function snap(x,y){
        let k=Infinity,xy
        for(let b=Math.max(0,y-5);b<Math.min(h,y+6);b++)for(let a=Math.max(0,x-5);a<Math.min(w,x+6);a++){
            const d=(a-x)**2+(b-y)**2
            if(d<k&&pixels[4*(b*w+a)+3]>64){k=d;xy=[a,b]}
        }
        assert(xy,'registration outside paint')
        return xy
    }
    return {width:w,height:h,pixels,marks:[px,py,...snap(gx,gy),...snap(tx,ty)]}
}
// A single corrected cel may be painted at a higher resolution. Fit its
// visible height into the original choreography, keeping its own aspect.
// The full resolution painting remains in docs and out of the runtime.
function retakes(id,key,cells,settings=marks[id]){
    for(const n of settings[key]?.retakes||[]){
        assert(Number.isInteger(n)&&cells[n],id+' invalid retake '+n)
        const src=file(id,key+'-'+n,settings.group)
        const {width:w,height:h,data}=PNG.sync.read(fs.readFileSync(src))
        let l=w,r=0,t=h,b=0,clear=0
        for(let y=0;y<h;y++)for(let x=0;x<w;x++){
            const alpha=data[4*(y*w+x)+3]
            if(alpha<8)clear++
            if(alpha<16)continue
            l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x+1);b=Math.max(b,y+1)
        }
        assert(clear>w*h*.15&&b-t>100&&r-l>80,src+' missing transparent figure')
        const height=cells[n].height,width=Math.round(height*(r-l)/(b-t))
        const full=createCanvas(w,h),out=createCanvas(width,height).getContext('2d')
        full.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data),w,h),0,0)
        out.imageSmoothingQuality='high'
        out.drawImage(full,l,t,r-l,b-t,0,0,width,height)
        cells[n]={width,height,pixels:Buffer.from(out.getImageData(0,0,width,height).data)}
    }
    return cells
}
function read(id,key,settings=marks[id]){
    const opts=settings[key]||{},rows=key==='extra'?2:4
    const split=require('./cells.cjs')
    const cells=split(file(id,key,settings.group),rows,opts)
    assert.equal(cells.length,rows*4,id+' '+key+' wrong drawing count')
    retakes(id,key,cells,settings)
    const drawings=cells.map((c,i)=>register(c,opts.poses?.[i]))
    // Never normalize individual crops. A crouch or fall needs its original
    // scale, and extra space above a raised weapon must not shrink the body.
    const heights=drawings.slice(0,key==='rest'?8:rows*4).map(a=>a.foot[1])
    const base=opts.units??median(heights)
    assert(Number.isFinite(base)&&base>0,id+' invalid model height')
    // A crossed-leg or suspended figure occupies only part of the standing
    // height. The anchor stays on the ground, including during the landing.
    // Never stretch one axis of a limb to meet a weapon or a cell boundary.
    if(settings.hover){
        assert(settings.hover>0&&settings.hover<.4,id+' invalid hover')
        drawings.forEach((p,i)=>{
            const lift=key==='rest'&&i>=12?[.75,.4,.12,0][i-12]:1
            p.foot[1]+=Math.round(base*settings.hover*lift)
        })
    }
    return {drawings,base}
}
function assemble(style,stage,animate){
    const {id,routine,art,finisher}=style
    const sheets={},poses={}
    for(const key of ['rest','strike','storm',...(routine.length>2?['extra']:[])]){
        const page=sheets[key]=read(id,key)
        // Only the neutral drawing is used for breathing. Retain the
        // original indices of flinch and fall for the reaction sheets.
        poses[key]=page.drawings.map((p,i)=>key==='rest'&&i>0&&i<8?null:raster(p,height/page.base))
    }
    const {rest,storm}=poses,home=rest[0],idle=breathe(id,home).map(pinToInk)
    const [breath,hurt,fall]=stage.restFrames
    animate('breath',breath,t=>idle[Math.round(t*idle.length)%idle.length])
    animate('flinch',hurt,t=>at(rest.slice(8,12),t))
    animate('fall',fall,t=>at(rest.slice(12),t))
    if(id===10002){
        const reactions={step:[0,11,8],guard:[8,10,8],lock:[8,9,8],crack:[8,9,10],hurt:[8,9,10],stand:[10,11,0],recover:[8,11,0]}
        for(const [key,seq] of Object.entries(reactions))animate('defend_'+key,seq.length,t=>rest[at(seq,t)])
    }
    function track(name,rows,steps){
        rows.forEach((strip,i)=>{
            const n=steps[i]
            animate(name+i,n,t=>{
                if(!i&&t>0&&t<1)return at(strip.slice(1,-1),(t*(n-1)-1)/(n-3))
                if(i===2&&t<1)return at(strip.slice(0,-1),t*(n-1)/(n-2))
                return at(strip,t)
            })
        })
    }
    for(const [i,clip] of routine.entries()){
        const row=i===2?poses.extra:poses.strike.slice(i*8,i*8+8)
        const order=marks[id].order?.[i]
        if(order)assert.deepEqual([...order].sort(),[0,1,2,3,4,5,6,7],clip+' invalid drawing order')
        const a=order?order.map(n=>row[n]):row
        const strike=marks[id].contacts?.[i]??3
        assert(strike>=2&&strike<=5,clip+' impact')
        const release=strike+Number(launched.has(art))
        const follow=Math.min(6,Math.max(release+1,5))
        track(clip,[[home,...a.slice(0,strike+1)],a.slice(release,follow+1),[...a.slice(follow),home]],stage.normalFrames)
    }
    track(finisher,[[home,...storm.slice(0,9)],storm.slice(8,12),[...storm.slice(11),home]],stage.ultimateFrames)
    // The sword-rain close-up reaches its release on display slot 14.
    const ritual=[home,...storm.slice(0,8),...storm.slice(8,12),...storm.slice(12),home]
    animate('ritual',24,t=>{
        const j=Math.round(23*t)
        return ritual[j<=14?Math.round(j*9/14):j<=19?9+Math.round((j-14)*3/5):12+Math.round((j-19)*5/4)]
    })
    return sheets
}
module.exports={marks,file,read,raster,assemble,height,retakes}
