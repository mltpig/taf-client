// Offline costume compiler. Reassemble each original before cutting its pixels.
const {createCanvas}=require('@napi-rs/canvas')
const fs=require('node:fs'),path=require('node:path')
const wardrobe=require('./wardrobe.cjs')
const ink=0x110f16,brass=0xffce6e
const turns={}
let hero
for(const line of fs.readFileSync(path.join(__dirname,'turns.txt'),'utf8').split(/\r?\n/)){
  if(!line||line.startsWith('#'))continue
  if(/^\d{5}$/.test(line)){hero=turns[line]=[];continue}
  hero.push(line.trim().split(/\s+/).map(p=>[+p.slice(0,2),+p.slice(2)]))
}
// Map materials on the full registration sheet, before reducing resolution.
// Each orientation has its own source. Nothing is projected across poses.
function material(id,r,g,b){
  if(id===10033&&r>144&&g<r*.59)return 2
  if(id===10030&&r>115&&b>g*.89&&r>g*1.19)return r>185?2:1
  if(r>184&&g>159&&b>148||b>150&&r>137&&g>149&&Math.abs(r-b)<55)return 3
  if(r>148&&r>1.4*b&&g>b*1.18&&g>r*.58){
    if([10012,10015,10017,10032].includes(id)&&g<182)return 2
    return 4
  }
  if(id===10020&&b>=r&&b>38)return 1
  if(r>g*1.39&&r>b*1.27&&r>78){
    if(id===10033)return 1
    return r>(id===10025?169:145)||[10002,10019,10020].includes(id)?2:1
  }
  if(id===10016&&b>95)return b>202?3:2
  if(g>r*1.17||b>r*1.17||b>g*1.17&&r>70)
    return Math.max(r,g,b)>104?2:1
  if(r>125&&r>b*1.22)return 4
  return 0
}

// A local vote removes embroidery and hairline seams. Summed areas keep
// compilation linear even when a new master uses a different resolution.
function simplify(page,parts,id,w,h,pitch,palette){
  const mask=new Uint8Array(w*h),raw=new Uint8Array(w*h)
  for(const {box,x,y} of parts){
    for(let j=0;j<box.height;j++)for(let i=0;i<box.width;i++){
      const pos=(y+j)*w+x+i,off=4*((box.y+j)*page.width+box.x+i)
      if(page.data[off+3]<=mask[pos])continue
      mask[pos]=page.data[off+3]
      raw[pos]=material(id,...page.data.subarray(off,off+3))
    }
  }
  const pitchX=w+1,sum=new Uint32Array(pitchX*(h+1))
  const radius=Math.round(pitch*.96),score=new Float32Array(w*h),bed=new Uint32Array(w*h)
  for(const [k,color] of palette.entries()){
    for(let y=0;y<h;y++){
      let n=0
      for(let x=0;x<w;x++){
        const i=y*w+x,j=(y+1)*pitchX+x+1
        if(raw[i]===k&&mask[i]>=80)n++
        sum[j]=sum[j-pitchX]+n
      }
    }
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=y*w+x
      if(mask[i]<80)continue
      const l=Math.max(0,x-radius),r=Math.min(w,x+radius+1)
      const t=Math.max(0,y-radius)*pitchX,b=Math.min(h,y+radius+1)*pitchX
      const n=sum[b+r]-sum[t+r]-sum[b+l]+sum[t+l]
      const weighted=n*(raw[i]===k?1.17:1)*(k===4?.89:1)
      if(weighted>score[i]){score[i]=weighted;bed[i]=color}
    }
  }
  return {mask,bed}
}
// Each cut is a rectangle in the unposed drawing. Recover its offset before
// slicing to preserve a continuous sleeve and not a separate border per slot.
function origin(m,axis){
  let lo=axis,hi=axis
  for(let i=axis;i<m.uvs.length;i+=2){
    if(m.uvs[i]<m.uvs[lo])lo=i
    if(m.uvs[i]>m.uvs[hi])hi=i
  }
  const n=(m.vertices[hi]-m.vertices[lo])/(m.uvs[hi]-m.uvs[lo])
  return (m.vertices[lo]-m.uvs[lo]*n)/n*(axis?m.height:m.width)
}
function reference(page,parts,id,view,proof){
  for(const p of parts){
    p.x=origin(p.m,0);p.y=origin(p.m,1)
  }
  const left=Math.min(...parts.map(p=>p.x)),top=Math.min(...parts.map(p=>p.y))
  for(const p of parts){p.x=Math.round(p.x-left);p.y=Math.round(p.y-top)}
  const w=Math.max(...parts.map(p=>p.x+p.box.width)),h=Math.max(...parts.map(p=>p.y+p.box.height))
  const pitch=Math.max(w,h)/(view<0?55:54)
  const [ex,ey,d,c,l]=wardrobe[id]
  const [fx,fy]=view<0?[ex,ey]:turns[id][view][1]
  const eyeX=view===2?-1:fx+(view===1?2:0),eyeY=fy
  const {mask,bed}=simplify(page,parts,id,w,h,pitch,[ink,d,c,l,brass])
  const stamp=new Uint32Array(w*h)
  const radius=Math.max(1,Math.round(pitch*.72))
  const alpha=(x,y)=>x<0||y<0||x>=w||y>=h?0:mask[y*w+x]
  // Leave a rim of black between the punched eye and the nose.
  let ix=Math.round(w*eyeX/100),iy=Math.round(h*eyeY/100)
  const inset=Math.round(pitch*1.5)
  if(eyeX>=0){
    let best=Infinity
    for(let dy=-inset;dy<=inset;dy++)for(let dx=-inset;dx<=inset;dx++){
      const x=Math.round(w*eyeX/100)+dx,y=Math.round(h*eyeY/100)+dy
      if(alpha(x,y)<180)continue
      const cost=dx*dx+2*dy*dy+inset*inset*(
        (alpha(x+inset,y)<150)+(alpha(x-inset,y)<150)+(alpha(x,y-inset)<150)+(alpha(x,y+inset)<150))
      if(cost<best){ix=x;iy=y;best=cost}
    }
  }
  const eye=(x,y)=>eyeX>=0&&Math.abs(x-ix)<pitch*.8&&Math.abs(y-iy)<pitch*.52
  const edge=Math.round(1.8*pitch)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x
    if(mask[i]<80)continue
    let tone=bed[i]
    // Light the leading edge of a fold. Where the inner trim meets a
    // dark ground keep a narrow shadow separating the two materials.
    if(tone===ink&&[10002,10005,10015,10017,10019,10032,10033].includes(id)&&alpha(x-edge,y)<90)tone=d
    else if(tone===d&&alpha(x-edge,y)<90&&![10020,10033].includes(id))tone=c
    else if(tone===l&&y<h*.45&&id!==10010&&id!==10028&&id!==10033&&id!==10016&&Math.abs(x-ix)<w*.12)tone=ink
    else if(tone!==ink&&tone!==l&&alpha(x+edge,y)<90)tone=ink
    // The original silver hair and moon hat are thin enough to disappear
    // under a full black outline. Light their inside edges, never the cut.
    if(id===10010){
      const u=x/w,v=y/h
      if(v>.09&&v<.21&&u>.18&&u<.25)tone=brass
      if(u<.44&&v>.22&&v<.44&&tone===l&&v>.39-.33*u&&v<.41-.33*u)tone=c
      if(v>.26&&v<.41&&Math.abs(u-.53)<.056)tone=brass
      if(v>.42&&v<.62&&u>.47&&u<.77&&Math.abs(v+u*.74-.98)<.011)tone=c
    }
    if(eyeX>=0&&((x-ix)/(pitch*2.3))**2+((y-iy)/(pitch*2.55))**2<1)tone=ink
    const rim=id===10010&&y<h*.4?Math.round(pitch*.41):radius
    if(alpha(x-rim,y)<90||alpha(x+rim,y)<90||alpha(x,y-rim)<90||alpha(x,y+rim)<90)tone=ink
    stamp[i]=eye(x,y)?brass:tone
  }
  if(proof){
    const base=createCanvas(w,h),ctx=base.getContext('2d')
    const sheet=ctx.createImageData(w,h)
    for(let i=0;i<w*h;i++){
      const t=stamp[i]
      if(t)sheet.data.set([t>>16,(t>>8)&255,t&255,255],4*i)
    }
    ctx.putImageData(sheet,0,0)
    fs.writeFileSync(path.join(proof,id+(view<0?'':'-v'+view)+'.png'),base.toBuffer('image/png'))
  }
  return {stamp,w,pitch,eye}
}

