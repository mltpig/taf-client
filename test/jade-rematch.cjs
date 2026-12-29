// JADE_API=http://127.0.0.1:19104/api/v1 node test/jade-rematch.cjs
// Set BRUSH_URL to an isolated Web Mobile build for both phone sizes.
const {freshAccount,loginPage}=require('./account-login.cjs')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const ts=require('typescript')
const {randomUUID}=require('node:crypto')
const api=process.env.JADE_API||'http://127.0.0.1:19104/api/v1'
assert.match(api,/^http:\/\/127\.0\.0\.1:\d+\/api\/v1$/)
const id=()=>randomUUID().replaceAll('-','')
let token='',lost=false
async function request(route,body={}){
    const response=await fetch(api+'/'+route,{
        method:'POST',headers:{'content-type':'application/json',Authorization:'Bearer '+token},
        body:JSON.stringify(body)
    })
    const {data,status}=await response.json()
    if(status)throw Object.assign(Error(route+' '+status+' '+data.error),{status})
    // Simulate a lost response after a committed real order.
    if(lost&&route==='jade/rematch/order'){
        lost=false
        throw Error('lost response')
    }
    return data
}
function load(name,imports){
    const code=fs.readFileSync(path.join(__dirname,'../assets/scripts/app/module/pve/'+name+'.ts'),'utf8')
    const js=ts.transpileModule(code,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2019}}).outputText
    const exports={}
    new Function('exports','require',js)(exports,s=>{assert(imports[s],s);return imports[s]})
    return exports
}
const imports={
    '../../net/CloudCommand':{request},
    '../../manager/PlayerManager':{default:{isOutLine:false}},
    './ModuTables':require('../scripts/load-modu.cjs')
}
imports['./MediumActions']=load('MediumActions',imports)
const duel=load('DuelService',imports)
const {JadeRematchService}=load('JadeRematchService',{...imports,'./DuelService':duel})
const pass=({id,battle})=>({id,round:battle.round,skill:0,target:0})
const hits=data=>data.room.battle.rounds.flatMap(t=>t.events.flatMap(e=>e.hits)).filter(h=>h.kind==='jade')
async function clearThrough(count){
    let story=await request('story/profile')
    const send=async(op,body)=>{
        const command={requestId:id(),rev:story.rev,...body}
        // Same transport policy as CloudCommand. Keep the receipt on a
        // transient backend failure during the campaign setup.
        try{story=await request('story/'+op,command)}
        catch(e){
            if(!(e.status>=500))throw e
            await new Promise(done=>setTimeout(done,500))
            story=await request('story/'+op,command)
        }
    }
    for(let stage=story.best.length;stage<count;stage++){
        // Later beasts can beat an unchanged starter formation. Use only
        // legal seat changes to unlock the second page for the browser test.
        const {team,cells}=story.formation
        const positions=[cells]
        if(stage>=2)for(let i=0;i<team.length;i++)for(let j=i+1;j<team.length;j++){
            const next=cells.slice()
            next[i]=cells[j]
            next[j]=cells[i]
            positions.push(next)
        }
        for(const next of positions){
            if(next!==cells)await send('save',{team,cells:next})
            await send('start',{stage})
            while(story.room.phase==='playing')await send('order',pass(story.room))
            const won=story.room.battle.winner===0
            await send('leave',{id:story.room.id})
            if(won)break
        }
        assert.equal(story.best.length,stage+1,'test setup lost at '+(stage+1))
    }
    return story
}
async function setup(){
    const account=freshAccount()
    const login=await request('login',{account})
    token=login.token
    const service=new JadeRematchService()
    await service.send('profile')
    assert.deepEqual(service.data.stages,[])
    assert.deepEqual(service.data.difficulty,[])
    await assert.rejects(service.send('start',{stage:0}),{status:409})
    const story=await clearThrough(2)
    const {first:{rule:f},profile:{loadout}}=await require('./jade-recruit.cjs')(request)
    const fit=()=>request('jade/action',{requestId:id(),op:'fit',set:f.set,id:f.hero})
    await fit()
    const {battle}=await request('jade/start',{requestId:id(),region:f.region,tier:f.tier,loadoutRev:loadout.rev})
    assert(battle.win)
    await new Promise(done=>setTimeout(done,battle.durationMs+100))
    await request('jade/finish',{battleId:battle.id})
    const {profile,bonuses}=await fit()
    assert(!!bonuses[f.hero].effects.length)
    await service.send('profile')
    assert.deepEqual(service.data.best,[0,0])
    assert.equal(service.data.difficulty.length,service.data.stages.length)
    await assert.rejects(service.send('start',{stage:2}),{status:409})
    await service.send('start',{stage:1})
    const {room}=service.data
    assert.equal(room.battle.roundLimit,20)
    lost=true
    await assert.rejects(service.send('order',pass(room)),/lost response/)
    assert.equal(service.data.room.battle.round,1)
    const resumed=await request('login',{account})
    assert.equal(resumed.uid,login.uid)
    token=resumed.token
    const rejoin=new JadeRematchService()
    await rejoin.send('profile')
    assert.equal(rejoin.data.room.id,room.id)
    assert.equal(rejoin.data.room.battle.round,2)
    while(rejoin.data.room.phase==='playing')await rejoin.send('order',pass(rejoin.data.room))
    const win=rejoin.data,first=win.best[1]
    assert.equal(win.room.battle.winner,0)
    assert.equal(win.dust,win.rewardDust)
    assert.equal(first,win.room.battle.rounds.length)
    assert(hits(win).length>0)
    // Unmarked legacy campaign rooms must still reject extra hits.
    assert.throws(()=>duel.checkDuel(win,undefined,win.stages[1].foes),/hit/)
    const campaign=structuredClone(win)
    campaign.room.equipped=true
    duel.checkDuel(campaign,undefined,win.stages[1].foes)
    const corrupt=structuredClone(win)
    hits(corrupt)[0].damage++
    assert.throws(()=>duel.checkDuel(corrupt,undefined,win.stages[1].foes,'jadeRematch'),/hit/)
    await rejoin.send('start',{stage:1})
    while(rejoin.data.room.phase==='playing')await rejoin.send('order',pass(rejoin.data.room))
    assert.equal(rejoin.data.room.battle.winner,0)
    assert.equal(rejoin.data.dust,0)
    await rejoin.send('leave',{id:rejoin.data.room.id})
    const dust=profile.dust+win.dust
    assert.equal((await request('jade/profile')).profile.dust,dust)
    const now=await request('story/profile')
    for(const key of ['rev','best','formation','stage'])assert.deepEqual(now[key],story[key])
    console.log('Jade rematch API passed',{first,bonus:win.dust,hits:hits(win).length,damage:hits(win).reduce((a,h)=>a+h.damage,0)})
    return {account,uid:login.uid,dust,rewardDust:win.rewardDust}
}

