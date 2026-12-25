// Run at repo root. Packaging only uses imagegen sheets, never reads legacy pixels.
const fs = require('fs'), sharp = require('sharp'), plist = require('plist')
const {randomUUID} = require('crypto')
const root = 'assets/resources/', out = __dirname + '/'
const read = path => JSON.parse(fs.readFileSync(path))
const save = (path,value) => fs.writeFileSync(path,JSON.stringify(value,null,2))
const art = {}, manifest = {}
const transparent = {r:0,g:0,b:0,alpha:0}
const sheet = (width,height) => sharp({create:{width,height,channels:4,background:transparent}})
async function split(key, n) {
  const {data,info:{width:w,height:h}} = await sharp(out+'source/'+key+'.png').ensureAlpha().raw().toBuffer({resolveWithObject:true})
  // Follow the transparent gutter nearest the nominal cell boundary.
  function cut(i,j,vertical) {
    const max = vertical?w:h, cross=vertical?h:w
    if(i===0 || i===n) return i?max:0
    let best=Infinity, at=0
    for(let k=Math.floor((i-.105)*max/n); k<(i+.105)*max/n;k++) {
      let weight=Math.abs(k-i*max/n)*15
      for(let a=Math.floor((j+.02)*cross/n); a<(j+.98)*cross/n;a++)
        weight+=data[(vertical?a*w+k:k*w+a)*4+3]
      if(weight<best){best=weight;at=k}
    }
    return at
  }
  for(let row=0;row<n;row++) for(let col=0;col<n;col++) {
    // The new watercolor sheet has a continuous veil across its gutters.
    // Preserve the generated alpha, fading only the cell borders during packing.
    if(key==='bloom'){
      const left=Math.round(w*col/n),top=Math.round(h*row/n)
      const width=Math.round(w*(col+1)/n)-left,height=Math.round(h*(row+1)/n)-top
      const rgba=await sharp(data,{raw:{width:w,height:h,channels:4}}).extract({left,top,width,height}).raw().toBuffer()
      const fade=d=>{const t=Math.min(1,d/42);return t*t*(3-2*t)}
      for(let y=0;y<height;y++)for(let x=0;x<width;x++){
        const a=(y*width+x)*4+3
        rgba[a]=Math.round(rgba[a]*fade(Math.min(x,width-1-x))*fade(Math.min(y,height-1-y)))
      }
      art[key+(row*n+col+1)]=await sharp(rgba,{raw:{width,height,channels:4}}).png().toBuffer()
      continue
    }
    const l=cut(col,row,true),t=cut(row,col,false),r=cut(col+1,row,true),b=cut(row+1,col,false)
    let left=r,right=l,top=b,bottom=t
    for(let y=t;y<b;y++)for(let x=l;x<r;x++)if(data[4*(y*w+x)+3]>75) {
      left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y)
    }
    art[key+(row*n+col+1)] = await sharp(data,{raw:{width:w,height:h,channels:4}})
      .extract({left,top,width:right-left+1,height:bottom-top+1}).png().toBuffer()
  }
}
async function piece(key,w,h,scale=1,angle=0,alpha=1,fit='contain') {
  const width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale))
  let source=sharp(art[key])
  if(angle)source=sharp(await source.rotate(angle,{background:transparent}).png().toBuffer())
  const image=await source.resize(width,height,{fit,background:transparent}).linear([1,1,1,alpha],[0,0,0,0]).png().toBuffer()
  return {input:image,left:Math.floor((w-width)/2),top:Math.floor((h-height)/2)}
}
const ids=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i)
const sets={book1:ids(1,25),book2:[...ids(26,35),...ids(38,46),...ids(48,53)],book3:ids(1001,1025),book4:[54,55,56,...ids(1026,1030)],treasure:ids(101,122)}
const names=['sword','sabre','frost','arrow','trail','silk','mist','dry','ink','flash','split','shards','fan','ice','quake','flare',
'guard','halberd','pillar','sun','circle','ring','box','point','stun','freeze','aura','boost','wave','poison','bolt','fire',
'shred','gold','chip','petal','white','needle','bloodInk','fork','wash','halo','snow','ribbon','star','cleave','splash','embers',
'bloom','glint','filament','motes','cloud','wisp','drops','pool','haze','gilt','echo','rouge','cool','rime','flurry','down']
const bullets={100011:'flare',100012:'silk',100021:'sabre',100031:'book49',100051:'book414',100052:'quake',100071:'treasure23',100072:'wave',100091:'book16',100111:'book413',100121:'treasure25',100151:'trail',100152:'sabre',100171:'arrow',100262:'book410',100280:'mist',100302:'book22',100409:'book412',110001:'book413',110002:'trail',110004:'mist',110008:'dry',800016:'book46'}
const hits={100011:'wave',100021:'sabre',100061:'fire',100062:'fire',100072:'frost',100081:'bolt',100092:'book416',100101:'freeze',100111:'split',100151:'flash',100162:'shards',100181:'quake',100192:'pillar',100231:'sword',100241:'poison',100271:'bolt',100291:'bolt',100292:'quake',100401:'wave',100601:'fire',110008:'ink',110009:'quake'}
const buffs={30001:'stun',30004:'ring',30005:'split',30006:'freeze',30007:'aura',30009:'treasure4',30016:'boost',30022:'book318',30026:'pillar',30045:'sun',30051:'wave',30055:'fire',31023:'book123',31035:'circle',31106:'book117',31110:'book125',31112:'book22',50001:'arrow',50002:'treasure5',50003:'book411',50004:'book15',50005:'book41',50006:'sun',50007:'book317',50008:'book33',50009:'book34'}
const drag={SkillDragSinger:'box',skillDragArrow2:'point',skillDragFull:'box',skillDragHitRange:'circle',skillDragRange:'ring',skillDragRect:'box'}
async function originalAtlas(folder,table) {
  for(const file of fs.readdirSync(root+folder).filter(f=>f.endsWith('.plist'))) {
    const base=folder+'/'+file.slice(0,-6),id=parseInt(file),frames=read(root+base+'.plist.meta')
    const entries=Object.entries(frames.subMetas), parts=[], used=[]
    for(let i=0;i<entries.length;i++) {
      const [name,{width:w,height:h,trimX:left,trimY:top,rotated}]=entries[i]
      const key=table[id]||table[name.split('.')[0]]||table.load
      if(!art[key]) throw Error(base+' '+key)
      if(!used.includes(key)) used.push(key)
      const p=i/entries.length,pulse=Math.sin(p*Math.PI*2),hit=folder.endsWith('Effect'),fly=folder.endsWith('bullet')
      let scale=hit?.56+.4*Math.sin(Math.PI*Math.sqrt(p)):fly?.91+.07*pulse:folder==='plist'?1:.8+.075*pulse
      let angle=fly?([100031,100171,100152,100409,100262].includes(id)?180:0):hit?(id===100021?-40+110*p:8*pulse):table.load?360*p:folder==='plist'?0:6*pulse
      if(fly&&id===100031)angle=180
      const fill=folder==='plist'||fly&&[100012,100171,110002,110004,100280].includes(id)
      const layers=[await piece(key,w,h,scale,angle,hit?Math.min(.94,1.25-p):folder==='plist'?.8:fly?1:.8,fill?'fill':'contain')]
      if(hit&&i<entries.length/2&&id!==100192) {
        layers.push(await piece('flash',w,h,.6-p,0,.85-p))
        if(!used.includes('flash'))used.push('flash')
      }
      let input=await sheet(w,h).composite(layers).png().toBuffer()
      if(rotated)input=await sharp(input).rotate(90).png().toBuffer()
      parts.push({input,left,top})
    }
    const {width,height}=read(root+base+'.png.meta')
    await sheet(width,height).composite(parts).png().toFile(root+base+'.png')
    manifest[base+'.png']={cells:used,frames:entries.length}
  }
}
async function atlas() {
  const dir=root+'inkFx',base=dir+'/stroke'
  fs.mkdirSync(dir,{recursive:true})
  const meta=(path,template)=>fs.existsSync(path)?read(path):{...read(template),uuid:randomUUID()}
  save(dir+'.meta',meta(dir+'.meta',root+'particle.meta'))
  const tex=meta(base+'.png.meta',root+'animation/bullet/100011b.png.meta')
  const pack=meta(base+'.plist.meta',root+'animation/bullet/100011b.plist.meta')
  const template=Object.values(pack.subMetas)[0],subMetas={},frames={},parts=[]
  const width=1024,height=1024
  for(let i=0;i<names.length;i++){
    const key=names[i],name=key+'.png',x=i%8*128+2,y=Math.floor(i/8)*128+2
    const result=await sharp(art[key]).resize(124,124,{fit:'inside'}).png().toBuffer({resolveWithObject:true})
    const {width:w,height:h}=result.info
    parts.push({input:result.data,left:x,top:y})
    frames[name]={aliases:[],spriteOffset:'{0,0}',spriteSize:'{'+w+','+h+'}',spriteSourceSize:'{'+w+','+h+'}',textureRect:'{{'+x+','+y+'},{'+w+','+h+'}}',textureRotated:false}
    subMetas[name]={...template,uuid:pack.subMetas[name]?.uuid||randomUUID(),rawTextureUuid:tex.uuid,trimX:x,trimY:y,width:w,height:h,rawWidth:w,rawHeight:h}
  }
  save(base+'.png.meta',{...tex,packable:false,width,height})
  save(base+'.plist.meta',{...pack,size:{width,height},rawTextureUuid:tex.uuid,subMetas})
  fs.writeFileSync(base+'.plist',plist.build({frames,metadata:{format:3,pixelFormat:'RGBA8888',premultiplyAlpha:false,realTextureFileName:'stroke.png',textureFileName:'stroke.png',size:'{1024,1024}'}}))
  await sheet(width,height).composite(parts).png().toFile(base+'.png')
}
async function main(){
  for(const key of ['steel','spirit','splinters','bloom',...Object.keys(sets)]) await split(key,sets[key]?.length>16?5:4)
  names.forEach((name,i)=>art[name]=art[(i<16?'steel':i<32?'spirit':i<48?'splinters':'bloom')+(i%16+1)])
  if(process.argv.includes('--stroke')){
    await atlas()
    const current=read(out+'mapping.json')
    current.atlas.splinters=names.slice(32,48)
    current.atlas.bloom=names.slice(48)
    save(out+'mapping.json',current)
    return
  }
  for(const [key,list] of Object.entries(sets))for(let i=0;i<list.length;i++){
    const path='icon/rune/rune'+list[i]+'.png', {width,height}=read(root+path+'.meta'),cell=key+(i+1)
    await sheet(width,height).composite([await piece(cell,width,height,.91)]).png().toFile(root+path)
    manifest[path]=cell
  }
  await atlas()
  await originalAtlas('animation/bullet',bullets)
  await originalAtlas('animation/buff',buffs)
  await originalAtlas('animation/hitEffect',hits)
  await originalAtlas('animation/other',{load:'book416'})
  await originalAtlas('plist',drag)
  const ball='animation/spine/ball/ball',parts=[],cells=['sun','book416','circle','ring','book416','sun','circle','ring','book416','treasure25','circle','ring','book413','book414','book415','flash','quake','sun']
  for(const [,x,y,w,h] of fs.readFileSync(root+ball+'.atlas','utf8').matchAll(/xy: (\d+), (\d+)\s+size: (\d+), (\d+)/g)){
    const {input}=await piece(cells[parts.length],+w,+h)
    parts.push({input,left:+x,top:+y})
  }
  await sheet(2040,1024).composite(parts).png().toFile(root+ball+'.png')
  manifest[ball+'.png']=cells
  await sheet(32,32).composite([await piece('treasure25',32,32,.88)]).png().toFile(root+'particle/fly_rune.png')
  const particle=root+'particle/heroGet.plist'
  const encoded=require('zlib').gzipSync((await piece('flash',48,46)).input).toString('base64')
  fs.writeFileSync(particle,fs.readFileSync(particle,'utf8').replace(/(<key>textureImageData<\/key>\s*<string>)[^<]+/,(_,prefix)=>prefix+encoded))
  manifest['particle/fly_rune.png']='treasure25'
  manifest['particle/heroGet.plist']='flash'
  save(out+'mapping.json',{atlas:{steel:names.slice(0,16),spirit:names.slice(16,32),splinters:names.slice(32,48),bloom:names.slice(48)},resources:manifest})
}
main().catch(e=>{console.error(e);process.exitCode=1})
