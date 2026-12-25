// Local review only. Serve known replay files and read the owner's exported
// frames directly from the existing archives. No uploads, directory browsing,
// shell commands or copies of the ZIPs are needed by the browser.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const {execFileSync}=require('node:child_process')
// The game now uses different artwork. Keep the middle pane on its matching
// archived frame table, atlas offsets and texture pages as a single unit.
const home=path.resolve(__dirname,'..'),proof=path.join(home,'colour-proof')
const bank=path.join(home,'../vfxsmith'),sources=require(bank+'/sources.json'),atlas=require(proof+'/atlas.json')
const routes=new Map(['index.html','plates.html','fidelity.json','replay.json'].map(f=>['/'+f,path.join(home,f)]))
routes.set('/',home+'/index.html')
for(const item of require(home+'/replay.json').cases)routes.set('/'+item.movie,path.join(home,item.movie))
for(const p of ['riverArts.png','current.png'])routes.set('/'+p,path.join(proof,p))
const spec=fs.readFileSync(path.join(proof,'SmithFrames.ts'),'utf8')
const clips={},archive=new Map()
for(const line of spec.split('\n')){
    const fields=/^    (\w+):(\{.+\}),?$/.exec(line)
    if(fields && atlas[fields[1]]?.durations)clips[fields[1]]=JSON.parse(fields[2])
}
function entry(name,ext){
    const file=sources[atlas[name].source].zip
    return execFileSync('unzip',['-p',path.join(bank,'source',file),file.slice(0,-4)+'.'+ext],{maxBuffer:64000000})
}
const data={}
for(const [name,clip]of Object.entries(clips)){
    const {frames,meta}=JSON.parse(entry(name,'json')),source=atlas[name].source
    if(meta.pixelfx.id.split('/').pop()!==source || frames.length!==clip.frames.length)throw Error('Frame source mismatch')
    data[name]={source,box:atlas[name].box,rects:frames.map(f=>f.frame),ms:frames.map(f=>f.duration),fps:clip.fps,tiles:clip.frames}
    archive.set('/raw/'+name+'.png',name)
}
if(archive.size!==28)throw Error('Need 28 complete clips')
routes.set('/freehand/score.js',path.join(home,'freehand/score.js'))
routes.set('/freehand/grid.json',path.join(home,'freehand/grid.json'))
for(const key of Object.keys(require(home+'/freehand/grid.json'))){
    const root=(key==='thunder'||key==='fire')?path.resolve(home,'../ink-duet/art'):home+'/freehand'
    routes.set('/freehand/'+key+'.png',path.join(root,key+'.png'))
}
const port=Number(process.env.INK_PORT||19928),types={'.js':'text/javascript; charset=utf-8','.json':'application/json','.html':'text/html; charset=UTF-8','.mp4':'video/mp4','.png':'image/png'}
http.createServer((req,res)=>{
    const url=req.url.split('?')[0],file=routes.get(url)
    const deny=()=>{res.writeHead(404);res.end()}
    if(!['GET','HEAD'].includes(req.method)||!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host))return deny()
    const hdr={'Cache-Control':'no-cache','Cross-Origin-Resource-Policy':'same-origin','Content-Type':types[path.extname(url)]||types['.html']}
    if(url==='/sources.json'||archive.has(url)){
        const bytes=url==='/sources.json'?Buffer.from(JSON.stringify(data)):entry(archive.get(url),'png')
        res.writeHead(200,{...hdr,'Content-Length':bytes.length})
        res.end(req.method==='HEAD'?undefined:bytes);return
    }
    if(!file||!fs.existsSync(file))return deny()
    const len=fs.statSync(file).size
    hdr['Accept-Ranges']='bytes'
    const range=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||'')
    let start=0,end=len-1
    if(range){
        if(range[1]){
            start=Number(range[1])
            if(range[2])end=Math.min(end,Number(range[2]))
        }else start=Math.max(0,len-Number(range[2]))
        if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+len});res.end();return}
        hdr['Content-Range']='bytes '+start+'-'+end+'/'+len
    }
    hdr['Content-Length']=end-start+1
    res.writeHead(range?206:200,hdr)
    if(req.method==='HEAD'){res.end();return}
    const stream=fs.createReadStream(file,{start,end})
    res.on('close',()=>stream.destroy())
    stream.on('error',()=>res.destroy())
    stream.pipe(res)
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/'))