function rasterize(page,part,master){
  const {stamp,w,pitch,eye}=master,{box,m}=part
  const width=m.width=Math.max(2,Math.round(box.width/pitch))
  const height=m.height=Math.max(2,Math.round(box.height/pitch))
  // Narrow props need less coverage to stay continuous across diagonal cells.
  const minimum=/_(sword|sabre|arrow|bow|spear|lance|halberd|flute|Hand)$/.test(box.name) ? .18 : .28
  const pixels=new Uint32Array(width*height)
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const x0=Math.round(x*box.width/width),x1=Math.round((x+1)*box.width/width)
    const y0=Math.round(y*box.height/height),y1=Math.round((y+1)*box.height/height)
    const count=new Map()
    let cover=0
    for(let j=y0;j<y1;j++)for(let i=x0;i<x1;i++){
      if(page.data[4*((box.y+j)*page.width+box.x+i)+3]<80)continue
      const t=stamp[(part.y+j)*w+part.x+i]
      if(!t)continue
      cover++
      count.set(t,(count.get(t)||0)+1)
    }
    if(cover<(x1-x0)*(y1-y0)*minimum)continue
    let best=0,tone=ink
    for(const [t,n] of count){
      const score=t===brass?n*1.2:n
      if(score>best){best=score;tone=t}
    }
    if(eye(part.x+(x0+x1)/2,part.y+(y0+y1)/2))tone=brass
    pixels[y*width+x]=tone
  }
  if(!pixels.some(Boolean))throw Error('Lost paper cut '+box.name)
  return {name:box.name,width,height,pixels}
}
module.exports=function compile(page,boxes,slots,proof){
  const result=new Map(),groups=new Map()
  for(const box of boxes){
    const {m,role}=slots.get(box.name),id=Number(role.name.slice(1))
    const match=box.name.match(/_v([012])_/),view=match?Number(match[1]):-1
    const key=id*10+view
    if(!groups.has(key))groups.set(key,{id,view,parts:[]})
    groups.get(key).parts.push({box,m})
  }
  if(proof)fs.mkdirSync(proof,{recursive:true})
  for(const {id,view,parts} of groups.values()){
    const master=reference(page,parts,id,view,proof)
    for(const part of parts)result.set(part.box.name,rasterize(page,part,master))
  }
  return result
}
