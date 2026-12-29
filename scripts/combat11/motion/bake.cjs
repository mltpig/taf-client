// Bake original whole-figure cels into padded, trimmed WebP sheets.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const dep=require('../../medium-roster/deps.cjs'),sharp=dep('sharp')
const {createCanvas,loadImage}=dep('@napi-rs/canvas')
const score=require('./score.cjs'),art=require('./art.cjs')
const dir=process.argv[2]||path.join(__dirname,'paper')
const sources={shen:'inkFoes/shen',lu:'inkOriginals/10002'}
const width=2048,gap=3
async function bake(){
    fs.mkdirSync(dir,{recursive:true})
    const frames=[],clips={},pages=[]
    const canvas=createCanvas(660,460),c=canvas.getContext('2d')
    const cache=new Map()
    for(const [who,moves] of Object.entries(score)){
        const img=await loadImage(path.resolve(__dirname,'../../../assets/resources/'+sources[who]+'.png'))
        for(const [key,strip] of Object.entries(moves)){
            const list=clips[key]=[]
            for(const pose of strip){
                const k=who+pose.join(',')
                if(cache.has(k)){list.push(cache.get(k));continue}
                c.clearRect(0,0,660,460);c.save();c.translate(310,382)
                const {tip,grip}=art[who](c,img,pose)
                c.restore()
                const data=c.getImageData(0,0,660,460).data
                let l=660,r=0,t=460,b=0
                for(let y=0;y<460;y++)for(let x=0;x<660;x++){
                    if(data[(y*660+x)*4+3]<4)continue
                    l=Math.min(x,l);r=Math.max(x,r);t=Math.min(y,t);b=Math.max(y,b)
                }
                assert(l>0&&r<659&&t>0&&b<459, key+' clip boundary '+[l,r,t,b])
                const w=r-l+1,h=b-t+1,id=frames.length
                const xy=[...grip,...tip].map(n=>Math.round(n*10)/10)
                frames.push({id,w,h,foot:[310-l,382-t],xy,pixels:c.getImageData(l,t,w,h)})
                list.push(id);cache.set(k,id)
            }
        }
    }
    for(const f of [...frames].sort((a,b)=>b.h-a.h)){
        let page=pages.at(-1)
        if(!page||page.y+page.h+gap+f.h>width&&page.x+f.w+gap>width){
            page={c:createCanvas(width,width).getContext('2d'),x:gap,y:gap,h:0}
            pages.push(page)
        }
        if(page.x+f.w+gap>width){page.y+=page.h+gap;page.x=gap;page.h=0}
        f.cell=[pages.length-1,page.x,page.y,f.w,f.h,...f.foot,...f.xy]
        page.c.putImageData(f.pixels,page.x,page.y);page.x+=f.w+gap;page.h=Math.max(page.h,f.h)
    }
    for(const [i,page] of pages.entries()){
        await sharp(page.c.canvas.toBuffer('image/png')).extract({left:0,top:0,width,height:page.y+page.h+gap})
            .webp({quality:93,alphaQuality:100,effort:5}).toFile(path.join(dir,i+'.webp'))
    }
    const clearance=Math.max(...['rain3','rainOut3','rainOut','rain2Close','rain3Close']
        .flatMap(key=>clips[key]).map(id=>frames[id].w-frames[id].foot[0]))
    const meta={height:240,pages:pages.length,clips,frames:frames.map(f=>f.cell),clearance}
    fs.writeFileSync(path.join(dir,'film.json'),JSON.stringify(meta))
    console.log(frames.length,'unique cels',pages.length,'pages')
}
bake().catch(e=>{console.error(e);process.exitCode=1})
