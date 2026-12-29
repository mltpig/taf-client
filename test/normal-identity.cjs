// Run with an optional inkFilms directory to inspect a previous export.
// Compare what the player sees, independent of how the frames were made.
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const {PNG}=require('pngjs')
const verbose=process.argv.includes('--verbose')
const dir=process.argv.slice(2).find(a=>a!=='--verbose')||path.join(__dirname,'../assets/resources/inkFilms')
const styles=require('../assets/resources/json/modu_styles.json').filter(row=>row.id>0)

// A softly quantised colour histogram. Ignore transparent fringes and split
// each channel between neighbouring bins to tolerate filtering at ink edges.
function analyse({data,width},[,left,top,w,h,px,py],step){
    const hist=new Float64Array(9**3)
    const luma=new Float32Array(w*h),solid=new Uint8Array(w*h)
    let area=0
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const i=4*((top+y)*width+left+x),p=y*w+x
        if(data[i+3]<192)continue
        const r=data[i]/step,g=data[i+1]/step,b=data[i+2]/step
        const base=81*Math.floor(r)+9*Math.floor(g)+Math.floor(b)
        const a=r%1,c=g%1,d=b%1
        for(let j=0;j<8;j++){
            hist[base+(j&4?81:0)+(j&2?9:0)+(j&1)] +=
                (j&4?a:1-a)*(j&2?c:1-c)*(j&1?d:1-d)
        }
        luma[p]=.299*data[i]+.587*data[i+1]+.114*data[i+2]
        solid[p]=1
        area++
    }
    assert(area>0,'empty crop')
    for(let i=0;i<hist.length;i++)hist[i]/=area
    // A 3x3 low pass tolerates resampling. Do not use the silhouette as a
    // texture feature: the background and the outline change with the pose.
    const image=new Float32Array(w*h).fill(-1)
    for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
        const i=y*w+x
        let total=0,n=0
        for(let v=i-w;v<=i+w;v+=w)for(let j=v-1;j<=v+1;j++){
            total+=luma[j];n+=solid[j]
        }
        image[i]=n>=7?total/n:-1
    }
    return {hist,image,w,h,px,py}
}
function overlap(a,b){
    let sum=0
    for(let i=0;i<a.hist.length;i++)sum+=Math.min(a.hist[i],b.hist[i])
    return sum
}

// Pick well-separated, high-contrast corners within the original print.
// Strong variation along both axes favours motifs over simple straight lines.
function landmarks({image,w,h,px,py}){
    const found=[]
    for(let y=7;y<h-7;y+=2)for(let x=7;x<w-7;x+=2){
        const i=y*w+x
        let xx=0,yy=0,xy=0,visible=true
        for(let dy=-4;dy<=4;dy+=2)for(let dx=-4;dx<=4;dx+=2){
            const j=i+w*dy+dx
            if(Math.min(image[j],image[j-2],image[j+2],image[j-2*w],image[j+2*w])<0)visible=false
            const u=image[j+2]-image[j-2],v=image[j+2*w]-image[j-2*w]
            xx+=u*u;yy+=v*v;xy+=u*v
        }
        if(visible&&xx+yy>0)found.push({x,y,i,score:(xx*yy-xy*xy)/(xx+yy)})
    }
    const selected=[]
    for(const p of found.sort((a,b)=>b.score-a.score)){
        if(selected.some(q=>Math.hypot(p.x-q.x,p.y-q.y)<9))continue
        selected.push(p)
        if(selected.length===32)break
    }
    function sample(i,degrees){
        const a=degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a),patch=[]
        for(let y=-4;y<=4;y+=2)for(let x=-4;x<=4;x+=2){
            patch.push(image[i+Math.round(c*x-s*y)+w*Math.round(s*x+c*y)])
        }
        return patch
    }
    return selected.map(({i,x,y})=>({
        x:x-px,y:y-py,
        variants:[-30,-15,0,15,30].map(angle=>sample(i,angle)).filter(p=>p.every(v=>v>=0))
    }))
}

