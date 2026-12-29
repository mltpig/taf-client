// Transparent four-column sheets. All coordinates are source pixels, measured
// from the upper left. A crop is [left,top,right,bottom), indexed from zero.
// split(file,4,{crop:{5:[400,256,780,506]},seed:{4:[180,390]},
//               keep:{4:[[377,410]]},report:info=>console.log(info)})
// crop reserves a rectangle, seed identifies the body, keep assigns detached
// pieces. The result is trimmed again. Neither registration nor scale is baked.
const fs=require('node:fs'),path=require('node:path')
const {PNG}=require('pngjs')

function split(file,rows=4,overrides={}){
    const source=Buffer.isBuffer(file)?'<buffer>':String(file)
    const {width:w,height:h,data}=PNG.sync.read(Buffer.isBuffer(file)?file:fs.readFileSync(file))
    const count=rows*4,area=w*h
    const info={source,width:w,height:h,issues:[]}
    function fail(reason){
        const error=Error(source+': '+reason)
        error.diagnostics=info
        throw error
    }
    if(!Number.isInteger(rows)||rows<1||rows>h||w<4)fail('invalid four-column grid, rows='+rows)
    const index=k=>{
        if(!Number.isInteger(+k)||+k<0||+k>=count)fail('invalid cell '+k)
        return +k
    }
    const alpha=new Uint8Array(area),zone=new Int32Array(area),reserved=new Set()
    let minAlpha=255,clear=0
    for(let i=0;i<area;i++){
        alpha[i]=data[4*i+3]
        minAlpha=Math.min(minAlpha,alpha[i])
        if(alpha[i]<8)clear++
    }
    if(minAlpha>=32)fail('no transparent background (minimum alpha '+minAlpha+')')
    // A translucent white wash can have a few clear pixels in the corners,
    // yet leave bright boxes around every silhouette when exported.
    if(clear<area*.05)fail('hazy background ('+(100*clear/area).toFixed(1)+'% of pixels below alpha 8)')
    for(const [key,box] of Object.entries(overrides.crop||{})){
        if(!Array.isArray(box)||box.length!==4||!box.every(Number.isInteger))fail('invalid crop '+key)
        const [l,t,r,b]=box,id=index(key)+1
        reserved.add(id-1)
        if(l<0||t<0||l>=r||t>=b||r>w||b>h)fail('invalid crop '+key+' at '+box)
        for(let y=t;y<b;y++)for(let i=y*w+l;i<y*w+r;i++){
            if(zone[i]&&alpha[i]>=16)fail('overlapping manual crops at '+i%w+','+y)
            zone[i]=id
        }
    }
    const labels=new Int32Array(area),queue=new Int32Array(area)
    const pixel=(x,y)=>y*w+x
    const anchors=Object.entries(overrides.seed||{})
    const extras=Object.entries(overrides.keep||{})
    const span=Math.min(w/4,h/rows)
    // Find cuts BETWEEN pixels. In particular, a tip ending on the nominal
    // border does not mean that a cut on the following pixel hits the tip.
    function divide(vertical,n,from,to){
        const step=(vertical?w:h)/n,stride=vertical?1:w
        const cuts=[0]
        for(let k=1;k<n;k++){
            const mid=step*k
            let at=Math.round(mid),best=Infinity,bleed=0
            for(let cut=Math.ceil(mid-step*.45);cut<=Math.floor(mid+step*.45);cut++){
                let solid=0,soft=0
                for(let a=from;a<to;a++){
                    const i=vertical?pixel(cut,a):pixel(a,cut)
                    const v=Math.min(alpha[i],alpha[i-stride])
                    if(v>=info.threshold)solid++
                    else if(v>=16)soft++
                }
                const cost=solid+.3*soft/(to-from)+Math.abs(mid-cut)/step
                if(cost<best){best=cost;at=cut;bleed=solid}
            }
            if(bleed)info.issues.push({axis:vertical?'x':'y',at,from,to,bleed})
            cuts.push(at)
        }
        cuts.push(vertical?w:h)
        return cuts
    }
    function slot(x,y){
        const row=info.rowCuts.findIndex(v=>y<v)-1
        const col=info.colCuts[row].findIndex(v=>x<v)-1
        return row*4+col
    }
    // The cuts are guides only. Never split a connected blade, tassel or
    // sleeve against a straight line. Only an explicit crop is a hard edge.
    function locate(threshold){
        info.threshold=threshold
        info.issues=[]
        info.rowCuts=divide(false,rows,0,w)
        info.colCuts=Array.from({length:rows},(_,r)=>divide(true,4,info.rowCuts[r],info.rowCuts[r+1]))
        labels.fill(0)
        const parts=[null],bodies=Array(count).fill(null)
        let end=0
        for(let i=0;i<area;i++){
            if(labels[i]||alpha[i]<threshold)continue
            const key=parts.length,start=end,z=zone[i]
            let sx=0,sy=0,l=w,t=h,r=0,b=0
            queue[end++]=i
            labels[i]=key
            for(let q=start;q<end;q++){
                const p=queue[q],x=p%w,y=Math.floor(p/w)
                l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
                sx+=x;sy+=y
                for(let v=Math.max(0,y-1)*w;v<=Math.min(h-1,y+1)*w;v+=w){
                    for(let u=v+Math.max(0,x-1);u<=v+Math.min(w-1,x+1);u++){
                        if(labels[u]||alpha[u]<threshold||zone[u]!==z)continue
                        queue[end++]=u
                        labels[u]=key
                    }
                }
            }
            const size=end-start,x=sx/size,y=sy/size
            let cell=z?z-1:slot(x,y)
            if(!z&&reserved.has(cell))cell=-1
            parts.push({cell,start,end,size,x,y,l,t,r,b})
        }
        function identify(k,point){
            const id=index(k)
            if(!Array.isArray(point)||point.length!==2||!point.every(Number.isInteger))fail('invalid point for cell '+id)
            const [x,y]=point
            if(x<0||y<0||x>=w||y>=h)fail('point outside sheet at '+point)
            const i=pixel(x,y),part=parts[labels[i]]
            if(!part)fail('cell '+id+' needs a visible seed at '+point+' (alpha '+alpha[i]+')')
            if((zone[i]||reserved.has(id))&&zone[i]!==id+1)fail('point conflicts with crop for cell '+id+' at '+point)
            if(part.forced&&part.cell!==id)
                fail('ambiguous cell '+id+' at '+point+'; separate touching poses with crop')
            part.cell=id
            part.forced=true
            return part
        }
        for(const [k,p] of anchors){
            const body=identify(k,p)
            body.seeded=true
            bodies[index(k)]=body
        }
        for(const [k,points] of extras){
            if(!Array.isArray(points))fail('invalid keep list for cell '+k)
            for(const p of points)identify(k,p)
        }
        for(let j=1;j<parts.length;j++){
            const p=parts[j],body=bodies[p.cell]
            if(p.cell>=0&&(!body||(!body.seeded&&body.size<p.size)))bodies[p.cell]=p
        }
        const sizes=bodies.map(p=>p?.size||0).sort((a,b)=>a-b)
        let missing=bodies.findIndex(p=>!p||(!p.seeded&&p.size<sizes[Math.floor(count/2)]*.08))
        // Very unequal drawing widths can put *two* body centres in a
        // gutter interval. Recover only an unambiguous set of large shapes.
        if(missing>=0&&!reserved.size&&parts.length>count){
            const bySize=parts.slice(1).sort((a,b)=>b.size-a.size)
            const min=bySize[count-1].size
            if(min>bySize[count/2].size*.2&&min>(bySize[count]?.size||0)*2){
                const byRow=bySize.slice(0,count).sort((a,b)=>a.y-b.y)
                const ordered=info.colCuts.flatMap((_,r)=>byRow.slice(r*4,r*4+4).sort((a,b)=>a.x-b.x))
                if(ordered.every((p,k)=>(!p.forced||p.cell===k)&&(!bodies[k]?.seeded||bodies[k]===p)&&
                    Math.abs(p.x*4/w-k%4-.5)<.95&&Math.abs(p.y*rows/h-Math.floor(k/4)-.5)<.8)){
                    info.issues.push({reordered:missing})
                    ordered.forEach((p,k)=>{p.cell=k;bodies[k]=p})
                    missing=-1
                }
            }
        }
        info.bodies=bodies.map(p=>p&&[Math.round(p.x),Math.round(p.y),p.size])
        return {bodies,parts,missing}
    }
    // Raise the threshold only to break soft bridges. An opaque collision
    // needs a deliberate crop, never a guessed slice through both poses.
    let found
    for(const level of [48,96,160]){
        found=locate(level)
        if(found.missing<0||anchors.length||extras.length)break
    }
    const {bodies,parts,missing}=found
    if(missing>=0){
        const r=Math.floor(missing/4),c=missing%4
        fail('missing body in cell '+missing+' near x='+info.colCuts[r].slice(c,c+2).join('..')+
             ' y='+info.rowCuts.slice(r,r+2).join('..')+'; check transparency or supply crop/seed')
    }
    // Small islands are kept when close to the main ink. Decide by actual
    // distance to the body, not by its bounding box (often mostly empty).
    const near=Math.max(2,Math.round(span*.035))
    let end=0
    const owner=new Int32Array(area)
    info.discarded=0
    info.islands=bodies.map(()=>[])
    for(let k=1;k<parts.length;k++){
        const p=parts[k],body=bodies[p.cell]
        if(!body){info.discarded+=p.size;continue}
        if(body!==p&&!p.forced){
            // An interrupted tip can sit over the guide. The nearest
            // connected drawing wins within a short gap, unless pinned.
            let best=Infinity,cell=p.cell
            for(let q=p.start;q<p.end;q++){
                const i=queue[q],x=i%w,y=Math.floor(i/w)
                for(let v=Math.max(0,y-near);v<=Math.min(h-1,y+near);v++){
                    for(let u=Math.max(0,x-near);u<=Math.min(w-1,x+near);u++){
                        const j=pixel(u,v),other=parts[labels[j]]
                        if(!other||other!==bodies[other.cell]||zone[i]!==zone[j])continue
                        const d=(x-u)**2+(y-v)**2
                        if(d<best||d===best&&other===body){best=d;cell=other.cell}
                    }
                }
            }
            if(best===Infinity&&p.size<=Math.max(3,body.size*.001)&&Math.max(p.r-p.l,p.b-p.t)<span*.06){
                info.discarded+=p.size
                continue
            }
            p.cell=cell
        }
        if(p!==bodies[p.cell])info.islands[p.cell].push([Math.round(p.x),Math.round(p.y),p.size])
        for(let q=p.start;q<p.end;q++){
            const i=queue[q]
            owner[i]=p.cell+1
            queue[end++]=i
        }
    }
    // Grow a short anti-aliased fringe from all labels simultaneously.
    // Shared soft margins belong to the nearest core, never to two cells.
    let start=0
    for(let ring=0;ring<Math.max(2,Math.round(span/64))&&start<end;ring++){
        const limit=end
        for(;start<limit;start++){
            const i=queue[start],x=i%w,y=Math.floor(i/w)
            for(let v=Math.max(0,y-1)*w;v<=Math.min(h-1,y+1)*w;v+=w){
                for(let j=v+Math.max(0,x-1);j<=v+Math.min(w-1,x+1);j++){
                    if(owner[j]||alpha[j]<12||zone[j]!==zone[i])continue
                    owner[j]=owner[i]
                    queue[end++]=j
                }
            }
        }
    }
    const boxes=bodies.map(()=>[w,h,0,0])
    for(let q=0;q<end;q++){
        const i=queue[q],x=i%w,y=Math.floor(i/w),box=boxes[owner[i]-1]
        box[0]=Math.min(box[0],x);box[2]=Math.max(box[2],x+1)
        box[1]=Math.min(box[1],y);box[3]=Math.max(box[3],y+1)
    }
    info.boxes=boxes
    const cells=boxes.map(([x,y,r,b],k)=>{
        const width=r-x,height=b-y,pixels=Buffer.alloc(width*height*4)
        for(let v=y;v<b;v++)for(let u=x;u<r;u++){
            const i=pixel(u,v)
            if(owner[i]!==k+1)continue
            const j=((v-y)*width+u-x)*4
            for(let c=0;c<4;c++)pixels[j+c]=data[4*i+c]
        }
        return {x,y,width,height,pixels}
    })
    overrides.report?.(info)
    return cells
}
module.exports=split

