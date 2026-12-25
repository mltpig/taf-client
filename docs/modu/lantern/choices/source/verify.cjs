const {chromium} = require('playwright-core')
const assert = require('node:assert/strict')
const path = require('node:path')
const {pathToFileURL} = require('node:url')
const root=path.resolve(__dirname,'..')
const url=pathToFileURL(root+'/index.html').href
const go=(page,id,key)=>page.locator('#'+id+' button[data-key="'+key+'"]').click()
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const errors=[]
  const page=await browser.newPage()
  page.on('pageerror',e=>errors.push(e.message))
  for(const [width,height] of [[1440,900],[667,375],[390,844]]){
   await page.setViewportSize({width,height})
   await page.goto(url)
   const check=async n=>{
    await page.evaluate(()=>Promise.all([...document.querySelectorAll('main img')].map(image=>image.decode())))
    const result=await page.evaluate(()=>[document.documentElement.scrollWidth<=innerWidth,
     ...[...document.querySelectorAll('main img')].map(img=>img.naturalWidth===1800 && img.naturalHeight===900 && img.getBoundingClientRect().right<=innerWidth)])
    assert.deepEqual(result,Array(n+1).fill(true))
   }
   await check(6)
   for(const scene of ['map','plan','heroes','gift','pause','prefs','battle','home']){
    await go(page,'screens',scene)
    await check(3)
   }
   await go(page,'styles','C')
   await check(1)
   await page.locator('.shot').click()
   await page.keyboard.press('b')
   await page.keyboard.press('ArrowRight')
   assert.match(await page.locator('#zoom').getAttribute('src'),/B-battle.jpg$/)
   await page.locator('#zoom').evaluate(img=>img.decode())
   if(process.env.PREVIEW_DIR)await page.screenshot({path:process.env.PREVIEW_DIR+'/zoom-'+width+'.png'})
   await page.keyboard.press('Escape')
   await page.keyboard.press('a')
   await check(1)
   await go(page,'screens','pair')
   await go(page,'styles','all')
   await check(6)
   if(process.env.PREVIEW_DIR)await page.screenshot({path:process.env.PREVIEW_DIR+'/page-'+width+'.png'})
   console.log(width+'x'+height,'OK')
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
