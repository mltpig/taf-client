// Offline DragonBones material pass. Keep all 2048 source footprints, UVs,
// alpha, articulated eye/foil/tail masks and the two native lanterns intact.
const {PNG}=require('pngjs')
const clamp=x=>Math.max(0,Math.min(1,x))
const mix=(a,b,t)=>Math.round(a+(b-a)*t)

// Express the thorax and hips in this cel's own cropped rectangle. A single
// seam follows the puppet through the eight walk drawings, including forms
// whose tail or wing moves well outside the common bounding box.
function seam(role,m,w,h,alpha){
  const hip=role.bone.find(b=>b.name==='hip').transform
  const ribs=role.bone.find(b=>b.name==='ribs').transform
  const coord=(d,key,n)=>{
    const v=m.vertices.filter((_,i)=>i%2===d)
    const min=Math.min(...v),scale=n/(Math.max(...v)-min)
    return [(hip[key]-min)*scale,ribs[key]*scale]
  }
  const [x,u]=coord(0,'x',w),[y,v]=coord(1,'y',h)
  const k=Math.hypot(u,v)
  const mark={x:x+u*.48,y:y+v*.48,dx:-u/k,dy:-v/k,len:Math.max(11,k*.95)}
  // A foreshortened or recoiling torso can leave its rest point outside
  // the matte. Keep the painted core inside the nearest thick stroke.
  let best=-Infinity,ax=mark.x,ay=mark.y
  for(let i=4;i<w-4;i++)for(let j=4;j<h-4;j++){
    if(alpha(i,j)<180)continue
    let score=-((mark.x-i)**2+(mark.y-j)**2)*.0018
    if(score+9<=best)continue
    for(let a=-4;a<=4;a+=4)for(let b=-4;b<=4;b+=4)score+=alpha(i+a,j+b)/255
    if(score>best){best=score;ax=i;ay=j}
  }
  mark.x=ax;mark.y=ay
  return mark
}
function paint(image,box,role,m){
  const {data,width}=image,{x,y,width:w,height:h,name}=box
  const key=Number(role.name.slice(1))
  if(key===50000||key===90000||/_(eye\d\d|inlay\d\d|plume\d+)$/.test(name))return
  const body=/_paper\d\d$/.test(name)
  const at=(i,j)=>4*(width*(y+j)+x+i)
  const mark=body?seam(role,m,w,h,(i,j)=>data[at(i,j)+3]):null
  const wash=(q,a,b,t)=>{
    data[q]=mix(a>>16,b>>16,t)
    data[q+1]=mix(a>>8&255,b>>8&255,t)
    data[q+2]=mix(a&255,b&255,t)
  }
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const q=at(i,j)
    if(!body){
      // Boss garments carry their own calligraphy, carved in ivory on
      // black. Preserve the drawing, with red seals and aged gold edging.
      const r=data[q],g=data[q+1],b=data[q+2]
      if(r>g*1.55&&r>b*1.45&&r>55)wash(q,0x84121a,0xfb3221,clamp((r-48)/164))
      else wash(q,0x151217,0xefd2a1,clamp((r+g+b-21)/650))
      continue
    }
    const X=i+.5-mark.x,Y=j+.5-mark.y
    const a=(X*mark.dx+Y*mark.dy)/mark.len
    const b=Y*mark.dx-X*mark.dy
    // The dry edge has three tapered bristles. Its grain lives in local
    // coordinates so it cannot dance as the sprite changes atlas region.
    const wave=.92*Math.sin(6*a+key)+.5*Math.sin(a*13)
    const v=b-wave
    const stroke=clamp(2.1-Math.abs(a)*1.75-Math.abs(v)*.58)
    const thin=clamp(1.3-Math.abs(a-.22)*1.45-Math.abs(v+4-4*a))
    const barb=clamp(1.55-Math.abs(a+.16)*1.8-Math.abs(v-3.7+3.5*a))
    const scar=Math.max(stroke,thin*.82,barb*.90)
    const glow=clamp(1-Math.abs(a)*.75-Math.abs(b)*.065)
    const base=0x171419
    wash(q,base,0x6a1d20,glow*glow)
    if(scar>0){
      const spark=clamp((.28-Math.abs(a+.1))*4-Math.abs(v)*.6)
      const red=spark>.4?0xff7746:0xe62517
      wash(q,(data[q]<<16)+(data[q+1]<<8)+data[q+2],red,scar)
    }
  }
}

module.exports=function shade(image,atlas,slots){
  for(const box of atlas.SubTexture){
    const {m,role}=slots.get(box.name)
    if(m.width!==box.width||m.height!==box.height)throw Error('Mismatched ink rig: '+m.name)
    paint(image,box,role,m)
  }
  return PNG.sync.write(image,{filterType:0,deflateLevel:9,deflateStrategy:0})
}
