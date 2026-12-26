const {chromium,observe,verifyTurns}=require('./jade-roster.cjs'), fs=require('fs'), assert=require('node:assert/strict')
const {gods}=require('./jade-gods.cjs')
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
const calls=[],starts=[],battles=[]
page.on('response',r=>{if(r.url().includes('/jade/')&&r.request().method()==='POST'){
    const name=r.url().split('/').pop()
    calls.push([name,r.status()])
    if(name==='start'){
        starts.push(r.request().postDataJSON())
        battles.push(r.json().then(payload=>payload.data.battle))
    }
    console.log(name,r.status())
}})
const legacy={team:[10001,10010,10006,10007],cells:[2,3,6,5],spirit:1}
const layout=()=>page.evaluate(()=>{
    const {team,cells}=__require('JadeService').savedHunt()
    return {team,cells}
})
const copy=key=>page.evaluate(k=>find(k).getComponent(cc.Label).string,key)
const noSpirit=async()=>{
    const old=await page.evaluate(()=>{
        const ids=['strategyMenu','huntStrategy','formationTactics','formationCompanion','tacticsPanel','huntTactics','huntOrders']
        for(const s of __require('ModuTables').tables.spirits)ids.push('formationSpirit'+s.id)
        const labels=cc.find('Canvas').getComponentsInChildren(cc.Label)
        return [...ids.filter(k=>find(k)),...labels.filter(l=>l.node.activeInHierarchy&&/通灵|助灵|灵令/.test(l.string)).map(l=>l.string)]
    })
    assert.deepEqual(old,[])
}
const counts=b=>Object.fromEntries(['guard','block','dodge','immune','crit'].map(k=>[k,b.events.filter(e=>e[k]).length]))
async function checkReport(i,b,party){
    const body=starts[i]
    assert.deepEqual(Object.keys(body).sort(),['loadoutRev','region','requestId','tier'])
    assert.deepEqual([body.loadoutRev,body.region,body.tier],[await page.evaluate(()=>__require('JadeService').savedHunt().rev),b.region,b.tier])
    assert.deepEqual(await battles[i],b,'scene report must be the server response')
    assert.deepEqual([b.team,b.cells],[party.team,party.cells])
    assert.equal(b.team.length,5)
    assert.equal(b.units.length,6)
    assert.deepEqual(b.units.filter(u=>u.id>0).map(u=>u.id),b.team)
    assert(b.units.every(u=>u.id<0||u.passive?.name&&u.passive.hint))
    assert(!['strategy','spirit','spirits','decision','mana','orders'].some(k=>k in b))
    assert(b.events.every(e=>!['channel','tactic','heroBonus','targetBonus'].some(k=>k in e)))
    await noSpirit()
}
async function checkResult(b){
    const label=await copy('huntTraits')
    assert.deepEqual(label.match(/\d+/g).map(Number),Object.values(counts(b)))
    const hits=b.events.flatMap(e=>e.hits).filter(h=>h.kind==='jade')
    const jade=[false,true].map(echo=>hits.filter(h=>(h.fx==='echo')===echo).reduce((n,h)=>n+h.damage,0))
    const impact=await copy('turnImpact')
    assert.deepEqual(impact.match(/\d+/g).map(Number),jade)
    await noSpirit()
    return {team:b.team,cells:b.cells,region:b.region,tier:b.tier,rounds:b.events.at(-1).round,actions:b.events.length,
        hits:b.events.reduce((n,e)=>n+e.hits.length,0),effects:counts(b),impact,win:b.win,reason:b.reason,
        ultimates:b.events.filter(e=>e.kind==='ultimate').length}
}
try{
await page.addInitScript(old=>{
    localStorage.setItem('modu.ink.1','{"ink":9,"heroes":{"10010":3}}')
    localStorage.setItem('modu.brush.1.3','{"ticket":true,"wave":18,"wins":1,"kills":20}')
    localStorage.setItem('modu.hunt.formation.1',JSON.stringify(old))
    localStorage.setItem('modu.hunt.strategy.1','{"mode":"manual","skills":[1,2,3],"rules":[]}')
},legacy)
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
await page.waitForFunction(()=>find('storyDeploy'))
assert(await page.evaluate(()=>!!find('storyRoute')&&!find('huntMenu')&&!find('ferryDeploy')&&!find('towerManuals')&&!find('worldBtn')))
await tap('turnHome')
await page.waitForFunction(()=>find('huntMenu'))
assert(await page.evaluate(()=>!!find('turnTeam')&&!find('ferryDeploy')&&!find('storyDeploy')&&!find('towerManuals')&&!find('worldBtn')))
await shot('turn-home')
await tap('towerMenu')
assert(await page.evaluate(()=>!!find('ferryDeploy')&&!!find('towerManuals')&&!!find('worldBtn')&&!find('inkMenuBtn')&&!find('huntMenu')&&!find('storyDeploy')))
await shot('tower-home')
await tap('turnHome')
await noSpirit()
const rules=await page.evaluate(()=>__require('JadeService').huntRules())
assert.equal(rules.heroes.length,19)
assert(rules.heroes.every(u=>u.passive?.hint))
const migrated=await layout()
assert.deepEqual(migrated,{team:rules.team,cells:rules.cells})
assert.deepEqual(await page.evaluate(()=>__require('HuntFormation').loadFormation()),{...migrated,rev:1})
assert.deepEqual(Object.keys(migrated).sort(),['cells','team'])
for(const k of ['team','cells']){
    assert.equal(new Set(migrated[k]).size,5)
}
assert.notDeepEqual(migrated.cells.slice(0,4),legacy.cells)
assert.equal(migrated.team.length,5)
assert(migrated.cells.every(v=>Number.isInteger(v)&&v>=0&&v<9))
const checkRules=async()=>{
    const body=await page.evaluate(()=>find('huntRulesPanel').getComponentsInChildren(cc.Label).map(v=>v.string).join(' '))
    for(const key of ['格挡','闪避','免疫','暴击','拦截','积势','合招','魂玉','花界',rules.spiritMax+' 势',
        rules.roundLimit+' 回合',rules.blockReductionPct+'%',rules.critDamagePct+'%'])assert(body.includes(key),key)
    await noSpirit()
}
await tap('huntRulesMenu')
await checkRules()
await shot('turn-rules')
await tap('huntRulesBack')
assert(await page.evaluate(()=>!!find('turnHome')&&!find('huntRulesPanel')))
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
assert(await page.evaluate(()=>!!find('turnRoute')&&!find('BrushBook')&&!find('inkPanel')))
await tap("huntMenu")
await tap('huntRules')
await checkRules()
await tap('huntRulesDone')
for(const region of [0,1,2,4,3]){
    const {skin,name}=gods[region]
    await tap('region'+region)
    await page.waitForFunction(skin=>find('paperParty')?.getChildByName(skin)?.getComponent(cc.Sprite)?.spriteFrame?.textureLoaded(),skin)
    assert.deepEqual(await page.evaluate(()=>find('paperParty').children.map(n=>n.name)),[skin])
    assert(await page.evaluate(name=>find('bossName')?.getComponentsInChildren(cc.Label).some(l=>l.string.includes(name)),name))
    assert.equal(await copy('huntAdvice'),rules.regions[region].advice)
}
await shot("online-hunt")
await tap("huntFormation")
await noSpirit()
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
assert((await copy('formationPassive')).includes(rules.heroes.find(u=>u.id===legacy.team[0]).passive.name))
await tap("formationChange")
assert(await page.evaluate(heroes=>heroes.every(u=>find('formationHero'+u.id)?.getComponentsInChildren(cc.Label)
    .some(l=>l.string===u.passive.hint)),rules.heroes))
await shot("roster")
await tap("formationHero10025")
await tap("formationSave")
await page.waitForFunction(()=>!find("saving"))
assert.deepEqual(await layout(),{team:[10025,...migrated.team.slice(1)],cells:[0,...migrated.cells.slice(1)]})
await tap('huntFormation')
await tap('formationCell0')
await tap('formationChange')
await tap('formationHero10001')
await tap('formationReset')
await tap('formationStrategy')
await noSpirit()
const {team,cells}=rules.regions[3],recommended={team,cells}
assert.equal(team.length,5)
assert(await page.evaluate(team=>team.every(id=>!!find('previewHero'+id)),team))
await shot('formation-strategy')
await tap('formationStrategyBack')
await tap('formationSave')
await page.waitForFunction(()=>!find('saving'))
const custom={team:migrated.team,cells:rules.cells}
assert.deepEqual(await layout(),custom)
// Applying the regional counter only edits the draft until the player saves.
await tap('huntFormation')
await tap('formationStrategy')
await tap('formationApply')
assert.deepEqual(await layout(),custom)
await tap('formationSave')
await page.waitForFunction(()=>!find('saving'))
assert.deepEqual(await layout(),recommended)
await page.evaluate(()=>{window.rosterUI={scene:window.scene}})
await page.evaluate(observe,false)
const start=Date.now()
await tap("huntStart")
await page.waitForFunction(()=>scene()?.playback)
console.log("loaded",Date.now()-start)
const plan=await page.evaluate(()=>scene().plan.hunt)
await checkReport(0,plan,recommended)
assert.equal(plan.region,3)
assert.deepEqual(plan.units.filter(u=>u.id<0).map(u=>u.skin),["lord"])
assert(plan.events.some(t=>t.hero<0)&&plan.events.some(t=>t.hero>0))
assert.equal(plan.mode,"turn")
assert(plan.events.some(e=>e.guard))
assert(plan.events.some(e=>e.heroMeter!=null||e.targetMeter!=null))
// Fresh guests see only the portrait switch. Opt in for the cut-in checks below.
await page.waitForFunction(()=>!!find('huntPortraits'))
assert(await page.evaluate(()=>!find('huntMode')&&!scene().playback.compact&&
    !scene().playback.portraitsEnabled&&!scene().hud.portrait.loaded))
await tap('huntPortraits')
assert(await page.evaluate(()=>scene().playback.portraitsEnabled&&localStorage.getItem('modu.hunt.portraits.1')==='on'))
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
const firstResult=await checkResult(plan)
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
await noSpirit()
await tap('formationRules')
await checkRules()
await tap('huntRulesBack')
const numbers=await page.evaluate(()=>__require('ModuTables').tables.board[0].numbers)
const from=cells.find(c=>numbers[c]!==rules.guardSeat),to=numbers.findIndex((_,i)=>!cells.includes(i))
assert(from!=null&&to>=0)
await tap('formationCell'+from)
await tap('formationCell'+to)
await tap('formationSave')
await page.waitForFunction(()=>!find('saving'))
const revised={team,cells:cells.map(c=>c===from?to:c)}
assert.deepEqual(await layout(),revised)
await tap('huntAgain')
await page.waitForFunction(()=>scene()?.playback&&scene()!==previous)
assert(await page.evaluate(()=>scene().plan.hunt.id!==battleID))
await page.waitForFunction(()=>scene().playback.cutIn>=.1&&scene().playback.cutIn<.5&&find('huntPortraits')!=null)
await tap('huntPortraits')
assert(await page.evaluate(()=>{
    const p=scene().playback
    return !p.portraitsEnabled&&!p.compact&&p.cutIn<0&&!find('inkPortrait')&&
        localStorage.getItem('modu.hunt.portraits.1')==='off'
}))
await tap("brushPause")
const second=await page.evaluate(()=>scene().plan.hunt)
assert.equal(second.mode,"turn")
await checkReport(1,second,revised)
await tap("huntExit")
await page.waitForFunction(()=>find('huntMenu'))
// Even a valid but different local party cannot rewrite a pending encounter.
await page.evaluate(f=>localStorage.setItem('modu.hunt.formation.1',JSON.stringify(f)),custom)
await noSpirit()
await tap('huntMenu')
await tap('huntFormation')
assert(await page.evaluate(()=>!!find("formationReturn")&&!find("formationGo")&&!find("formationStrategy")&&!find("formationSave")))
assert(await page.evaluate(units=>units.filter(u=>u.id>0).every(u=>find('formationCell'+u.cell)
    .getComponentsInChildren(cc.Label).some(l=>l.string===u.name)),second.units))
await noSpirit()
await shot('turn-formation-locked')
await tap('formationBack')
await tap('huntStart')
await page.waitForFunction(()=>scene()?.playback)
assert.equal(calls.filter(r=>r[0]==="start").length,2)
assert.deepEqual(await page.evaluate(()=>scene().plan.hunt),second)
await page.waitForFunction(()=>!!find('huntPortraits'))
assert(await page.evaluate(()=>!scene().playback.portraitsEnabled&&!scene().playback.compact))
await shot('portraits-off')
await page.waitForFunction(()=>{
    const p=scene().playback
    return p.cutIn<0&&p.blackout>.98&&(p.rift?.root.active||p.cast?.root.active)
})
assert(await page.evaluate(()=>!scene().hud.portrait.loaded&&!find('inkPortrait')))
await page.waitForFunction(()=>!!find('huntPortraits'))
await tap('huntPortraits')
assert(await page.evaluate(()=>scene().playback.portraitsEnabled&&localStorage.getItem('modu.hunt.portraits.1')==='on'))
await page.waitForFunction(()=>!!find('huntAgain'))
const secondResult=await checkResult(second)
assert.deepEqual(await layout(),revised)
assert.equal(calls.filter(([op,status])=>op==='loadout'&&status===200).length,4)
assert.equal(starts.length,2)
assert(!calls.some(([op])=>op==='command'))
// Reload under the same guest. The init script re-seeds the retired local
// formation, which must not replace the server's formation or equipped items.
const ledger=()=>page.evaluate(()=>__require('InkEvolution').ledger())
const settled=await ledger()
assert(settled.bag.some(x=>x.level>0),'upgrade was not applied')
await page.reload()
await page.waitForFunction(()=>window.__require&&__require('InkEvolution').onlineJade())
assert.deepEqual(await layout(),revised)
assert.deepEqual(await ledger(),settled)
assert.equal(await page.evaluate(()=>!!__require('JadeService').pendingBattle()),false)
assert.equal(calls.filter(([op,status])=>op==='profile'&&status===200).length,2)
assert.deepEqual(errors,[])
const report={defaultFormation:migrated,heroes:rules.heroes.length,first:firstResult,replayHits:data.count,
    loot:data.earned,duplicateFinishPreserved:true,second:secondResult,resumedSameReport:true,upgradeAndLoadoutRestored:true,
    requests:calls.map(([op,status])=>({op,status}))}
fs.writeFileSync(out+'/summary.json',JSON.stringify(report,null,2)+'\n')
console.log('Passed',report)
}finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
