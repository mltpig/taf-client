// Capture a single staged wave from the local Creator build, in a clean profile.
const {chromium}=require('playwright-core')
const path=require('node:path')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18368/'
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const p=await b.newPage({viewport:{width:1440,height:720},hasTouch:true,isMobile:true,deviceScaleFactor:1})
  p.on('pageerror',err=>console.log(err.message))
  await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
  await p.goto(url)
  await p.waitForFunction(()=>window.__require&&window.cc&&cc.find('Canvas/lineBtn')?.activeInHierarchy&&__require('AssetManager').default.getPrefab('awardPanel'))
  await p.evaluate(()=>{
    window.mod=k=>__require(k).default
    mod("PlayerManager").initOutLine()
    window.stage=()=>mod("GameManager").getFM()?.brush
    const brush={chapter:1,team:[10001,10010,10006,10007],pact:"none",rivers:true}
    mod("GameUtils").loadScene({name:"pve",type:1,mapId:"100001",waveId:"60101",customData:{brush}})
  })
  await p.waitForFunction(()=>stage()?.workshop?.open&&stage()?.scroll?.terrace)
  await p.waitForTimeout(550)
  await p.evaluate(()=>{
    const s=stage(),seats=[[-368,68],[-293,-7],[-143,68],[7,-7]]
    for(const [i,[x,y]] of seats.entries())s.arrange(s.plan.team[i],cc.v2(x,y),1)
    s.workshop.go()
    s.fm.pauseGame()
    s.hud.root.opacity=0
    const cast=[[50001,0,415],[50001,0,320],[50002,0,587],[50002,1,173],[50001,1,95],[50012,2,144],[50011,3,386],[50001,3,290],[50002,3,569]]
    for(const [i,[id,lane,dist]] of cast.entries()){
      const path=s.paths[lane],unit=s.spawn({id,path,at:0,tag:'normal',hp:2000})
      unit.node.setPosition(s.field.plot(path,dist))
      for(let j=0;j<33+i*2;j++){unit.cast.walk(true,1.8);unit.cast.pose(1/25)}
    }
    for(const [i,h] of s.heroes.entries()){h.faceX(i<2?-900:700);for(let j=0;j<34;j++)h.cast.pose(1/25)}
    s.forecast(3.2)
    if(s.forecasts[0])s.forecasts[0].count=4
    s.signals.tick(.016)
    s.hud.refresh()
  })
  await p.waitForTimeout(440)
  await p.screenshot({path:path.join(__dirname,'img/field.png')})
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

