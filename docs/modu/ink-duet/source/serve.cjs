// Local-only review with byte-range support for frame stepping over HTTP.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const files=new Map([['/','index.html'],['/index.html','index.html'],['/fire.mp4','fire.mp4'],
    ['/thunder.mp4','thunder.mp4'],['/duet.mp4','duet.mp4']])
http.createServer((req,res)=>{
    const name=files.get(req.url.split('?')[0])
    if(!name||!['GET','HEAD'].includes(req.method)){res.writeHead(404);res.end();return}
    const file=path.resolve(__dirname,'..',name),len=fs.statSync(file).size
    const hdr={'Content-Type':name.endsWith('.mp4')?'video/mp4':'text/html; charset=utf-8','Accept-Ranges':'bytes','Cache-Control':'no-store'}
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
}).listen(19899,'127.0.0.1')
