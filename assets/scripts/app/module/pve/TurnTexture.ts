// Only the web export has a first-pass sheet for every original film page.
// Keep all pose/weapon coordinates in the original pixel grid. In Creator
// 2.4 WebGL, Texture2D reads element.width/height for sprite UVs, while GL
// uploads the intrinsic pixels. Canvas and native builds use Creator assets.
type Sheet=[number,number,string,string]
type Page={path:string,sheet:Sheet,ready:Promise<cc.Texture2D>,texture?:cc.Texture2D,
    users:number,expires?:ReturnType<typeof setTimeout>,queued?:boolean}

function manifest():Record<string,Sheet>{
    if(typeof window!=="undefined"&&cc.game&&cc.game.renderType===cc.game.RENDER_TYPE_WEBGL)
        return (window as any).__turnPages
}

export function canWarm(){
    const net=typeof navigator==="undefined"?null:(navigator as any).connection
    return !net?.saveData&&!/2g/.test(net?.effectiveType||"")
}

const pages=new Map<string,Page>()
const owners=new WeakMap<cc.Texture2D,Page>()
const queue:Page[]=[]
let active=0
let loading=0
let resume:ReturnType<typeof setTimeout>
function deferDetail(){
    clearTimeout(resume)
    resume=setTimeout(()=>{resume=undefined;pump()},1200)
}

function image(url:string,background:boolean){
    return new Promise<HTMLImageElement>((resolve,reject)=>{
        const img=new Image()
        if(background)img.setAttribute("fetchpriority","low")
        const timeout=setTimeout(()=>{img.src="";reject(Error("Image timeout"))},background?45000:30000)
        img.onerror=()=>{clearTimeout(timeout);reject(Error("Image unavailable"))}
        img.onload=()=>{clearTimeout(timeout);resolve(img)}
        img.src=url
    })
}

function upload(page:Page,img:HTMLImageElement){
    const [w,h]=page.sheet
    img.width=w
    img.height=h
    page.texture.initWithElement(img)
    page.texture.packable=false
}

// Never queue the whole HD roster at the network layer. Abandoned pages
// fall out of the queue, and a failed upgrade leaves every clip playable.
function pump(){
    if(loading||resume)return
    while(active<1&&queue.length){
        const page=queue.shift()
        if(!page.users){page.queued=false;continue}
        active++
        image("assets/resources/native/"+page.sheet[3],true).then(img=>{
            if(!page.users||pages.get(page.path)!==page||img.naturalWidth!==page.sheet[0]||
                img.naturalHeight!==page.sheet[1]){page.queued=false;return}
            upload(page,img)
        }).catch(()=>{page.queued=false}).then(()=>{active--;pump()})
    }
}

function discard(page:Page){
    if(page.users||pages.get(page.path)!==page)return
    pages.delete(page.path)
    if(page.texture){
        owners.delete(page.texture)
        page.texture.destroy()
    }
}

function load(path:string,sheet:Sheet){
    const current=pages.get(path)
    if(current)return current
    const page:Page={path,sheet,users:0,ready:undefined}
    pages.set(path,page)
    loading++
    page.ready=image("turn/"+sheet[2],false).then(img=>{
        page.texture=new cc.Texture2D()
        upload(page,img)
        owners.set(page.texture,page)
        page.expires=setTimeout(()=>discard(page),15000)
        return page.texture
    }).catch(()=>{
        discard(page)
        return undefined
    }).then(texture=>{
        loading--
        if(!loading)deferDetail()
        return texture
    })
    return page
}

export function prefetchPaths(paths:string[]){
    const entries=manifest()
    if(entries&&canWarm())for(const path of paths)if(entries[path])load(path,entries[path])
}

export function peekPage(path:string){
    return pages.get(path)?.texture
}

export function prefetchPages(ids:number[],fields:Record<number,{page:string}>,campaign:boolean){
    const entries=manifest()
    if(!entries||!canWarm())return
    deferDetail()
    for(const id of Array.from(new Set(ids))){
        const paths=["inkOriginals/"+id]
        if(fields[id])paths.push("inkOriginals/field/"+fields[id].page)
        const prefix="inkFilms/"+id+"_"
        for(let i=0;entries[prefix+i];i++){
            paths.push(prefix+i)
            if(campaign&&id<0)break // Other attack pages follow their clip metadata.
        }
        for(const path of paths)if(entries[path])load(path,entries[path])
    }
}

function originalPage(path:string){
    return new Promise<cc.Texture2D>((resolve,reject)=>{
        cc.resources.load<cc.Texture2D>(path,cc.Texture2D,(err,page)=>{
            if(err||!page)return reject(err||Error("Missing "+path))
            page.addRef()
            resolve(page)
        })
    })
}

export async function turnPage(path:string){
    const sheet=manifest()?.[path]
    if(!sheet)return originalPage(path)
    const page=load(path,sheet)
    const texture=await page.ready
    if(!texture)return originalPage(path)
    clearTimeout(page.expires)
    page.users++
    if(!page.queued){
        page.queued=true
        // Give the initial animation pages and server report priority.
        queue.push(page)
        deferDetail()
    }
    return texture
}

export function releasePage(texture:cc.Texture2D){
    if(!texture)return
    const page=owners.get(texture)
    if(!page){texture.decRef();return}
    page.users--
    if(!page.users)discard(page)
}
