// Check economy, simultaneous waves, fixed routes and restoration at a real scene
// transition. This is a state test, independent from brush-runs.cjs full runs.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18473/'
async function run(browser){
    const page=await browser.newPage({viewport:{width:1100,height:550},hasTouch:true})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.stack.slice(0,680)))
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    await page.goto(url)
    await page.waitForFunction(()=>window.__require&&window.cc&&cc.director.getScene()?.name==='login'&&
        __require('HeroManager').default.heroData.length===__require('SmithRoster').released?.length&&__require('AssetManager').default.getPrefab('awardPanel'))
    await page.evaluate(()=>{
        const mod=k=>__require(k).default
        mod('PlayerManager').initOutLine()
        window.scene=()=>mod('GameManager').getFM()?.brush
        const book=__require('BrushTypes').books[0]
        const brush={chapter:1,team:[10001,10010,10006,10007],pact:'none',rivers:true}
        mod('GameUtils').loadScene({name:'pve',type:1,mapId:String(book.mapId),waveId:String(book.waveId),customData:{brush}})
    })
    await page.waitForFunction(()=>scene()?.workshop?.open)
    const before=await page.evaluate(()=>{
        const s=scene(),w=s.workshop
        const ok=(value,msg)=>{if(!value)throw Error(msg)}
        const execute=(msg)=>ok(!msg,msg)
        const state=()=>JSON.stringify(w.save())
        const init=state(),roads=JSON.stringify(s.routePoints)
        ok(!('terrain' in s)&&!('draw' in w)&&!('price' in w),'retired tools still available')
        ok(!('paint' in s)&&!('paint' in s.field)&&!('pens' in s.plan),'retired brush commands available')
        ok(!('thread' in s)&&!('guard' in s)&&!('drill' in s),'retired combat state available')
        ok(!('coupons' in w.save())&&!('strokes' in w.save()),'retired state saved')
        ok(w.go(),'cannot sail empty')
        execute(w.recruit(3,cc.v2(-220,60)))
        ok(w.silver===100&&s.heroes.length===1,'recruitment price')
        execute(w.train(0,2))
        ok(w.train(0,1)&&w.silver===20,'branch is exclusive')
        while(w.undoable)w.undo()
        ok(state()===init,'initial state must be recoverable')
        execute(w.recruit(1,cc.v2(-355,40)))
        execute(w.recruit(0,cc.v2(-188,-39)))
        ok(w.covered(cc.v2(-260,0),2),'two-hero crossfire expected')
        ok(!w.covered(cc.v2(-410,40),2),'single-hero position cannot trigger crossfire')
        ok(roads===JSON.stringify(s.routePoints),'hiring must preserve every road')
        execute(w.go())
        ok(!w.open&&!w.undoable&&w.move(0,cc.v2()),'combat must lock changes')
        s.since=4
        const pay=w.worth,cash=w.silver,left=s.remaining
        s.rush()
        ok(s.wave===2&&s.remaining>left&&w.rushes===1&&w.silver===cash+pay+10,'early tide must preserve the queue')
        s.rush()
        ok(s.wave===2&&w.rushes===1,'cannot double collect')
        window.snap=()=>{
            const v=scene()
            return {build:v.workshop.save(),life:v.life,road:v.routePoints.map(a=>a.map(p=>[p.x,p.y])),automatic:v.automatic}
        }
        const untilCamp=()=>{
            for(let j=0;j<300&&!w.open;j++){
                ok(!s.fm.isPause,'unexpected pause between waves')
                s.since=60
                s.progress(.05)
                for(const m of s.enemies.slice())if(!m.isDead)s.hit(s.heroes[0],m,1e8,'cross')
            }
        }
        untilCamp()
        ok(w.open&&w.next===3&&!s.arts.choices,'merged waves must lead directly to camp')
        ok(!w.undoable,'cannot refund a previous camp')
        execute(w.train(0,2))
        execute(w.move(1,cc.v2(-241,83)))
        ok(roads===JSON.stringify(s.routePoints),'changing formation must not alter a path')
        execute(w.go())
        ok(s.wave===3&&s.started&&!s.fm.isPause,'battle resume')
        untilCamp()
        ok(w.open&&w.next===6&&!('owned' in s.schools)&&!('style' in s),'unexpected reward before captain')
        execute(w.go())
        const expected=snap()
        const slots=s.checkpoint.enemy.length
        s.harm(6);s.progress(.05)
        ok(s.ended&&!s.won,'loss not settled')
        window.old=s
        const score=__require('BrushTypes').best(1)
        s.retryWave()
        return {expected,slots,score}
    })
    await page.waitForFunction(()=>scene()!==old&&scene()?.practice&&scene()?.hud)
    const after=await page.evaluate(()=>{
        const s=scene(),received=snap()
        s.startFight()
        const wave=s.wave,slots=s.remaining
        s.since=60;s.progress(.05)
        for(const m of s.enemies.slice())if(!m.isDead)s.hit(s.heroes[0],m,1e8,'cross')
        s.progress(.05)
        return {received,slots,wave,won:s.won,record:__require('BrushTypes').best(1)}
    })
    assert.deepEqual(errors,[])
    assert.deepEqual(after.received,before.expected)
    assert.equal(after.slots,before.slots)
    assert.equal(after.wave,6)
    assert(after.won)
    assert.deepEqual(before.score,after.record)
    console.log('River passage passed: economy, undo, early wave, preserved rosters, upgrades, uninterrupted waves, roads and isolated practice.')
}
async function main(){
    const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
    try{await run(b)}finally{await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
