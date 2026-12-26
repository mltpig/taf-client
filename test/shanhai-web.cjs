// BRUSH_URL points at the Web Mobile build. Set BRUSH_SIZE=844x390 for a phone viewport.
// The default run plays the opening battle from a fresh save. SHANHAI_ALL=1
// clears stages 1–29 via real API commands, then plays one round on each map.
// SHANHAI_BALANCE=1 or 2 plays a complete server route, then checks live hints.
// SHANHAI_LAST=1 checks defeat, retry, all-clear and best-time persistence.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const os=require('node:os')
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
    const balance=Number(process.env.SHANHAI_BALANCE||0)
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
        await page.waitForFunction(()=>control('loginBtn')&&__require('ShanhaiService').currentStory()?.data)
        // Forged local saves must have no effect on the selected stage or progression.
        await page.evaluate(()=>{
            const uid=__require('PlayerManager').default.uid
            localStorage.setItem('modu.shanhai.1.user.'+uid,JSON.stringify({stage:29,best:Array(30).fill(1)}))
        })
        if(clearStages){
            const root=process.env.DUE_SERVER||path.join(__dirname,'../../due-server')
            const paths=JSON.parse(fs.readFileSync(path.join(root,'internal/pvp/testdata/story-routes.json'),'utf8'))
            const plans=paths.slice(0,balance?30:29).map(pair=>pair[balance===2?1:0])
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
                    for(let i=0;i<20&&service.data.room.phase==='playing';i++){
                        const {battle:b,id,forecast}=service.data.room
                        if(forecast&&/[{}]/.test(forecast))throw Error('Unresolved forecast at '+stage)
                        const [,skill=0,target=0]=plan.orders?.find(row=>row[0]===b.round)||[]
                        await service.send('order',{id,round:b.round,skill,target})
                    }
                    const {id,battle}=service.data.room
                    if(battle.winner!==0||service.data.best[stage]!==battle.rounds.length)
                        throw Error('API playthrough lost at stage '+(stage+1))
                    await service.send('leave',{id})
                }
                await service.send('profile')
                return service.data.best
            },plans)
            assert.equal(wins.length,plans.length)
            console.log('Story progression',wins.length,'wins in',wins.reduce((a,b)=>a+b,0),'rounds')
        }
        await tap('loginBtn')
        await wait('storyDeploy')
        await wait('storyRoute')
        await wait('storyMenu')
        await absent('towerManuals','worldBtn','ferryDeploy','inkMenuBtn')
    }
    async function grid(){
        const cells=await page.evaluate(()=>Array.from({length:30},(_,i)=>{
            const n=control('storyStage'+i)
            if(!n)return null
            const p=n.convertToWorldSpaceAR(cc.v2())
            return [i,Math.round(p.x),Math.round(p.y)]
        }).filter(Boolean))
        assert.equal(cells.length,6,'each map page should have six stages')
        assert.equal(new Set(cells.map(c=>c[1])).size,3)
        assert.equal(new Set(cells.map(c=>c[2])).size,2)
        const first=cells[0][0]
        assert.deepEqual(cells.map(c=>c[0]),Array.from({length:6},(_,i)=>first+i))
        return first
    }
    async function choose(index){
        if(!await visible('storyMap'))await tap('storyStages')
        await wait('storyMap')
        // Some entries reopen the previously selected page.
        const pageStart=await grid()
        const distance=Math.floor(index/6)-pageStart/6
        for(let i=0;i<Math.abs(distance);i++)await tap(distance>0?'storyPageNext':'storyPageBack')
        await tap('storyStage'+index)
        await absent('storyMap')
        await wait('storyDeploy')
        const name=await page.evaluate(i=>__require('ShanhaiService').currentStory().data.stages[i].name,index)
        assert((await labels('storyRoute')).includes(name),'selected wrong stage, expected '+name)
    }
    async function guide(button,name){
        await tap(button)
        await wait('duelGuide')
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
    }
    async function retreat(){
        await tap('duelResign')
        await tap('duelSurrender')
        await page.waitForFunction(()=>!control('shanhaiBattle')&&!!control('storyDeploy'))
    }
    try{
        const all=process.env.SHANHAI_ALL==='1'
        const finale=process.env.SHANHAI_LAST==='1'
        await login(all||finale||balance)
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
            assert.equal((await save()).best.length,30)
            assert.deepEqual(errors,[])
            console.log(width+'×'+height+' route '+balance+' and two live forecasts passed')
            return
        }
        if(finale){
            await choose(29)
            await tap('storyDeploy')
            await ready(29)
            for(let i=0;i<20&&!await visible('duelResult');i++){
                await tap('duelPass')
                await reveal(!i)
            }
            await wait('storyArrange')
            await absent('storyNext')
            assert.equal((await save()).best.length,29)
            assert((await labels('duelResult')).includes('负'))
            await shot('defeat')
            await tap('storyRetry')
            await ready(29)
            // The default team wards its guard and denies two early ultimates.
            const plan=[[2,10002],[3,-27],[3,-27],[4,10007],[3,-27],[3,-30],[0,0],[4,10010],[3,-27]]
            for(const [i,[skill,id]] of plan.entries()){
                if(skill){
                    await tap('duelSkill'+skill)
                    await tap('duelUnit'+id)
                    await tap('duelLock')
                }else await tap('duelPass')
                await reveal(!i,i===2?'third':null)
            }
            await wait('duelResult')
            await absent('storyNext')
            assert((await labels('duelResult')).includes('三十阵尽破'))
            await shot('victory')
            await tap('duelFinish')
            await login()
            assert.equal((await save()).best[29],plan.length)
            assert.equal((await save()).stage,29)
            assert((await labels('storyProgress')).includes('30 / 30'))
            await tap('storyStages')
            assert.equal(await grid(),24)
            await shot('complete')
            assert.deepEqual(errors,[])
            console.log('Stage 30 defeat, retry, victory and saved 30/30 passed')
            return
        }
        if(all){
            for(let i=0;i<30;i++){
                await choose(i)
                await tap('storyDeploy')
                await ready(i)
                await shot('stage'+(i+1))
                await tap('duelPass')
                await reveal(true)
                await wait('duelOrders')
                await retreat()
                assert.equal((await save()).best.filter(Boolean).length,29,'retreat changed unlocks')
                assert.deepEqual(errors,[])
                console.log('Loaded and played one round at stage',i+1)
            }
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
        for(let i=1;i<5;i++){
            await tap('storyPageNext')
            assert.equal(await grid(),6*i)
        }
        await shot('last-page')
        await tap('storyStage29')
        assert(await visible('storyMap'),'stage thirty opened before the first win')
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
        assert.deepEqual(draft.team,[10001,10010,10006,10007,10002])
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
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{await play(browser,width,height)}
    finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
