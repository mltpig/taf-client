// Run only against a disposable local preview with its own account database.
const starters=require("./turn-starters.cjs")
const assert=require('node:assert/strict')
const path=require('node:path'),fs=require('node:fs')
const {chromium}=require('../scripts/medium-roster/deps.cjs')('playwright-core')
const {loginPage}=require('./account-login.cjs')
const port=Number(process.env.PVP_BASE_PORT)
assert(Number.isInteger(port)&&port>=1024&&port<65534&&port!==18080)
const api='http://127.0.0.1:'+port,url='http://127.0.0.1:'+(port+1)
const out=process.env.BRUSH_OUT||path.resolve('build/pvp-preview-'+port,'medium')
fs.mkdirSync(out,{recursive:true})
async function play(browser){
    const p=await browser.newPage({viewport:{width:1120,height:630},hasTouch:true,isMobile:true})
    p.setDefaultTimeout(30000)
    const errors=[]
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack.slice(0,550))})
    p.on('console',m=>{if(['warning','error'].includes(m.type())&&!/WebGL|deprecated|Canvas2D/.test(m.text()))console.error(m.text().slice(0,160))})
    p.on('response',r=>{if(!r.ok()&&r.status()!==304)console.error(new URL(r.url()).pathname,r.status())})
    await p.route('**/*',r=>[url,api].includes(new URL(r.request().url()).origin)?r.continue():r.abort())
    await p.addInitScript(()=>{
        window.findActive=function find(k,n=window.cc?.find?.('Canvas')){
            if(!n?.activeInHierarchy)return
            if(n.name===k)return n
            for(const c of n.children){const match=find(k,c);if(match)return match}
        }
    })
    const wait=k=>p.waitForFunction(k=>!!findActive(k),k)
    const tap=async k=>{
        await wait(k)
        const [x,y]=await p.evaluate(k=>{
            const pos=findActive(k).convertToWorldSpaceAR(cc.v2())
            return [innerWidth*pos.x/cc.winSize.width,innerHeight*(1-pos.y/cc.winSize.height)]
        },k)
        await p.touchscreen.tap(x,y)
        await p.waitForTimeout(180)
    }
    const shot=async name=>p.screenshot({path:path.join(out,name+'.png')})
    try{
        await p.goto(url)
        await wait('loginBtn')
        assert.equal(await p.evaluate(()=>__require('CloudCommand').apiBase),api+'/api/v1')
        await loginPage(p)
        await wait('storyDeploy')
        await starters.checkFresh(p)
        console.log('Login OK')
        await tap('rosterHeroes')
        await tap('rosterFilter7')
        await wait('rosterField')
        await shot('roster')
        assert.equal(await p.evaluate(()=>[10034,10035,10036,10037,10038,10039].filter(id=>findActive('rosterHero'+id)).length),6)
        await tap('rosterBack')
        await starters.signin(p)
        await starters.opening(p)
        await starters.drawFirst(p)
        const medium=await p.evaluate(async()=>{
            const r=__require('RosterService'),s=__require('ShanhaiService').currentStory()
            const j=__require('JadeService'),m=__require('ModuTables').tables.medium.map(h=>h.id)
            const {pool,storySupport,compose}=r.rosterRules()
            const medium=s.data.formation.team.find(x=>m.includes(x))
            if(medium!==10034||!r.ownsHero(medium))throw Error('missing starter medium')
            // The starter team is already permanent. Change only one other
            // slot and keep the starter medium in both saved modes.
            const other=[...storySupport,...pool].find(x=>!m.includes(x)&&!r.ownsHero(x)&&r.rosterProfile().heroes[x].shards<compose)
            await r.rosterAction({op:'choose',id:other})
            if(!r.ownsHero(other)||r.rosterProfile().choices!==0)throw Error('first choice not recruited')
            const order=s.data.formation.team.map(id=>id===10007?other:id)
            await s.send('select',{stage:0})
            await s.send('save',{team:order,cells:s.data.formation.cells})
            await j.refreshJade()
            return {medium,other,order}
        })
        console.log('Recruitment OK',medium)
        await tap('storyTeam')
        await wait('duelMediumGuide')
        await shot('formation')
        await tap('duelMediumGuide')
        await wait('mediumGuideBack')
        await shot('guide')
        await tap('mediumGuideBack')
        await tap('duelSave')
        await p.waitForFunction(()=>!findActive('storySending')&&!findActive('shanhaiFormation'))
        await tap('storyDeploy')
        await wait('duelReveal')
        console.log('Battle running')
        await shot('field')
        await p.waitForFunction(()=>findActive('duelAction')?.getComponent(cc.Label).string.includes('开阵'),undefined,{timeout:55000})
        await p.waitForFunction(()=>!!findActive("cinemaField"))
        await p.waitForTimeout(1120)
        await shot('awaken')
        await tap('storySpeed')
        await tap('storySpeed')
        await wait('duelDone')
        await shot('done')
        const report=await p.evaluate(()=>{
            const b=__require('ShanhaiService').currentStory().data.room.battle
            const acts=b.rounds.flatMap(r=>r.events)
            const damage=[0,1].map(side=>{
                const hits=b.rounds.flatMap(t=>t.actions).flatMap(a=>a.events)
                    .filter(e=>Number(e.hero<0)===side).flatMap(e=>e.hits)
                const extra=b.rounds.flatMap(t=>t.actions).flatMap(a=>a.changes||[])
                    .filter(c=>c.side===side&&['feather','bell','lamp','thunder'].includes(c.reason))
                const sum=hits.reduce((n,h)=>n+h.damage,0)+extra.reduce((n,v)=>n+Math.abs(v.amount),0)
                const text=findActive('duelTotalsDamage'+side).getComponent(cc.Label).string
                if(!text.endsWith(' '+sum))throw Error(text+' expected '+sum)
                return sum
            })
            for(const t of b.rounds){
                const count=t.start.filter(u=>u.hp>0).length
                if(t.queue?.length!==count||t.events[0].hero!==t.queue[0])throw Error('invalid action queue')
            }
            return {damage,winner:b.winner,open:acts.flatMap(e=>e.frame.opened||[]),targets:Math.max(...acts.map(e=>e.frame.events.length)),
                actions:acts.length,rounds:b.rounds.length,normal:acts.filter(e=>e.kind==='normal').length}
        })
        console.log('Automatic battle',report)
        assert(report.open.includes(medium.medium)&&report.normal>0&&report.targets>1)
        await tap('duelReview')
        await wait('duelReviewSheet')
        await tap('duelReplay')
        await wait('duelReviewSheet')
        await tap('duelReportBack')
        await tap('duelFinish')
        await p.waitForFunction(()=>!findActive('shanhaiBattle')&&!findActive('storySending'))
        await p.reload()
        await loginPage(p)
        assert.deepEqual(await p.evaluate(()=>__require('ShanhaiService').currentStory().data.formation.team),medium.order)
        const saved=await p.evaluate(()=>__require('RosterService').rosterProfile())
        assert.equal(saved.draws,10)
        assert.equal(saved.tickets,53+3) // Third story win also completes a weekly task.
        assert.deepEqual(errors,[])
        console.log('Replay and re-login OK')
        const hunt=await p.evaluate(async()=>{
            const j=__require('JadeService'),r=__require('RosterService')
            const {team,cells}=__require('ShanhaiService').currentStory().data.formation
            if(!team.every(r.ownsHero))throw Error('team still has a trial guest')
            await j.refreshJade()
            await j.saveHunt({...j.savedHunt(),team,cells})
            const b=await j.startHunt(0,0)
            const brush=j.huntPlan(b),book=__require('ModuTables').tables.chapters[brush.chapter-1]
            __require('GameUtils').default.loadScene({name:'pve',type:__require('FightEnum').SCENETYPE.pve,
                mapId:String(book.mapId),waveId:String(book.waveId),customData:{brush}})
            return {casts:b.events.length,team:b.team,opened:b.events.flatMap(e=>e.frame.opened||[])}
        })
        console.log('Abyss',hunt)
        assert.deepEqual(hunt.team,medium.order)
        assert(hunt.casts>0)
        await wait('huntStatus')
        await p.waitForFunction(()=>!!findActive('cinemaField'),undefined,{timeout:28000})
        await shot('abyss')
        assert.deepEqual(errors,[])
    }catch(e){
        await shot('failed').catch(()=>{})
        throw e
    }
}
;(async()=>{
    const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-unsafe-swiftshader']})
    try{await play(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
