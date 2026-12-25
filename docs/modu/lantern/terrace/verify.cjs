// Real Web Mobile offline game. Tap the board in an isolated browser profile.
// Run with BRUSH_URL and optional BRUSH_OUT. No art or combat overrides.
const {chromium}=require("playwright-core")
const fs=require("fs"),assert=require("node:assert/strict"),path=require("path")
const out=process.env.BRUSH_OUT||"/tmp/terrace-live",url=process.env.BRUSH_URL||"http://127.0.0.1:18368/"
fs.mkdirSync(out,{recursive:true})
async function check(browser,width,height,classic){
 const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
 const errors=[]
 page.on("pageerror",e=>errors.push(e.message.slice(0,300)))
 const name=width+(classic?"-classic":"")
 const shot=key=>page.screenshot({path:path.join(out,name+"-"+key+".png")})
 try{
  page.setDefaultTimeout(13500)
  await page.route("**/*",r=>r.request().url().startsWith(url)?r.continue():r.abort())
  await page.goto(url)
  await page.waitForFunction(()=>window.__require&&window.cc&&cc.director.getScene()?.name==="login"&&
    __require("HeroManager").default.heroData.length===__require("SmithRoster").released?.length&&__require("AssetManager").default.getPrefab("awardPanel"))
  await page.evaluate(classic=>{
    window.mod=k=>__require(k).default
    mod("PlayerManager").initOutLine()
    window.s=()=>mod("GameManager").getFM()?.pveScene
    window.find=(key,n=cc.find("Canvas"))=>{
        if(!n?.activeInHierarchy)return
        if(n.name===key)return n
        for(const child of n.children){const hit=find(key,child);if(hit)return hit}
    }
    const brush={chapter:1,rivers:true,team:[10001,10010,10006,10007],pact:"none"}
    mod("GameUtils").loadScene({name:"pve",type:1,mapId:"100001",waveId:"60101",customData:classic?{}:{brush}})
  },classic)
  await page.waitForFunction(()=>s()?.scroll?.terrace&&s().towers?.length>=4&&find("StoneEdge"))
  const tap=async k=>{
    const pos=await page.evaluate(k=>{
      let n=Array.isArray(k)?s().canvas:typeof k==="number"?s().heros[k].node.getChildByName("headIcon"):find(k)
      if(!n?.activeInHierarchy)throw Error("Inactive "+k)
      const p=n.convertToWorldSpaceAR(Array.isArray(k)?cc.v2(...k):cc.v2())
      return [innerWidth*p.x/cc.winSize.width,innerHeight*(1-p.y/cc.winSize.height)]
    },k)
    await page.touchscreen.tap(...pos)
    await page.waitForTimeout(120)
  }
  if(classic){
    await page.waitForTimeout(440)
    await shot("ready")
    assert.equal(await page.evaluate(()=>s().scroll.grid.children.length),66)
    assert.deepEqual(errors,[])
    console.log("Classic grid",width,"66 cells")
    return
  }
  await page.waitForFunction(()=>s().workshop?.open&&find("brushHire0"))
  const route=await page.evaluate(()=>JSON.stringify(s().routePoints))
  for(const [slot,p] of [[0,[-368,68]],[1,[-293,-7]]]){
    await tap("brushHire"+slot)
    await tap(p)
    assert.equal(await page.evaluate(()=>s().heros.length),slot+1)
    await tap(slot)
    assert.equal(await page.evaluate(()=>s().atelier.slot),slot)
    await tap("brushHeroes")
  }
  await shot("formation")
  const film=process.env.FILM&&width===1440
  if(film)await page.evaluate(()=>{
    // Capture only the rendered WebGL canvas, without a microphone or audio.
    const stream=cc.game.canvas.captureStream(30)
    const take=new MediaRecorder(stream,{mimeType:"video/webm;codecs=vp8",videoBitsPerSecond:16000000})
    const pieces=[]
    take.ondataavailable=e=>pieces.push(e.data)
    window.finishTake=()=>new Promise(ok=>{
      take.onstop=()=>{
        stream.getTracks().forEach(t=>t.stop())
        const file=new FileReader()
        file.onload=()=>ok(file.result.split(',')[1])
        file.readAsDataURL(new Blob(pieces,{type:"video/webm"}))
      }
      take.stop()
    })
    take.start()
  })
  await tap("brushGo")
  await page.waitForFunction(()=>s().started&&s().monsters.length>=5)
  await shot("battle")
  const checks=await page.evaluate(()=>{
    const game=s(),m=game.monsters.find(a=>!a.isDead),v=game.scroll.terrace
    const top=m.node.getChildByName("headIcon")
    const body=game.heros[0].node.getChildByName("headIcon")
    const ids=game.heros.map(h=>game.hud.heroAt(h.node.getPosition().add(h.node.getChildByName("headIcon").getPosition()))===h)
    const live=v.marks.filter(f=>f.shade.active).length
    return {route:JSON.stringify(game.routePoints),ids,live,hero:body.y,enemy:top.y,
      expected:[...game.heros,...game.monsters].filter(a=>!a.isDead&&a.node?.getChildByName("headIcon")?.active).length,
      cells:game.scroll.grid.children.length}
  })
  assert.equal(checks.route,route)
  assert.deepEqual(checks.ids,[true,true])
  assert.equal(checks.cells,66)
  assert.equal(checks.expected,checks.live)
  assert(checks.hero>20&&checks.enemy>3)
  await page.waitForFunction(()=>s().since>3.9)
  await shot("crossing")
  if(film){
    await page.waitForFunction(()=>s().since>8.25||s().fm.isPause)
    fs.writeFileSync(path.join(out,"play.webm"),Buffer.from(await page.evaluate(()=>finishTake()),"base64"))
  }
  assert.deepEqual(errors,[])
  console.log("Touch, route, contact",width,checks.live,"shadows")
 }catch(e){await shot("error");console.error(errors.slice(-3));throw e}
 finally{await page.close()}
}
;(async()=>{
 const browser=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]})
 try{
   await check(browser,1440,756,false)
   await check(browser,667,375,false)
   await check(browser,844,390,true)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
