// Native VFXSmith exports and original 96x64 brushwork for the cast.
// All positions are relative to the untrimmed source. Empty timing frames
// remain in the animation. Cutting edges derive from the source alpha mask.
const fs=require('fs'),path=require('path'),sharp=require('sharp')
const dir=path.resolve(__dirname,'..'),root=path.resolve(dir,'../../..')
const model=path.join(root,'assets/scripts/app/model'),fx=path.join(root,'assets/resources/inkFx')
const cache=path.resolve(process.argv[2]),data=path.join(cache,'raw')
const sources=require(dir+'/sources.json')
const weapons=require('./weapons.cjs')
const crypto=require('crypto')
const channels={
  lapis:[0x06142b,0x123460,0x225a91,0x387ec0,0x77c5fc,0xc9f3ff,0xf5fcff],
  azure:[0x071b33,0x0f456d,0x22729e,0x52b7d8,0x9deaf1,0xe8feff],
  frost:[0x081d37,0x165680,0x5fabe2,0x9ce4ff,0xd2f6ff,0xffffff],
  amber:[0x361a0a,0x834216,0xbd6e17,0xe69e29,0xffd968,0xfff7d8],
  ruby:[0x270921,0x640d30,0xaf183c,0xda3548,0xff96a3,0xffe7dc],
  orchid:[0x231131,0x441a59,0x7c398c,0x9f50bd,0xe3a4f6,0xffeafe],
  peony:[0x381027,0x8a264d,0xc4466c,0xe55892,0xff99c9,0xffe2ec],
  pine:[0x041e23,0x0b444d,0x046c6a,0x109683,0x61d1be,0xd4f9e3],
  celadon:[0x05252b,0x12635f,0x189c78,0x4cb994,0x87f5c7,0xeaffdf],
  cinnabar:[0x350b11,0x6e101d,0xc22a26,0xef5134,0xff9368,0xfff3d7],
  indigo:[0x171431,0x32236d,0x4f4bb4,0x7886f5,0x9dcfff,0xfffeef],
  violet:[0x1a113c,0x472293,0x9d52ff,0xcc9aff,0xffffff],
  jade:[0x062e27,0x086b46,0x16bf89,0x80ffd6,0xffffff],
  gold:[0x331a0b,0x9d4d0e,0xfda51e,0xffe789,0xfffff9],
  blue:[0x091936,0x214980,0x298af9,0x94e4ff,0xffffff],
  cyan:[0x09273d,0x0f6b8c,0x00bcd9,0x92fcff,0xffffff],
  rose:[0x360d36,0x932665,0xfe458f,0xffb9db,0xffffff],
  red:[0x2c0b17,0x80132c,0xf73546,0xff9b87,0xffffff],
  lime:[0x1d2b0d,0x497814,0x92cd3a,0xe5ff9e,0xffffff],
  silver:[0x181818,0x5a5a5a,0xbdbdbd,0xeeeeee,0xffffff]
}
const byId={
    taiji:'bagua-taiji-seal',barrage:'spectral-sword-barrage',
    cyclone:'cyclone-launch-slash',voidCut:'void-rift-slash',delayCut:'dimension-cut-delay',
    arc:'homing-arcane-arrows',moon:'crescent-sword-wave',cut:'iai-line',
    snow:'blizzard-storm-zone',brush:'calligraphy-dry-brush-slash',scroll:'calligraphy-scroll-spin',
    altar:'crimson-eclipse-blood-altar',roar:'feral-roar-howl',cross:'katana-sheathe-cross',
    lance:'lance-pierce-spiral',fan:'multishot-fan-volley',sickle:'scythe-reap-crescent',
    grasp:'shadow-crush-hand',rain:'sword-rain',dash:'td-katana-iai-dash',
    laser:'td-laser-beam-sweep',storm:'tempest-thunder-matrix',rift:'void-rift-collapse',
    razor:'razor-blade-barrier',water:'sacred-water-baptism',ward:'soul-lantern-ward',
    bloom:'heal-single-bloom',rank:'level-up-gold-pillar'
}
// All normal attacks share the same moving edge and the caster's ramp.
const tones={taiji:'gold',barrage:'lapis',cyclone:'azure',voidCut:'lapis',delayCut:'blue',
  arc:'blue',moon:'red',cut:'gold',snow:'frost',brush:'blue',scroll:'ruby',
  altar:'cinnabar',roar:'indigo',cross:'peony',lance:'red',fan:'amber',sickle:'jade',
  grasp:'red',rain:'gold',dash:'gold',laser:'orchid',storm:'cinnabar',rift:'violet',
  razor:'gold',water:'frost',ward:'ruby',bloom:'peony',rank:'gold'}
