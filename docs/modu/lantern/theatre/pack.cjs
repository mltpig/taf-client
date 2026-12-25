// Run in the Creator project root. Each input is an original, text-free AI plate.
const fs=require('node:fs'), sharp=require('sharp'),crypto=require('node:crypto')
const here='assets/resources/inkStage/',src=__dirname+'/../choices/art/'
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'))
const json=(f,m)=>fs.writeFileSync(f,JSON.stringify(m,null,2)+'\n')
const list='docs/modu/stage/inventory.json',inv=read(list),manifest={}
const ids=new Set(Object.values(inv).flatMap(r=>r.uuid))
function newId(){
 const u=crypto.randomUUID()
 if(ids.has(u))throw Error('UUID collision')
 ids.add(u)
 return u
}
async function cut(key,source,rect,wh,borders,refs){
 const ext=/^(theatreHome|theatreRiver|leaf\d|passage\d)$/.test(key)?'jpg':'png'
 const filename=key+'.'+ext,path=here+filename,file=path+'.meta'
 const existing=fs.existsSync(file)
 if(!existing&&fs.existsSync(path))throw Error(path)
 const m=read(existing?file:here+(ext==='jpg'?'loadScene.jpg.meta':'chat.png.meta'))
 const s=Object.values(m.subMetas)[0]
 if(!existing){
   m.uuid=newId()
   s.uuid=newId()
   s.rawTextureUuid=m.uuid
   m.subMetas={[key]:s}
 }
 const [width,height]=wh||[m.width,m.height]
 const river=key.startsWith('passage')
 const pic=sharp((river?__dirname+'/river/':src)+source+'.png')
 if(rect)pic.extract({left:rect[0],top:rect[1],width:rect[2],height:rect[3]})
 pic.resize(width,height,{fit:'fill'})
 await (ext==='jpg'?pic.jpeg({quality:94,chromaSubsampling:'4:4:4'}):pic.png({compressionLevel:9})).toFile(path)
 m.width=s.width=s.rawWidth=width
 m.height=s.height=s.rawHeight=height
 if(borders){
  const [h,v,r=h,b=v]=borders
  s.borderTop=v;s.borderBottom=b;s.borderLeft=h;s.borderRight=r
 }
 if(!existing||borders)json(file,m)
 const p='inkStage/'+filename
 inv[p]={source:(river?'../lantern/theatre/river/':'../lantern/choices/art/')+source+'.png'+(rect?'#'+rect.join(','):''),uuid:[m.uuid,s.uuid],referencedBy:refs||inv[p]?.referencedBy||['BrushUi']}
 manifest[p]={...inv[p],width,height}
}
;(async()=>{
 await cut('theatreHome','stage',null,[1774,887],null,['main'])
 await cut('theatreRiver','drama',null,[1774,887],null,['BrushBook','BookLayer'])
 for(const [i,plate] of ['jade','ochre','ice','letter','bridge','dusk','night','blue','citadel'].entries())
   await cut('passage'+(i+1),plate,null,[1774,887],null,['BrushScene','BrushUi'])
 const dark=[920,67,819,206],wood=[31,66,819,208],paper=[24,334,818,225],maroon=[921,652,815,179],bright=[35,652,815,179]
 const scroll=[1081,56,361,980],curtain=[731,59,341,968]
 for(const [n,r,b] of [['jade',maroon,[27,12]],['night',dark,[22,11]],['confirm',wood,[28,14]],['simple',maroon,[28,13]],['lacquer',curtain,[12,14,12,10]],['paper',scroll,[25,14]],['almond',paper,[35,18]],['rail',dark,[20,18]],['soot',dark,[19,18]],['cinnabar',wood]]){
   await cut(n,(r===curtain||r===scroll)?'rails':'kit',r,null,b)
 }
 for(const [n,r] of [['theatreCream',bright],['theatreWine',maroon],['theatreBlack',dark]])
   await cut(n,'kit',r,[540,135],null,['main','BrushHud','BrushBook'])
 await cut('theatreWings','rails',curtain,[320,930],[11,100,11,56],['BrushHud','BrushSheets','main'])
 await cut('theatreSlip','rails',scroll,[334,720],[47,48],['BrushSheets','BrushBook'])
 for(const [i,key] of ['tool-wall','tool-prison','tool-shift','brushNib','theatreBuckler','pay','routeLamp','theatreInk','theatreMap','bestiary','tome','gear','chat','bell','soul','theatreSilver'].entries()){
   const x=Math.round(i%4*313.5),y=Math.round(Math.floor(i/4)*313.5)
   await cut(key,'marks',[x,y,313,313],key.startsWith('theatre')?[160,160]:null,null,['main','BrushHud','BrushBook','BrushSheets'])
 }
 for(let i=0;i<9;i++)await cut('leaf'+(i+1),'places',[2+i%3*418,2+Math.floor(i/3)*418,414,414])
 for(const [i,key] of ['Swords','Puppet','Invite','Skiff'].entries())
   await cut('theatre'+key,'cameos',[Math.floor(443.5*i),445,443,441],[238,238],null,['BrushSheets'])
 json(list,Object.fromEntries(Object.keys(inv).sort().map(k=>[k,inv[k]])))
 json(__dirname+'/frames.json',manifest)
 console.log('C theatre frames:',Object.keys(manifest).length)
})().catch(err=>{console.error(err);process.exitCode=1})
