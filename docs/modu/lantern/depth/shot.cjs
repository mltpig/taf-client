// Isolated Cocos Web Mobile art study. Never touches the save in your preview tab.
const {chromium}=require('playwright-core'),fs=require('fs'),path=require('path')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18368/'
const out=process.env.OUT||__dirname
fs.mkdirSync(out,{recursive:true})
async function main(){
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const p=await b.newPage({viewport:{width:1600,height:840},isMobile:true,hasTouch:true})
  p.on('pageerror',e=>console.warn(e.stack?.slice(0,480)))
  p.on('console',m=>{if(m.text().startsWith('depth/'))console.log(m.text())})
  p.setDefaultTimeout(10500)
  await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
  await p.goto(url)
  await p.waitForFunction(()=>window.__require&&window.cc&&cc.find('Canvas/lineBtn')?.activeInHierarchy&&__require('AssetManager').default.getPrefab('awardPanel'))
  await p.evaluate(()=>{
   window.mod=k=>__require(k).default
   mod('PlayerManager').initOutLine()
   window.stage=()=>mod('GameManager').getFM()?.brush
   const brush={chapter:1,team:[10001,10010,10006,10007],pact:'none',rivers:true}
   mod('GameUtils').loadScene({name:'pve',type:1,mapId:'100001',waveId:'60101',customData:{brush}})
  })
  await p.waitForFunction(()=>stage()?.workshop?.open&&stage().scroll.grid?.children.length)
  await p.waitForTimeout(500)
  if(process.env.PROBE){
   console.log(await p.evaluate(()=>{
    const s=stage(),g=s.scroll.grid,xy=n=>[n.x,n.y],desc=n=>[n.name,n.x,n.y,n.width,n.height,n.zIndex,n.scaleX,n.scaleY]
    const rows=Array.from(new Set(g.children.map(n=>n.y))).sort((a,b)=>b-a)
    const cols=Array.from(new Set(g.children.map(n=>n.x))).sort((a,b)=>a-b)
    return {win:[cc.winSize.width,cc.winSize.height],rows,cols,tile:desc(g.children[0]),grid:rows.map(y=>cols.map(x=>{const t=g.children.find(n=>n.x===x&&n.y===y);return !t?'.':t.name[0]}).join('')),route:s.routePoints.map(l=>l.map(n=>xy(n).join(',')).join(' ')),world:s.canvas.children.map(desc),scroll:g.parent.children.map(desc),boat:xy(s.boat)}
   }))
   return
  }
  await p.addScriptTag({path:path.join(__dirname,'depth.js')})
  await p.evaluate(atlas=>openStudy(atlas),'data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'materials.png')).toString('base64'))
  await p.waitForTimeout(700)
  for(const name of (process.env.CUT||"abc")){
   await p.evaluate(id=>stageView(id),name)
   await p.waitForTimeout(240)
   await p.screenshot({path:path.join(out,name+'.png')})
   const frames=Number(process.env.FRAMES)||0
   if(!frames)continue
   const folder=path.join(out,name)
   fs.mkdirSync(folder,{recursive:true})
   for(let i=0;i<frames;i++){
    const jpg=await p.evaluate(i=>new Promise(resolve=>{
     stepStudy(i/24,1/24)
     cc.director.once(cc.Director.EVENT_AFTER_DRAW,()=>resolve(cc.game.canvas.toDataURL('image/jpeg',.97)))
    }),i)
    fs.writeFileSync(path.join(folder,String(i).padStart(3,"0")+'.jpg'),Buffer.from(jpg.split(',')[1],'base64'))
   }
   console.log('Rendered '+name+': '+frames+' frames')
  }
 }finally{await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
