// Run against a local Web Mobile client. For isolated layout tuning before
// rebuilding, BRUSH_PREVIEW=1 loads the book and shared UI into an old build.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {chromium}=require('playwright-core')
const url=process.env.BRUSH_URL || 'http://127.0.0.1:18473/'
const out=process.env.BRUSH_OUT || '/tmp/brush-book'
const preview=process.env.BRUSH_PREVIEW==='1'
fs.mkdirSync(out,{recursive:true})
function source(name) {
    const ts=require('typescript')
    return ts.transpileModule(fs.readFileSync('assets/scripts/app/module/pve/'+name+'.ts','utf8'),
        {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES5}}).outputText
}
async function check(browser,width,height) {
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.stack.slice(0,600)))
    page.on('console',m=>{if (m.type()==='error'&&!m.text().includes('ERR_FAILED'))errors.push(m.text().slice(0,150))})
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    page.setDefaultTimeout(12000)
    try {
        await page.goto(url)
        await page.waitForFunction(()=>window.__require && __require('HeroManager').default.heroData.length===19 && __require('AssetManager').default.getPrefab('awardPanel'))
        await page.evaluate(()=>{
            __require('PlayerManager').default.initOutLine()
            __require('GameUtils').default.loadScene({type:0,name:'main'})
        })
        await page.waitForFunction(()=>cc.director.getScene().name==='main'&&cc.find('Canvas'))
        await page.waitForTimeout(400)
        await page.evaluate(js=>{
            const find=window.find=(key,n=cc.find('Canvas'))=>{
                if(!n.activeInHierarchy)return
                if(n.name===key)return n
                for(const c of n.children){const p=find(key,c);if(p)return p}
            }
            let Book
            if(js) {
                const loaded={}
                for (const [name,code] of js) {
                    const mod=loaded[name]={}
                    new Function("exports","require",code)(mod,k=>loaded[k.split('/').pop()] || __require(k.split('/').pop()))
                }
                Book=loaded.BrushBook.default
                window.catalog=loaded.BrushTypes
                window.inkLedger=loaded.InkEvolution
            } else Book=__require('BrushBook').default
            if(!js)window.catalog=__require('BrushTypes')
            if(!js)window.inkLedger=__require('InkEvolution')
            window.plans=[]
            window.openBook=opts=>new Book(cc.find("Canvas"),p=>plans.push(p),opts)
            openBook()
        },preview?['BrushTypes','BrushUi','InkEvolution','BrushGlyph','BrushRoute','BrushArts','BrushSchools','BrushPreview','BrushEvolution','BrushBook'].map(n=>[n,source(n)]):null)
        async function coords(key){
            const point=await page.evaluate(k=>{
                const n=find(k,find('BrushBook'))
                if(!n)throw Error(k+' missing')
                const p=n.convertToWorldSpaceAR(cc.v2(0,0))
                return [p.x/cc.winSize.width*innerWidth,(1-p.y/cc.winSize.height)*innerHeight]
            },key)
            const [x,y]=point
            assert(x>0 && y>0 && x<width && y<height,key)
            return point
        }
        async function tap(key){
            const [x,y]=await coords(key)
            await page.touchscreen.tap(x,y)
            await page.waitForTimeout(105)
        }
        async function swap(from,to){
            const cdp=await page.context().newCDPSession(page)
            const [[x,y],[u,v]]=await Promise.all([coords('slot'+from),coords('slot'+to)])
            const send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
            try {
                await send('touchStart',[{x,y}])
                await send('touchMove',[{x:(x+u)/2,y:(y+v)/2}])
                await send('touchMove',[{x:u,y:v}])
                await send('touchEnd',[])
                await page.waitForTimeout(105)
            } finally {await cdp.detach()}
        }
        const labels=()=>page.evaluate(()=>find('BrushBook').getComponentsInChildren(cc.Label)
            .filter(l=>l.node.activeInHierarchy).map(l=>l.string).join('|'))
        async function shot(key) {
            await page.waitForTimeout(260)
            const outside=await page.evaluate(()=>{
                const labels=find('BrushBook').getComponentsInChildren(cc.Label)
                return labels.filter(l=>{
                    const b=l.node.getBoundingBoxToWorld()
                    return l.node.activeInHierarchy && (b.x<0||b.y<0||b.xMax>cc.winSize.width||b.yMax>cc.winSize.height)
                }).map(l=>l.string)
            })
            assert.deepEqual(outside,[])
            await page.screenshot({path:out+'/'+width+'-'+key+'.png'})
        }
        await shot('overview')
        const guide=async()=>{
            await tap('brushInfo')
            const detail=await labels()
            await tap('brushInfoBack')
            return detail
        }
        const icons=()=>page.evaluate(()=>{
            const p=find('chapterPreview')
            return [!!find('riverPath'),!!find('glyph-play',find('brushStart')),
                !!find('glyph-swap',find('brushTeam')),!!find('glyph-drop',find('brushEvolution')),
                !!find('incoming',p),!!find('boat',p),!!find('glyph-shield',p),
                find('voyage',p).children.filter(n=>n.name==='glyph-heart').length]
        })
        assert.deepEqual(await icons(),[true,true,true,true,true,true,true,6])
        assert.doesNotMatch(await labels(),/灯火耗尽|推荐默认|扑灯|打破信匣/)
        assert.match(await guide(),/送阿禾回家.*18 波.*6 格灯火耗尽.*首发.*第 3 波.*第 6 波/)
        for(let n=1;n<=9;n++){
            await tap('chapter'+n)
            assert.equal(await page.evaluate(n=>{
                const active=find('chapter'+n)
                return !!find('moonSeal',active)&&!!find('inkScroll/river'+n,find('voyage'))&&plans.length===0
            },n),true)
        }
        await tap('chapter1')
        assert.doesNotMatch(await labels(),/耐久|河灯|耗墨|画牢|拉线|格挡|笔力/)
        assert(await page.evaluate(()=>!find('brushPens')&&!find('brushDrill')))
        await tap('brushEvolution')
        const jadeState=()=>page.evaluate(()=>{
            const bag=inkLedger.ledger().bag
            return [bag.length,bag.filter(x=>x.owner===10010).length,inkLedger.ledger().dust]
        })
        const starter=await page.evaluate(()=>__require('ModuTables').tables.jade.starter)
        assert.deepEqual(await jadeState(),[starter,0,0])
        const ids=await page.evaluate(()=>__require('HeroManager').default.heroData.map(h=>h.id))
        assert.equal(ids.length,19)
        for(const id of ids)await coords('inkHero'+id)
        await tap('inkHero10010')
        assert.match(await labels(),/魂玉点睛.*白凝霜/)
        assert.doesNotMatch(await labels(),/灵墨|二阶|三阶/)
        assert.equal(await page.evaluate(()=>!!find('inkEvolve')),false)
        await shot('jade-empty')
        await tap('jadeAuto')
        assert.deepEqual(await jadeState(),[starter,starter,0])
        await tap('jadeSave')
        await tap('socket0')
        await tap('jadeWear')
        assert.deepEqual(await jadeState(),[starter,starter-1,0])
        await tap('jadeLoad')
        assert.deepEqual(await jadeState(),[starter,starter,0])
        await shot('jade-equipped')
        await tap('inkBack')
        await tap('brushStart')
        assert.deepEqual(await page.evaluate(()=>plans[0]),{chapter:1,pact:'none',team:[10001,10010,10006,10007]})
        await page.evaluate(()=>openBook())
        await tap('brushChapters')
        await shot('chapters')
        await tap('chapter9')
        await tap('brushTeam')
        await shot('roster')
        assert.match(await labels(),/可合招 · 冰剑碎玉/)
        const seats=()=>page.evaluate(()=>[0,1,2,3].map(i=>find('slot'+i).getComponentInChildren(cc.Label).string))
        const initial=await seats()
        const {price,cost,dust}=await page.evaluate(()=>{
            const j=__require('ModuTables').tables.jade
            const {price,dust}=j.grades[2],cost=j.cost[0]
            if(!inkLedger.deposit([],price+cost))throw Error('failed to seed jade shop')
            return {price,cost,dust}
        })
        await tap('slot1')
        await tap('brushEvolution')
        assert.deepEqual(await jadeState(),[starter,starter,price+cost])
        await tap('jadeShop')
        await tap('pick0_1')
        await tap('pick1_5')
        await tap('pick2_2')
        await shot('jade-shop')
        await tap('buyJade')
        assert.deepEqual(await jadeState(),[starter+1,starter,cost])
        const latest=()=>page.evaluate(()=>{
            const x=inkLedger.ledger().bag.at(-1)
            return [x.set,x.slot,x.grade,x.owner,x.level]
        })
        assert.deepEqual(await latest(),[1,5,2,0,0])
        await tap('jadeWear')
        await tap('jadeUp')
        assert.deepEqual(await latest(),[1,5,2,10010,1])
        assert.deepEqual(await jadeState(),[starter+1,starter+1,0])
        await shot('jade-upgrade')
        await tap('jadeWear')
        await tap('jadeDust')
        assert.deepEqual(await jadeState(),[starter+1,starter,0])
        await tap('jadeDust')
        assert.deepEqual(await jadeState(),[starter,starter,dust])
        await tap('inkBack')
        assert.deepEqual(await seats(),initial)
        assert.match(await labels(),/可合招 · 冰剑碎玉/)
        await swap(0,3)
        assert.deepEqual(await seats(),[initial[3],initial[1],initial[2],initial[0]])
        await tap('brushDefault')
        await tap('hero10010')
        assert.deepEqual(await seats(),[initial[1],initial[0],initial[2],initial[3]])
        await tap('brushDefault')
        assert.deepEqual(await seats(),initial)
        await tap('slot1')
        await tap('hero10017')
        await tap('slot2')
        assert.equal(await page.evaluate(()=>!!find('hero10033')),false)
        await tap('hero10027')
        const changed=await seats()
        await tap('brushDone')
        await tap('brushPacts')
        await shot('contracts')
        await tap('pact-solo')
        await shot('solo')
        assert.doesNotMatch(await guide(),/第 [36] 波/)
        await tap('brushPacts')
        await tap('pact-none')
        await tap('brushTeam')
        assert.deepEqual(await seats(),changed)
        await tap('brushDone')
        await tap('brushPacts')
        await tap('pact-solo')
        await tap('brushStart')
        assert.deepEqual(await page.evaluate(()=>plans[1]),{chapter:9,pact:'solo',team:[10001,10017]})
        await page.evaluate(()=>openBook())
        await tap('brushBack')
        assert(await page.evaluate(()=>!find('BrushBook') && plans.length===2))
        // Legacy wins do not reveal a passenger's ending without a ticket.
        await page.evaluate(()=>{
            for(const i of [1,2])cc.sys.localStorage.setItem('modu.brush.1.'+i,JSON.stringify({
                wave:18,wins:2,kills:285,ticket:i===2?true:undefined
            }))
            openBook()
        })
        assert.match(await labels(),/船票\s+1\s*\/\s*9/)
        await tap('brushTickets')
        assert.match(await labels(),/阿禾的船票.*等渡船靠岸/)
        assert.doesNotMatch(await labels(),/灯下的饭还热着/)
        await tap('ticket2')
        assert.match(await labels(),/陆七的船票.*老马踏月而来/)
        await shot('tickets')
        await tap('brushDone')
        assert.match(await guide(),/送阿禾回家/)
        await tap('brushTickets')
        await tap('ticket9')
        await tap('ticketVoyage')
        assert.match(await guide(),/送阿尘回家/)
        await tap('brushPacts')
        await tap('pact-resolve')
        assert.match(await guide(),/破势.*扑灯.*30%/)
        await tap('brushStart')
        assert.deepEqual(await page.evaluate(()=>plans[2]),{
            chapter:9,pact:'resolve',team:[10001,10010,10006,10007]
        })
        assert(await page.evaluate(()=>!find('BrushBook') && plans.length===3))

        // Legacy team saves retain actor order even with a retired pact and pens.
        const migrated={team:[10017,10001,10010,10006],pact:'resolve'}
        const loaded=await page.evaluate(plan=>{
            const key='modu.lamp.team'
            cc.sys.localStorage.setItem(key,JSON.stringify({...plan,pact:'mirror',pens:['seal','river']}))
            return [catalog.loadout(),JSON.parse(cc.sys.localStorage.getItem(key)),catalog.loadout()]
        },migrated)
        assert.deepEqual(loaded,[migrated,migrated,migrated])

        // Product navigation restores the last formation. Trial victories only
        // mark their own card, even when a regular chapter has already won.
        const saved={team:[10017,10001],pact:'solo'}
        const trials=await page.evaluate(saved=>{
            window.legacy=[]
            window.openPage=opts=>openBook({...opts,classic:dream=>legacy.push([dream,!!find('BrushBook')])})
            catalog.remember({...saved,chapter:2})
            cc.sys.localStorage.setItem('modu.brush.1.10002',JSON.stringify({wave:18,wins:1,kills:177}))
            openPage({page:'trials'})
            return catalog.trials
        },saved)
        assert.equal(trials.length,9)
        await shot('trials')
        const list=(await labels()).replace(/\n/g,'，')
        for(const t of trials) {
            await tap('trial'+t.id)
            assert((await labels()).includes(t.name),'selected trial must show its title')
            assert((await guide()).includes(t.hint))
            assert.equal((await icons()).pop(),t.id===10007?4:t.id===10008?3:6)
        }
        assert.match(list,/试炼\s+1\s*\/\s*9/)
        assert.deepEqual(await page.evaluate(()=>catalog.trials.filter(t=>
            !!find('glyph-check',find('trial'+t.id))
        ).map(t=>t.id)),[10002])
        await tap('trial10003')
        await tap('brushEvolution')
        await tap('inkHero10010')
        assert.match(await labels(),/魂玉点睛.*白凝霜/)
        assert.deepEqual(await jadeState(),[starter,starter,dust])
        await tap('inkBack')
        assert.equal((await labels()).replace(/\n/g,'，'),list)
        const trial=trials.find(t=>t.id===10010)
        await tap('trial'+trial.id)
        await shot('trial-overview')
        const overview=await guide()
        assert(overview.includes(trial.name)&&overview.includes(trial.hint))
        assert.match(overview,/船票\s+1\s*\/\s*9/)
        await tap('brushStart')
        assert.deepEqual(await page.evaluate(()=>plans[3]),{chapter:trial.chapter,trial:trial.id,...saved})
        await page.evaluate(()=>openPage({page:'home',chapter:1,trial:10010}))
        assert((await guide()).includes(trial.hint))
        await tap('brushChapters')
        await tap('chapter2')
        assert.match(await guide(),/送陆七回家/)
        await tap('brushPacts')
        await tap('pact-none')
        await tap('brushStart')
        assert.deepEqual(await page.evaluate(()=>plans[4]),{chapter:2,team:[10017,10001,10010,10006],pact:'none'})
        await page.evaluate(()=>openPage({page:'tickets',chapter:2}))
        assert.match(await labels(),/陆七的船票/)
        await tap('ticketVoyage')
        await tap('brushTrials')
        await tap('brushClassic')
        await page.evaluate(()=>openPage({page:'chapters'}))
        await tap('brushClassic')
        assert.deepEqual(await page.evaluate(()=>legacy),[[true,false],[false,false]])
        assert(await page.evaluate(()=>!find('BrushBook') && plans.length===5))
        assert.deepEqual(errors,[])
        console.log(width+' x '+height,'passed')
    }catch(e){console.log(errors);throw e}
    finally {await page.close()}
}
;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try {
        await check(browser,667,375)
        await check(browser,844,390)
    }finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
