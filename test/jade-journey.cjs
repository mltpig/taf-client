// Requires an isolated Web Mobile build and server. Each run creates a new account.
const {freshAccount,loginPage}=require('./account-login.cjs')
const {chromium}=require('./jade-roster.cjs')
const fs=require('node:fs'),assert=require('node:assert/strict')
const url=process.env.BRUSH_URL||'http://127.0.0.1:19404/'
const api=process.env.JADE_API||'http://127.0.0.1:19104/api/v1'
const out=process.env.BRUSH_OUT||'/tmp/modu04-journey'
const deferred=!!process.env.JADE_DEFER
const story=!!process.env.JADE_STORY
// Optional longer run. Earn the remaining pieces from real drops and dust.
const six=!!process.env.JADE_SIX
assert.match(api,/^http:\/\/127\.0\.0\.1:\d+\/api\/v1$/)
assert.match(url,/^http:\/\/127\.0\.0\.1:\d+\/$/)
fs.mkdirSync(out,{recursive:true})
async function setup(){
    const post=async(route,body={},token='')=>{
        const response=await fetch(api+'/'+route,{method:'POST',headers:{Authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(body)})
        const {data,status}=await response.json()
        assert.equal(status,0,route+' '+data.error)
        return data
    }
    const account=freshAccount()
    const {uid,token}=await post('login',{account})
    const request=(route,body)=>post(route,body,token)
    let state=await request('story/profile')
    const send=async(op,body)=>{state=await request('story/'+op,{requestId:crypto.randomUUID(),rev:state.rev,...body})}
    const stages=story?3:2
    for(let stage=0;stage<stages;stage++){
        await send('start',{stage})
        while(state.room.phase==='playing')await send('order',{id:state.room.id,round:state.room.battle.round,skill:0,target:0})
        assert.equal(state.room.battle.winner,0)
        if(stage<2)await send('leave',{id:state.room.id})
        if(stage===1)await require('./jade-recruit.cjs')(request)
    }
    if(story)assert.equal(state.detour.entry,'jade')
    return {account,uid}
}

async function run(){
    const prepared=await setup()
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
    const page=await browser.newPage({viewport:{width:667,height:375},isMobile:true,hasTouch:true})
    page.setDefaultTimeout(60000)
    const errors=[],results=[]
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack.slice(0,520))})
    page.on('console',msg=>{if(msg.type()==='error'&&errors.length<5&&!msg.text().includes('ERR_'))console.log(msg.text().slice(0,180))})
    page.on('response',r=>{
        if(r.url().startsWith(api+'/jade/')&&r.request().method()==='POST'){
            console.log(r.url().split('/').pop(),r.status())
            if(r.url().endsWith('finish')&&r.status()===200)results.push(r.json().then(p=>p.data))
        }
    })
    await page.route('**/*',route=>[url,api+'/'].some(prefix=>route.request().url().startsWith(prefix))?route.continue():route.abort())
    await page.addInitScript(()=>{
        window.find=function find(name,n=cc.find('Canvas')){
            if(!n?.activeInHierarchy)return
            if(n.name===name)return n
            for(const child of n.children){const match=find(name,child);if(match)return match}
        }
        window.scene=()=>__require('GameManager').default.getFM()?.brush
        window.ink=()=>__require('InkEvolution')
        window.jsvc=()=>__require('JadeService')
    })
    const wait=k=>page.waitForFunction(k=>!!find(k),k)
    async function tap(k){
        await wait(k)
        const [x,y]=await page.evaluate(k=>{
            const p=find(k).convertToWorldSpaceAR(cc.v2())
            return [innerWidth*p.x/cc.winSize.width,innerHeight*(1-p.y/cc.winSize.height)]
        },k)
        const {width,height}=page.viewportSize()
        assert(x>0&&y>0&&x<width&&y<height,k+' outside screen')
        await page.touchscreen.tap(x,y)
        await page.waitForTimeout(155)
        await page.waitForFunction(()=>!find('journeySync'))
    }
    async function shot(name){
        await page.waitForTimeout(180)
        await page.screenshot({path:out+'/'+name+'.png'})
    }
    const label=name=>page.evaluate(k=>find(k).getComponent(cc.Label).string,name)
    const state=()=>page.evaluate(()=>{
        const {rule:f,status}=jsvc().firstReward(),d=ink().ledger()
        const {missing,worn,fit,needed}=ink().setProgress(f.hero,f.set,f.grade)
        const price=__require('ModuTables').tables.jade.grades[f.grade].price
        return {missing:missing.length,worn,fit,needed,dust:d.dust,price,count:d.bag.length,status}
    })
    try{
        await page.goto(url)
        await page.waitForFunction(()=>window.cc&&cc.find&&window.__require&&find('loginBtn')&&__require('AssetManager').default.getPrefab('awardPanel'))
        assert.equal(await page.evaluate(()=>__require('CloudCommand').apiBase),api)
        await page.evaluate(()=>{
            window.milestones=[]
            cc.systemEvent.on("jade-milestone",event=>milestones.push(event))
        })
        await loginPage(page,prepared)
        if(process.env.JADE_TIDE){
            await tap('turnHome')
            await tap('huntMenu')
            await wait('huntAdvice')
            await shot('tide-preview')
            await tap('huntFormation')
            const draft=await page.evaluate(()=>({
                ...jsvc().savedHunt(),numbers:__require('ModuTables').tables.board[0].numbers,
                path:jsvc().huntRules().regions[0].tide.paths.slice(0,3)
            }))
            // Place these three starters on the path. Keep all five original members.
            for(const [i,hero] of [10002,10010,10001].entries()){
                const k=draft.team.indexOf(hero),from=draft.cells[k],to=draft.numbers.indexOf(draft.path[i])
                assert(k>=0&&to>=0)
                if(from===to)continue
                await tap('formationCell'+from)
                await tap('formationCell'+to)
                const other=draft.cells.indexOf(to)
                if(other!==-1)draft.cells[other]=from
                draft.cells[k]=to
            }
            assert((await label('formationCondition')).includes('沈照红'))
            await shot('tide-path')
            await tap('formationGo')
            let previous
            for(const n of [1,2]){
                await page.waitForFunction(old=>!!find('huntTide')&&scene().plan.hunt.id!==old,previous)
                const battle=await page.evaluate(()=>scene().plan.hunt)
                assert.deepEqual(battle.team,draft.team)
                assert.deepEqual(battle.cells,draft.cells)
                assert.deepEqual(battle.tide.path,draft.path)
                const crack=battle.events.find(e=>e.tide?.stage==='break')
                assert.equal(crack.hero,10001)
                assert.equal(crack.round,3)
                const storm=battle.events.find(e=>e.tide?.stage==='surge')
                assert(storm.at>crack.at&&storm.tide.pct===50)
                if(n===1)await shot('tide-open')
                await wait('huntTideSummary')
                const note=await label('huntTideSummary')
                assert(note.includes('破甲')&&note.includes(crack.tide.pct+'%'))
                await shot('tide-result-'+n)
                console.log('Tide wave',n,'break',crack.round,'cut',storm.tide.pct,'clear',battle.durationMs,'ms')
                previous=battle.id
                if(n===1)await tap('huntAgain')
            }
            await tap('huntExit')
            await wait('storyDeploy')
            assert.deepEqual(errors,[])
            return
        }
        if(story){
            await tap('storyDeploy')
            await wait('storyDetour')
            await shot('detour')
            await tap('storyDetour')
        }else for(const name of ['turnHome','inkMenuBtn','jadeJourney'])await tap(name)
        await wait('journeyGap')
        await shot('initial-667')
        const initial=await state()
        assert.equal(initial.worn,0)
        assert.equal(initial.fit,3)
        await tap('journeyAction')
        assert.equal((await state()).worn,3)
        if(deferred)await tap('journeyDefer')
        await shot('worn-667')
        await tap('journeyHunt')
        await wait('huntTide')
        await wait('huntSupplement')
        assert((await label('huntTideSummary')).length>0)
        await shot('reward-667')
        const first=await results[0]
        assert(first.win&&first.review.extra.item)
        assert.equal(first.review.previousMs,0)
        assert.equal(first.loot.length,1)
        assert.equal(first.profile.bag.length,initial.count+first.loot.length+Number(!deferred))
        const elapsed=await page.evaluate(()=>scene().plan.hunt.durationMs)
        await tap('huntJourney')
        if(deferred){
            assert.equal((await state()).status,'available')
            await tap('journeyAction')
        }
        const won=await state()
        assert.equal(won.status,'claimed')
        assert.equal(won.worn,3)
        assert.equal(won.needed,Math.max(0,won.missing*won.price-won.dust))
        assert((await label('journeyGap')).includes(String(won.needed)))
        await tap('journeyAction')
        const changed=await state()
        assert(changed.worn>=4)
        await page.setViewportSize({width:844,height:390})
        await shot('after-844')
        await tap('journeyHunt')
        await wait('huntFirstChase')
        await shot('proc-844')
        await wait('huntChase0')
        await shot('comparison-844')
        const actual=await page.evaluate(()=>scene().plan.hunt)
        const hits=actual.events.filter(e=>e.hero===first.first.rule.hero).flatMap(e=>e.hits).filter(h=>h.kind==='jade'&&h.pieces===4)
        const second=await results[1]
        assert.equal(second.review.previousMs,elapsed)
        assert.equal(second.review.deltaMs,actual.durationMs-elapsed)
        assert(second.review.gearChanged&&!second.review.formationChanged&&!second.review.extra)
        const damage=hits.reduce((sum,h)=>sum+h.damage,0)
        assert.deepEqual((await label('huntChase0')).match(/\d+/g).map(Number),[4,hits.length,damage])
        const record=await label('huntRecord')
        assert(record.includes((elapsed/1000).toFixed(2)))
        const observations=await page.evaluate(()=>window.milestones)
        for(const event of ["obtained","equipped","triggered","reviewed"])assert(observations.includes(event),event)
        if(six){
            let crafted=0,best=Math.min(elapsed,actual.durationMs)
            const limit=Math.ceil((won.missing*won.price)/first.dust)
            for(;;){
                await tap('huntJourney')
                await wait('journeyGap')
                let p=await state()
                while(p.fit||p.missing&&p.dust>=p.price){
                    await tap('journeyAction')
                    if(p.fit)assert.equal((await state()).worn,p.worn+p.fit)
                    else{
                        assert.deepEqual(await state(),p,'preview charged the player')
                        await shot('craft-844')
                        await tap('journeyAction')
                        assert.equal((await state()).dust,p.dust-p.price)
                        assert.equal((await state()).missing,p.missing-1)
                        crafted++
                    }
                    p=await state()
                }
                const full=p.worn===6
                if(full)await shot('six-844')
                else assert(results.length<limit,'guaranteed dust should cover all missing slots')
                await tap('journeyHunt')
                await wait(full?'huntChase1':'huntChase0')
                const report=await page.evaluate(()=>scene().plan.hunt)
                const result=await results.at(-1)
                assert(result.win&&!result.review.extra)
                assert.equal(result.review.previousMs,best)
                best=Math.min(best,report.durationMs)
                if(!full)continue
                await shot('double-844')
                const totals=[]
                for(const pieces of [4,6]){
                    const group=report.events.filter(e=>e.hero===first.first.rule.hero)
                        .flatMap(e=>e.hits).filter(h=>h.kind==='jade'&&h.pieces===pieces)
                    assert(group.length)
                    const row=[pieces,group.length,group.reduce((n,h)=>n+h.damage,0)]
                    assert.deepEqual((await label('huntChase'+totals.length)).match(/\d+/g).map(Number),row)
                    totals.push(row)
                }
                console.log('Six pieces passed',{winsBeforeFull:results.length-1,crafted,totals,durationMs:report.durationMs})
                break
            }
        }
        await tap('huntExit')
        await wait('storyDeploy')
        if(story)assert.deepEqual(await page.evaluate(()=>{const d=__require('ShanhaiService').currentStory().data;return [d.stage,d.best.length]}),[3,3])
        await shot('back-844')
        assert.deepEqual(errors,[])
        console.log(JSON.stringify({initial,won,changed,elapsed,duration:actual.durationMs,hits:hits.length,damage,record,observations,story,deferred}))
    }catch(e){
        await shot('failed').catch(()=>{})
        throw e
    }finally{await browser.close()}
}
run().catch(err=>{console.error(err);process.exitCode=1})