async function web({account,uid,dust,rewardDust},url){
    const {chromium}=require('./jade-roster.cjs')
    const out=process.env.BRUSH_OUT||'/tmp/jade-rematch'
    fs.mkdirSync(out,{recursive:true})
    assert.match(url,/^http:\/\/127\.0\.0\.1:\d+\/$/)
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{
        const page=await browser.newPage({viewport:{width:667,height:375},isMobile:true,hasTouch:true})
        page.setDefaultTimeout(45000)
        const errors=[],foreign=[]
        page.on('pageerror',e=>errors.push(e.message))
        page.on('request',r=>{
            if(r.url().startsWith(api+'/story/')&&!r.url().endsWith('/profile'))foreign.push(r.url().split('/').pop())
        })
        await page.route('**/*',r=>r.request().url().startsWith(api+'/')||r.request().url().startsWith(url)?r.continue():r.abort())
        await page.addInitScript(()=>{
            window.find=function find(name,n=cc.find('Canvas')){
                if(!n?.activeInHierarchy)return
                if(n.name===name)return n
                for(const child of n.children){const match=find(name,child);if(match)return match}
            }
        })
        const wait=async k=>{
            try{await page.waitForFunction(k=>!!find(k),k)}
            catch(e){throw Error('missing '+k+' '+errors.join(' / '))}
        }
        const tap=async k=>{
            await wait(k)
            const [x,y]=await page.evaluate(k=>{
                const p=find(k).convertToWorldSpaceAR(cc.v2())
                return [innerWidth*p.x/cc.winSize.width,innerHeight*(1-p.y/cc.winSize.height)]
            },k)
            const {width,height}=page.viewportSize()
            assert(x>0&&y>0&&x<width&&y<height,k+' outside viewport')
            await page.touchscreen.tap(x,y)
            await page.waitForTimeout(165)
            await page.waitForFunction(()=>!find('rematchSending')&&!find('journeySync'))
            const issue=await page.evaluate(()=>find('rematchInterrupted')?.getComponentsInChildren(cc.Label).map(l=>l.string).join(' / '))
            if(issue)throw Error(k+' '+issue)
        }
        const shot=async name=>{
            await page.waitForTimeout(150)
            await page.screenshot({path:path.join(out,name+'.png')})
        }
        try{
            await page.goto(url)
            await page.waitForFunction(()=>window.cc&&cc.find&&window.__require&&find('loginBtn')&&
                __require('AssetManager').default.getPrefab('awardPanel'))
            assert.equal(await page.evaluate(()=>__require('CloudCommand').apiBase),api)
            // Observe each contact immediately after the real renderer
            // applies it, before the next round's full state can mask skips.
            await page.evaluate(()=>{
                const proto=__require('DuelStage').default.prototype,play=proto.play
                window.shown=[]
                proto.play=function(...args){
                    for(const f of this.seats){
                        if(f.traced)continue
                        const hit=f.hit
                        f.traced=true
                        f.hit=function(e,h,actor){
                            hit.call(this,e,h,actor)
                            shown.push([e.round,e.hero,this.unit.id,h.kind,this.unit.hp,this.unit.rage,this.tally.string])
                        }
                    }
                    return play.apply(this,args)
                }
            })
            await loginPage(page,{account,uid})
            for(const k of ['turnHome','inkMenuBtn','jadeJourney','jadeRematch'])await tap(k)
            await wait('rematchStage1')
            assert(!await page.evaluate(()=>!!find('rematchStage2')))
            await shot('map-667')
            await tap('rematchStage0')
            const scale=(await request('jade/rematch/profile')).difficulty[0]
            const preview=await page.evaluate(()=>find('rematchPreview').getComponentsInChildren(cc.Label).map(l=>l.string))
            assert(preview.some(line=>line.includes(scale.hpPct+'%')&&line.includes(scale.damagePct+'%')))
            await shot('preview-667')
            const start=Date.now()
            await tap('rematchStart')
            await wait('storySpeed')
            console.log("Rematch ready (ms)",Date.now()-start)
            await shot('round-667')
            await tap('storySpeed')
            await tap('storySpeed')
            await wait('rematchReward')
            await shot('result-667')
            const data=await request('jade/rematch/profile')
            assert.equal(data.dust,rewardDust)
            const expected=hits(data)
            assert(expected.length>0)
            const shown=await page.evaluate(()=>shown)
            // The wire groups hits by target. Playback interleaves the hits
            // of a simultaneous attack by timestamp, keeping tied beats stable.
            const contacts=data.room.battle.rounds.flatMap(t=>t.events.flatMap(e=>e.hits.map(h=>
                [e.round,e.hero,h.target,h.kind,h.hp,h.rage,h.damage,h.at])).sort((a,b)=>a[7]-b[7]))
            assert.deepEqual(shown.map(a=>a.slice(0,6)),contacts.map(a=>a.slice(0,6)))
            const labels=require('../assets/resources/json/modu_text.json')
            const sources={jade:labels.Growth.proc,combo:labels.Hunt.link}
            for(const [i,[,,,kind,,,damage]] of contacts.entries())if(sources[kind]){
                const caption=damage?'-'+damage:labels.Duel.absorbed
                assert.equal(shown[i][6],sources[kind]+' '+caption)
            }
            const reward=await page.evaluate(()=>find('rematchReward').getComponent(cc.Label).string)
            assert(reward.includes('+'+rewardDust)&&reward.includes(String(expected.reduce((v,h)=>v+h.damage,0))),reward)
            assert.equal(await page.evaluate(()=>__require('InkEvolution').ledger().dust),dust+rewardDust)
            await tap('duelReview')
            await wait('duelReviewSheet')
            assert(!await page.evaluate(()=>!!find('practiceRound')))
            assert(!await page.evaluate(()=>find('duelReviewSheet').getComponentsInChildren(cc.Label)
                .some(l=>l.node.activeInHierarchy&&/改令|复练/.test(l.string))))
            await tap('duelReplay')
            await wait('duelReviewSheet')
            assert.equal((await request('jade/rematch/profile')).rev,data.rev)
            await tap('duelReportBack')
            await page.setViewportSize({width:844,height:390})
            await shot('result-844')
            const retry=Date.now()
            await tap('rematchAgain')
            await wait('storySpeed')
            console.log("Rematch retry ready (ms)",Date.now()-retry)
            await shot('round-844')
            await tap('duelResign')
            await tap('duelSurrender')
            await wait('rematchStage0')
            const left=await request('jade/rematch/profile')
            assert(!left.room)
            assert.deepEqual(left.best,data.best)
            assert.equal((await request('jade/profile')).profile.dust,dust+rewardDust)
            await shot('map-844')
            // The second login clears more stages while this device is in
            // the rematch map. The next read should expose exactly seven.
            await clearThrough(7)
            await tap('rematchRefresh')
            await wait('rematchStage5')
            await shot('full-map-844')
            await tap('rematchNext')
            await wait('rematchStage6')
            assert(!await page.evaluate(()=>!!find('rematchStage7')))
            await tap('rematchPrev')
            await wait('rematchStage0')
            await tap('rematchBack')
            await wait('jadeRematch')
            assert(!await page.evaluate(()=>!!find('jadeRematchPanel')))
            assert.deepEqual(errors,[])
            assert.deepEqual(foreign,[])
            console.log('Jade rematch Web Mobile passed',reward,{contacts:contacts.length,combos:contacts.filter(a=>a[3]==='combo').length})
        }catch(e){
            await shot('failed')
            throw e
        }
    }finally{await browser.close()}
}
setup().then(data=>process.env.BRUSH_URL&&web(data,process.env.BRUSH_URL)).catch(e=>{
    console.error(e.message,e.stack.split('\n').slice(1,4).join('\n'))
    process.exitCode=1
})
