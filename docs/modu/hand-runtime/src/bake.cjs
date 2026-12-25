// Offline, deterministic, transparent-only sprite rendering for Creator 2.4.6.
// The ZIP imports and animated comparison do not run on the player's device.
'use strict'
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const assert=require('node:assert/strict'),sharp=require('sharp')
const {chromium}=require('playwright-core')
const {shows,details,reprises,pool}=require('./recipes.cjs')
const {families:autos,tones,palettes}=require('./colours.json')
const home=path.resolve(__dirname,'..'),art=path.resolve(home,'../ink-ensemble/freehand')
const project=path.resolve(process.argv[2]||path.join(home,'../../..'))
const out=path.join(project,'assets/resources/inkFx'),model=path.join(project,'assets/scripts/app/model')
const grid=require(art+'/grid.json')
const hash=data=>crypto.createHash('sha256').update(data).digest('hex')
const read=p=>fs.readFileSync(p),json=p=>JSON.parse(read(p))
const raw=(width,height)=>({width,height,channels:4})
const origin={};for(const k of Object.keys(grid))origin[k]=['fire','thunder'].includes(k)?path.join(art,'../../ink-duet/art',k+'.png'):art+'/'+k+'.png'
origin.details=home+'/art/details.png'
origin.five=home+'/art/five/strokes.png'
origin.swords=home+'/art/rain/swords.png'
origin.vow=home+'/art/duet/vow.png'
origin.winds=home+'/art/duet/winds.png'
origin.groundPetals=home+'/art/duet/ground-petals.png'
const specs=[],images={},clips={},tiles=[],unique=new Map(),track={},placement={}
const report={version:1,source:'ink-ensemble/freehand/score.js',program:hash(read(art+'/score.js')),sheets:{},clips:track}
const programs=['thread','five','rain','duet']
for(const name of programs)report[name+'Program']=hash(read(__dirname+'/'+name+'.js'))
const combo=read(home+'/art/five/manifest.json')
const source=JSON.parse(combo).items[0]
assert.equal(hash(read(home+'/art/five/'+source.zip)),source.sha256)
report.combo={archive:source.zip,sha256:source.sha256,source:source.source,frames:source.frames}
Object.assign(tones,{spearJet:'red',sparkle:'silver'})
// Gather every stage cue plus the three separate launcher drawings.
// One pigment family per costume. Keep unrelated supports and the legacy
// source of the two basic-attack poses independent of the hero-specific cels.
const grades={
    dharma:.87,windTip:1.07,windBreak:1.06,higan:1.06,pistil:1.04,
    bloodRain:1.18,bloodPoint:1.1,dash:.93,cut:.93,brush:.84,arc:.87,
    roar:.88,altar:.9,taiji:1.13,snow:1.22,grasp:.84,fan:1.13,
    cyclone:.9,rain:.86,smite:.86,laser:.91,voidCut:.82,barrage:.86,
    rift:.88,scroll:1.06,delayCut:.86,storm:.95,cross:.94
}
const roster=json(project+'/assets/resources/json/modu_roster.json')
const cues=json(project+'/assets/resources/json/modu_cues.json')
const attachments={100032:'needleJet',100172:'fletch',100211:'laserCore'}
const owned=new Set()
report.roles={}
for(const [hero,row] of Object.entries(roster)){
    if(!row.ultimate)continue
    const [id,main]=row.ultimate,normal=Object.keys(autos).find(key=>Math.floor(key/10)===+hero)
    const tone=tones[autos[normal].hit], parts=new Set([main])
    for(const cue of cues.actions)if(cue.skill===id&&cue.key)parts.add(cue.key)
    if(attachments[id])parts.add(attachments[id])
    for(const key of parts){
        assert.equal(tones[key],tone,'Conflicting pigment for '+key)
        assert(!owned.has(key),'Shared performance needs independent paintings: '+key)
        owned.add(key)
    }
    report.roles[hero]={id,normal:+normal,main,tone,parts:[...parts]}
}
report.colours=hash(read(__dirname+'/colours.json'))
function queue(book){
    const moves=json(project+'/assets/resources/json/modu_native.json').moves
    const petals=JSON.parse(moves[100252].hurtTime)[0]
    for(const [key,w,h,x,y,count,fps,impact] of [
        ['dharma',220,218,110,200,18,30,12.5/18],
        ['windTip',110,64,103,32,12,30,.75],
        ['windBreak',244,198,122,162,14,30,.19],
        ['higan',284,274,142,145,30,15,petals],
        ['pistil',84,94,42,73,10,27,.22]
    ]) specs.push({key,w,h,count,fps,impact,ax:840*x/w,ay:528*y/h,mode:'duet',
        sheet:key==='dharma'?'vow':key==='higan'||key==='pistil'?'groundPetals':'winds'})
    const beats=JSON.parse(moves[100012].hurtTime)
    specs.push({key:'bloodRain',mode:'shower',sheet:'swords',count:42,w:320,h:346,fps:28,
        ax:420,ay:528*236/346,impact:beats[0]/1.5,beats})
    specs.push({key:'bloodPoint',mode:'shower',sheet:'swords',count:8,w:72,h:136,fps:35,
        ax:420,ay:528*119/136,point:true})
    for(const [key,[count,scale,ax,ay]] of Object.entries(shows)){
        if(key==='sickle'){
            // Signature pins register the same contact under every exposure.
            // From/to refer to the 46 reference frames, including held fades.
            const cuts=[[0,11,8,216,113],[12,15,8,154,105],[16,21,8,153,107],
                [22,29,8,149,116],[30,45,16,145,196]]
            assert.equal(cuts.at(-1)[1]+1,source.frames)
            for(const [step,[from,to,n,x,y]] of cuts.entries()){
                const name=step?key+(step+1):key,w=296,h=step===4?244:208
                tones[name]=tones[key]
                specs.push({key:name,mode:'combo',sheet:'five',step,source:source.id,first:from,last:to,
                    w,h,ax:840*x/w,ay:528*y/h,impact:step===4?.1875:.25,count:n,fps:40})
            }
            continue
        }
        const [sheet,first,,,,impact]=book[key]
        specs.push({key,mode:'score',sheet,first,count,scale,impact,ax,ay,fps:30})
    }
    for(const [key,[sheet,sequence,size]] of Object.entries(details)){
        specs.push({key,mode:'part',sheet,sequence,size,count:sequence.length,tint:key!=='spearJet',fps:24})
    }
    for(const [id,{jet,style,hit}] of Object.entries(autos)){
        assert(style==='brush'||style==='voidCut',id)
        assert.equal(tones[jet],tones[hit])
        specs.push({key:jet,mode:'thread',sheet:'rank',first:10,count:5,style,fps:60,tint:true,w:384,h:24})
        const [sheet,first,,,,impact]=book[style]
        specs.push({key:hit,mode:'score',source:style,sheet,first,count:style==='brush'?10:14,scale:.243,impact,tint:true,fps:40})
    }
    assert.equal(new Set(Object.values(autos).map(a=>tones[a.hit])).size,Object.keys(autos).length)
    // These two are also used by the echo and shatter brush combinations.
    for(const k of ['contact_blue','contact_frost']){
        if(!specs.some(s=>s.key===k))specs.push({key:k,mode:'contact',sheet:'details',sequence:[8,9,10,11],count:4,size:85,tint:true,fps:28})
    }
    for(const s of specs)if(owned.has(s.key)||['dash','cut','scroll'].includes(s.key)){
        s.tint=true
        s.grade=grades[s.key]||1
    }
}
function bounds(data,w,h,limit=5){
    let l=w,r=-1,t=h,b=-1
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]>=limit){
        if(x<l)l=x;if(x>r)r=x;if(y<t)t=y;if(y>b)b=y
    }
    return r<l?null:[l,t,r-l+1,b-t+1]
}
function tile(buf,stride,x,y,w,h){
    const b=Buffer.alloc(w*h*4)
    for(let i=0;i<h;i++)buf.copy(b,4*i*w,4*((i+y)*stride+x),4*((i+y)*stride+x+w))
    return b
}
async function register(spec,frames){
    const {key,sheet,mode,ax,ay,style}=spec
    let l=Infinity,r=0,t=Infinity,b=0
    for(const f of frames){
        const box=f.bounds=bounds(f.data,f.w,f.h)
        if(!box)continue
        const [x,y,w,h]=box
        l=Math.min(l,x);r=Math.max(r,x+w);t=Math.min(t,y);b=Math.max(b,y+h)
    }
    if(!Number.isFinite(l))throw Error('No art for '+key)
    if(mode==='thread'){l=t=0;r=frames[0].w;b=frames[0].h}
    const w=r-l,h=b-t
    const art=clips[key]={w,h,fps:spec.fps,frames:[]}
    if(ax!==undefined)placement[key]=[+((ax*frames[0].w/840-l)/w).toFixed(5),+(1-(ay*frames[0].h/528-t)/h).toFixed(5)]
    for(const f of frames){
        const [x,y,W,H]=f.bounds||[l,t,1,1]
        const pixels=f.bounds?tile(f.data,f.w,x,y,W,H):Buffer.alloc(4)
        const pos=[0,0,0,W,H,x-l,y-t],digest=W+'x'+H+':'+hash(pixels)
        let rect=unique.get(digest)
        if(!rect){
            rect={w:W,h:H,pix:pixels,refs:[]}
            unique.set(digest,rect);tiles.push(rect)
        }
        rect.refs.push(pos);art.frames.push(pos)
    }
    track[key]={mode,sheet,source:spec.source||key,first:spec.first,last:spec.last,sequence:spec.sequence,
        count:frames.length,fps:art.fps,box:[l,t,w,h],anchor:placement[key],impact:spec.impact,
        tone:tones[key],grade:spec.grade,style,flip:!!spec.flip}
    images[key]=frames[Math.floor((spec.impact||.44)*frames.length)]
}
async function render(){
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{
        const p=await browser.newPage()
        await p.addScriptTag({path:art+'/score.js'})
        for(const name of programs)await p.addScriptTag({path:__dirname+'/'+name+'.js'})
        const book=await p.evaluate(()=>Freehand.book)
        // The reference archive includes the discontinued lantern ward.
        assert.deepEqual(Object.keys(book).filter(k=>k!=='ward').sort(),Object.keys(shows).sort())
        queue(book)
        await p.evaluate(({grid,palettes})=>{
            window.tiles=grid;window.paints=palettes;window.pages={}
            window.extract=async(s,url)=>{
                const img=new Image();img.src=url;await img.decode()
                pages[s]=img
            }
            window.renderPlate=(s,tone)=>{
                const canvas=document.createElement('canvas'),score=s.mode==='score'
                canvas.width=score?Math.round(840*s.scale):s.w||s.size
                canvas.height=score?Math.round(528*s.scale):s.h||s.size
                const g=canvas.getContext('2d',{willReadFrequently:true}),out=[]
                g.imageSmoothingQuality='high'
                // Keep brightness changes and alpha of the painted cels.
                // Separate the original luminance and coverage. The grade
                // adjusts painted values within a ramp, never alpha or timing.
                const map=s.tint?paints[tone]:null
                for(let i=0;i<s.count;i++){
                    g.globalAlpha=1;g.clearRect(0,0,canvas.width,canvas.height)
                    if(s.mode==='thread'){
                        paintThread(g,pages[s.sheet],tiles[s.sheet],i,s.style)
                    }else if(s.mode==='shower'){
                        swordRain(g,pages[s.sheet],s.point,(i+.5)/s.count,s.beats)
                    }else if(s.mode==='combo'){
                        paintFive(g,pages[s.sheet],s.step,(i+.5)/s.count)
                    }else if(s.mode==='duet'){
                        paintDuet(g,pages,s.key,(i+.5)/s.count)
                    }else if(score){
                        Freehand.render(g,s.source||s.key,pages[s.sheet],tiles[s.sheet],(i+.5)/s.count,false)
                    }else{
                        const frame=s.sequence[i],image=pages[s.sheet],size=s.size
                        let src=tiles[s.sheet]?.cells[frame]
                        if(!src){
                            const x=frame%4,y=Math.floor(frame/4)
                            // The swords' hilts begin 3 pixels above the nominal cell.
                            // Separate them in the transparent gap before the arrow row.
                            const X=[0,314,627,941,1254],Y=[0,290,627,941,1254]
                            src=[X[x],Y[y],X[x+1]-X[x],Y[y+1]-Y[y],0,Y[y]-X[y]]
                        }
                        const [x,y,w,h,ox,oy]=src
                        g.save()
                        if(s.flip){g.translate(size,0);g.scale(-1,1)}
                        const sx=size*4/image.width,sy=size*4/image.height
                        g.drawImage(image,x,y,w,h,ox*sx,oy*sy,w*sx,h*sy)
                        g.restore()
                    }
                    if(map){
                        const img=g.getImageData(0,0,canvas.width,canvas.height),a=img.data
                        for(let j=0;j<a.length;j+=4){
                            if(a[j+3]<1)continue
                            const lum=(.35*Math.max(a[j],a[j+1],a[j+2])+.65*(a[j]*.27+a[j+1]*.6+a[j+2]*.13))/255
                            const intensity=Math.min(1,Math.max(0,(lum-.035)*1.07))
                            const v=Math.pow(intensity,s.grade||1)*(map.length-1),lo=Math.floor(v)
                            const k=map[lo],z=map[lo+1]??k,f=v-lo
                            for(let c=0;c<3;c++){
                                const shift=16-c*8
                                a[j+c]=((k>>shift)&255)*(1-f)+((z>>shift)&255)*f
                            }
                        }
                        g.putImageData(img,0,0)
                    }
                    out.push(canvas.toDataURL('image/png').split(',')[1])
                }
                return out
            }
        },{grid,palettes})
        for(let [key,file] of Object.entries(origin)){
            const data=read(file)
            report.sheets[key]={file:path.relative(home,file),sha256:hash(data)}
            if(grid[key])assert.equal(grid[key].sha256,hash(data),'Re-register '+key+' first')
            await p.evaluate(([key,url])=>extract(key,url),[key,'data:image/png;base64,'+data.toString('base64')])
        }
        for(let spec of specs){
            if(!palettes[tones[spec.key]])throw Error('No palette for '+spec.key)
            const list=await p.evaluate(([s,tone])=>renderPlate(s,tone),[spec,tones[spec.key]])
            const frames=await Promise.all(list.map(async png=>{
                const {data,info}=await sharp(Buffer.from(png,'base64')).ensureAlpha().raw().toBuffer({resolveWithObject:true})
                return {data,w:info.width,h:info.height}
            }))
            await register(spec,frames)
        }
        for(const [name,source] of Object.entries(reprises)){
            clips[name]=clips[source]
            track[name]={...track[source],source,mode:'reprise'}
            images[name]=images[source]
            tones[name]=tones[source]
        }
    }finally{await browser.close()}
}
function arrange(width,items,tolerance=.13){
 const rows=[],height=[0,0],pages=[[],[]]
 for(const tile of items){
    const {w,h}=tile
    let row=null,loss=Infinity
    for(let r of rows){
        if(r.h<h||r.x+w+1>width)continue
        const gap=width-r.x-w-1,cost=gap*.004+(r.h-h)*w*.01
        if(cost<loss){loss=cost;row=r}
    }
    if(!row||loss>Math.max(16,w*tolerance)){
        const page=height[0]<=height[1]?0:1
        row={h,page,x:1,y:height[page]+1};rows.push(row)
        height[page]+=h+2
    }
    pages[row.page].push({x:row.x,y:row.y,tile});row.x+=w+2
 }
 return {width,height,pages,extent:Math.max(width,...height)}
}
async function legacy(){
    const xml=read(out+'/stroke.plist').toString()
    const {width,height}=await sharp(out+'/stroke.png').metadata()
    const items=[...xml.matchAll(/<key>(\w+)\.png<\/key>[\s\S]*?<key>textureRect<\/key>\s*<string>\{\{(\d+),(\d+)\},\{(\d+),(\d+)\}\}<\/string>/g)]
    assert.equal(items.length,Object.keys(pool).length)
    const layers=await Promise.all(items.map(async ([_,k,x,y,w,h])=>{
        const f=images[pool[k]];assert(f,k)
        const [l,t,W,H]=f.bounds
        const input=await sharp(tile(f.data,f.w,l,t,W,H),{raw:raw(W,H)})
           .resize(+w,+h,{fit:'contain',background:{r:0,g:0,b:0,alpha:0}}).png().toBuffer()
        return {left:+x,top:+y,input}
    }))
    return sharp({create:{width,height,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).composite(layers).png().toBuffer()
}
async function pack(){
    const sorted=tiles.sort((a,b)=>b.h-a.h||b.w-a.w)
    let plan
    // Reuse short gaps on nearly full pages before reducing any source art.
    const minWidth=Math.ceil(Math.sqrt(tiles.reduce((n,t)=>n+(t.h+2)*(t.w+2),0)/2)/4)*4
    for(const tolerance of [.13,.2,.33,.5,1,2]){
        for(let w=minWidth;w<=4096;w+=4){
            const a=arrange(w,sorted,tolerance)
            if(!plan||a.extent<plan.extent)plan=a
        }
        if(plan&&plan.extent<=4096)break
    }
    if(!plan)throw Error('Source area exceeds two atlas pages')
    const {width,height,pages,extent}=plan
    console.log('two pages',width,height,'unique',tiles.length,'memory MiB',width*(height[0]+height[1])/262144)
    if(extent>4096)throw Error('Art exceeds texture size. Adjust sample counts or scales in recipes.cjs.')
    const dest=[]
    for(const [i,name]of ['riverArts','current'].entries()){
        const h=height[i],page=Buffer.alloc(width*h*4)
        for(const {tile:t,x,y}of pages[i]){
            for(const p of t.refs){p[0]=i;p[1]=x;p[2]=y}
            for(let r=0;r<t.h;r++)t.pix.copy(page,4*((r+y)*width+x),4*r*t.w,4*(r+1)*t.w)
        }
        const png=await sharp(page,{raw:raw(width,h)}).png().toBuffer()
        const f=out+'/'+name+'.png',meta=json(f+'.meta')
        Object.assign(meta,{width,height:h,filterMode:'bilinear',genMipmaps:false,packable:false})
        dest.push([f,png],[f+'.meta',JSON.stringify(meta,null,2)+'\n'])
    }
    dest.push([out+'/stroke.png',await legacy()])
    const ramp=Object.fromEntries(Object.keys(clips).map(k=>[k,tones[k]]))
    for(const k of Object.keys(clips))assert(palettes[ramp[k]],k)
    const ts=['// Generated by docs/modu/hand-runtime/src/bake.cjs. Do not edit frame offsets here.',
      'export const clips={',Object.entries(clips).map(([k,c])=>'    '+k+':'+JSON.stringify(c)).join(',\n'),
      '}','export type Clip=keyof typeof clips',
      "export const autoClips:{[skill:number]:{style:'brush'|'voidCut',body:Clip,jet:Clip,hit:Clip}}="+JSON.stringify(autos),
      'export const shades='+JSON.stringify(palettes),'export type Tone=keyof typeof shades',
      'export const clipColors:{[key:string]:Tone}='+JSON.stringify(ramp),
      'export const registration:{[key:string]:[number,number]}='+JSON.stringify(placement),
      'export const apex:{[key:string]:number}='+JSON.stringify(Object.fromEntries([...Object.keys(shows),'bloodRain','higan','dharma'].map(k=>[k,track[k].impact]))),''].join('\n')
    dest.push([model+'/SmithFrames.ts',ts])
    report.pages=height.map(h=>[width,h]);report.unique=tiles.length;report.pooled=pool
    report.outputs=Object.fromEntries(dest.map(([f,data])=>[path.basename(f),hash(data)]))
    for(const [f,data] of dest)fs.writeFileSync(f,data)
    fs.writeFileSync(process.env.INK_BAKED_RECORD||home+'/baked.json',JSON.stringify(report,null,2)+'\n')
    console.log('baked',Object.keys(shows).length,'performances,',Object.keys(autos).length,'normal attacks,',Object.keys(clips).length,'bindings')
}
;(async()=>{await render();await pack()})().catch(e=>{console.error(e);process.exitCode=1})
