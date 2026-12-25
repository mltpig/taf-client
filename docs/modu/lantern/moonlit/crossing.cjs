// Isolated Web Mobile smoke test. Simulate a slow client while the battle assets arrive.
const {chromium}=require("playwright-core")
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path")
const url=process.env.BRUSH_URL||"http://127.0.0.1:18372/"
const out=process.env.BRUSH_OUT||"/tmp/modu-crossing"
fs.mkdirSync(out,{recursive:true})
async function test(b,width,height,fixed=false){
 const p=await b.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
 const errors=[],name=width+(fixed?"-fixed":"")
 const shot=k=>p.screenshot({path:path.join(out,name+"-"+k+".jpg"),quality:95})
 p.on("pageerror",e=>errors.push(e.message))
 p.on('console',m=>{if(/missing script|could not find class|script.*is missing/i.test(m.text()))errors.push(m.text().slice(0,120))})
 p.setDefaultTimeout(12500)
 let delay=false
 await p.route('**/*',async r=>{
  if(!r.request().url().startsWith(url))return r.abort()
  // Limit latency to battle assets. No hooks into scene or component lifetimes.
  if(delay&&r.request().url().includes('/assets/resources/'))await new Promise(done=>setTimeout(done,340))
  return r.continue()
 })
 try{
  await p.goto(url)
  await p.waitForFunction(()=>window.__require&&window.cc&&cc.find("Canvas/lineBtn")?.activeInHierarchy&&__require('AssetManager').default.getPrefab('awardPanel'))
  await p.evaluate(()=>{
   const mod=k=>__require(k).default
   mod('PlayerManager').initOutLine()
   mod('GameUtils').loadScene({name:'main',type:0})
   window.lookup=(key,n=cc.find("Canvas"))=>{
    if(!n?.activeInHierarchy)return
    if(n.name===key)return n
    for(const c of n.children){const hit=lookup(key,c);if(hit)return hit}
   }
  })
  async function tap(id){
   await p.waitForFunction(k=>!!lookup(k),id)
   const xy=await p.evaluate(k=>{
    const pt=lookup(k).convertToWorldSpaceAR(cc.v2())
    return [innerWidth*pt.x/cc.winSize.width,innerHeight*(1-pt.y/cc.winSize.height)]
   },id)
   await p.touchscreen.tap(...xy)
  }
  await p.waitForFunction(()=>!!lookup("TheatreMenu"))
  await p.waitForTimeout(240)
  await shot('main')
  await tap(fixed?'brushBtn':'chapterBtn')
  await p.waitForFunction(()=>!!lookup("brushStart"))
  await p.waitForTimeout(250)
  await shot('book')
  // Watch active transitions even on a warm cache.
  await p.evaluate(()=>{window.flow=[];cc.director.on(cc.Director.EVENT_AFTER_SCENE_LAUNCH,()=>flow.push(cc.director.getScene().name))})
  delay=true
  await tap("brushStart")
  await p.waitForFunction(()=>!!lookup("desTxt")&&cc.director.getScene().name==="load")
  await p.waitForTimeout(105)
  await shot('passage')
  const captions=await p.evaluate(()=>cc.find("Canvas").getComponentsInChildren(cc.Label).map(l=>l.string).join(' '))
  console.log(name,captions)
  delay=false
  assert.match(captions,/正在准备战场|正在进入战场/)
  assert.match(captions,/芦灯渡/)
  await p.waitForFunction(()=>!!lookup("brushGo"))
  await p.waitForTimeout(380)
  await shot('formation')
  assert.deepEqual(await p.evaluate(()=>flow),["load","pve"])
  assert.deepEqual(errors,[])
 }finally{await p.close()}
}
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{for(const args of [[1440,720],[667,375],[844,390,true]])await test(b,...args)}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
