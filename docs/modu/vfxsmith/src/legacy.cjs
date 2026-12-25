// Rebuild the existing Cocos atlas slots, preserving every SpriteFrame UUID.
// Nothing here samples the old artwork. Plists supply rectangles only.
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp')
const root=path.resolve(__dirname,'../../../../assets/resources')
const clips=require(path.resolve(process.argv[2],'clips.json'))
const atlas=path.resolve(root,'inkFx/riverArts.png')
const extraAtlas=path.resolve(root,'inkFx/current.png')
const seq=(ids,keys)=>Object.fromEntries(ids.split(' ').map((k,i)=>[k,keys.split(' ')[i]]))
const flight=seq('100011 100012 100021 100031 100051 100052 100071 100072 100091 100111 100121 100151 100152 100171 100262 100280 100302 100409 110001 110002 110004 110008 800016',
 'moon lance cut star thin scroll star sickle thin star star moon brush star edge silverLine cross star star silverLine silverLine shine star')
const hits=seq('100011 100021 100061 100062 100072 100081 100092 100101 100111 100151 100162 100181 100192 100231 100241 100271 100291 100292 100401 100601 110008 110009',
 'moon cut spark altar sickle shine taiji spark shine moon snow cut smite swordBurst shine spark cut volt spark shine shine spark')
const buffs=seq('30001 30004 30005 30006 30007 30009 30016 30022 30026 30045 30051 30055 31023 31035 31106 31110 31112 50001 50002 50003 50004 50005 50006 50007 50008 50009',
 'shine storm curse water bloom razor rank scroll spin ward tide glyph scroll spin bless glyph spin fan bless scroll scroll glyph scroll riftCore scroll spin')
const autos=require(path.resolve(process.argv[2],'autos.json'))
for(const [id,variant] of Object.entries(autos)){
 if(flight[id])flight[id]=variant.jet
 if(hits[id])hits[id]=variant.hit
}
const marks=seq('sword sabre frost arrow trail silk mist dry ink flash split shards fan ice quake flare guard halberd pillar sun circle ring box point stun freeze aura boost wave poison bolt fire shred gold chip petal white needle bloodInk fork wash halo snow ribbon star cleave splash embers bloom glint filament motes cloud wisp drops pool haze gilt echo rouge cool rime flurry down',
 'shine spark shine spark shine spark shine spark shine spark shine spark shine spark shine spark shine spark shine spark shine spark shine spark shine spark shine spark shine spark shine spark shine spark shine spark shine spark shine spark shine spark shine spark shine spark shine spark shine spark shine spark shine spark shine spark shine spark shine spark shine spark shine spark')
const save=(file,buf)=>{if(!fs.existsSync(file)||!fs.readFileSync(file).equals(buf))fs.writeFileSync(file,buf)}
function meta(name,width,height){
 const f=name+'.meta',m=JSON.parse(fs.readFileSync(f))
 if(width){m.width=width;m.height=height}
 m.filterMode='point'
 m.genMipmaps=false
 save(f,Buffer.from(JSON.stringify(m,null,2)))
 return m
}
async function main(){
 const pages=await Promise.all([atlas,extraAtlas].map(file=>sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject:true})))
 const extract=(key,t)=>{
   const c=clips[key],n=Math.min(c.frames.length-1,Math.floor(t*c.frames.length))
   const [page,x,y,w,h,left,top]=c.frames[n]
   const img=Buffer.alloc(c.w*c.h*4)
   for(let j=0;j<h;j++){
     const off=((y+j)*pages[page].info.width+x)*4
     pages[page].data.copy(img,((top+j)*c.w+left)*4,off,off+4*w)
   }
   return sharp(img,{raw:{width:c.w,height:c.h,channels:4}})
 }
 const index={}
 for(const [folder,map] of Object.entries({'animation/bullet':flight,'animation/hitEffect':hits,'animation/buff':buffs,'inkFx':marks})){
  const dir=path.join(root,folder)
  for(const file of fs.readdirSync(dir).sort().filter(k=>k.endsWith('.plist'))){
    const name=path.join(dir,file), target=name.replace('.plist','.png')
    const info=folder==='inkFx'?meta(target,1024,1024):meta(target)
    const raw=fs.readFileSync(name,'utf8').replace('{2048,2048}','{1024,1024}')
    if(folder==='inkFx')save(name,Buffer.from(raw))
    const cells=[...raw.matchAll(/<key>([^<>]+)\.png<\/key>\s*<dict>([\s\S]*?)<\/dict>/g)]
    const layers=[]
    for(let i=0;i<cells.length;i++){
      const [,key,data]=cells[i]
      const re=data.match(/<key>(?:textureRect|frame)<\/key>\s*<string>([^<]+)<\/string>/)
      const [left,top,w,h]=re[1].match(/\d+/g).map(Number)
      const rotate=/<key>(?:rotated|textureRotated)<\/key>\s*<true/.test(data)
      const clip=map[folder==='inkFx'?key:parseInt(file)]
      if(!clip)throw Error(file+': '+key)
      const phase=folder==='inkFx'?.32:.05+.8*(i+.26)/cells.length
      const image=extract(clip,phase).resize(w,h,{fit:'contain',background:'#00000000',kernel:'lanczos3'})
      const tile=await image.png().toBuffer()
      layers.push({input:rotate?await sharp(tile).rotate(90).png().toBuffer():tile,left,top})
      index[folder+'/'+file]=folder==='inkFx'?marks:[clip,cells.length]
    }
    if(!layers.length)throw Error(file)
    save(target,await sharp({create:{width:info.width,height:info.height,channels:4,background:'#00000000'}}).composite(layers).png().toBuffer())
  }
 }
 console.log('replaced',Object.keys(index).length,'sheets')
 fs.writeFileSync(path.join(__dirname,'../atlas-map.json'),JSON.stringify(index,null,2)+'\n')
}
main().catch(e=>{console.error(e);process.exitCode=1})
