// node scripts/cast12/audit.cjs [--strict] [10001 10002 ...]
// Missing sheets are pending while the paintings arrive. --strict also fails
// on pending work. Colour, size and framing heuristics are review flags only.
const fs=require('node:fs'),path=require('node:path')
const {PNG}=require('pngjs')
const {createCanvas,ImageData}=require('../medium-roster/deps.cjs')('@napi-rs/canvas')
const units=require('../../assets/resources/json/modu_units.json')
const styles=require('../../assets/resources/json/modu_styles.json')
const marks=require('./marks.json'),split=require('./cells.cjs')
const root=path.resolve(__dirname,'../..')
const source=path.join(root,'docs/modu/journey/12-art')
const out=path.join(root,'build/cast12/audit')
const round=n=>Math.round(n*1000)/1000
const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)]
const write=(base,value)=>fs.writeFileSync(path.join(out,base+'.json'),JSON.stringify(value,null,2)+'\n')

// The colour distribution is compared to the first eight rest drawings.
// A standing portrait is a weaker fallback while rest has not arrived.
function palette(data){
    const bins=new Float64Array(8**3)
    let n=0
    for(let i=0;i<data.length;i+=4)if(data[i+3]>=192){
        bins[(data[i]>>5)*64+(data[i+1]>>5)*8+(data[i+2]>>5)]++
        n++
    }
    return bins.map(v=>v/(n||1))
}
function overlap(a,b){
    let total=0
    for(let k=0;k<a.length;k++)total+=Math.min(a[k],b[k])
    return round(total)
}
function alphaStats({width,height,data}){
    let min=255,clear=0,solid=0
    for(let i=3;i<data.length;i+=4){
        min=Math.min(min,data[i])
        if(data[i]<8)clear++
        if(data[i]>=96)solid++
    }
    return {min,clear:round(clear/(width*height)),solid}
}

