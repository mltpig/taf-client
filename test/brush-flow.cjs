const {chromium}=require('playwright-core'), fs=require('fs'), assert=require('node:assert/strict')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18473/'
const out=process.env.BRUSH_OUT||'/tmp/brush-flow'
fs.mkdirSync(out,{recursive:true})
async function main(){
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
const page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true,isMobile:true})
const errors=[]
page.on('pageerror',e=>{if(errors.length<3)console.log(e.stack.slice(0,800));errors.push(e.stack.slice(0,200))})
page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_FAILED')){if(errors.length<3)console.log(m.text().slice(0,340));errors.push(m.text().slice(0,120))}})
page.setDefaultTimeout(10800)
await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
const delay=ms=>page.waitForTimeout(ms)
const shot=async id=>{await delay(250);await page.screenshot({path:out+'/'+id+'.png'})}
const coords=async k=>page.evaluate(k=>window.loc(k),k)
const tap=async k=>{const [x,y]=await coords(k);await page.touchscreen.tap(x,y);await delay(130)}
const cdp=await page.context().newCDPSession(page)
async function drag(from,to) {
    const [a,b]=await coords(from),[x,y]=await coords(to)
    const point=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]})
    await point('touchStart',a,b)
    await point('touchMove',(a+x)/2,(b+y)/2)
    await point('touchMove',x,y)
    await point('touchEnd')
    await delay(180)
}
try{
await page.goto(url)
await page.waitForFunction(()=>window.__require&&window.cc&&cc.find&&cc.find('Canvas/lineBtn')?.activeInHierarchy&&__require('AssetManager').default.getPrefab('awardPanel'))
await page.evaluate(()=>{
    window.mod=k=>__require(k).default
    window.find=(key,n=cc.find('Canvas'))=>{
      if(!n||!n.activeInHierarchy)return
      if(n.name===key)return n
      for(const c of n.children){const r=find(key,c);if(r)return r}
    }
    window.loc=k=>{
      const n=typeof k==='string'?find(k):scene().canvas
      if(!n)throw new Error('Missing '+k)
      const p=n.convertToWorldSpaceAR(typeof k==='string'?cc.v2():cc.v2(...k))
      return [innerWidth*p.x/cc.winSize.width,innerHeight*(1-p.y/cc.winSize.height)]
    }
    window.scene=()=>mod('GameManager').getFM()?.brush
    window.stats=()=>{
       const s=scene()
       return s?{wave:s.wave,time:+s.time.toFixed(2),life:s.life,kills:s.kills,live:s.enemies.length,casts:s.casts,combo:s.combos,paused:s.fm.isPause,ended:s.ended}:null
    }
})
async function openTower(){
    await page.waitForFunction(()=>find('towerMenu'))
    await tap('towerMenu')
    await page.waitForFunction(()=>find('brushBtn'))
}
await tap("lineBtn")
await page.waitForFunction(()=>find('okBtn'))
await delay(360)
await tap('okBtn')
await openTower()
await shot("home")
await tap("brushBtn")
await page.waitForFunction(()=>find('brushStart'))
await shot("book")
await tap("brushStart")
await page.waitForFunction(()=>scene()?.hud)
await shot("ready")
const pair=await page.evaluate(()=>scene().heroes.slice(0,2).map(h=>[h.node.x,h.node.y]))
await drag(pair[0],pair[1])
assert.deepEqual(await page.evaluate(()=>scene().heroes.slice(0,2).map(h=>[h.node.x,h.node.y])),pair.slice().reverse())
await drag(pair[1],pair[0])
console.log(await page.evaluate(()=>scene().heroes.map(h=>[h.pid,h.data.name,h.node.x,h.node.y,scene().power(h)])))
assert(await page.evaluate(()=>!find('brushShade0')&&!find('brushParry')&&!find('brushLine')&&!find('use-wall')))
await tap('brushSkill0')
await shot("range")
assert.deepEqual(await page.evaluate(()=>scene().heroes.slice(0,2).map(h=>[h.node.x,h.node.y])),pair)
const ready=await page.evaluate(()=>stats())
await page.keyboard.press('Space')
assert.deepEqual(await page.evaluate(()=>stats()),ready)
await tap("brushGo")
await page.waitForFunction(()=>scene().time>1||scene().fm.isPause)
assert(await page.evaluate(()=>!find('brushLine')&&!find('brushParry')&&!find('use-wall')))
await tap("brushPause")
await shot("pause")
const paused=await page.evaluate(()=>stats())
assert(paused.paused)
await page.keyboard.press('Space')
await delay(270)
assert.deepEqual(await page.evaluate(()=>stats()),paused)
await tap("brushResume")
await tap("brushSpeed")
await tap("brushSpeed")
// No manual confirmation or auto-pick is needed when the wave clears.
await page.waitForFunction(()=>scene().wave>=2||scene().fm.isPause||scene().ended,null,{timeout:90000})
const next=await page.evaluate(()=>stats())
assert(next.wave>=2&&!next.paused&&!next.ended,JSON.stringify(next))
assert(await page.evaluate(()=>!find('brushModal')&&!scene().arts.learn&&!scene().hud.choose))
await page.waitForFunction(()=>stats().casts>0||scene().fm.isPause||scene().ended)
assert((await page.evaluate(()=>stats())).casts>0)
await shot("fight")
console.log("Continuous opening",await page.evaluate(()=>stats()))
// Check the exact scoring/return paths without forcing the user to play a
// second run. Full runs use the unmodified combat rules in brush-runs.cjs.
await page.evaluate(()=>{
   window.prev=scene()
   scene().harm(6)
})
await page.waitForFunction(()=>find("brushRetry"))
const result=await page.evaluate(()=>find('brushModal').getComponentsInChildren(cc.Label).map(l=>l.string).join(' '))
assert.match(result,/失守/)
assert.doesNotMatch(result,/格挡|精防|收线|拉线|笔力/)
await shot("lost")
await tap('brushRetry')
await page.waitForFunction(()=>scene()?.hud&&scene()!==prev)
assert.equal(await page.evaluate(()=>stats().life),6)
await tap("brushGo")
await tap("brushGo")
assert.equal(await page.evaluate(()=>scene().automatic),false)
await page.evaluate(()=>{
   const s=scene()
   s.rage(s.heroes[0],1000)
   s.wave=18
   s.queue=[]
   s.since=0
   s.boss=s.spawn({id:50003,path:s.paths[1],hp:5000,at:0,tag:'boss'})
})
await tap('brushSkill0')
await tap([-535,35])
await page.waitForFunction(()=>stats().casts>0)
await shot('boss')
await page.waitForFunction(()=>{
   const s=scene()
   if(s.ended)return true
   for(const m of s.enemies.slice())s.hit(s.heroes[0],m,1e6,'shatter')
   return false
})
await page.waitForFunction(()=>find('brushRetry'))
assert.equal(await page.evaluate(()=>__require('BrushTypes').best(1).wins),1)
await shot("won")
await tap("brushLeave")
await openTower()
await tap('brushBtn')
await page.waitForFunction(()=>find('brushStart'))
await shot('saved')
await tap('brushBack')
assert.equal(await page.evaluate(()=>!!find("BrushBook")),false)
assert.deepEqual(errors.slice(0,3),[])
console.log('Offline, home, swap, range, pause, skill, loss, retry, boss, score and return passed')
} catch(e) {await shot('error');console.log(await page.evaluate(()=>[window.cc?.director.getScene()?.name,window.stats?.()]));throw e}
finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
