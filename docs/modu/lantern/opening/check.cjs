const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const url=process.env.BRUSH_URL||"http://127.0.0.1:18375/"
const out=process.env.BRUSH_OUT||"/tmp/modu-start"
fs.mkdirSync(out,{recursive:true})
async function check(browser,width,height,online=false){
 const p=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
 const errors=[]
 const shot=async tag=>{await p.waitForTimeout(280);await p.screenshot({path:out+'/'+width+'-'+tag+'.jpg',quality:94})}
 p.on("pageerror",e=>errors.push(e.message))
 p.setDefaultTimeout(13500)
 try{
  await p.route("**/*",r=>{
   const u=r.request().url()
   if(u.startsWith(url))return r.continue()
   if(online&&/^http:\/\/127\.0\.0\.1:18080\/api\/v1\/(login|getServerTime)$/.test(u)){
    const time=Date.now(),data=u.endsWith('/login')?{time,uid:'local',guestKey:'test',token:'test',expiresAt:time+3600000}:{time,verNum:0}
    return r.fulfill({json:{status:0,data},headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'POST, OPTIONS'}})
   }
   return r.abort()
  })
  await p.goto(url)
  await p.waitForFunction(()=>window.cc&&cc.find&&cc.find("Canvas/loginBtn")?.activeInHierarchy&&cc.find("Canvas/lineBtn")?.activeInHierarchy)
  await p.evaluate(()=>{
   window.find=(k,n=cc.find('Canvas'))=>{
    if(!n?.activeInHierarchy)return
    if(n.name===k)return n
    for(const c of n.children){const f=find(k,c);if(f)return f}
   }
  })
  const tap=async k=>{
   await p.waitForFunction(k=>!!find(k),k)
   const pt=await p.evaluate(k=>{
    const t=find(k).convertToWorldSpaceAR(cc.v2())
    return [innerWidth*t.x/cc.winSize.width,innerHeight*(1-t.y/cc.winSize.height)]
   },k)
   assert(pt[0]>0&&pt[0]<width&&pt[1]>0&&pt[1]<height,k)
   await p.touchscreen.tap(...pt)
   await p.waitForTimeout(330)
  }
  await shot('opening')
  const title=await p.evaluate(()=>find('txtLoad').getComponent(cc.Label).string)
  assert.equal(title,online?"进入游戏":"点击重试")
  if(!online){
    await tap("loginBtn")
    await p.waitForFunction(()=>find('txtLoad').getComponent(cc.Label).string==="点击重试")
  }
  await tap(online?'loginBtn':'lineBtn')
  if(!online){await shot("offline");await tap("okBtn")}
  await p.waitForFunction(()=>!!find('TheatreMenu'))
  if(!online){
   if(width===667){
    const hide=async()=>{await p.touchscreen.tap(12,21);await p.waitForTimeout(490)}
    for(const [key,modal] of [['ruleBtn','tipsLayer'],['adBtn','adLayer'],['exchangeBtn','exchangeLayer'],['setBtn','playLayer']]){
     await tap('moreBtn')
     await tap(key)
     await p.waitForFunction(k=>!!find(k),modal)
     await shot(modal)
     if(key==='exchangeBtn'){
      await tap("num2Btn")
      assert.match(await p.evaluate(()=>find('tipsTxt').getComponent(cc.Label).string),/加 10 个残影/)
      await shot('exchange-count')
     }
     if(key==='setBtn'){
      await tap('nameBtn')
      await shot('rename')
      await tap('cancelBtn')
     }
     if(key==='adBtn')await tap('backBtn')
     else await hide()
    }
    await tap('bookBtn')
    await shot('heroes')
    for(const k of ['runeBtn','rune2Btn','monsterBtn'])await tap(k)
    await shot('enemy')
    await tap('backBtn')
    await tap('mapBtn');await tap('brushClassic');await tap('normal2Btn')
    await shot('classic')
    await tap('mapBtn')
    await shot('classic-detail')
    await hide()
    await tap('backBtn')
   }
   await tap("worldBtn")
   await shot("trials")
   await tap("trial10004")
   await shot("ready")
   await tap("brushEvolution");await shot("evolve");await tap("inkBack")
   await tap("brushTeam");await shot("roster");await tap("brushDone")
   await tap("brushPacts");await shot("pacts");await tap("brushDone")
   await tap("brushStart")
   await tap("brushWorkHelp");await shot("tips");await tap("brushWorkClose")
   await tap("brushSuggest");await tap("brushGo");await tap("brushInfo")
   await shot("report")
   assert.equal(await p.evaluate(()=>!!find('brushPaper')),false)
   await tap('brushHelp');await shot('how')
   await tap('brushSkills');await shot('empty')
   await tap('brushResume')
   assert(await p.evaluate(()=>!__require('GameManager').default.getFM().isPause))
  }
  console.log(width,height,title,errors)
  assert.deepEqual(errors,[])
 }catch(e){await shot('error');throw e}
 finally{await p.close()}
}
;(async()=>{
 const b=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]})
 try{for(const args of [[1440,720,true],[667,375],[1152,686]])await check(b,...args)}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
