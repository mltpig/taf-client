const {chromium}=require("playwright-core")
const assert=require("node:assert/strict")
const url='http://127.0.0.1:'+(process.env.FLOW_PORT||18379)+'/'
async function run(){
 const b=await chromium.launch({channel:"chrome",args:['--enable-unsafe-swiftshader']})
 try{
 const p=await b.newPage({viewport:{width:667,height:375},hasTouch:true})
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+" "+r.url())})
 const tap=selector=>p.locator(selector).first().tap({timeout:6000})
 const capture=async key=>{if(process.env.FLOW_CAPTURE){await p.waitForTimeout(250);await p.screenshot({path:process.env.FLOW_CAPTURE+'/'+key+'.jpg',quality:94})}}
 const ready=async()=>{await p.locator('.unit').first().waitFor({timeout:33000});await p.waitForTimeout(400)}
 const firstWave=async()=>{
   await tap('[data-act=go]')
   await p.waitForFunction(()=>mode==='playing'&&scene.wave===1)
   assert.deepEqual(await p.evaluate(()=>scene.heroes.map(h=>Number(h.pid))),[10001,10010])
   await tap('#end')
 }
 async function bounds(){
   const hidden=await p.evaluate(()=>[...document.querySelectorAll('#ui button,header button,.dialog button,.shotBtn')].filter(el=>{
   const r=el.getBoundingClientRect()
   return r.width>0&&(r.x<-.5||r.y<-.5||r.bottom>innerHeight+.5||r.right>innerWidth+.5)
   }).map(el=>el.textContent.trim()))
   assert.deepEqual(hidden,[],'offscreen controls '+hidden.join(','))
 }
 await p.goto(url+'#overview');await bounds();await capture('small-grid')
 await tap('[data-skin=a][data-page=start]');await tap('[data-act=begin]')
 await bounds();await capture('small-home')
 await tap('.crew');await bounds();await capture('small-team')
 await tap('[data-act=slot][data-id="2"]');await tap('[data-act=swap][data-id="10002"]');await tap('[data-act=confirmTeam]')
 assert.equal(await p.evaluate(()=>team[2]),10002)
 await tap('[data-act=choose]');await tap('[data-act=try]');await bounds();await capture('small-trials')
 await tap('[data-act=pick][data-id="3"]');assert.equal(await p.locator('h1').textContent(),'纸人还乡')
 await tap('[data-act=trials]');await tap('[data-act=pick][data-id="1"]')
 await tap('.support');await capture('small-help');await tap('.plainDone');await tap('.primary');await ready();await bounds();await capture('small-ready')
 await tap('.unit');await capture('small-train');await tap('.close')
 await firstWave()
 console.log('667x375 A team, trials, help, training, first wave, return')
 await tap('[data-theme=b]');await bounds()
 for(const i of [9,8,7,6,5,4,3,2,1]){
   await tap('.marker[data-id="'+i+'"]')
   assert.equal(i,await p.evaluate(()=>chapter))
 }
 await tap('.trialLink');await tap('[data-act=pick][data-id="3"]')
 assert.equal(await p.locator('.marker.current .pinText').textContent(),'纸人还乡')
 await tap('.marker[data-id="5"]');assert.equal(await p.locator('h1').textContent(),'鳄神潭')
 await tap('.trialLink');await tap('[data-act=pick][data-id="1"]')
 await tap('.primary');await ready()
 const target=await p.evaluate(()=>{const bounds=stage.getBoundingClientRect(),point=project({x:-311,y:19});return {x:bounds.x+point.x*bounds.width/1440,y:bounds.y+point.y*bounds.height/720}})
 const unit=p.locator('.unit').first()
 const from=await unit.boundingBox()
 await p.mouse.move(from.x+from.width/2,from.y+from.height/2);await p.mouse.down();await p.mouse.move(target.x,target.y,{steps:8});await p.mouse.up()
 assert.equal(await p.evaluate(()=>scene.heroes.length),1)
 await tap('.undo');assert.equal(await p.evaluate(()=>scene.heroes.length),0)
 await unit.tap();await p.touchscreen.tap(target.x,target.y)
 assert.equal(await p.evaluate(()=>scene.heroes.length),1)
 await tap('.undo');await tap('[data-act=auto]');await firstWave()
 console.log('667x375 B map, trials, drag, undo, tap placement, first wave, return')
 await tap('[data-theme=c]');await ready();await bounds();await capture('small-c')
 await tap('[data-act=auto]');await firstWave()
 console.log('667x375 C board, first wave, return')
 await tap('.nine')
 for(const [width,height] of [[844,390],[1366,768],[1792,828]]){
   await p.setViewportSize({width,height});await bounds()
   await tap('[data-skin=b][data-page=home]');await bounds()
   await tap('.nine')
   console.log(width,height,'overview and map controls visible')
 }
 assert.deepEqual(errors,[])
 }finally{await b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
