// Generate first-pass copies of the complete animation pages in a web export.
// Original assets and Creator's UUID / content hashes remain untouched.
const fs = require("node:fs"), path = require("node:path"), crypto = require("node:crypto")
const {createCanvas,loadImage} = require("./medium-roster/deps.cjs")("@napi-rs/canvas")
const [source,root] = process.argv.slice(2)
const native = path.join(root,"assets/resources/native")
const paths = new Map(fs.readdirSync(native,{recursive:true}).filter(p=>p.endsWith(".png"))
    .map(p=>[path.basename(p).split(".")[0],p]))
const dir = path.join(root,"turn")
fs.mkdirSync(dir)
const hash = data => crypto.createHash("sha256").update(data).digest("hex").slice(0,5)
const files = ["inkFilms","inkOriginals"].flatMap(d=>fs.readdirSync(path.join(source,d),{recursive:true})
    .filter(f=>f.endsWith(".png")).map(f=>d+"/"+f.slice(0,-4)))
    .filter(f=>/^inkFilms\/-?\d+_\d+$|^inkOriginals\/(-?\d+|field\/[a-z]+|shanhai.*)$/.test(f)).sort()
files.push("inkFx/riverArts","inkFx/current")
const manifest = {}
async function page(name){
    const input=path.join(source,name+".png")
    const meta=JSON.parse(fs.readFileSync(input+".meta","utf8"))
    const full=paths.get(meta.uuid)
    if(!full)throw Error("Missing exported page "+name)
    const img=await loadImage(path.join(native,full))
    const w=img.width,h=img.height
    // Keep coverage for small details and the same framing at every level.
    const ratio=Math.max(.34,Math.min(1,320/Math.max(w,h)))
    const canvas=createCanvas(Math.ceil(w*ratio),Math.ceil(h*ratio))
    const ctx=canvas.getContext("2d")
    ctx.imageSmoothingQuality="high"
    ctx.drawImage(img,0,0,canvas.width,canvas.height)
    const buf=await canvas.encode("webp",78)
    const key=name.replace(/\//g,"-")+"."+hash(buf)+".webp"
    fs.writeFileSync(path.join(dir,key),buf)
    manifest[name]=[w,h,key,full]
}
async function build(){
    for(const key of files)await page(key)
    const code="window.__turnPages="+JSON.stringify(manifest)+";\n"
    const filename="pages."+hash(code)+".js"
    fs.writeFileSync(path.join(dir,filename),code)
    const index=path.join(root,"index.html")
    fs.writeFileSync(index,fs.readFileSync(index,"utf8").replace("</head>",
        '<script defer src="turn/'+filename+'"></script>\n</head>'))
    console.log("Built",files.length,"progressive battle textures")
}
build().catch(error=>{console.error(error);process.exitCode=1})
