// Atlas compiler for the paper cels. No joint, mesh, or animation runtime.
// Node + pngjs + @napi-rs/canvas. Run from ta.
const fs=require('node:fs'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto')
const {PNG}=require('pngjs')
const {createCanvas,loadImage}=require(require.resolve('@napi-rs/canvas',{paths:[
    __dirname,require('node:os').homedir()+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node'
]}))
const assets='assets/resources/',art='docs/modu/journey/09-art/10034-',original='inkOriginals/10034'
const check=process.argv.includes('--check')
const [stage]=require('../../assets/resources/json/modu_stage.json')
const film={height:244,pages:0,clips:{},frames:[]}
const read=name=>JSON.parse(fs.readFileSync(assets+name))
const uuids=new Set()
function meta(file,template,width,height){
    const path=assets+file+'.meta',old=fs.existsSync(path)?JSON.parse(fs.readFileSync(path)):null
    const expected=read(template+'.meta')
    expected.uuid=old?.uuid||randomUUID()
    if(width)Object.assign(expected,{width,height})
    if(expected.type==='sprite'){
        const sub=expected.subMetas.hero10003
        sub.rawTextureUuid=expected.uuid
        sub.uuid=old?.subMetas.hero10034.uuid||randomUUID()
        expected.subMetas={hero10034:sub}
    }
    for(const entry of [expected,...Object.values(expected.subMetas)]){
        assert(!uuids.has(entry.uuid));uuids.add(entry.uuid)
    }
    if(check)assert.deepEqual(old,expected,path)
    else fs.writeFileSync(path,JSON.stringify(expected,null,2))
}
function write(file,bytes,template,w,h){
    if(check)assert(fs.readFileSync(assets+file).equals(bytes),file+' needs regenerating')
    else fs.writeFileSync(assets+file,bytes)
    meta(file,template,w,h)
}
function saveTexture(name,img,template='inkFilms/10003_0.png'){
    write(name+'.png',img.toBuffer('image/png'),template,img.width,img.height)
}
async function portrait(){
    const large=await loadImage(art+'portrait.png'),small=await loadImage(art+'cuts.png')
    const icon=createCanvas(100,100)
    icon.getContext('2d').drawImage(large,457,16,551,551,0,0,100,100)
    saveTexture('icon/hero/hero10034',icon,'icon/hero/hero10003.png')
    const sheet=createCanvas(1280,1600),c=sheet.getContext('2d')
    c.drawImage(large,0,0,1280,640)
    for(let i=0;i<6;i++){
        const x=i%2,y=Math.floor(i/2)
        c.drawImage(small,x*small.width/2+5,y*small.height/3+5,small.width/2-10,small.height/3-10,
            x*640,(y+2)*320,640,320)
    }
    write('inkPortrait/10034.jpg',sheet.toBuffer('image/jpeg',94),'inkPortrait/10003.jpg',1280,1600)
}

// Horizontal registrations and weapon contacts measured on the source pages.
// X is local to the nominal column. Each row has its own ground line.
const marks={
    palm:[
        [196,233,100,289,105],[191,229,137,284,172],[189,245,158,309,196],[195,239,82,314,78],
        [187,269,91,343,94],[167,300,95,375,93],[170,258,103,326,112],[194,232,95,285,119],
        [196,231,100,285,108],[192,222,89,280,93],[186,204,122,263,145],[192,216,124,261,157],
        [182,232,148,281,191],[188,182,169,225,222],[184,251,210,322,220],[185,272,213,347,220]
    ],
    sea:[
        [213,250,125,301,146],[207,254,101,315,111],[201,256,58,311,50],[191,234,21,297,22],
        [201,255,20,256,16],[207,222,12,222,17],[192,275,108,336,134],[187,288,116,337,116],
        [151,276,65,342,74],[146,282,87,349,98],[142,289,134,355,143],[145,284,187,353,196],
        [151,261,161,324,174],[184,226,120,287,122],[200,234,132,280,126],[195,231,134,285,141]
    ],
    awaken:[
        [200,245,117,293,141],[200,219,85,250,96],[200,221,103,234,119],[188,219,136,279,97],
        [184,249,151,281,79],[181,237,109,263,57],[181,272,77,246,53],[186,277,65,231,45],
        [193,287,57,234,46],[194,283,46,235,45],[196,276,78,232,45],[198,278,124,234,45],
        [194,245,146,235,51],[194,219,89,250,100],[195,237,120,280,141],[198,245,116,293,139]
    ]
}
const offsets={
    brightPalm:[0,-24,-32,-33,0,-24,-28,-30,0,-20,-32,-30,0,-42,-50,-32],
    brightSea:[0,-8,-10,-10,0,-6,-9,-6,-4,-7,-7,-3,0,-5,-5,-2]
}
function source(name){
    const path=name==='sea'?assets+original+'.png':art+name+'.png'
    const page=PNG.sync.read(fs.readFileSync(path))
    assert.equal(page.width,1536);assert.equal(page.height,1024)
    assert(page.data[3]<10)
    return page
}
// A moving glint follows the ring through the eight painted inhalation
// poses and the reverse exhale. The actual paper body is never deformed.
function glint(c,x,y,ratio,bright){
    const angle=ratio*Math.PI*2
    x+=21*Math.cos(angle); y+=29*Math.sin(angle)
    const glow=c.createRadialGradient(x,y,0,x,y,14)
    glow.addColorStop(0,'#ffffdf');glow.addColorStop(.34,bright?'#83fffda0':'#ffe59099')
    glow.addColorStop(1,'#fff2bb00');c.fillStyle=glow;c.fillRect(x-14,y-14,28,28)
    c.strokeStyle='#ffffe2';c.lineWidth=1;c.beginPath()
    c.moveTo(x-5,y);c.lineTo(x+5,y);c.moveTo(x,y-7);c.lineTo(x,y+7);c.stroke()
}
function cell(page,name,i,shine){
    const idle=shine!=null,unit=idle?512:256,row=Math.floor(i/4),col=i%4,y=row*unit,x=col*384
    let cuts=[0,384,768,1152,1536]
    if(name==='brightBreath')cuts=[0,366,726,1108,1536]
    if(name==='brightPalm'&&row===3)cuts=[0,384,706,1080,1536]
    const left=cuts[col],right=cuts[col+1]
    let x0=right,y0=y+unit,x1=left,y1=y
    for(let j=y;j<y+unit;j++)for(let k=left;k<right;k++){
        if(page.data[4*(page.width*j+k)+3]<10)continue
        x0=Math.min(x0,k);x1=Math.max(x1,k)
        y0=Math.min(y0,j);y1=Math.max(y1,j)
    }
    const w=x1-x0+1,h=y1-y0+1
    assert(w>60&&h>60&&w<380,name+' '+i)
    const bright=name.startsWith('bright'),dx=offsets[name]?.[i]||0
    const scale=idle?film.height/444:1
    const crop=new PNG({width:w,height:h})
    PNG.bitblt(page,crop,x0,y0,w,h,0,0)
    const raw=createCanvas(w,h),ctx=raw.getContext('2d'),pixels=ctx.createImageData(w,h)
    pixels.data.set(crop.data);ctx.putImageData(pixels,0,0)
    const img=createCanvas(Math.round(w*scale),Math.round(h*scale)),c=img.getContext('2d')
    c.imageSmoothingQuality='high';c.drawImage(raw,0,0,img.width,img.height)
    let pins
    if(idle){
        const shift=bright&&col?-32:0
        const cx=[302,299,302,308,313,315,318,321][i]+shift
        const cy=[193,188,181,169,161,153,140,135][i]
        glint(c,(x+cx-x0)*scale,(y+cy-y0)*scale,shine,bright)
        pins=[211+shift,471,cx-41,cy-14,cx+41,cy]
    }else{
        const [foot,wx,wy,tx,ty]=marks[name.replace('brightP','p').replace('brightS','s')][i]
        pins=[foot+dx,y1-y+1,wx+dx,wy,tx+dx,ty]
    }
    return {img,pins:pins.map((v,j)=>Math.round(scale*(j%2?y+v-y0:x+v-x0)))}
}
function pack(cels,columns){
    const base=film.frames.length,pad=3
    const rows=[]
    for(let i=0;i<cels.length;i+=columns)rows.push(cels.slice(i,i+columns))
    const width=Math.max(...rows.map(row=>row.reduce((x,f)=>x+f.img.width+pad*2,0)))
    const heights=rows.map(row=>Math.max(...row.map(f=>f.img.height))+pad*2)
    const height=heights.reduce((a,b)=>a+b)
    assert(width<=2048&&height<=2048)
    const sheet=createCanvas(width,height),c=sheet.getContext('2d')
    let y=pad
    rows.forEach((row,j)=>{
        let x=pad
        for(const {img,pins} of row){
            c.drawImage(img,x,y)
            film.frames.push([film.pages,x,y,img.width,img.height,...pins])
            x+=img.width+pad*2
        }
        y+=heights[j]
    })
    saveTexture('inkFilms/10034_'+film.pages++,sheet)
    return cels.map((_,i)=>base+i)
}
function sequence(name,ids){
    film.clips[name]=ids
}
function phase(name,frames,phases,lengths){
    phases.forEach((list,index)=>{
        sequence(name+index,Array.from({length:lengths[index]},(_,i)=>
            frames[list[Math.round(i*(list.length-1)/(lengths[index]-1))]]))
    })
}
async function main(){
    for(const path of [original+'.png',original+'-stand.png','inkOriginals/field/10034-wave.png']){
        const {width,height}=PNG.sync.read(fs.readFileSync(assets+path))
        meta(path,'inkOriginals/10003.png',width,height)
    }
    await portrait()
    const [breath,hurt,fall]=stage.restFrames
    for(const bright of [false,true]){
        const idle=bright?'brightBreath':'breath',palm=bright?'brightPalm':'palm',sea=bright?'brightSea':'sea'
        const page=source(idle)
        sequence(idle,pack(Array.from({length:breath},(_,i)=>{
            const u=i/breath
            return cell(page,idle,Math.round(3.5-3.5*Math.cos(2*Math.PI*u)),u)
        }),8))
        const cels=[palm,sea].flatMap(name=>{
            const grid=source(name)
            return Array.from({length:16},(_,i)=>cell(grid,name,i))
        })
        const frames=pack(cels,6)
        phase(bright?palm:'tidePalm',frames,[[0,1,2,3],[3,4,5],[5,6,7]],stage.normalFrames)
        phase(bright?sea:'tideSea',frames.slice(16),[[0,1,2,3,4,5,6,7],[8,9,10,11],[12,13,14,15]],stage.ultimateFrames)
        for(const [clip,n,poses] of [['Flinch',hurt,[8,9,10,10,11,8]],['Fall',fall,[8,9,10,12,13,14,15,15]]]){
            sequence(bright?'bright'+clip:clip.toLowerCase(),
                Array.from({length:n},(_,i)=>frames[poses[Math.round(i*(poses.length-1)/(n-1))]]))
        }
    }
    const page=source('awaken')
    sequence('awaken',pack(Array.from({length:16},(_,i)=>cell(page,'awaken',i)),4))
    require('../cast12/stature.cjs').registerHeight(10034,film)
    write('inkFilms/10034.json',Buffer.from(JSON.stringify(film)+'\n'),'inkFilms/10003.json')
    console.log(film.pages,'pages,',film.frames.length,'cels,',Object.keys(film.clips).length,'clips')
}
main().catch(e=>{console.error(e);process.exitCode=1})
