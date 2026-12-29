// BRUSH_URL points at the Web Mobile build. Set BRUSH_SIZE=844x390 for a phone viewport.
// The default run plays the opening battle from a fresh save. SHANHAI_ALL=1
// clears all but the finale via real API commands, then plays one round on each map.
// SHANHAI_BALANCE=1 or 2 plays a complete server route, then checks live hints.
// SHANHAI_BRIDGE=1 checks the old finale → first expansion stage and reconnect.
// SHANHAI_LAST=1 checks defeat, retry, all-clear and best-time persistence.
// SHANHAI_STATS=1 logs texture and decoder usage during the 50-stage run.
const {loginPage}=require('./account-login.cjs')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const os=require('node:os')
const expansion=require('./fixtures/shanhai/ShanhaiExpansion.json')
const total=50,last=total-1,perPage=6,pages=Math.ceil(total/perPage)
const bridge=process.env.SHANHAI_BRIDGE==='1'
const stats=process.env.SHANHAI_STATS==='1'
const destination=bridge?total-expansion.length-1:last
const {chromium}=require(require.resolve('playwright-core',{paths:[
    __dirname,path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
]}))
const url=process.env.BRUSH_URL||'http://127.0.0.1:18473/'
const out=process.env.BRUSH_OUT||'/tmp/shanhai-web'
fs.mkdirSync(out,{recursive:true})

