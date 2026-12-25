// Compile the selected C artwork into Cocos 2.4 sprites. Preserve existing frame UUIDs.
const fs=require("node:fs"),sharp=require("sharp"),crypto=require("node:crypto")
const src=__dirname+"/../mist-ui/img/",root="assets/resources/inkStage/",index="docs/modu/stage/inventory.json"
const read=f=>JSON.parse(fs.readFileSync(f,"utf8"))
const write=(name,data)=>fs.writeFileSync(name,JSON.stringify(data,null,2)+"\n")
const art={}
async function cut(key,source,rect,width,height,refs,border=[0,0,0,0],color){
 const jpg=["theatreHome","theatreRiver","loadScene"].includes(key)
 const base=key+(jpg?".jpg":".png"),path=root+base,file=path+".meta"
 const existing=fs.existsSync(file)
 const m=read(existing?file:root+"theatreWine.png.meta")
 const s=Object.values(m.subMetas)[0]
 if(!existing){
  m.uuid=crypto.randomUUID()
  m.subMetas={[key]:s}
  s.rawTextureUuid=m.uuid
  s.uuid=crypto.randomUUID()
 }
 if(!m.subMetas[key])throw Error(key)
 let tex=sharp(src+source+".png")
 if(rect){
  const [left,top,width,height]=rect
  tex=tex.extract({left,top,width,height})
 }
 tex=tex.resize(width,height,{fit:"fill"})
 if(color){
  // The twelve monochrome silhouettes were delivered on a shared alpha sheet.
  const alpha=await tex.extractChannel("alpha").raw().toBuffer()
  tex=sharp({create:{width,height,channels:3,background:color}}).joinChannel(alpha,{raw:{width,height,channels:1}})
 }
 await (jpg?tex.jpeg({quality:key==="loadScene"?91:94,chromaSubsampling:"4:4:4"}):tex.png({compressionLevel:9})).toFile(path)
 m.width=s.rawWidth=s.width=width
 m.height=s.rawHeight=s.height=height
 ;[s.borderLeft,s.borderTop,s.borderRight,s.borderBottom]=border
 if(!existing||JSON.stringify(m)!==JSON.stringify(read(file)))write(file,m)
 art["inkStage/"+base]={source:"../lantern/mist-ui/img/"+source+".png"+(rect?"#"+rect.join(","):""),uuid:[m.uuid,s.uuid],referencedBy:refs}
}
async function pack(){
 const hud=["BrushHud"],main=["main"],both=["BrushHud","BrushSheets","BrushBook"]
 const jobs=[
  ["theatreHome","c",null,1774,887,main],
  ["theatreRiver","book",null,1774,887,["BrushBook","BookLayer"]],
  ["loadScene","loading",null,1774,887,["load"]],
  ["moonAction","parts",[1024,105,512,155],512,155,[...both,"main"]],
  ["moonPlate","parts",[1024,337,512,91],512,91,both],
  ["moonRing","parts",[1086,456,372,405],224,244,both],
  ["moonRule","parts",[1024,878,512,80],512,80,["MainScene","load","BrushSheets"],undefined,"#1b2443"],
  ["moonCard","c-screen",null,485,711,["BrushSheets"]],
  ["moonWing","c-screen",null,149,218,["BrushHud","BrushUi"],[30,54,30,61]],
  ["moonPanel","c-screen",null,100,146,["BrushUi"],[22,36,22,42]],
  ["moonTab","tabs",[98,150,1341,214],454,72,["BrushUi","WorldChat"],[19,19,19,19]],
  ["moonSeal","tabs",[98,409,1341,214],454,72,["BrushUi","WorldChat"],[19,19,19,19]],
  ["moonBadge","tabs",[98,668,1341,214],454,72,["BrushUi"],[19,19,19,19]]
 ]
 const glyphs=["Mask","Knight","Chat","Flower","Atlas","Brush","Coin","Soul","Sword","Move","Drum","Scroll"]
 glyphs.forEach((name,k)=>jobs.push(["moon"+name,"icons",[k%4*362,Math.floor(k/4)*362,362,362],128,128,
   k===6?["main","BrushHud"]:k<8?main:hud,undefined,k===6||k===7||k===8?"#8a301d":"#172343"]))
 await Promise.all(jobs.map(args=>cut(...args)))
 const inv=read(index)
 for(const [key] of jobs){
   const file="inkStage/"+key+(["theatreHome","theatreRiver","loadScene"].includes(key)?".jpg":".png")
   inv[file]=art[file]
 }
 write(index,inv)
}
pack().catch(e=>{console.error(e);process.exitCode=1})
