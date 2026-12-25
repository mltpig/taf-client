// Render using the same DOM as the interactive comparison, with the picker hidden.
const {chromium}=require('playwright-core')
const path=require('node:path')
const assert=require('node:assert/strict')
const url=process.env.STUDY_URL||'http://127.0.0.1:18371/'
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try {
  const p=await b.newPage({viewport:{width:1440,height:720}})
  const errors=[]
  p.on('pageerror', e=>errors.push(e.message))
  p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
  await p.goto(url+'?shot#a-home')
  for(const screen of (process.argv.length>2?process.argv.slice(2):['home','battle','reward'])){
   for(const key of ['a','b','c']){
    const id=key+'-'+screen
    await p.evaluate(id=>location.hash=id,id)
    await p.waitForSelector('#stage.'+key+'.'+screen)
    await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(x=>x.decode()))})
    await p.waitForTimeout(120)
    await p.screenshot({path:path.join(__dirname,id+'.jpg'),quality:95})
   }
  }
  await p.goto(url+'#a-home')
  for(const [width,height] of [[667,375],[1440,720],[844,390],[390,844]]){
   await p.setViewportSize({width,height})
   await p.click('button[data-page=home]')
   await p.click('button[data-skin=b]')
   await p.click('.start')
   await p.click('button[data-skin=c]')
   await p.click('button[data-page=reward]')
   await p.click('button[data-skin=a]')
   await p.waitForSelector('.a.reward')
   const box=await p.locator('#stage').boundingBox()
   assert(box.width>0&&box.x>=-1&&box.y>=-1&&box.width+box.x<=width+1&&box.height+box.y<=height+1)
   console.log(width,height,Math.round(box.width),Math.round(box.height))
   await p.locator('.pick').first().click()
   await p.waitForSelector('.a.battle')
  }
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
