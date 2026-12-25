const {chromium,observe,verifyTurns}=require('./jade-roster.cjs'), fs=require('fs'), assert=require('node:assert/strict')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18480/'
const out=process.env.BRUSH_OUT||'/tmp/brush-flow'
fs.mkdirSync(out,{recursive:true})
async function main(){
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
const errors=[]
page.on('pageerror',e=>{if(errors.length<3)console.log(e.stack.slice(0,800));errors.push(e.stack.slice(0,200))})
page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_FAILED')){if(errors.length<3)console.log(m.text().slice(0,340));errors.push(m.text().slice(0,120))}})
page.setDefaultTimeout(55000)
await page.route('**/*',r=>/^https?:\/\/127\.0\.0\.1:\d+\//.test(r.request().url())?r.continue():r.abort())
const delay=ms=>page.waitForTimeout(ms)
const shot=async id=>{await delay(250);await page.screenshot({path:out+'/'+id+'.png'})}
const coords=async k=>page.evaluate(k=>window.loc(k),k)
const tap=async k=>{const [x,y]=await coords(k);await page.touchscreen.tap(x,y);await delay(130)}
const calls=[]
page.on('response',r=>{if(r.url().includes('/jade/')&&r.request().method()==='POST'){
    const name=r.url().split('/').pop()
    calls.push([name,r.status()])
    console.log(name,r.status())
}})
try{
await page.addInitScript(()=>{localStorage.setItem('modu.ink.1','{"ink":9,"heroes":{"10010":3}}');localStorage.setItem('modu.brush.1.3','{"ticket":true,"wave":18,"wins":1,"kills":20}')})
await page.goto(url)
await page.waitForFunction(()=>window.__require&&window.cc&&cc.find&&cc.find('Canvas/lineBtn')?.activeInHierarchy&&__require('AssetManager').default.getPrefab('awardPanel'))
await page.evaluate(()=>{
    window.mod=k=>__require(k).default
    window.find=(key,n=cc.find('Canvas'))=>{
      if(!n||!n.activeInHierarchy)return
      if(n.name===key)return n
      for(const c of n.children){const r=find(key,c);if(r)return r}
    }
    window.loc=k=>{
      const n=typeof k==='string'?find(k):scene().canvas
      if(!n)throw new Error('Missing '+k)
      const p=n.convertToWorldSpaceAR(typeof k==='string'?cc.v2():cc.v2(...k))
      return [innerWidth*p.x/cc.winSize.width,innerHeight*(1-p.y/cc.winSize.height)]
    }
    window.scene=()=>mod('GameManager').getFM()?.brush
    window.stats=()=>{
       const s=scene()
       return s?{wave:s.wave,time:+s.time.toFixed(2),life:s.life,kills:s.kills,live:s.enemies.length,casts:s.casts,combo:s.combos,paused:s.fm.isPause,ended:s.ended}:null
    }
})
await page.waitForFunction(()=>find('loginBtn')&&__require("InkEvolution").onlineJade())
await tap('loginBtn')
await page.waitForFunction(()=>find('huntMenu'))
const summary=()=>page.evaluate(()=>{
    const ink=__require('InkEvolution'),d=ink.ledger()
    return [d.bag.length,d.dust,d.bag.filter(x=>x.owner).length,ink.bonuses(10001).stats.attack]
})
const first=await summary()
assert.deepEqual(first,[3,0,0,0])
assert.deepEqual(await page.evaluate(()=>[localStorage.getItem('modu.ink.1'),JSON.parse(localStorage.getItem('modu.brush.1.3')).ticket,localStorage.getItem('modu.jade.1')]),[null,true,null])
await tap("inkMenuBtn")
await tap("jadeAuto")
await page.waitForFunction(()=>!find('sync'))
const equipped=await summary()
assert.equal(equipped[2],3)
assert(equipped[3]>=.14)
await shot("online-jade")
await tap("inkBack")
await tap("huntMenu")
await shot("online-hunt")
await tap("huntFormation")
await page.waitForFunction(()=>find('formationEnemy4')?.getChildByName('lord')?.getComponent(cc.Sprite)?.spriteFrame?.textureLoaded())
assert.deepEqual(await page.evaluate(()=>Array.from({length:9},(_,i)=>i).filter(i=>find('formationEnemy'+i))),[4])
assert(await page.evaluate(()=>find('foeSkill')?.getComponentsInChildren(cc.Label).some(l=>l.string==='干戚裂岳')))
await shot("formation")
const drag=async(from,to)=>{
    const [x,y]=await coords("formationCell"+from),[tx,ty]=await coords("formationCell"+to)
    await page.mouse.move(x,y)
    await page.mouse.down()
    await page.mouse.move(tx,ty,{steps:12})
    await page.mouse.up()
    await delay(150)
}
await drag(2,0)
await tap("formationCell0")
await tap("formationChange")
await shot("roster")
await tap("formationHero10025")
await tap("formationSave")
const layout=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("modu.hunt.formation.1")))
assert.deepEqual(await layout(),{team:[10025,10010,10006,10007],cells:[0,3,6,5]})
await tap('huntFormation')
await tap('formationCell0')
await tap('formationChange')
await tap('formationHero10001')
await tap('formationReset')
await tap('formationSave')
assert.deepEqual((await layout()).cells,[2,3,6,5])
await page.evaluate(()=>{window.rosterUI={scene:window.scene}})
await page.evaluate(observe,false)
const start=Date.now()
await tap("huntStart")
await page.waitForFunction(()=>scene()?.playback)
console.log("loaded",Date.now()-start)
const plan=await page.evaluate(()=>scene().plan.hunt)
assert.equal(plan.units.length,5)
assert.deepEqual(plan.units.filter(u=>u.id<0).map(u=>u.skin),["lord"])
assert(plan.events.some(t=>t.hero<0)&&plan.events.some(t=>t.hero>0))
assert.equal(plan.mode,"turn")
assert.deepEqual(plan.team,(await layout()).team)
assert.deepEqual(plan.cells,[2,3,6,5])
// An in-flight strike keeps its stance. The next performer takes the new
// direction, with the original server action and contact stream intact.
assert.equal(await page.evaluate(()=>scene().playback.compact),false)
await page.waitForFunction(()=>!scene().playback.planted)
await tap("huntMode")
await page.waitForFunction(()=>scene().playback.planted)
assert.equal(await page.evaluate(()=>localStorage.getItem("modu.hunt.theatre.1")),"short")
await tap("huntMode")
assert.equal(await page.evaluate(()=>scene().playback.compact),false)
await page.waitForFunction(()=>!scene().playback.planted)
assert.equal(await page.evaluate(()=>localStorage.getItem("modu.hunt.theatre.1")),"full")
await shot("approach")
await page.waitForFunction(()=>Object.values(scene().playback.fighters).filter(f=>f.action).length===1)
await shot("online-arena")
await page.waitForFunction(()=>scene().playback.cutIn>=.25&&scene().playback.cutIn<=.55)
await tap("brushPause")
const clock=()=>page.evaluate(()=>{
    const s=scene(),p=s.playback
    return [s.fm.isPause,s.time,p.round,p.hits,p.cutIn,p.blackout,Object.values(p.fighters).map(f=>[f.paper.clip,f.paper.index])]
})
const paused=await clock()
assert(paused[0]&&paused[4]>=0&&paused[5]>=.98)
await shot("online-pause")
assert.deepEqual(await clock(),paused)
await tap("brushResume")
await page.waitForFunction(hits=>scene().playback.hits>hits,paused[3])
await shot("online-hit")
await page.waitForFunction(()=>rosterUI.failure||rosterUI.done&&(find("huntAgain")||find("huntSave")))
console.log('elapsed',Date.now()-start)
const {failure,stats}=await page.evaluate(()=>({failure:rosterUI.failure,stats:rosterUI.stats}))
assert.ifError(failure&&new Error(failure))
const statuses=verifyTurns(plan,stats)
const data=await page.evaluate(()=>{
    const s=scene(),p=s.playback,b=s.plan.hunt
    const foes=Object.values(p.fighters).filter(f=>!f.hero)
    return {count:p.hits,expected:b.events.reduce((n,t)=>n+t.hits.length,0),damage:p.damage,
      hp:foes.reduce((n,f)=>n+f.hp,0),initial:foes.reduce((n,f)=>n+f.unit.hp,0),
      round:p.round,
      statuses:b.units.map(u=>[u.id,p.fighters[u.id].hp,p.fighters[u.id].rage]),
      boss:p.hp,kills:p.kills,time:s.time,want:b.durationMs,win:b.win,saved:s.voyage.saved,earned:s.voyage.loot.length}
})
console.log('replay',data)
assert.equal(data.count,data.expected)
assert.equal(data.damage,data.initial-data.hp)
assert.equal(data.time,data.want/1000)
assert(data.saved&&data.win)
assert.equal(data.round,stats.round)
assert.deepEqual(data.statuses,statuses)
assert.equal(data.boss,0)
assert.equal(data.kills,1)
await shot("online-finish")
const after=await summary()
assert.equal(after[0],first[0]+1)
assert.equal(after[1],3)
await page.evaluate(async()=>{window.previous=scene();window.battleID=scene().plan.hunt.id;await __require('JadeService').finishHunt(scene().plan.hunt)})
assert.deepEqual(await summary(),after)
await tap('brushEvolution')
await tap("jadeUp")
await page.waitForFunction(()=>!find('sync'))
assert.equal((await summary())[1],2)
await tap('inkBack')
await tap('huntReform')
await tap('formationCell2')
await tap('formationCell0')
await tap('formationSave')
await tap('huntAgain')
await page.waitForFunction(()=>scene()?.playback&&scene()!==previous)
assert(await page.evaluate(()=>scene().plan.hunt.id!==battleID))
assert.deepEqual(await page.evaluate(()=>scene().plan.hunt.cells),[0,3,6,5])
await tap("brushPause")
const second=await page.evaluate(()=>scene().plan.hunt)
assert.equal(second.mode,"turn")
await tap("huntExit")
await page.waitForFunction(()=>find('huntMenu'))
await tap('huntMenu')
await tap('huntFormation')
assert(await page.evaluate(()=>!!find("formationReturn")&&!find("formationGo")))
await tap('formationBack')
await tap('huntStart')
await page.waitForFunction(()=>scene()?.playback)
assert.equal(calls.filter(r=>r[0]==="start").length,2)
assert.deepEqual(await page.evaluate(()=>scene().plan.hunt),second)
console.log('resume ok')
assert.deepEqual(errors,[]);console.log("Passed")
}finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
