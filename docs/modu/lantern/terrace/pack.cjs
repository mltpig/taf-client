// Extract the original painted tile sheet with bleed-safe sampling gutters.
// Two decorative water swatches and the contact occlusion are in the same draw batch.
const sharp=require("sharp"),fs=require('fs'),path=require("path")
const src=path.join(__dirname,"slabs.png")
const filename=path.resolve(__dirname,"../../../../assets/resources/inkStage/terrace.png")
const W=196,N=192
async function main(){
 const pieces=[]
 const raw=async image=>image.resize(N,N,{fit:'fill'}).ensureAlpha().raw().toBuffer()
 for(let i=0;i<20;i++){
  const x=i%4,y=Math.floor(i/4)
  let data
  if(i<16)data=await raw(sharp(src).extract({left:[2,316,629,943][x],top:[2,316,629,943][y],width:308,height:y===3?239:308}))
  else if(i===16)data=await raw(sharp(src).extract({left:7,top:1183,width:1200,height:69}))
  else if(i===17)data=await raw(sharp(path.join(__dirname,"../depth/materials.png")).extract({left:945,top:944,width:305,height:305}))
  else data=Buffer.alloc(N*N*4)
  for(let v=0;v<N;v++)for(let u=0;u<N;u++){
    const n=(v*N+u)*4,dx=u/(N-1)*2-1,dy=v/(N-1)*2-1
    if(i===16)data[n+3]=Math.round(232*(1-v/(N-1))**1.2*(1-dx**4))
    if(i===17)data[n+3]=Math.round(190*Math.max(0,1-dx*dx-dy*dy)**.8)
    if(i>=18){
      const d=dx*dx+dy*dy
      const strength=i===18 ? Math.exp(-d*4.2)*.72+Math.exp(-d*21)*.28 :
          Math.exp(-1.55*dx*dx-2.9*dy*dy)*(1-dx**4)*(1-dy*dy)
      data[n]=18;data[n+1]=38;data[n+2]=36;data[n+3]=Math.round(255*strength)
    }
  }
  const input=await sharp(data,{raw:{width:N,height:N,channels:4}}).extend({top:2,bottom:2,left:2,right:2,extendWith:"copy"}).png().toBuffer()
  pieces.push({input,left:x*W,top:y*W})
 }
 const {width,height}=await sharp({create:{width:4*W,height:5*W,channels:4,background:'#00000000'}}).composite(pieces).png({compressionLevel:9,palette:true,colours:256,dither:0}).toFile(filename)
 const meta=filename+'.meta'
 const info=JSON.parse(fs.readFileSync(path.join(path.dirname(filename),'theatreInk.png.meta')))
 const uuid="024c1b83-a444-41f7-b92b-8c8a1973c4c1"
 const terrace={...info.subMetas.theatreInk,rawTextureUuid:uuid,uuid:"33ccdf3b-2d87-45bc-844e-3ca901d35db7",
  width,height,rawWidth:width,rawHeight:height,trimType:"none",borderTop:0,borderLeft:0,borderRight:0,borderBottom:0}
 fs.writeFileSync(meta,JSON.stringify({...info,uuid,width,height,packable:false,subMetas:{terrace}},null,2)+'\n')
 console.log(width,height,uuid)
}
main().catch(e=>{console.error(e);process.exitCode=1})