function inspect(id,key,settings,ref){
    const report={key,errors:[],warnings:[]},page={report,cells:[]}
    const files=['A','B'].map(g=>path.join(g,id+'-'+key+'.png')).filter(f=>fs.existsSync(path.join(source,f)))
    if(!files.length){
        report.pending=true
        return page
    }
    if(files.length>1)report.errors.push('duplicate sheets '+files.join(', '))
    const file=files.find(f=>f.startsWith(settings.group+path.sep))||files[0]
    if(settings.group&&path.dirname(file)!==settings.group)report.errors.push('marks.group expects '+settings.group)
    report.file=file
    try{
        const buffer=fs.readFileSync(path.join(source,file))
        const png=PNG.sync.read(buffer)
        const {width:w,height:h,data}=png
        report.width=w
        report.height=h
        page.image=png
        const alpha=report.alpha=alphaStats(png)
        if(key==='stand'&&alpha.clear<.05)report.errors.push('under 5% clear background')
        if(alpha.solid<w*h*.02)report.errors.push('under 2% solid ink')
        if(key==='stand'){
            if(!report.errors.length)ref.stand=palette(data)
            return page
        }
        const rows=key==='extra'?2:4
        const cells=page.cells=split(buffer,rows,{...settings[key],report:v=>{report.split=v}})
        delete page.image
        const {bodies,islands,issues,threshold}=report.split
        if(issues.length)report.warnings.push('inspect interleaved silhouettes or reordered centres')
        if(threshold>48)report.warnings.push('soft bridge between poses')
        if(key==='rest'&&!report.errors.length){
            const poses=cells.slice(0,8).map(c=>palette(c.pixels))
            ref.rest=poses[0].map((_,i)=>poses.reduce((n,hist)=>n+hist[i],0)/poses.length)
        }
        const used=new Uint8Array(w*h)
        let changed=0,duplicates=0,retained=0
        const frames=report.frames=cells.map(({x,y,width,height,pixels},k)=>{
            const [cx,cy,body]=bodies[k]
            const shards=islands[k].reduce((sum,p)=>sum+p[2],0)
            const frame={k,x,y,width,height,area:0,centre:[cx,cy],islands:islands[k].length,
                detached:round(shards/(shards+body)),edge:0,warnings:[]}
            for(let j=0;j<pixels.length;j+=4){
                const a=pixels[j+3]
                if(!a)continue
                const u=x+(j/4)%width,v=y+Math.floor(j/4/width),p=v*w+u
                if(used[p]++)duplicates++
                if(pixels.readUInt32BE(j)!==data.readUInt32BE(4*p))changed++
                if(a<96)continue
                frame.area++
                retained++
                if(!u||!v||u===w-1||v===h-1)frame.edge++
            }
            if(k%4&&cx<=bodies[k-1][0]||k>=4&&cy<=bodies[k-4][1]){
                report.errors.push('out-of-order body centre #'+k)
            }
            if(Math.abs(cy*rows/h-Math.floor(k/4)-.5)>.46||Math.abs(cx*4/w-k%4-.5)>.52)frame.warnings.push('centre outside expected grid')
            if(frame.detached>.08||frame.islands>24)frame.warnings.push('detached ink')
            if(frame.edge>Math.max(3,Math.min(width,height)*.025))frame.warnings.push('touches sheet edge')
            const hist=palette(pixels)
            if(ref.stand)frame.standOverlap=overlap(hist,ref.stand)
            if(ref.rest)frame.restOverlap=overlap(hist,ref.rest)
            if(ref.rest?frame.restOverlap<.5:frame.standOverlap<.35)frame.warnings.push('palette difference')
            return frame
        })
        report.pixels={changed,duplicates,lostSolid:alpha.solid-retained}
        if(changed||duplicates)report.errors.push('source colour changed or copied twice')
        if(alpha.solid-retained>alpha.solid*.001)report.warnings.push('more than 0.1% solid ink removed')
        const normal=field=>median(frames.map(f=>f[field]))
        const mw=normal('width'),mh=normal('height'),ma=normal('area')
        for(const f of frames){
            // A fall lies flat and can be much wider than an idle stance.
            const down=key==='rest'&&f.k>=12
            if(f.width<mw*.38||f.width>mw*(down?2.7:2.2)||f.height<mh*(down?.2:.45)||f.height>mh*1.55)
                f.warnings.push('unusual dimensions')
            if(f.area<ma*.45||f.area>ma*1.8)f.warnings.push('unusual ink area')
            if(f.warnings.length)report.warnings.push('#'+f.k+' '+f.warnings.join(', '))
        }
        // Retain the lossless split report for the original source. Show
        // the corrected artwork in the proof that is used to sign it off.
        if(settings[key]?.retakes){
            report.retakes=settings[key].retakes
            require('./film.cjs').retakes(id,key,page.cells,settings)
        }
    }catch(error){
        if(error.diagnostics)report.split=error.diagnostics
        report.errors.push(error.message.replace(/^<buffer>: /,''))
    }
    return page
}

