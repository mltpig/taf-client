// Material for a cel of an exported effect. Keep its ink load (alpha) verbatim.
// The grain is sampled in registered stroke coordinates, never by frame no.
// Carry split hairs and dilute washes along a curve, not a static screen overlay.
const sharp=require('sharp'),path=require('path')
const clamp=v=>v<0?0:v>1?1:v
const smooth=t=>t*t*(3-2*t)
const pigments=new Map()
let paperW,paperH,bristles
async function paper(){
 const {data,info}=await sharp(path.resolve(__dirname,'../art/pigment.png')).greyscale().raw().toBuffer({resolveWithObject:true})
 bristles=data;paperW=info.width;paperH=info.height
}
function sample(x,y){
 const i=((Math.floor(x)+paperW*10)%paperW),j=((Math.floor(y)+paperH*10)%paperH)
 return bristles[j*paperW+i]/255
}
function table(ramp){
 if(pigments.has(ramp))return pigments.get(ramp)
 const lut=new Uint8Array(1024*3)
 for(let i=0;i<1024;i++){
   const x=i/1023*(ramp.length-1),lo=Math.floor(x),f=smooth(x-lo),a=ramp[lo],b=ramp[lo+1]||a
   for(let c=0;c<3;c++){
     const k=16-c*8
     lut[i*3+c]=Math.round((1-f)*((a>>k)&255)+f*((b>>k)&255))
   }
 }
 pigments.set(ramp,lut)
 return lut
}
const direction={
 lance:0,dash:-.08,brush:-.18,arc:0,roar:0,sickle:.32,taiji:.06,snow:1.48,
 grasp:1.37,fan:0,cyclone:-1.15,voidCut:-.61,delayCut:.59,rain:1.57,
 laser:0,rift:1.4,scroll:-.29,cross:.69,altar:1.51,storm:1.56,moon:1.47,
 water:1.37,ward:1.50,bloom:1.43,rank:1.57,barrage:0,razor:.12
}
const turning=new Set(['cyclone','taiji','moon','sickle','ward','rift','razor','bloom','scroll'])
const impact=new Set(['lance','brush','delayCut','cut','cross','voidCut','laser','barrage','fan'])
function paint(buf,w,h,s,colors){
 const ramp=table(colors[s.tone]),k=s.source,main=s.name===k
 const turn=turning.has(k),fine=impact.has(k)
 const keepColor=main&&['taiji','delayCut','roar','rift','storm','snow','water'].includes(k)
 const angle=direction[k]||0,cos=Math.cos(angle),sin=Math.sin(angle)
 const count=w*h,level=new Float32Array(count),alpha=new Float32Array(count)
 for(let p=0;p<count;p++){
   const i=p*4,r=buf[i],g=buf[i+1],b=buf[i+2]
   alpha[p]=buf[i+3]/255
   level[p]=(.39*Math.max(r,g,b)+.61*(.26*r+.61*g+.13*b))/255
 }
 // Read the bristle plate in two directions, according to each motion's
 // dominant axis and local pressure change. The raw matte is read-only.
 for(let y=0,p=0;y<h;y++)for(let x=0;x<w;x++,p++){
   const a=alpha[p]
   if(a===0)continue
   const i=4*p,X=x-w*.5,Y=y-h*.5
   const l=x?p-1:p,r=x<w-1?p+1:p,d=y<h-1?p+w:p,u=y?p-w:p
   const la=alpha[l],ra=alpha[r],da=alpha[d],ua=alpha[u]
   const total=la+ra+da+ua
   const avg=(level[l]*la+level[r]*ra+level[u]*ua+level[d]*da+level[p]*.5)/(total+.5)
   const dx=ra-la,dy=da-ua
   const ridge=clamp(a-Math.min(la,ra,ua,da))
   const glint=clamp(2*(level[p]-avg))
   let along=X*cos+Y*sin,across=Y*cos-X*sin
   if(turn){
      const vx=X*(k==='moon'?1.05:.94),vy=Y*(k==='taiji'?1.55:1)
      across=Math.hypot(vx,vy)
      along=Math.atan2(vy,vx)*42
   }else if(k==='altar'||k==='storm'){
      const blend=clamp((y/h-.31)*8)*clamp((.79-y/h)*8)
      along=(1-blend)*X+blend*Y
      across=(1-blend)*Y-blend*X
   }else if(k==='fan'||k==='arc'||k==='roar'){
      across*=1-.52*X/w
   }
   const wet=sample(401+along*1.74,482+across*4.15)
   const hair=sample(776+along*2.18,351+across*8.03+wet*4.6)
   const edge=sample(551+X*3.21+Y*1.28,674+Y*4.31-X*1.22)
   const dry=clamp((hair-.59)*3.1)*clamp((edge-.18)*2.1)
   const pigment=.22*(wet-.49)+.37*(hair-.46)+.06*(edge-.46)
   const strength=clamp((a-.06)*1.55)
   const f=level[p]
   const split=clamp(.92+.19*dy-.13*dx)
   const pressure=clamp((.84*f+.16*avg-.12)*1.06+pigment*(.55+.52*strength)+glint*.16)
   const wick=clamp((pressure-.08)*1.2)*clamp((1.11-pressure)*2.75)
   let v=clamp(.035+pressure+.17*dry*wick)
   v*=1-ridge*(fine?.29:.48)*split*(1-glint*.76)
   if(!fine)v-=.083*clamp(.32+dy-dx*.33)*clamp((a-.62)*3)*wick
   // Hairline white cores stay sharp, in particular on swift swords.
   const highlight=clamp((f-.89)*9.1)*(.46+.49*glint)*(.55+.45*a)
   v=clamp(v*(1-highlight)+highlight)
   // Push the interior of a wide stroke from pooled ink to dry bristles.
   // Preserve thin sparks, the light core and the edge of negative space.
   const inside=clamp((total*.25-.24)*1.5)*a
   const fibre=clamp((hair-.45)*4.1)*clamp((wet-.24)*3.2)
   const exposed=(.72*fibre+.28*dry)*inside
   const reserve=clamp((.47-f)*2.2)
   v+=.06*inside+exposed*(.33*reserve+.12)*(1-v)
   v*=1-.145*(1-fibre)*inside*clamp(1.1-.8*f)
   const j=Math.round(clamp(v)*1023)*3
   let chroma=keepColor?.23:0
   if(k==='taiji')chroma=.84
   if(k==='taiji'&&Math.max(buf[i],buf[i+1],buf[i+2])-Math.min(buf[i],buf[i+1],buf[i+2])<25)chroma=.96
   for(let c=0;c<3;c++){
      const n=ramp[j+c]*(1-chroma)+buf[i+c]*chroma
      buf[i+c]=Math.round(255*clamp(n/255+dry*.035*strength))
   }
 }
}
module.exports={paint,paper}
