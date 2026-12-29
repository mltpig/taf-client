// Drive the real progressive page loader across shared use, delayed uploads,
// network loss, disposal, retry and unsupported renderers.
const assert=require("node:assert/strict")
const fs=require("node:fs"),ts=require("typescript")
const source=fs.readFileSync("assets/scripts/app/module/pve/TurnTexture.ts","utf8")
const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2018}})
const timers=new Map(),images=[]
function schedule(fn,delay){timers.set(fn,delay);return fn}
function fire(delay){
    for(const [fn,at] of timers)if(at===delay){timers.delete(fn);fn()}
}
class Picture{
    set src(url){this.url=url;images.push(this)}
    setAttribute(){}
}
let refs=0
class Texture{
    initWithElement(pic){
        assert(!this.dead)
        this.width=pic.width;this.height=pic.height
        this.history=(this.history||[]).concat(pic.url)
    }
    destroy(){assert(!this.dead);this.dead=true}
}
const cc={game:{renderType:1,RENDER_TYPE_WEBGL:1},Texture2D:Texture,
    resources:{load(path,type,done){done(null,{path,addRef(){refs++},decRef(){refs--}})}}}
const window={__turnPages:{a:[200,300,"a.webp","a.png"],b:[200,300,"b.webp","b.png"]}}
const net={},api={}
new Function("cc","window","navigator","Image","setTimeout","clearTimeout","exports",outputText)(
    cc,window,{connection:net},Picture,schedule,id=>timers.delete(id),api)
const tick=()=>new Promise(done=>setImmediate(done))
async function check(){
    net.saveData=true
    api.prefetchPaths(["a"])
    assert.equal(images.length,0)
    net.saveData=false
    api.prefetchPaths(["a","a"])
    const first=api.turnPage("a"),second=api.turnPage("a")
    assert.equal(images.length,1)
    images.shift().onload()
    const a=await first
    assert.equal(a,await second)
    assert.deepEqual([a.width,a.height,a.packable],[200,300,false])
    assert.deepEqual(a.history,["turn/a.webp"])
    fire(1200)
    const original=images.shift()
    Object.assign(original,{naturalWidth:200,naturalHeight:300})
    original.onload()
    await tick()
    assert.deepEqual(a.history,["turn/a.webp","assets/resources/native/a.png"])
    api.releasePage(a)
    assert(!a.dead)
    api.releasePage(a)
    assert(a.dead)
    const miss=api.turnPage("b")
    images.shift().onerror()
    const fallback=await miss
    assert.equal(fallback.path,"b")
    api.releasePage(fallback)
    const retry=api.turnPage("b")
    images.shift().onload()
    const b=await retry
    fire(1200)
    api.releasePage(b)
    const late=images.shift()
    Object.assign(late,{naturalWidth:200,naturalHeight:300})
    late.onload()
    await tick()
    assert.deepEqual(b.history,["turn/b.webp"])
    api.prefetchPaths(["a"])
    const cached=images.shift()
    assert.equal(cached.url,"assets/resources/native/a.png")
    Object.assign(cached,{naturalWidth:200,naturalHeight:300}).onload()
    await tick()
    assert.deepEqual(api.peekPage("a").history,[cached.url])
    fire(15000)
    assert(!api.peekPage("a"))
    // A warm flag is only a hint. Fall back if an evicted HD page stalls.
    const again=api.turnPage("a")
    const missing=images.shift()
    fire(180)
    await tick()
    images.shift().onload()
    const playable=await again
    assert.deepEqual(playable.history,["turn/a.webp"])
    fire(1200)
    assert.equal(images.length,0,"upgrade should join the pending request")
    missing.onerror()
    await tick()
    api.releasePage(playable)
    const warm=Promise.all([api.cacheSheet("a",true),api.cacheSheet("a",true)])
    assert.equal(images.length,1)
    Object.assign(images.shift(),{naturalWidth:200,naturalHeight:300}).onload()
    await warm
    assert(!api.peekPage("a"),"login should not retain a GPU texture")
    const ready=api.turnPage("a")
    Object.assign(images.shift(),{naturalWidth:200,naturalHeight:300}).onload()
    const hero=await ready
    assert.deepEqual(hero.history,["assets/resources/native/a.png"])
    fire(1200)
    api.releasePage(hero)
    cc.game.renderType=0
    api.releasePage(await api.turnPage("a"))
    assert.equal(images.length,0)
    assert.equal(refs,0)
}
check().then(()=>console.log("Battle pages: shared UVs, upgrade, retry, stale response and Canvas fallback passed"),
    e=>{console.error(e);process.exitCode=1})