// Two strips of eight keep a complete attack on a line. One common scale
// per sheet lets reviewers see changes of costume size and stance.
function proof(id,name,pages){
    const tw=116,th=109,margin=164,header=44,w=margin+8*tw+12
    const ordered=pages.slice(1)
    const rows=p=>p.cells.length/8||(p.image?2:0)
    const h=Math.max(330,header+ordered.reduce((s,p)=>s+29+th*rows(p),0)+14)
    const canvas=createCanvas(w,h),c=canvas.getContext('2d')
    const ink='#dae3e6',dim='#a1b6bf',red='#ff8378',amber='#ffc966'
    function rect(x,y,w,h,colour){
        c.fillStyle=colour
        c.fillRect(x,y,w,h)
    }
    function text(x,y,value,colour=ink,size=12){
        c.font=size+'px "Hiragino Sans GB", "Songti SC", sans-serif'
        c.fillStyle=colour
        c.fillText(String(value),x,y,w-x-8)
    }
    function draw({width,height,data,pixels},x,y,bw,bh,scale=Math.min(bw/width,bh/height)){
        const tile=createCanvas(width,height)
        tile.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data||pixels),width,height),0,0)
        c.imageSmoothingQuality='high'
        c.drawImage(tile,x+(bw-width*scale)/2,y+bh-height*scale,width*scale,height*scale)
    }
    rect(0,0,w,h,'#131c24')
    text(12,29,id+'  '+name,ink,17)
    text(margin,27,'SOURCE  /  frame · width × height   /   shared scale per sheet   /   amber = inspect   /   red = error',dim,13)
    const stand=pages[0]
    if(stand.image)draw(stand.image,4,header,margin-12,244)
    text(12,header+268,stand.report.pending?'stand pending':stand.report.file,stand.report.errors.length?red:dim)
    let y=header
    for(const {report:r,cells,image} of ordered){
        const state=r.pending?'pending':r.errors[0]||r.warnings[0]||'OK'
        const colour=r.errors.length?red:r.warnings.length?amber:dim
        const clear=r.alpha?'    /    '+(r.alpha.clear*100).toFixed(1)+'% clear':''
        text(margin,y+19,(r.file||r.key)+clear+'    /    '+state,colour,13)
        y+=29
        if(image&&!cells.length){
            draw(image,margin,y,tw*8,2*th)
            y+=2*th
            continue
        }
        const scale=Math.min((tw-7)/Math.max(...cells.map(c=>c.width)),(th-19)/Math.max(...cells.map(c=>c.height)))
        cells.forEach((cell,k)=>{
            const x=margin+k%8*tw,top=y+Math.floor(k/8)*th
            const warn=r.frames?.[k]?.warnings.length
            rect(x,top,tw-2,th-2,k%8<4?'#33414c':'#2a3742')
            draw(cell,x,top+1,tw-2,th-19,scale)
            text(x+6,top+th-5,k+'  '+cell.width+' × '+cell.height,r.errors.length?red:warn?amber:dim,11)
        })
        y+=cells.length/8*th
    }
    fs.writeFileSync(path.join(out,id+'.png'),canvas.toBuffer('image/png'))
}

const args=process.argv.slice(2),ids=args.filter(v=>v!=='--strict').map(Number)
if(ids.some(id=>!units.some(u=>u.id===id)))throw Error('expected a turn hero ID')
fs.mkdirSync(out,{recursive:true})
const summary=[]
for(const {id,name} of units){
    if(ids.length&&!ids.includes(id))continue
    const keys=['stand','rest','strike','storm']
    if(styles.find(v=>v.id===id).routine.length>2)keys.push('extra')
    const ref={}
    const pages=keys.map(key=>inspect(id,key,marks[id]||{},ref))
    const reports=pages.map(p=>p.report)
    const pending=reports.filter(v=>v.pending).map(v=>v.key)
    const list=key=>reports.flatMap(v=>v[key].map(msg=>v.key+' '+msg))
    const row={id,name,poses:pages.reduce((n,p)=>n+p.cells.length,0),pending,errors:list('errors'),warnings:list('warnings')}
    summary.push(row)
    write(id,{...row,pages:reports})
    proof(id,name,pages)
    console.log(id,name,row.poses+' poses',pending.length?'pending '+pending.join('/'):'',row.warnings.length+' flags',row.errors.join(' | '))
    if(row.errors.length||args.includes('--strict')&&pending.length)process.exitCode=1
}
if(!ids.length){
    write('index',summary)
    const cards=summary.map(v=>`<section><h2>${v.id} ${v.name}　${v.poses} 格　<a href="${v.id}.json">查看数据</a></h2>
        <p>${v.pending.length?'待交 '+v.pending.join('、'):''}　${v.errors.length} 项错误　${v.warnings.length} 项待看</p>
        <img loading="lazy" src="${v.id}.png" alt="${v.name} 分镜"></section>`).join('\n')
    fs.writeFileSync(path.join(out,'index.html'),`<!doctype html><html lang="zh"><meta charset="utf-8"><title>墨渡 · 原画分镜检查</title>
        <style>body{background:#0d141b;color:#eee;font:16px system-ui;margin:32px auto;max-width:1104px}section{margin:40px 0}a{color:#8cd3ee;font-size:15px}img{max-width:100%}</style>
        <h1>墨渡 · 原画分镜检查</h1><p>每行八格，同页等比例缩放。黄字提醒复核，红字表示出错。格号从零开始。</p>${cards}</html>`)
}
