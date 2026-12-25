const {chromium}=require('playwright-core'),fs=require('fs'),assert=require('node:assert/strict')
const url=process.env.BRUSH_URL
if(!/^http:\/\/127\.0\.0\.1:\d+\/$/.test(url))throw Error('Use an independent local BRUSH_URL')
const out=process.env.OUT||__dirname+'/check'
fs.mkdirSync(out,{recursive:true})
async function check(browser,width,height,kind='battle'){
 const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true})
 const errors=[]
 page.on('pageerror',e=>{console.warn(e.message);errors.push(e.message)})
 page.setDefaultTimeout(7500)
 await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
 const shot=async name=>{
  await page.waitForTimeout(270)
  await page.screenshot({path:out+'/'+width+'-'+name+'.jpg',quality:92})
 }
 try{
 await page.goto(url)
 await page.waitForFunction(()=>window.__require&&window.cc&&cc.find('Canvas/lineBtn')?.activeInHierarchy&&__require('AssetManager').default.getPrefab('awardPanel'))
 await page.evaluate(()=>{
   const mod=s=>__require(s).default
   mod('PlayerManager').initOutLine()
   mod('GameUtils').loadScene({name:'main',type:0})
   window.stage=()=>mod('GameManager').getFM()?.brush
   window.look=(key,n=cc.find('Canvas'))=>{
    if(!n?.activeInHierarchy)return
    if(n.name===key)return n
    for(const c of n.children){const f=look(key,c);if(f)return f}
   }
 })
 const tap=async key=>{
   await page.waitForFunction(k=>!!look(k),key)
   const [x,y]=await page.evaluate(k=>{
     const p=look(k).convertToWorldSpaceAR(cc.v2())
     return [p.x/cc.winSize.width*innerWidth,(1-p.y/cc.winSize.height)*innerHeight]
   },key)
   assert(x>0&&y>0&&x<width&&y<height,'clipped '+key)
   await page.touchscreen.tap(x,y)
   await page.waitForTimeout(355)
 }
 await page.waitForFunction(()=>look('全服聊天'))
 if(kind==='more'){await tap('moreBtn');await shot('more');await tap('setBtn');await shot('settings');return}
 if(kind==='chat'){await tap('全服聊天');await shot('chat');return}
 if(kind==='heroes'){await tap('bookBtn');await shot('heroes');return}
 if(kind==='fixed'){await tap('brushBtn');await shot('fixedPlan')}
 else{
   await shot('home')
   await tap('mapBtn')
   await shot('map')
   await tap('chapter1')
   await shot('plan')
 }
 await tap('brushStart')
 if(kind!=='fixed'){
   await page.waitForFunction(()=>look('brushSuggest'))
   await shot('setup')
   await tap('brushSuggest')
 }else await page.waitForFunction(()=>look('brushGo'))
 await tap('brushGo')
 await page.waitForFunction(()=>stage()?.started)
 if(kind==='battle'){
   await page.waitForFunction(()=>stage()?.enemies.length>=5)
   await page.waitForTimeout(80)
 }else await page.waitForTimeout(2400)
 await shot(kind)
 await tap('brushPause')
 await page.waitForFunction(()=>look('brushResume'))
 await shot(kind+'Pause')
 await tap('brushResume')
 assert(await page.evaluate(()=>!stage().fm.isPause))
 if(kind!=='fixed'){
   await tap('brushShift')
   assert(await page.evaluate(()=>stage().fm.isPause))
   await tap('brushShift')
 }
 }catch(e){await shot('failed-'+kind);throw e}
 finally{console.log(width,height,kind,'JS errors',errors.length);await page.close()}
 assert.deepEqual(errors,[])
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const list=process.argv[2]?process.argv.slice(2):['1440:720','667:375','844:390','1280:720:fixed','1280:720:chat','1280:720:more','1280:720:heroes']
 for(const item of list){
   const [w,h,k]=item.split(':')
   await check(browser,+w,+h,k)
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

