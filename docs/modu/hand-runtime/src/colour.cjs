// Paint a single new export without altering the historical 28-asset set.
'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const sharp=require('sharp'),{paint,paper}=require('../../ink-ensemble/src/paint.cjs')
const {shows}=require('./recipes.cjs'),{palettes}=require('./colours.json')
const [input,key,tone]=process.argv.slice(2)
if(!input||!Object.hasOwn(shows,key)||!Object.hasOwn(palettes,tone)){
    console.log('node src/colour.cjs <inspect_zip --out directory> <motion> <tone>')
    console.log('motion',Object.keys(shows).join(' '),'\ntone',Object.keys(palettes).join(' '))
    process.exit(process.argv[2]==='--help'?0:2)
}
async function run(){
    const root=fs.realpathSync(input),repo=path.resolve(__dirname,'../../../..')
    assert(!root.startsWith(repo+path.sep)&&root!==repo,'Use a scratch directory outside the project')
    const read=name=>JSON.parse(fs.readFileSync(name,'utf8'))
    const {ok,items}=read(path.join(root,'manifest.json'))
    assert(ok&&items.length===1,'Inspect one ZIP at a time')
    const [item]=items
    function entry(name){
        const p=fs.realpathSync(path.join(root,item.directory,name))
        assert(p.startsWith(root+path.sep))
        return p
    }
    const doc=read(entry(item.json)),{frames,meta}=doc
    assert(meta.pixelfx.id===item.id&&frames.length===item.frames&&frames.length<=4096)
    const {data,info}=await sharp(entry(item.png),{limitInputPixels:16777216}).ensureAlpha().raw().toBuffer({resolveWithObject:true})
    const {width,height,channels}=info
    assert(channels===4&&width===meta.size.w&&height===meta.size.h)
    const [W,H]=item.frameSize
    assert(W>0&&H>0&&W*H*frames.length<=width*height)
    // Use the same common active bounds as the colour reference renderer.
    let l=W,r=-1,t=H,b=-1
    for(const {frame:{x,y,w,h}} of frames){
        assert(w===W&&h===H&&x>=0&&y>=0&&x+w<=width&&y+h<=height)
        for(let a=0;a<H;a++)for(let i=0;i<W;i++)if(data[4*((y+a)*width+x+i)+3]){
            l=Math.min(l,i);r=Math.max(r,i);t=Math.min(t,a);b=Math.max(b,a)
        }
    }
    assert(r>=l&&b>=t,'Empty effect')
    await paper()
    const w=r-l+1,h=b-t+1, out=Buffer.from(data),buf=Buffer.alloc(4*w*h)
    for(const {frame:{x,y}} of frames){
        for(let j=0;j<h;j++){
            const offset=4*((y+t+j)*width+x+l)
            data.copy(buf,4*j*w,offset,offset+4*w)
        }
        paint(buf,w,h,{source:key,name:key,tone},palettes)
        for(let j=0;j<h;j++)buf.copy(out,4*((y+t+j)*width+x+l),4*j*w,4*(j+1)*w)
    }
    for(let p=3;p<data.length;p+=4)assert(data[p]===out[p],'Unexpected change to alpha')
    const file=await sharp(out,{raw:info}).png().toBuffer()
    const target=path.join(root,'colour-'+key+'-'+tone)
    fs.mkdirSync(target)
    meta.image='sheet.png'
    meta.modu={stage:'colour',sourceZipSha256:item.sha256,motion:key,tone,box:[l,t,w,h]}
    fs.writeFileSync(path.join(target,'sheet.png'),file,{flag:'wx'})
    fs.writeFileSync(path.join(target,'sheet.json'),JSON.stringify(doc,null,2)+'\n',{flag:'wx'})
    console.log(frames.length,'frames, original alpha, pivot and timing retained',target)
}
run().catch(e=>{console.error(e);process.exitCode=1})
