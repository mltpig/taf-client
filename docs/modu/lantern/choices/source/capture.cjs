const fs = require('fs'), pw = require('playwright-core')
// Use an isolated local Web Mobile preview only. The route provides new backdrops from this folder.
const url=process.env.BRUSH_URL
if(!/^http:\/\/127\.0\.0\.1:\d+\/$/.test(url))throw new Error('Expected http://127.0.0.1:PORT/')
;(async()=>{
const browser=await pw.chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try {
 const page=await browser.newPage({viewport:{width:2880,height:1440},hasTouch:true,isMobile:true})
 page.setDefaultTimeout(11500)
 page.on('pageerror',err=>console.log(err.toString()))
 await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
 await page.addInitScript(()=>{
  const ctx=HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext=function(name,params){return ctx.call(this,name,/webgl/.test(name)?{...params,preserveDrawingBuffer:true,alpha:false}:params)}
 })
 await page.route(/\/(flats|swamp|drama)\.png$/,r=>r.fulfill({path:__dirname+'/../art/'+r.request().url().split('/').pop()}))
 await page.goto(url)
 await page.waitForFunction(()=>window.__require&&window.cc&&cc.find('Canvas/lineBtn')?.activeInHierarchy&&__require('AssetManager').default.getPrefab('awardPanel'))
 await page.evaluate(()=>{
  const mod=s=>__require(s).default
  mod('PlayerManager').initOutLine()
  cc.sys.localStorage.setItem("modu.river.paper","plain")
  mod('GameUtils').loadScene({name:'main',type:0})
  window.scene=()=>mod('GameManager').getFM()?.brush
  window.lookup=(key,n=cc.find('Canvas'))=>{
   if(!n?.activeInHierarchy)return
   if(n.name===key)return n
   for(const child of n.children){const v=lookup(key,child);if(v)return v}
  }
 })
 await page.waitForFunction(()=>lookup('全服聊天'))
 const tap=async key=>{
  await page.waitForFunction(k=>!!lookup(k),key)
  const xy=await page.evaluate(k=>{
      const p=lookup(k).convertToWorldSpaceAR(cc.v2())
      return [innerWidth*p.x/cc.winSize.width,innerHeight*(1-p.y/cc.winSize.height)]
  },key)
  await page.touchscreen.tap(...xy)
  await page.waitForTimeout(430)
 }
 await tap('mapBtn');await tap('chapter1');await tap('brushStart');await tap('brushSuggest');await tap('brushGo')
 await page.waitForFunction(()=>lookup('brushLine')&&scene()?.started)
 await page.evaluate(()=>{
   const s=scene()
   if(s.painted)s.togglePaper()
   s.scroll.paper.active=true
   s.hud.root.active=false
 })
 await page.waitForFunction(()=>scene().scroll.grid?.children.length)
 await page.evaluate(async()=>{
   window.plates=await Promise.all(['flats','swamp','drama'].map(k=>new Promise((resolve,reject)=>cc.assetManager.loadRemote(location.origin+'/'+k+'.png',(e,a)=>e?reject(e):resolve(new cc.SpriteFrame(a))))))
 })
 await page.waitForFunction(()=>scene().enemies.length>=5)
 await page.waitForTimeout(403)
 const meta=await page.evaluate(()=>{
   const s=scene()
   cc.director.pause()
   return {wave:s.wave,remaining:s.life,ink:s.pool,silver:s.workshop.silver,heroes:s.plan.team,enemies:s.enemies.length}
 })
 console.log(meta)
 for(const index of [0,1,2]){
   await page.evaluate(i=>{
     const s=scene()
     for(const cell of s.scroll.grid.children){cell.opacity=cell.name==="RoadCell"?[77,99,76][i]:128;if(i===1)cell.color=cc.color(191,219,212)}
     const p=s.scroll.paper, spr=p.getComponent(cc.Sprite)
     spr.spriteFrame=plates[i]
     spr.sizeMode=cc.Sprite.SizeMode.CUSTOM
     p.setContentSize(1440,720)
     const scale=[1.045,1.005,1.03][i]
     s.canvas.setScale(scale)
     s.canvas.setPosition(218*scale+[30,-78,33][i],24-24*scale+[0,0,-24][i])
   },index)
   await page.waitForTimeout(200)
   const d=await page.evaluate(()=>cc.game.canvas.toDataURL())
   const buffer=Buffer.from(d.split(',')[1],'base64')
   await require('sharp')(buffer).webp({quality:97}).toFile(__dirname+'/'+['A','B','C'][index]+'-raw.webp')
 }
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
