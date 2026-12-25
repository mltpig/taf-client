// Run on loopback with a snapshot of an existing Web Mobile debug build.
const http = require("node:http"), fs=require("node:fs"), path=require("node:path")
const game = path.resolve(process.argv[2]||"build/modu-preview/web-mobile")
if(!fs.existsSync(path.join(game,"index.html")))throw Error("Provide a Web Mobile build folder.")
const mime={html:"text/html; charset=utf-8",css:"text/css; charset=utf-8",js:"text/javascript; charset=utf-8",json:"application/json",png:"image/png",jpg:"image/jpeg",ttf:"font/ttf",svg:"image/svg+xml",ico:"image/x-icon"}
const port=Number(process.env.FLOW_PORT||18379)
http.createServer((req,res)=>{
 let pathname
 try{pathname=decodeURIComponent(new URL(req.url,"http://localhost").pathname)}catch{res.writeHead(400).end();return}
 const runtime=pathname.startsWith('/play/')
 const root=runtime?game:__dirname
 if(pathname.endsWith("/"))pathname+="index.html"
 if(pathname.includes("\0")){res.writeHead(400).end();return}
 const src=path.resolve(root,runtime?pathname.slice(6):pathname.slice(1))
 if(!src.startsWith(root+path.sep)||src.endsWith(".cjs")){res.writeHead(404).end();return}
 fs.stat(src,(err,st)=>{
  if(err||!st.isFile()){res.writeHead(404).end();return}
  // Keep the selection demo local, including login checks.
  res.writeHead(200,{"content-type":mime[src.split(".").pop()]||"application/octet-stream","content-length":st.size,
   "content-security-policy":"connect-src 'self' data: blob:; frame-src 'self'; form-action 'self'; object-src 'none'",
   "cache-control":runtime||pathname.startsWith("/art/")?"private, max-age=1800":"no-cache"})
  if(req.method==="HEAD")res.end()
  else fs.createReadStream(src).on('error',()=>res.destroy()).pipe(res)
 })
}).listen(port,"127.0.0.1",()=>console.log("http://127.0.0.1:"+port))