const roles={
  100011:'red',100021:'gold',100031:'blue',100041:'indigo',
  100061:'cinnabar',100071:'jade',100091:'gold',100101:'frost',
  100111:'red',100171:'amber',100181:'azure',100191:'gold',
  100231:'lapis',100241:'pine',100271:'indigo',100291:'cinnabar',100301:'peony'
}
const autos={}
const raw=(width,height)=>({width,height,channels:4})
const lut={}
// The source exports already contain the complete particle simulation.
// PixelFX ramps restore crisp midtones on the much lighter paper background.
async function palettes(){
 const {hex,at,blend,red,green,blue}=await import(require('url').pathToFileURL(path.resolve(process.argv[3]||path.join(__dirname,'pixelfx'),'src/core/color.js')))
 for(const [key,colors] of Object.entries(channels)){
    const ramp=colors.map(n=>hex('#'+n.toString(16).padStart(6,'0')))
    const map=lut[key]=Buffer.alloc(768)
    for(let j=0;j<256;j++){
        const t=Math.pow(j/255,1.65)
        const step=at(ramp,t*.94),light=blend(ramp,t)
        for(const [i,pick] of [red,green,blue].entries())map[j*3+i]=Math.round(.63*pick(step)+.37*pick(light))
    }
 }
}
function grade(buf,tone){
 const map=lut[tone]
 for(let i=0;i<buf.length;i+=4){
    if(!buf[i+3])continue
    const r=buf[i],g=buf[i+1],b=buf[i+2]
    const index=3*Math.round(.48*Math.max(r,g,b)+.52*(.29*r+.53*g+.18*b))
    buf[i]=map[index];buf[i+1]=map[index+1];buf[i+2]=map[index+2]
 }
 return buf
}
function box(pix,w,h){
 let l=w,t=h,r=-1,b=-1
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(pix[4*(y*w+x)+3]>=8){
   l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
 }
 return r<0?null:[l,t,r-l+1,b-t+1]
}
function crop(src,stride,x,y,w,h){
 const tile=Buffer.alloc(w*h*4)
 for(let j=0;j<h;j++)src.copy(tile,4*j*w,4*((y+j)*stride+x),4*((y+j)*stride+x+w))
 return tile
}
const original={},specs=[],evidence={}
function add(name,source=name,tone=tones[source],start=0,end,window){
 const a=original[source]
 end=end??a.frames.length
 const frames=a.frames.slice(start,end).map((f,k)=>{
   if(!window)return f
   const [x,y,w,h]=typeof window==='function'?window(start+k):window
   if(x<0||y<0||x+w>a.w||y+h>a.h)throw Error(name)
   return {buf:crop(f.buf,a.w,x,y,w,h),w,h}
 })
 const rects=frames.map(f=>box(f.buf,f.w,f.h)).filter(Boolean)
 if(!rects.length)throw Error(name)
 const locked=name.startsWith('wave_')||name.startsWith('contact_')||name.startsWith('strike_')||name==='shine'
 const x=locked?0:Math.min(...rects.map(r=>r[0])),y=locked?0:Math.min(...rects.map(r=>r[1]))
 const w=locked?frames[0].w:Math.max(...rects.map(r=>r[0]+r[2]))-x,h=locked?frames[0].h:Math.max(...rects.map(r=>r[1]+r[3]))-y
 evidence[name]={source:byId[source],tone,start,end:end-1,box:[x,y,w,h],fps:a.fps}
 specs.push({name,source,tone,frames,x,y,w,h})
}
async function setup(){
 for(const [id,key] of Object.entries(byId)){
   const {frames,meta}=require(path.join(data,key+'.json'))
   const {data:buf,info}=await sharp(path.join(data,key+'.png')).ensureAlpha().raw().toBuffer({resolveWithObject:true})
   const [w,h]=meta.pixelfx.frameSize
   if(!sources[key]||meta.pixelfx.id.split('/').pop()!==key||info.width!==meta.size.w||info.height!==meta.size.h)throw Error(key)
   original[id]={w,h,fps:meta.pixelfx.fps,frames:frames.map(({frame:r,rotated,trimmed})=>{
     if(rotated||trimmed||r.x+w>info.width||r.y+h>info.height)throw Error(key)
     return {w,h,buf:crop(buf,info.width,r.x,r.y,w,h)}
   })}
   add(id)
 }
 // In addition to the complete moves, keep compact impact and beam cuts.
 const arc=original.arc
 const topArrow=i=>{
   const frame=arc.frames[i], start=70
   let right=0,top=45
   for(let y=20;y<63;y++)for(let x=start;x<arc.w;x++)if(frame.buf[(y*arc.w+x)*4+3]>110&&x>right){right=x;top=y}
   return [Math.max(50,right-39),Math.max(15,top-12),50,24]
 }
 add('star','arc','blue',10,18,topArrow)
 add('spark','arc','silver',25,37,[173,64,73,58])
 add('thin','cut','gold',3,7,[29,40,174,35])
 add('shine','cut','silver',7,17,[136,27,60,58])
 add('silverLine','cut','silver',3,7,[30,45,150,25])
 add('fletch','fan','amber',16,21,i=>[80+(i-16)*5,78,136,20])
 add('laserCore','laser','orchid',9,12,[49,54,69,30])
 add('laserMist','laser','blue',9,12,[49,54,69,30])
 add('flare','laser','orchid',3,18,[40,50,23,35])
 add('spin','scroll','jade')
 add('bless','scroll','blue')
 add('glyph','scroll','red')
 add('tide','roar','blue',0,43)
 // The small green poison combo in BrushEffects uses a separate cut.
 add('venom','rift','pine',8,49)
 add('hail','snow','frost',0,30,[49,79,110,76])
 add('edge','rain','blue',4,15,[37,36,37,65])
 add('smite','rain','gold',4,15,[37,36,37,65])
 add('fire','altar','cinnabar',16,52)
 add('riftCore','rift','violet',33,52,[65,54,119,99])
 add('claw','grasp','red',14,36,[84,23,102,93])
 // Small persistent curse seal, taken from the spin before the pillar.
 add('curse','taiji','gold',2,21,[20,19,120,61])
 const ensure=(name,...opts)=>{
   if(!evidence[name])add(name,...opts)
   return name
 }
 for(const [id,tone] of Object.entries(roles)){
   const jet=id==='100011'?'wave_red':'wave_'+id
   if(id==='100011')add(jet,'moon',tone,0,22,[94,21,60,58])
   else {
     const w=96,h=64,source='ink-'+id
     byId[source]=source
     original[source]={w,h,fps:30,frames:Array.from({length:12},(_,k)=>weapons.draw(+id,channels[tone],k,w,h))}
     add(jet,source,tone)
   }
   const hit=ensure('contact_'+tone,'cut',tone,7,16,[136,27,60,58])
   autos[id]={style:id==='100011'?'moon':jet,body:jet,jet,hit}
 }
 // Keep the original unspattered contacts on the two existing ultimates.
 for(const tone of ['blue','amber'])add('strike_'+tone,'cut',tone,7,16,[136,27,60,58])
 add('volt','storm','cinnabar',6,31,[67,38,130,139])
}
// Shade the actual moving silhouette. Keep a thin bright ridge, a saturated
// inner band and a dark rim so even a frost wave is legible on light paper.
function edge(buf,w,h,tone){
 const ramp=channels[tone]
 for(let y=0;y<h;y++){
   let depth=0
   for(let x=w-1;x>=0;x--){
     const i=(w*y+x)*4,alpha=buf[i+3]
     if(alpha<85)continue
     const level=depth===0?0:depth===1?2:depth<=3?ramp.length-1:depth<=5?ramp.length-2:depth<=7?2:1
     const rgb=ramp[level]
     buf[i]=rgb>>16;buf[i+1]=rgb>>8;buf[i+2]=rgb
     if(depth>8)buf[i+3]=Math.round(alpha*.68)
     depth++
   }
 }
}
async function pack(){
 const pieces=[],clips={},unique=new Map()
 for(const s of specs){
   // One source pixel per atlas pixel for every skill, cut and passive.
   // Trimming only changes the stored rectangle, never its sampling grid.
   const {w,h}=s
   const authored=['delayCut','roar','rift'].includes(s.name)
   const f=clips[s.name]={w,h,fps:original[s.source].fps,frames:[]}
   for(const a of s.frames){
     const buf=crop(a.buf,a.w,s.x,s.y,s.w,s.h)
     // The exported seal already contains the black/white fish, cinnabar
     // talismans and gold pillar. Keep its authored separations intact.
     if(s.name==='wave_red')edge(buf,w,h,s.tone)
     else if(!s.source.startsWith('ink-')&&!authored&&s.source!=='taiji')grade(buf,s.tone)
     if(s.name.startsWith('contact_'))weapons.splatter(buf,w,h,f.frames.length,channels[s.tone][2])
     if(authored){
       // Keep the original blue-white, violet and lilac cores intact.
       // A one-pixel underside gives fine light strokes contrast on paper.
       const alpha=Buffer.from(buf)
       for(let j=w*4;j<buf.length;j+=4){
         const strength=alpha[j-4*w+3]
         if(strength>72&&alpha[j+3]<48){
           buf[j]=20;buf[j+1]=18;buf[j+2]=56;buf[j+3]=Math.round(strength*.95)
         }
       }
     }
     // Keep fine edges legible on sunlit silk.
     // Derive one dark pixel below each opaque cutting edge from its alpha.
     if(['voidCut','cyclone'].includes(s.name)){
       const map=lut[s.tone]
       if(s.name!=='cyclone'){
         for(let j=0;j<buf.length;j+=4)if(buf[j+3]>30&&buf[j+1]>193){
           const edge=buf[j+3]<215||j<4*w||buf[j-4*w+3]<145
           if(edge)for(let c=0;c<3;c++)buf[j+c]=map[3*193+c]
         }
       }
       for(let j=buf.length-4;j>=w*4;j-=4){
         const strength=buf[j-4*w+3]
         if(strength>148&&buf[j+3]<68){
           buf[j]=map[0];buf[j+1]=map[1];buf[j+2]=map[2];buf[j+3]=Math.round(strength*.76)
         }
       }
     }
     if(s.name.startsWith('wave_')){
       let lip=0
       for(let y=Math.floor(h*.47);y<=Math.ceil(h*.53);y++)for(let x=0;x<w;x++)
          if(buf[(w*y+x)*4+3]>=115)lip=Math.max(lip,x+1)
       if(!lip)throw Error(s.name+' empty leading edge')
       ;(f.tip||(f.tip=[])).push(lip)
     }
     const rect=box(buf,w,h),[x,y,bw,bh]=rect||[0,0,1,1]
     const pix=rect?crop(buf,w,x,y,bw,bh):Buffer.alloc(4), pos=[0,0,0,bw,bh,x,y]
     const hash=bw+'x'+bh+':'+crypto.createHash('sha256').update(pix).digest('hex')
     let tile=unique.get(hash)
     if(!tile){
       tile={w:bw,h:bh,pix,refs:[]}
       unique.set(hash,tile)
       pieces.push(tile)
     }
     tile.refs.push(pos)
     f.frames.push(pos)
   }
 }
 // Balance shelves across the two already preloaded textures. Keep a
 // transparent one-texel gutter for linear filtering of rotated sprites.
 const sorted=pieces.sort((a,b)=>b.h-a.h||b.w-a.w)
 function arrange(width){
   const pages=[[],[]],height=[0,0]
   let x=0,y=0,page=0
   for(const f of sorted){
     if(!x||x+f.w+1>width){
       page=height[0]<=height[1]?0:1
       x=1;y=height[page]+1
       height[page]+=f.h+2
     }
     pages[page].push({f,x,y})
     x+=f.w+2
   }
   return {width,height,pages}
 }
 let best
 for(let w=3072;w<=4096;w+=32){
   const candidate=arrange(w)
   const extent=Math.max(w,...candidate.height)
   if(!best||extent<best.extent)best={...candidate,extent}
 }
 if(best.extent>4096)throw Error('Native frames exceed the two loaded textures')
 const {width,height,pages}=best
 for(const [i,name] of ['riverArts','current'].entries()){
   const h=height[i],buf=Buffer.alloc(width*h*4)
   for(const {f,x,y} of pages[i]){
     for(const p of f.refs){p[0]=i;p[1]=x;p[2]=y}
     for(let j=0;j<f.h;j++)f.pix.copy(buf,4*((j+y)*width+x),4*j*f.w,4*(j+1)*f.w)
   }
   const file=path.join(fx,name+'.png')
   await sharp(buf,{raw:raw(width,h)}).png().toFile(file)
   const meta=JSON.parse(fs.readFileSync(file+'.meta'))
   Object.assign(meta,{width,height:h,filterMode:'bilinear',genMipmaps:false,packable:false,platformSettings:{}})
   fs.writeFileSync(file+'.meta',JSON.stringify(meta,null,2)+'\n')
   console.log(name,width,h,pages[i].length,'unique native frames')
 }
 fs.writeFileSync(path.join(cache,'autos.json'),JSON.stringify(autos))
 fs.writeFileSync(path.join(cache,'clips.json'),JSON.stringify(clips))
 fs.writeFileSync(path.join(dir,'atlas.json'),JSON.stringify(evidence,null,2)+'\n')
 fs.writeFileSync(path.join(model,'SmithFrames.ts'),'// Generated by docs/modu/vfxsmith/src/pack.cjs from VFXSmith exports and weapons.cjs.\n'+
  'export const clips={\n'+Object.entries(clips).map(([k,c])=>'    '+k+':'+JSON.stringify(c)).join(',\n')+'\n}\nexport type Clip=keyof typeof clips\n'+
  'export const autoClips:{[skill:number]:{style:Clip,body:Clip,jet:Clip,hit:Clip}}='+JSON.stringify(autos)+'\n'+
  'export const shades='+JSON.stringify(channels)+'\nexport type Tone=keyof typeof shades\n'+
  'export const clipColors:{[key:string]:Tone}='+JSON.stringify(Object.fromEntries(specs.map(a=>[a.name,a.tone])))+'\n')
}
;(async()=>{
 await palettes()
 await setup()
 await pack()
})().catch(e=>{console.error(e);process.exitCode=1})
