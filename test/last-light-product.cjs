const {chromium}=require('playwright-core'), fs=require('fs'), assert=require('node:assert/strict')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18473/'
const out=process.env.BRUSH_OUT||'/tmp/brush-flow'
fs.mkdirSync(out,{recursive:true})
async function main(){
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
const page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true,isMobile:true})
const errors=[]
page.on('pageerror',e=>{if(errors.length<3)console.log(e.stack.slice(0,800));errors.push(e.stack.slice(0,200))})
page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_FAILED')){if(errors.length<3)console.log(m.text().slice(0,340));errors.push(m.text().slice(0,120))}})
page.setDefaultTimeout(16000)
await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
const delay=ms=>page.waitForTimeout(ms)
const shot=async id=>{await delay(250);await page.screenshot({path:out+'/'+id+'.png'})}
const coords=async k=>page.evaluate(k=>window.loc(k),k)
const tap=async k=>{const [x,y]=await coords(k);await page.touchscreen.tap(x,y);await delay(130)}
try{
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
      const n=typeof k==='string'?find(k):cc.find('Canvas')
      if(!n)throw new Error('Missing '+k)
      const p=n.convertToWorldSpaceAR(typeof k==='string'?cc.v2():cc.v2(...k))
      return [innerWidth*p.x/cc.winSize.width,innerHeight*(1-p.y/cc.winSize.height)]
    }
    window.scene=()=>mod('GameManager').getFM()?.brush
    window.B=__require('BrushTypes')
})
const wait=k=>page.waitForFunction(k=>!!find(k),k)
const ready=(id,trial=0)=>page.waitForFunction(({id,trial})=>!!find('brushGo')&&
    scene()?.plan.chapter===id&&(scene().plan.trial||0)===trial,{id,trial})
async function start(id,trial){
    await tap('brushStart')
    await ready(id,trial)
    await delay(400)
    await tap('brushSuggest')
    await tap('brushGo')
    await page.waitForFunction(()=>scene()?.started)
}
async function leave(){
    await tap('brushPause')
    await wait('brushLeave')
    await tap('brushLeave')
    await wait('chapterBtn')
    await delay(400)
}
// Here the outcome is forced only to test progression. brush-runs.cjs
// separately simulates full runs with the actual actors and collisions.
async function complete(){
    await page.evaluate(()=>{scene().wave=18;scene().finish(true)})
    await wait('brushNext')
    await delay(250)
}
await tap("lineBtn")
await wait("okBtn")
await delay(360)
await tap('okBtn')
await wait('chapterBtn')
await shot("foyer")
await tap('chapterBtn')
await wait('brushStart')
await tap('brushBack')
await tap('mapBtn')
await wait('chapter9')
await shot('chapters')
await tap('chapter9')
await start(9)
await complete()
assert.equal(await page.evaluate(()=>B.best(9).ticket),true)
await tap('brushNext')
await ready(7,10002)
await delay(420)
await tap('brushSuggest')
await tap('brushGo')
await page.waitForFunction(()=>scene().started)
await leave()
await tap('worldBtn')
await wait('trial10010')
await shot('trials')
await tap('trial10008')
await shot('trial-plan')
await start(9,10008)
assert.equal(await page.evaluate(()=>scene().life),3)
await shot('trial-battle')
// An earned ticket and a three-heart trial must still flow straight into
// the second wave. No borrowing, card pick, or style selection is allowed.
assert.deepEqual(await page.evaluate(()=>{
    const s=scene()
    for(let i=0;i<120&&s.wave===1&&!s.fm.isPause&&!s.ended;i++){
        s.since=60
        s.progress(.05)
        for(const m of s.enemies.slice())if(!m.isDead)s.hit(s.heroes[0],m,1e8,'cross')
    }
    return [s.wave,s.ended,!!s.fm.isPause,!!find('brushModal'),
        'letters' in s||'initialLetters' in s||'draft' in s||'style' in s||'learn' in s.arts]
}),[2,false,false,false,false])
await shot('trial-wave-two')
await complete()
await shot('trial-win')
assert.deepEqual(await page.evaluate(()=>[B.best(10008).wins,B.best(9).wins,B.best(10008).ticket]),[1,1,false])
await tap('brushNext')
await ready(6,10009)
await delay(400)
await tap('brushSuggest')
await tap('brushGo')
await page.waitForFunction(()=>scene().started)
await leave()
await tap('chapterBtn')
await tap('brushPacts')
assert(!await page.evaluate(()=>!!find('pact-book')))
await tap('pact-solo')
await start(1)
await complete()
await tap('brushNext')
await ready(2)
await delay(400)
await tap('brushSuggest')
await tap('brushGo')
await page.waitForFunction(()=>scene().started)
await leave()
assert.deepEqual(await page.evaluate(()=>[B.preferred(), B.loadout()?.pact,B.loadout()?.team.length]),[2,'solo',2])
await tap('chapterBtn')
await start(2)
assert.equal(await page.evaluate(()=>scene().plan.pact),'solo')
await leave()
for(const [btn,item,target] of [['mapBtn','chapter1','mapNode'],['worldBtn','trial10002','mapList2']]){
    await tap(btn)
    await wait(item)
    await tap('brushClassic')
    await wait(target)
    await shot('classic-'+btn)
    await tap('backBtn')
    await page.waitForFunction(()=>!find('backBtn'))
    await delay(300)
}
// Old campaign saves keep their four heroes after the retired pact is removed.
const migrated={team:[10004,10029,10006,10007],pact:'none'}
assert.deepEqual(await page.evaluate(team=>{
    const key='modu.lamp.team'
    cc.sys.localStorage.setItem(key,JSON.stringify({team,pact:'book'}))
    return [B.loadout(),JSON.parse(cc.sys.localStorage.getItem(key)),B.loadout()]
},migrated.team),[migrated,migrated,migrated])
assert.deepEqual(errors,[])
console.log("Product passed: home, nine chapters, chapter 9 to trials, trial seals, 3 lamps, next trial, saved party, classic maps and classic dream")
}finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
