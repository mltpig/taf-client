const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const url=process.env.HUD_URL||'http://127.0.0.1:18935/'
const out=process.env.HUD_OUT||'/tmp/modu-hud-check'
fs.mkdirSync(out,{recursive:true})
async function test(browser, width, height, type, mapId, waveId, count){
 const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true})
 const failures=[]
 page.on('pageerror',e=>{failures.push(e.message);console.log('ERR',e.stack)})
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_FAILED'))console.log(m.text().slice(0,180))})
 await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
 const shot=name=>page.screenshot({path:out+'/'+width+'-'+name+'.png'})
 await page.goto(url)
 await page.waitForFunction(()=>window.__require&&__require('HeroManager').default.heroData.length===32)
 await page.evaluate(options=>{
  window.mod=n=>__require(n).default
  mod('PlayerManager').initOutLine()
  mod('GameUtils').loadScene({...options,name:'pve'})
 },{type,mapId,waveId})
 await page.waitForFunction(()=>mod('GameManager').getFM()?.pveScene?.towers?.length>0,null,{timeout:10000})
 await page.waitForTimeout(500)
 await page.evaluate(count=>{
  window.fm=mod('GameManager').getFM()
  window.s=fm.pveScene
  window.h=s.handleScript
  const player=mod('PlayerManager')
  for (let i=0;i<count;i++){
    const t=s.towers[i],id=String(10001+i)
    if(!player.getHeroData(id))player._heroData.push({...player.getHeroData('10001'),id})
    s.createHero(mod('HeroManager').getHeroDataById(id),t.pos,t.index)
  }
  s.startFight()
  window.center=n=>{
   const p=n.convertToWorldSpaceAR(cc.v2(0,0))
   return [p.x/cc.winSize.width*innerWidth,(1-p.y/cc.winSize.height)*innerHeight]
  }
 },count)
 const tap=async name=>{
   const xy=await page.evaluate(v=>center(typeof v==='number'?h.autoNode.children[v].getChildByName('heroIcon'):h.getNode(v)),name)
   await page.touchscreen.tap(...xy)
   await page.waitForTimeout(105)
 }
 await page.waitForTimeout(800)
 await shot('hud')
 console.log(width,await page.evaluate(()=>[cc.winSize.width,cc.winSize.height,h.autoNode.children.map(n=>center(n)),h.autoBar.y,s.heros.length]))
 await tap('pauseBtn')
 assert(await page.evaluate(()=>fm.isPause))
 await tap('speedBtn')
 assert.equal(await page.evaluate(()=>__require('Global').DS(fm.speed)),2)
 await tap('openBtn')
 assert(await page.evaluate(()=>!h.autoBtn.active&&!h.autoNode.active))
 await tap('openBtn')
 await tap('autoBtn')
 assert(await page.evaluate(()=>s.heros.every(n=>n._auto.auto)))
 await tap(count-1)
 assert.deepEqual(await page.evaluate(()=>s.heros.map(n=>n._auto.auto)),Array.from({length:count},(_,i)=>i<count-1))
 await shot('auto')
 await page.evaluate(()=>{h.showCancel(true);h.showSkillDes('施法区域')})
 assert(await page.evaluate(()=>!h.autoBar.active&&h.cancelBg.activeInHierarchy))
 await page.evaluate(()=>h.showCancel(false))
 if(type!==2) {
   await page.evaluate(()=>{fm.seasonOpen=true; h.showSeasonOpen()})
   await shot('elements')
   assert(await page.evaluate(()=>h.autoBar.y===-224&&h.seasonNode.activeInHierarchy))
 }
 await tap('pauseBtn')
 assert(await page.evaluate(()=>!fm.isPause))
 assert.deepEqual(failures,[])
 await page.close()
 console.log(width,'passed')
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 for(const args of [[844,390,1,100001,60101,4],[667,375,7,10006,100601,6],[812,375,2,10001,100101,4]])await test(browser,...args)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