// node scripts/cast12/cells.cjs --proof file.png [...]
// Guides cross paint when two silhouettes interleave. Green boxes describe
// the actual crops. Red guides deserve a visual check even on successful runs.
function proof(file,info){
    const {createCanvas,ImageData}=require('../medium-roster/deps.cjs')('@napi-rs/canvas')
    const {width:w,height:h,data}=PNG.sync.read(fs.readFileSync(file))
    const sheet=createCanvas(w,h),canvas=createCanvas(w,h),c=canvas.getContext('2d')
    sheet.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data),w,h),0,0)
    c.fillStyle='#30323b'
    c.fillRect(0,0,w,h)
    c.drawImage(sheet,0,0)
    c.fillStyle='#28cbfd'
    info.rowCuts?.slice(1,-1).forEach(y=>c.fillRect(0,y,w,1))
    info.colCuts?.forEach((cuts,r)=>cuts.slice(1,-1).forEach(x=>
        c.fillRect(x,info.rowCuts[r],1,info.rowCuts[r+1]-info.rowCuts[r])))
    c.fillStyle='#ff2240'
    for(const {axis,at,from,to} of info.issues){
        if(axis==='x')c.fillRect(at,from,2,to-from)
        if(axis==='y')c.fillRect(from,at,to-from,2)
    }
    c.font='bold 15px sans-serif'
    info.boxes?.forEach(([x,y,r,b],i)=>{
        c.strokeStyle='#71ffa6'
        c.strokeRect(x+.5,y+.5,r-x-1,b-y-1)
        c.fillStyle='#142f25'
        c.fillRect(x,y,24,18)
        c.fillStyle='#71ffa6'
        c.fillText(String(i),x+2,y+15)
    })
    const dir='build/cast12/cells'
    fs.mkdirSync(dir,{recursive:true})
    fs.writeFileSync(path.join(dir,path.parse(file).name+'-proof.png'),canvas.toBuffer('image/png'))
}
if(require.main===module){
    const args=process.argv.slice(2),rows=args.find(v=>v.startsWith('--rows='))
    const files=args.filter(v=>!v.startsWith('--'))
    if(!files.length)throw Error('usage: node scripts/cast12/cells.cjs [--proof] [--rows=N] file.png [...]')
    for(const file of files){
        let info
        try{
            split(file,rows?Number(rows.slice(7)):/-extra\.png$/.test(file)?2:4,{report:v=>{info=v}})
        }catch(e){
            process.exitCode=1
            console.error(e.message)
            info=e.diagnostics
        }
        if(info){
            console.log(JSON.stringify(info))
            if(args.includes('--proof'))proof(file,info)
        }
    }
}
