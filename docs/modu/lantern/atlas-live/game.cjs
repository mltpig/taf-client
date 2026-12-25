const {chromium}=require("playwright-core")
const fs=require("node:fs"),assert=require("node:assert/strict")
const url=process.env.BRUSH_URL||'http://127.0.0.1:18381/'
const live=process.env.FLOW_ONLINE==="1"
const out=process.env.BRUSH_OUT||__dirname+'/check'
fs.mkdirSync(out,{recursive:true})
async function check(b,width,height){
 const p=await b.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
 const errors=[]
 p.on('pageerror',e=>{console.log(e.message.slice(0,240));errors.push(e.message)})
 p.on('console',m=>{if(m.type()==="error"&&!m.text().includes("ERR_FAILED"))errors.push(m.text().slice(0,160))})
 await p.route('**/*',r=>(r.request().url().startsWith(url)||live&&r.request().url().startsWith('http://127.0.0.1:18080/'))?r.continue():r.abort())
 p.setDefaultTimeout(14000)
 const delay=ms=>p.waitForTimeout(ms)
 const shot=async key=>{await delay(360);await p.screenshot({path:out+'/'+width+'-'+key+'.jpg',quality:95})}
 const wait=k=>p.waitForFunction(k=>find(k)!=null,k)
 const tap=async k=>{await wait(k);const [x,y]=await p.evaluate(k=>pos(k),k);assert(x>0&&x<width&&y>0&&y<height,k);await p.touchscreen.tap(x,y);await delay(190)}
 try{
 await p.goto(url)
 await p.waitForFunction(()=>window.__require&&window.cc&&cc.find&&cc.find('Canvas/lineBtn')?.activeInHierarchy&&__require('AssetManager').default.getPrefab('awardPanel'))
 await p.evaluate(()=>{
   window.find=(key,n=cc.find('Canvas'))=>{
     if(!n?.activeInHierarchy)return
     if(n.name===key)return n
     for(const c of n.children){const e=find(key,c);if(e)return e}
   }
   window.pos=(key,pt=[0,0])=>{
      const node=typeof key==='string'?find(key):key
      const v=node.convertToWorldSpaceAR(cc.v2(...pt))
      return [v.x*innerWidth/cc.winSize.width,(1-v.y/cc.winSize.height)*innerHeight]
   }
   window.scene=()=>__require('GameManager').default.getFM()?.brush
 })
 await wait('loginBtn')
 await shot('start')
 await tap('startGuide');await tap('atlasGuideDone')
 if(live){
   assert.equal(await p.evaluate(()=>find('txtLoad').getComponent(cc.Label).string),'开始游戏')
   await tap('loginBtn')
 }else{
   assert.equal(await p.evaluate(()=>find('txtLoad').getComponent(cc.Label).string),'重试连接')
   await tap('lineBtn');await wait('okBtn');await delay(380);await tap('okBtn')
 }
 await wait('ferryDeploy');await shot('home')
 await tap('moreBtn');await shot('menu');await tap('closeMenu')
 await tap('ferryTeam');await shot('team')
 await tap('atlasSlot2');await tap('atlasHero10002');await tap('atlasTeamDone')
 await tap('atlasHelp');await tap('atlasGuideDone')
 for(const i of [9,8,7,6,5,4,3,2,1]){
    await tap('ferryPin'+i)
    assert.equal(await p.evaluate(i=>find('destination').getComponentsInChildren(cc.Label).some(l=>l.string===__require('BrushTypes').books[i-1].name),i),true)
 }
 if(width===1440){
    await tap('ferryPin3');await tap('ferryDeploy');await wait('BrushAtelier');await delay(440)
    assert.equal(await p.evaluate(()=>scene().plan.chapter),3)
    await tap('brushWorkExit');await tap('brushWorkLeave');await wait('ferryDeploy');await delay(410)
    assert.equal(await p.evaluate(()=>find('ferryPin3').getChildByName('pinTitle').active),true)
    await tap('ferryPin1')
 }
 await tap('ferryDeploy')
 await wait('BrushAtelier')
 await shot('board')
 assert.deepEqual(await p.evaluate(()=>scene().plan.team),[10001,10010,10002,10007])
 if(!process.env.FLOW_HOME){
    await tap('brushWorkHelp');await tap('brushWorkClose')
    await tap('brushWorkTeam')
    if(width===667){
      await tap('atlasSlot3');await tap('atlasHero10017');await tap('atlasTeamDone')
      await p.waitForFunction(()=>scene()?.plan.team[3]===10017&&find('brushWorkTeam'))
      await delay(550)
    }else await tap('atlasTeamBack')
    const cdp=await p.context().newCDPSession(p)
    const drag=async(from,to)=>{
      const [[a,b],[x,y]]=await p.evaluate(([k,t])=>[typeof k==='string'?pos(k):pos('RiverWorld',k),pos('RiverWorld',t)],[from,to])
      const point=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]})
      await point('touchStart',a,b);await point('touchMove',(a+x)/2,(b+y)/2);await point('touchMove',x,y);await point('touchEnd');await delay(135)
      assert(await p.evaluate(t=>{const n=scene().heroes[0]?.node;return !!n&&Math.hypot(n.x-t[0],n.y-t[1])<5},to))
    }
    await drag('brushHire2',[-304,35]);await drag([-304,35],[-420,-88]);await tap('brushUndo')
    await tap('brushHire2');await shot('skills');await tap('brushTrain1')
    assert.equal(await p.evaluate(()=>scene().workshop.silver),20)
    await tap('brushUndo');await tap('brushUndo')
    assert.deepEqual(await p.evaluate(()=>[scene().heroes.length,scene().workshop.silver]),[0,160])
    await tap('brushSuggest');await shot('placed')
    assert.deepEqual(await p.evaluate(()=>[scene().heroes.length,scene().workshop.silver]),[2,40])
    await tap('brushGo')
    await p.waitForFunction(()=>scene()?.wave===1&&scene().started)
    await shot('wave')
    await tap('brushPause');await tap('brushLeave');await wait('ferryDeploy')
 }
 assert.deepEqual(errors,[])
 console.log('PASS',width,height)
 }catch(e){await shot('failure');throw e}finally{await p.close()}
}
;(async()=>{
 const b=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]})
 try{for(const [w,h] of ((live||process.env.FLOW_HOME)?[[1440,720]]:[[1440,720],[667,375],[844,390]]))await check(b,w,h)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
