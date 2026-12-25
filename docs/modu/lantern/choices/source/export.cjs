const {chromium}=require('playwright-core'),fs=require('fs'),path=require('path')
const root=path.resolve(__dirname,'..'),url='file://'+root+'/source/layout.html#'
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
 const page=await browser.newPage({viewport:{width:1440,height:720},deviceScaleFactor:1.25})
 page.on('pageerror',err=>console.error(err.message))
 const names=process.argv.slice(2)
 for(const k of names.length?names:[...'ABC'].flatMap(k=>['home','battle','plan','heroes','map','gift','prefs','pause'].map(s=>k+'-'+s))){
 await page.goto(url+k)
 await page.reload()
 const issues=await page.evaluate(async()=>{
 await document.fonts.ready
 await Promise.all(Array.from(document.images).map(i=>i.decode()))
 const bad=Array.from(document.querySelectorAll('span,label,strong,b')).filter(n=>{const b=n.getBoundingClientRect();return b.left<0||b.right>1440||b.top<0||b.bottom>720})
 return bad.map(n=>n.innerText)
 })
 console.log(k,issues)
 await page.screenshot({path:root+'/'+k+'.jpg',quality:95})
 }
 }finally{await browser.close()}
})()