async function play(browser,width,height){
    const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true})
    const errors=[]
    page.setDefaultTimeout(22000)
    page.on('pageerror',e=>errors.push(e.stack||e.message))
    page.on('console',m=>{
        if(m.type()==='error'&&!m.text().includes('ERR_FAILED'))errors.push(m.text().slice(0,300))
    })
    await page.route('**/*',r=>r.request().url().startsWith(url)||/^http:\/\/127\.0\.0\.1:\d+\//.test(r.request().url())?r.continue():r.abort())
    page.on('requestfailed',r=>{
        if(r.url().startsWith(url))console.error('Asset request failed',new URL(r.url()).pathname,r.failure()?.errorText)
    })
    if(stats)await page.addInitScript(()=>{
        // Cumulative Blob input can exhaust Chromium's temporary storage
        // even when the JS heap and the live texture count are stable.
        const load=window.createImageBitmap
        window.storyBytes={input:0,collected:0}
        const released=new FinalizationRegistry(size=>storyBytes.collected+=size)
        window.createImageBitmap=function(source,...rest){
            if(source instanceof Blob){
                storyBytes.input+=source.size
                released.register(source,source.size)
            }
            return load.call(this,source,...rest)
        }
    })
    const balance=Number(process.env.SHANHAI_BALANCE||0)
    let winPlan,contacts=0
    let step='login'
    async function wait(key,timeout){
        step='waiting for '+key
        await page.waitForFunction(key=>!!control(key),key,{timeout})
    }
    async function tap(key){
        await wait(key)
        step='tapping '+key
        const [x,y]=await page.evaluate(key=>{
            const p=control(key).convertToWorldSpaceAR(cc.v2())
            return [p.x*innerWidth/cc.winSize.width,(1-p.y/cc.winSize.height)*innerHeight]
        },key)
        assert(x>0&&x<width&&y>0&&y<height,key+' outside viewport at '+[x,y])
        await page.touchscreen.tap(x,y)
        await page.waitForTimeout(135)
        await page.waitForFunction(()=>!control('storySending'))
    }
    const shot=async (name,ms=250)=>{
        await page.waitForTimeout(ms)
        await page.screenshot({path:path.join(out,name+'.png')})
    }
    const absent=async (...keys)=>assert.deepEqual(await page.evaluate(
        keys=>keys.filter(k=>!!control(k)),keys),[], 'Unexpected visible controls')
    const save=()=>page.evaluate(()=>{
        const {formation,best,stage,room}=__require('ShanhaiService').currentStory().data
        return {...formation,best,stage,id:room?.id,round:room?.battle.round}
    })
    const labels=k=>page.evaluate(k=>words(k),k)
    const visible=k=>page.evaluate(k=>!!control(k),k)
    async function login(clearStages=false){
        await page.goto(url)
        await page.waitForFunction(()=>window.cc&&cc.find?.('Canvas/lineBtn')?.activeInHierarchy&&
            window.__require&&__require('AssetManager').default.getPrefab('awardPanel'))
        await page.evaluate(()=>{
            window.control=function find(key,n=cc.find('Canvas')){
                if(!n?.activeInHierarchy)return
                if(n.name===key)return n
                for(const child of n.children){const result=find(key,child);if(result)return result}
            }
            window.words=key=>control(key)?.getComponentsInChildren(cc.Label)
                .filter(l=>l.node.activeInHierarchy).map(l=>l.string).join('|')
        })
        await loginPage(page)
        await wait('storyDeploy')
        const names=await page.evaluate(()=>__require('ShanhaiService').currentStory().data.beasts)
        assert.equal(names.length,total)
        assert.deepEqual(names.slice(total-expansion.length),expansion.map(b=>b.name))
        // Observe the real seat after each impact. A final unit sync must
        // never hide dropped hits, repeated hits, or a wrong target.
        await page.evaluate(()=>{
            const proto=__require('DuelStage').default.prototype,play=proto.play
            proto.play=function(round,...rest){
                window.storyHits=[]
                window.storyRound=round.round
                for(const f of this.seats){
                    if(f.observed)continue
                    f.observed=true
                    const hit=f.hit
                    f.hit=function(e,h,a){
                        hit.call(this,e,h,a)
                        window.storyHits.push([e.hero,this.unit.id,h.at,h.kind,this.unit.hp,this.unit.rage])
                    }
                }
                return play.call(this,round,...rest)
            }
        })
        // Forged local saves must have no effect on the selected stage or progression.
        await page.evaluate(()=>{
            const uid=__require('PlayerManager').default.uid
            localStorage.setItem('modu.shanhai.1.user.'+uid,JSON.stringify({stage:29,best:Array(30).fill(1)}))
        })
        if(clearStages){
            const root=process.env.DUE_SERVER||path.join(__dirname,'../../due-server')
            const paths=JSON.parse(fs.readFileSync(path.join(root,'internal/pvp/testdata/story-routes.json'),'utf8'))
            assert.equal(paths.length,total)
            winPlan=paths[destination][0]
            const plans=paths.slice(0,balance?total:destination).map(pair=>pair[balance===2?1:0])
            const wins=await page.evaluate(async plans=>{
                const service=__require('ShanhaiService').currentStory()
                if(!__require('CloudCommand').apiBase.startsWith('http://127.0.0.1:')||service.data.best.length)
                    throw Error('Expected an isolated local server and fresh player')
                const initial=service.data.formation
                await service.send('skip')
                for(const [stage,plan] of plans.entries()){
                    const cells=initial.cells.slice()
                    if(plan.move)cells[initial.team.indexOf(plan.move[0])]=service.data.rules.numbers.indexOf(plan.move[1])
                    const spirit=plan.spirit||initial.spirit
                    const old=service.data.formation
                    if(spirit!==old.spirit||cells.some((v,i)=>v!==old.cells[i]))
                        await service.send('save',{team:initial.team,cells,spirit})
                    await service.send('start',{stage})
                    if(service.data.room.stage!==stage||service.data.stages[stage].foes[0]!==stage)
                        throw Error('Unexpected lord or stage '+stage)
                    for(let i=0;i<20&&service.data.room.phase==='playing';i++){
                        const {battle:b,id,forecast}=service.data.room
                        if(forecast&&/[{}]/.test(forecast))throw Error('Unresolved forecast at '+stage)
                        const [,skill=0,target=0]=plan.orders?.find(row=>row[0]===b.round)||[]
                        await service.send('order',{id,round:b.round,skill,target})
                    }
                    const {id,battle}=service.data.room
                    if(battle.winner!==0||service.data.best[stage]!==battle.rounds.length)
                        throw Error('API playthrough lost at stage '+(stage+1))
                    if(service.data.stage!==Math.min(stage+1,service.data.stages.length-1))
                        throw Error('Unexpected next stage after '+(stage+1))
                    await service.send('leave',{id})
                }
                await service.send('profile')
                return service.data.best
            },plans)
            assert.equal(wins.length,plans.length)
            console.log('Story progression',wins.length,'wins in',wins.reduce((a,b)=>a+b,0),'rounds')
        }
        await wait('storyRoute')
        await wait('storyMenu')
        await absent('towerManuals','worldBtn','ferryDeploy','inkMenuBtn')
    }
    async function grid(){
        const {cells,keys}=await page.evaluate(()=>{
            const list=control('storyList').children
            return {
                cells:list.filter(n=>/^storyStage\d+$/.test(n.name)).map(n=>[Number(n.name.slice(10)),n.x,n.y]),
                keys:list.filter(n=>n.name.startsWith('storyPage')).map(n=>
                    [n.name,n.x-n.width/2,n.x+n.width/2,n.getComponent(cc.Button).interactable]).sort((a,b)=>a[1]-b[1])
            }
        })
        const first=cells[0][0]
        const count=Math.min(perPage,total-first)
        assert.equal(first%perPage,0)
        assert.equal(new Set(cells.map(c=>c[1])).size,Math.min(3,count))
        assert.equal(new Set(cells.map(c=>c[2])).size,Math.ceil(count/3))
        assert.deepEqual(cells.map(c=>c[0]),Array.from({length:count},(_,i)=>first+i))
        assert.deepEqual(keys.map(k=>k[0]),['storyPageBack',...Array.from({length:pages},(_,i)=>'storyPage'+i),'storyPageNext'])
        assert.equal(keys[0][3],first>0)
        assert.equal(keys.at(-1)[3],first+count<total)
        keys.slice(1).forEach((k,i)=>assert(k[1]>=keys[i][2],k[0]+' overlaps '+keys[i][0]))
        await page.waitForFunction(()=>control('storyList').children.filter(n=>/^storyStage\d+$/.test(n.name))
            .every(n=>n.getChildByName('beast').getComponentsInChildren(cc.Sprite).some(s=>s.spriteFrame?.textureLoaded())))
        return first
    }
    async function choose(index){
        if(!await visible('storyMap'))await tap('storyStages')
        await wait('storyMap')
        // Some entries reopen the previously selected page.
        const pageStart=await grid()
        const pageIndex=Math.floor(index/perPage),distance=pageIndex-pageStart/perPage
        if(Math.abs(distance)>1)await tap('storyPage'+pageIndex)
        else if(distance)await tap(distance>0?'storyPageNext':'storyPageBack')
        if(distance)assert.equal(await grid(),pageIndex*perPage)
        await tap('storyStage'+index)
        await absent('storyMap')
        await wait('storyDeploy')
        const name=await page.evaluate(i=>__require('ShanhaiService').currentStory().data.stages[i].name,index)
        assert((await labels('storyRoute')).includes(name),'selected wrong stage, expected '+name)
    }
    async function verifyContacts(){
        const [actual,expected]=await page.evaluate(()=>{
            const b=__require('ShanhaiService').currentStory().data.room.battle
            const round=b.rounds[window.storyRound-1]
            return [window.storyHits,round.events.flatMap(e=>e.hits.map(h=>[e.hero,h.target,h.at,h.kind,h.hp,h.rage]))]
        })
        assert(expected.length)
        assert.deepEqual(actual,expected,'rendered impacts differ from the server report')
        contacts+=actual.length
    }
    async function guide(button,name){
        await tap(button)
        await wait('duelGuide')
        const readable=await page.evaluate(()=>{
            const {stages,stage,room}=__require('ShanhaiService').currentStory().data
            const {hint,tip}=stages[room?.stage??stage]
            const lines=control('duelGuide').getComponentsInChildren(cc.Label).map(l=>l.string)
            return lines.some(l=>l.includes(hint))&&lines.some(l=>l.includes(tip))&&
                (hint.length+tip.length<=42||!lines.some(l=>l.includes(hint)&&l.includes(tip)))
        })
        assert(readable,'long encounter rule and counter should be on separate lines')
        await shot(name)
        await tap('duelUnderstood')
        await absent('duelGuide')
    }
    async function ready(index){
        await wait('shanhaiBattle')
        await wait('duelOrders',60000)
        await absent('duelReveal','duelResult','storySpeed')
        const units=await page.evaluate(i=>{
            const {stages,beasts}=__require('ShanhaiService').currentStory().data
            return stages[i].foes.map(n=>{
                const id=-1-n,body=control('duelist'+id)
                const drawn=body?.getComponentsInChildren(cc.Sprite).some(s=>s.spriteFrame?.textureLoaded())
                return [beasts[n],!!control('duelUnit'+id),!!words('vitals'+id)?.includes(beasts[n]),!!drawn]
            })
        },index)
        assert.equal(units.length,5)
        for(const [name,...checks] of units)assert.deepEqual(checks,[true,true,true],'missing control, label or sprite at stage '+(index+1)+' '+name)
    }
    async function reveal(first,capture){
        await wait('duelReveal')
        await wait('storySpeed')
        if(first)await tap('storySpeed')
        assert.match(await labels('storySpeed'),/2/,'double speed should last across rounds')
        if(capture)await shot(capture,180)
        step='waiting for orders or result'
        await page.waitForFunction(()=>!!control('duelOrders')||!!control('duelResult'),null,{timeout:60000})
        await absent('duelReveal')
        await verifyContacts()
    }
    async function retreat(){
        await tap('duelResign')
        await tap('duelSurrender')
        await page.waitForFunction(()=>!control('shanhaiBattle')&&!!control('storyDeploy'))
    }
    async function victory(){
        assert(!winPlan.move&&!winPlan.spirit,'first route must use the default formation')
        let rounds=0
        while(rounds<20&&!await visible('duelResult')){
            const [,skill=0,id=0]=winPlan.orders?.find(o=>o[0]===rounds+1)||[]
            if(skill){
                await tap('duelSkill'+skill)
                await tap('duelUnit'+id)
                await tap('duelLock')
            }else await tap('duelPass')
            await reveal(!rounds,rounds===2?'third':null)
            rounds++
        }
        await wait('duelResult')
        assert.equal((await save()).best[destination],rounds)
        return rounds
    }
    try{
        const all=process.env.SHANHAI_ALL==='1'
        const finale=process.env.SHANHAI_LAST==='1'
        await login(all||finale||balance||bridge)
        if(balance){
            const index=balance===1?9:23
            await choose(index)
            await tap('storyDeploy')
            await ready(index)
            await page.waitForFunction(()=>control('abyssTerrace')?.getComponent(cc.Sprite)?.spriteFrame?.textureLoaded())
            const read=async n=>{
                const line=await page.evaluate(()=>__require('ShanhaiService').currentStory().data.room.forecast)
                assert(line&&(await labels('duelOrders')).includes(line),'missing live forecast '+line)
                await shot('forecast-'+(index+1)+'-'+n)
                return line
            }
            const first=await read(1)
            await tap('duelPass')
            await reveal(true)
            assert.notEqual(await read(2),first)
            await retreat()
            assert.equal((await save()).best.length,total)
            assert.deepEqual(errors,[])
            console.log(width+'×'+height+' route '+balance+' and two live forecasts passed')
            return
        }
        if(bridge){
            await choose(destination)
            await tap('storyDeploy')
            await ready(destination)
            await victory()
            await wait('storyNext')
            await shot('yinglong')
            await tap('storyNext')
            await ready(destination+1)
            await tap('duelPass')
            await reveal(true)
            const saved=await save()
            await login()
            await ready(destination+1)
            assert.deepEqual(await save(),saved)
            await shot('resumed')
            await retreat()
            assert.equal((await save()).best.length,destination+1)
            assert.deepEqual(errors,[])
            console.log('Yinglong victory, Hujiao unlock and round 2 restore passed;',contacts,'contacts')
            return
        }
        if(finale){
            await choose(last)
            await shot('final-home')
            await guide('storyMechanic','final-mechanic')
            await tap('storyDeploy')
            await ready(last)
            for(let i=0;i<20&&!await visible('duelResult');i++){
                await tap('duelPass')
                await reveal(!i)
            }
            await wait('storyArrange')
            await absent('storyNext')
            assert.equal((await save()).best.length,last)
            assert((await labels('duelResult')).includes('负'))
            await shot('defeat')
            await tap('storyRetry')
            await ready(last)
            const rounds=await victory()
            await absent('storyNext')
            assert((await labels('duelResult')).includes(total+' 阵尽破'))
            await shot('victory')
            const best=(await save()).best
            assert.equal(best[last],rounds)
            await tap('duelReview')
            await wait('duelReportBack')
            const target=await page.evaluate(()=>{
                const {room}=__require('ShanhaiService').currentStory().data
                return room.battle.rounds.findIndex(t=>t.events.some(e=>e.hero===-room.stage-1&&e.kind==='ultimate'))
            })
            assert(target>=0,'expected a lord ultimate to review')
            for(let i=rounds-1;i>target;i--)await tap('duelPrevious')
            assert((await labels('duelReviewSheet')).includes(expansion.at(-1).ultimate))
            await shot('final-report')
            await tap('duelReplay')
            await wait('duelReveal')
            await wait('duelReportBack',60000)
            await verifyContacts()
            await tap('duelReportBack')
            await tap('duelFinish')
            await login()
            assert.deepEqual((await save()).best,best)
            assert.equal((await save()).stage,last)
            assert((await labels('storyProgress')).includes(total+' / '+total))
            await tap('storyStages')
            assert.equal(await grid(),(pages-1)*perPage)
            await shot('complete')
            assert.deepEqual(errors,[])
            console.log('Stage',total,'defeat, retry, victory, report replay and full save passed;',contacts,'contacts')
            return
        }
        if(all){
            for(let i=0;i<total;i++){
                await choose(i)
                await tap('storyDeploy')
                await ready(i)
                await shot('stage'+(i+1))
                await tap('duelPass')
                await reveal(true)
                await wait('duelOrders')
                if(stats)console.log('Stage',i+1,'MiB',await page.evaluate(()=>{
                    let count=0,rgba=0
                    cc.assetManager.assets.forEach(a=>{
                        if(a instanceof cc.Texture2D){count++;rgba+=a.width*a.height*4}
                    })
                    const mib=n=>Math.round(n/1048576)
                    return {textures:count,rgba:mib(rgba),heap:mib(performance.memory.usedJSHeapSize),
                        decoded:mib(storyBytes.input),collected:mib(storyBytes.collected)}
                }))
                await retreat()
                assert.equal((await save()).best.filter(Boolean).length,last,'retreat changed unlocks')
                assert.deepEqual(errors,[])
                console.log('Loaded and played one round at stage',i+1)
            }
            console.log('All',total,'stages passed;',contacts,'contacts')
            return
        }

        assert.equal((await save()).best.length,0)
        await shot('home')
        await guide('storyMechanic','mechanic')
        await tap('storyStages')
        await wait('storyMap')
        await shot('stages')
        assert.equal(await grid(),0)
        await tap('storyStage1')
        assert(await visible('storyMap'),'stage two opened before the first win')
        for(let i=1;i<pages;i++){
            await tap('storyPageNext')
            assert.equal(await grid(),perPage*i)
            if(i>=5)await shot('map-'+(i+1))
        }
        await shot('last-page')
        await tap('storyStage'+last)
        assert(await visible('storyMap'),'final stage opened before the first win')
        await shot('locked')
        await tap('storyPageBack')
        assert.equal(await grid(),(pages-2)*perPage)
        await tap('storyPage'+(pages-1))
        assert.equal(await grid(),(pages-1)*perPage)
        await choose(0)

        // Cancel a roster edit, then change the guardian and persist the five seats.
        await tap('storyTeam')
        await wait('duelFormation')
        await tap('storyRoster')
        await tap('duelCell2')
        await tap('duelHero10003')
        const name=id=>page.evaluate(id=>__require('ShanhaiService').currentStory().data.rules.heroes.find(h=>h.id===id).name,id)
        assert((await labels('duelCell2')).includes(await name(10003)))
        await tap('duelBack')
        await absent('duelFormation')
        await tap('storyTeam')
        assert((await labels('duelCell2')).includes(await name(10001)))
        await tap('duelSpiritMenu')
        await tap('duelSpirit4')
        await shot('team')
        await tap('duelSave')
        await absent('duelFormation')
        const draft=await save()
        assert.equal(draft.spirit,4)
        assert.deepEqual(draft.team,[10001,10010,10034,10007,10002])
        assert.deepEqual(draft.cells,[2,3,6,8,5])

        await tap('storyDeploy')
        await ready(0)
        for(const id of draft.team)await wait('duelUnit'+id)
        await shot('battle')
        await guide('duelInstruct','guide')
        await tap('duelSkill1')
        await tap('duelUnit-1')
        assert.match(await labels('duelOrders'),/九尾狐/)
        await shot('target')
        // Lose both transport responses after MySQL committed the first turn.
        // The manual reconnect must retrieve exactly one immutable reveal.
        const lost=[]
        if(process.env.SHANHAI_DISCONNECT)await page.route('**/story/order',async route=>{
            if(route.request().method()!=='POST'||lost.length===2)return route.continue()
            const reply=await route.fetch()
            const {data}=await reply.json()
            lost.push([route.request().postDataJSON().requestId,data.rev,data.room?.battle.rounds.length])
            await route.abort('failed')
        })
        await tap('duelLock')
        if(process.env.SHANHAI_DISCONNECT){
            await wait('storyReconnect')
            await shot('interrupted')
            assert.equal(lost.length,2)
            assert.deepEqual(lost[0],lost[1])
            assert.equal(lost[0][2],1)
            assert.equal((await save()).round,1)
            await tap('storyReconnect')
            assert.equal((await save()).round,2)
        }
        await reveal(true,'strike')
        let rounds=1
        while(!await visible('duelResult')&&rounds<20){
            await tap('duelPass')
            await reveal(false,rounds===2?'ultimate':null)
            rounds++
        }
        await wait('duelResult')
        assert(await visible('storyNext'),'opening battle did not unlock stage two')
        await wait('duelFinish')
        await shot('result')
        await tap('duelReview')
        await wait('duelReportBack')
        await shot('review')
        await tap('duelPrevious')
        await tap('duelEvent0')
        await wait('duelDetailBack')
        await shot('detail')
        await tap('duelDetailBack')
        await absent('duelDetail')
        await tap('duelReplay')
        await wait('duelReveal')
        await wait('duelReportBack',60000)
        await verifyContacts()
        await tap('duelReportBack')
        await tap('storyNext')
        await wait('storyCoverage')
        await tap('duelSave')
        await ready(1)
        await shot('second')
        const pending=await save()
        await login()
        assert.equal((await save()).id,pending.id)
        // An unfinished campaign now resumes directly after login.
        await ready(1)
        await tap('duelResign')
        await tap('duelContinue')
        await absent('duelSurrender')
        await retreat()
        await login()
        const progress=await save()
        assert.equal(progress.best[0],rounds)
        assert.equal(progress.best.filter(Boolean).length,1)
        assert.equal(progress.stage,1)
        for(const k of ['team','cells','spirit'])assert.deepEqual(progress[k],draft[k])
        await tap('storyStages')
        await shot('unlocked')
        await choose(1)
        assert.deepEqual(errors,[])
        console.log(width+'×'+height+' Shanhai opening won in '+rounds+' rounds. Screenshots in '+out)
    }catch(e){
        const labels=await page.evaluate(()=>words('shanhaiBattle')||words('FerryMap')).catch(()=>null)
        console.error(step,errors.slice(0,4),labels)
        await shot('error',0).catch(()=>{})
        throw e
    }finally{await page.close()}
}
async function main(){
    const [width,height]=(process.env.BRUSH_SIZE||'1280x720').split('x').map(Number)
    assert(width>0&&height>0,'BRUSH_SIZE must be widthxheight')
    const args=['--enable-unsafe-swiftshader']
    if(stats)args.push('--enable-precise-memory-info')
    const browser=await chromium.launch({channel:'chrome',args})
    try{await play(browser,width,height)}
    finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
