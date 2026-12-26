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
async function openTower(){
    await wait('ferryDeploy')
    await tap('towerMenu')
    await wait('chapterBtn')
}
async function leave(){
    await tap('brushPause')
    await wait('brushLeave')
    await tap('brushLeave')
    await openTower()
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
await openTower()
await shot("foyer")
await tap('towerManuals')
await shot('manuals')
await tap('manualBack')
assert(await page.evaluate(()=>!find('BrushBook')&&!!find('ferryDeploy')))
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
await tap('worldBtn')
await wait('trial10002')
await tap('brushClassic')
await wait('classicMap10002')
await shot('classic-worldBtn')
await tap('brushBack')
await page.waitForFunction(()=>!find('BrushBook'))
// Old campaign saves keep their four heroes after the retired pact is removed.
const migrated={team:[10004,10029,10006,10007],pact:'none'}
assert.deepEqual(await page.evaluate(team=>{
    const key='modu.lamp.team'
    cc.sys.localStorage.setItem(key,JSON.stringify({team,pact:'book'}))
    return [B.loadout(),JSON.parse(cc.sys.localStorage.getItem(key)),B.loadout()]
},migrated.team),[migrated,migrated,migrated])
// A manual selection goes to the classic maps. It does not award the
// previewed item or change the live table before starting the map.
await tap('towerManuals')
await tap('manualVolume2')
await tap('manualPrev')
assert(await page.evaluate(()=>!!find('manualItem1')&&!find('manualItem2')))
await tap('manualChoose')
assert(await page.evaluate(()=>!!find('plaque',find('classicRune2'))&&mod('GameManager').runeType===1))
await tap('classicMap100001')
await shot('classic-mapBtn')
await tap('brushStart')
await page.waitForFunction(()=>mod('GameManager').getFM()?.pveScene?.towers?.length>=4)
assert.deepEqual(await page.evaluate(()=>{
    const game=mod('GameManager'),fm=game.getFM()
    return [!!fm.brush,fm.pveType,fm.mapId,fm.waveId,game.runeType]
}),[false,1,'100001','60101',2])
await tap('battleManuals')
assert(await page.evaluate(()=>!find('manualChoose')&&!find('manualVolume1')&&mod('GameManager').getFM().isPause))
await tap('manualGroup0')
assert(await page.evaluate(()=>!find('manualItem0')))
await tap('manualReturn')
const hero=await page.evaluate(()=>{
    const fm=mod('GameManager').getFM(),s=fm.pveScene,t=s.towers[0]
    if(fm.isPause||fm.equips.length||fm.artifacts.length)throw Error('Unexpected starting inventory or pause')
    s.createHero(mod('HeroManager').getHeroDataById('10001'),t.pos,t.index)
    s.startFight()
    const hero=s.heros[0]
    const reward=id=>{
        const row=mod('StaticManager').getRuneById(id)
        row.uid=String(fm.uniqueId)
        fm.addEquip(row)
        return row
    }
    fm.changeEquip({heroId:hero.uid,index:0,selectData:reward('81001')})
    fm.machineEquip(hero.uid,0)
    reward('115001')
    reward('115001')
    fm.addRandom()
    return hero.data.name
})
await wait('eventBtn')
await tap('eventBtn')
await wait('runeSelectItem')
await tap('runeSelectItem')
assert.equal(await page.evaluate(()=>find('runeSelectLayer').getComponent(mod('RuneSelectLayer')).selectRunes[0].name),'牵潮线')
await tap('runeBtn')
await page.waitForFunction(()=>!find('runeSelectLayer'))
await tap('pauseBtn')
await tap('battleManuals')
const detail=()=>page.evaluate(()=>find('manualDetail').getComponentsInChildren(cc.Label).map(l=>l.string).join('|'))
assert.match(await detail(),/牵潮线.*待装备/)
await tap('manualItem1')
assert((await detail()).includes(hero+' · 已点睛'))
await shot('manuals-owned')
await tap('manualItem2')
assert.match(await detail(),/镇江锤.*全队生效 × 2/)
await tap('manualBack')
assert(await page.evaluate(()=>mod('GameManager').getFM().isPause))
await tap('pauseBtn')
assert(await page.evaluate(()=>!mod('GameManager').getFM().isPause&&!find('battleManuals')))
assert.deepEqual(errors,[])
console.log("Product passed: home, nine chapters, chapter 9 to trials, trial seals, 3 lamps, next trial, saved party, classic selection and deployment")
}finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
