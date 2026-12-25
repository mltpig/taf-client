const {chromium}=require('playwright-core'), assert=require('node:assert/strict')
const url='http://127.0.0.1:'+(process.env.FLOW_PORT||18379)+'/'
const shot=(p,k)=>p.screenshot({path:__dirname+'/shots/'+k+'.jpg',quality:94})
async function settled(p,board=false){
 if(board)await p.locator('.unit').first().waitFor({timeout:31000})
 await p.evaluate(async()=>{await Promise.all([...document.images].map(i=>i.decode()));await document.fonts.ready})
 await p.waitForTimeout(board?410:105)
}
async function run(){
 const b=await chromium.launch({channel:"chrome",args:['--enable-unsafe-swiftshader']})
 const errors=[]
 try{
 const p=await b.newPage({viewport:{width:1440,height:720}})
 p.on('pageerror',e=>{console.error(e.message.slice(0,200));errors.push(e.message)})
 p.on('response',r=>{if(r.status()>=400) console.error(r.status(),r.url().slice(-80))})
 await p.goto(url+'?shot#a-start')
 for(const k of ['a','b','c']){
   await p.evaluate(k=>setView(k,'start'),k)
   await settled(p)
   await shot(p,k+'-start')
   await p.locator('.primary').click()
   await settled(p,k==='c')
   await shot(p,k+'-home')
   await p.locator('.primary').click()
   await settled(p,true)
   await shot(p,k+'-plan')
   if(k==='b'){await p.locator('.primary').click();await settled(p,true)}
   console.log(k,await p.evaluate(()=>[scene.workshop.silver,scene.heroes.map(h=>h.pid)]))
   await p.locator('[data-act=go]').click()
   await p.waitForFunction(()=>mode==='playing'&&scene?.wave>=1)
   await p.waitForTimeout(720)
   await shot(p,k+'-wave')
   console.log(k,'wave',await p.evaluate(()=>scene.wave))
 }
 if(process.argv.includes('--overview')){
   await p.setViewportSize({width:2064,height:1050})
   await p.evaluate(()=>setView('overview'))
   await settled(p)
   await shot(p,'overview')
 }
 assert.equal(errors.length,0)
 }finally{await b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
