// Smoke test the real map loader, stage layout, printed and blank paper.
const assert=require('node:assert/strict'),{chromium}=require('playwright-core'),fs=require('node:fs')
const images=require('./frames.json'),url=process.env.BRUSH_URL,out=process.env.OUT||__dirname+'/check'
if(!/^http:\/\/127\.0\.0\.1:\d+\/$/.test(url))throw Error('Use a local BRUSH_URL')
fs.mkdirSync(out,{recursive:true})
async function check(browser,chapter,rivers){
 const [width,height]=[[1440,720],[667,375],[844,390]][(chapter-1)%3]
 const p=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(16000)
 await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
 try {
  await p.goto(url)
  await p.waitForFunction(()=>window.__require&&window.cc&&cc.director.getScene()?.name==='login'&&__require('AssetManager').default.getPrefab('awardPanel')&&__require('HeroManager').default.heroData.length)
  await p.evaluate(({chapter,rivers})=>{
   const mod=k=>__require(k).default
   mod('PlayerManager').initOutLine()
   window.live=()=>mod('GameManager').getFM()?.brush
   const {books}=__require('BrushTypes'),b=books[chapter-1]
   const brush={chapter,rivers,team:[10001,10010,10006,10007],pact:'none'}
   mod('GameUtils').loadScene({name:'pve',type:1,mapId:String(b.mapId),waveId:String(b.waveId),customData:{brush}})
  },{chapter,rivers})
  const frame=images['inkStage/passage'+chapter+'.jpg'].uuid[1]
  await p.waitForFunction(frame=>live()?.hud&&live().painting?.getComponent(cc.Sprite)?.spriteFrame?._uuid===frame&&live().scroll.grid?.children.length,frame)
  const result=await p.evaluate(()=>{
   const s=live()
   if(s.rivers){
    s.togglePaper()
    if(s.painting.active||!s.scroll.grid.active)throw Error('grid lost on plain paper')
    s.togglePaper()
    const w=s.workshop
    if(w.recommend())throw Error('recommendation failed')
    w.go()
   }else s.startFight()
   return [s.started,s.scroll.grid.activeInHierarchy,s.painting.activeInHierarchy,s.scroll.grid.childrenCount,new Set(s.mapView.roads.concat(s.mapView.towers)).size]
  })
  assert.deepEqual(result,[true,true,true,result[4],result[4]])
  await p.waitForTimeout(1420)
  const problems=await p.evaluate(()=>{
    const s=live(),{width,height}=cc.winSize
    const issues=[],root=s.hud.root
    const buttons=root.getComponentsInChildren(cc.Button).map(c=>c.node).filter(n=>n.activeInHierarchy)
    // A circular portrait mask has a larger backing sheet. Hit tests use the
    // button's own content rectangle, not the union of its rendered children.
    const rect=n=>{
      const lo=n.convertToWorldSpaceAR(cc.v2(-n.anchorX*n.width,-n.anchorY*n.height))
      const hi=n.convertToWorldSpaceAR(cc.v2((1-n.anchorX)*n.width,(1-n.anchorY)*n.height))
      return cc.rect(lo.x,lo.y,hi.x-lo.x,hi.y-lo.y)
    }
    const board=s.canvas.convertToWorldSpaceAR(cc.v2(-218,24))
    const boundary=cc.rect(board.x-493*s.canvas.scaleX,board.y-253*s.canvas.scaleY,986*s.canvas.scaleX,506*s.canvas.scaleY)
    for(const [i,n] of buttons.entries()){
       const b=rect(n)
       if(b.x<-.1||b.y<-.1||b.xMax>width+.1||b.yMax>height+.1)issues.push(n.name+' off screen')
       if(boundary.intersects(b))issues.push(n.name+' over board')
       for(const c of buttons.slice(0,i))if(b.intersects(rect(c)))issues.push(n.name+' overlaps '+c.name)
    }
    return issues
  })
  assert.deepEqual(problems,[])
  await p.screenshot({path:out+'/river-'+chapter+(rivers?'':'-fixed')+'.jpg',quality:92})
  assert.deepEqual(errors,[])
  console.log(chapter,rivers?'river':'fixed',width+'x'+height,result[3]+' cells')
 }finally{await p.close()}
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{for(let i=1;i<=9;i++)await check(browser,i,true);for(const i of [1,5,9])await check(browser,i,false)}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