// Register entry/exit frames by the foot. Search the entire image for the
// other poses so stepping, crouching and moving the weapon are legitimate.
// The RMS allowance (16/255, or 18/255 for the moving body) is per sample
// after the low pass. Do not demand exact texels after a second rasterisation.
function preserved(motifs,{image,w,h,px,py},radius=Infinity){
    const offsets=[]
    for(let y=-4;y<=4;y+=2)for(let x=-4;x<=4;x+=2)offsets.push(y*w+x)
    const candidates=[]
    for(let y=5;y<h-5;y++)for(let x=5;x<w-5;x++){
        const i=y*w+x
        if(offsets.every(k=>image[i+k]>=0))candidates.push(i)
    }
    const budget=25*(Number.isFinite(radius)?16:18)**2
    let count=0
    next:for(const {x,y,variants} of motifs){
        for(const i of candidates){
            if(Number.isFinite(radius)&&((i%w-px-x)**2+(Math.floor(i/w)-py-y)**2)>radius**2)continue
            for(const patch of variants){
                let error=0
                for(let k=0;k<25&&error<=budget;k++){
                    const d=image[i+offsets[k]]-patch[k]
                    error+=d*d
                }
                if(error<=budget){count++;continue next}
            }
        }
    }
    return count/motifs.length
}
const results=[]
function inspect(style){
    const {id,routine}=style
    const file=path.join(dir,String(id))
    const {frames,clips,height,edition}=JSON.parse(fs.readFileSync(file+'.json','utf8'))
    const painted=edition==='ink12'
    const pages=[],memo=new Map()
    function frame(index){
        if(!memo.has(index)){
            const rect=frames[index],page=rect[0]
            pages[page]??=PNG.sync.read(fs.readFileSync(file+'_'+page+'.png'))
            memo.set(index,analyse(pages[page],rect,painted?64:32))
        }
        return memo.get(index)
    }
    const start=clips.breath[0],rest=frame(start),patterns=landmarks(rest)
    const refs=painted?[...new Set(clips.breath)].map(frame):[rest]
    // Compare colours to the installed idle. For embroidery hidden by the
    // resting arms, keep the original half- and full-lift reference drawings
    // from the source sheet. Those gestures no longer play during breathing.
    const motifs=[patterns]
    if(painted){
        const ink=require('../scripts/cast12/film.cjs')
        const {drawings,base}=ink.read(id,'rest')
        for(const n of [3,7]){
            const {width,height,pixels,marks}=ink.raster(drawings[n],ink.height/base)
            motifs.push(landmarks(analyse({data:pixels,width},[0,0,0,width,height,...marks],64)))
        }
    }
    assert(patterns.length>=8,id+' insufficient print detail to compare')
    for(const name of routine){
        const [wind,hit,end]=[0,1,2].map(i=>clips[name+i])
        const reasons=[]
        if(wind[0]!==start||end.at(-1)!==start)reasons.push('endpoints')
        const sample=painted?[...new Set([...wind.slice(1),...hit,...end.slice(0,-1)])]:
            [wind[1],wind[Math.floor(wind.length/2)],hit[0],hit.at(-1),end[Math.floor(end.length/2)],end.at(-2)]
        if(painted)assert.equal(sample.length,8,name+' incomplete hand-painted strip')
        if(sample.some(i=>clips.breath.includes(i)))reasons.push('idle inside attack')
        const colors=sample.map(i=>Math.max(...refs.map(ref=>overlap(ref,frame(i)))))
        const details=sample.map((i,j)=>{
            if(painted)return Math.max(...motifs.map(group=>preserved(group,frame(i))))
            return preserved(patterns,frame(i),j===0||j===sample.length-1?height/10:Infinity)
        })
        // Allow a fifth of the palette to change with a new pose, and half
        // that on the two frames nearest idle. Require local detail on both
        // sides of the seam. During the swing pool the four interior views:
        // embroidery can disappear behind a crossing arm or a turned torso.
        const seam=Math.min(details[0],details.at(-1))
        const inside=details.slice(1,-1).reduce((a,b)=>a+b)/(details.length-2)
        // A redraw changes shading and the position of the sleeve. Compare
        // all eight drawings in broad colour families and find textile
        // details anywhere on the body. Both endpoints must still be exact.
        if(Math.min(...colors)<.8||!painted&&Math.min(colors[0],colors.at(-1))<.9)reasons.push('palette')
        if(seam<(painted?1/8:1/3))reasons.push('local detail at seam')
        if(inside<1/8)reasons.push('detail during swing')
        results.push({reasons,palette:Math.min(...colors),seam,inside,count:sample.length})
        const percent=values=>values.map(x=>(100*x).toFixed(1)).join('/')
        if(verbose||reasons.length)console.log(id,name,reasons.join(', ')||'OK',
            'palette %',percent(colors),'detail %',percent(details))
    }
}
for(const row of styles)inspect(row)

assert.equal(new Set(styles.map(s=>s.id)).size,19)
assert.equal(results.length,39)
const failed=results.filter(row=>row.reasons.length).length
console.log(styles.length+' heroes, '+results.length+' attack variants, '+results.reduce((s,v)=>s+v.count,0)+' interior samples, '+failed+' failed')
for(const metric of ['palette','seam','inside']){
    const values=results.map(row=>row[metric])
    const pct=n=>(100*n).toFixed(1)+'%'
    console.log(metric,'minimum',pct(Math.min(...values)),'mean',pct(values.reduce((a,b)=>a+b)/values.length))
}
if(failed)process.exitCode=1
