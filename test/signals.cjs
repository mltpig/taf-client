// Exercise the built game's signal lifetimes on the same clock as its combat.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18473/'

async function run(browser){
    const page=await browser.newPage({viewport:{width:1200,height:650},hasTouch:true})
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
    await page.evaluate(()=>{
        const s=scene(),w=s.workshop,v=s.signals
        const ok=(value,msg)=>{if(!value)throw Error(msg)}
        const roads=JSON.stringify(s.routePoints)
        ok(v&&!w.recruit(1,cc.v2(-355,40))&&!w.go(),'failed to deploy')
        const path=s.paths[1]
        let warnings=0,currents=0
        for(const [g,count] of [[v.front,()=>warnings++],[v.water,()=>currents++]]){
            const fill=g.fill
            g.fill=function(){count();return fill.call(this)}
        }
        const check=()=>{warnings=currents=0;v.tick(.05)}
        check()
        ok(currents&&s.forecast(3).length&&!warnings,'upcoming gate not marked')
        s.progress(.05)
        const m=s.enemies[0]
        ok(m,'opening enemy missing')
        s.progress(.05);s.progress(.05)
        const f=s.field
        f.get(m).along=f.length(f.get(m).path)-58
        m.node.setPosition(f.ahead(m,0))
        check()
        ok(warnings&&currents,'missing last approach')
        s.status(m,'freeze',1.3)
        check()
        ok(!warnings&&!v.leaders.size,'warning should stop when attacker freezes')
        s.status(m,'freeze',0)
        check()
        ok(warnings,'warning must resume after thaw')
        const hero=s.heroes[0]
        const rigs=()=>s.canvas.getComponentsInChildren(dragonBones.ArmatureDisplay)
            .filter(d=>d.node.activeInHierarchy&&/^h\d+$/.test(d.armatureName))
        ok(!s.shift(hero,cc.v2(-140,24))&&v.move,'missing travel stroke')
        const trail=[],ellipse=v.water.ellipse
        v.water.ellipse=function(x,y,r,h){
            if(r===5&&h===4)trail.push(x)
            return ellipse.call(this,x,y,r,h)
        }
        check()
        check()
        v.water.ellipse=ellipse
        ok(trail[0]>-355&&trail[0]<trail[1]&&trail[1]<-140,'stroke tip did not advance')
        ok(!v.move.image&&!s.canvas.getChildByName('brushEcho')&&rigs().length===s.heroes.length,
            'shift duplicated the hero')
        const n=s.spawn({id:50001,tag:'normal',hp:100,path,at:0})
        for(const target of [m,n])s.hit(hero,target,1e8,'cross')
        check()
        ok(v.stamp?.node.active&&+v.number.string===2,'wrong burst reward')
        for(let i=0;i<23;i++)check()
        ok(!v.stamp.node.active&&!v.move,'stroke or stamp did not expire')
        const shears=s.spawn({id:50001,tag:'shears',hp:10000,path,at:0})
        const kills=s.kills
        ok(s.snipe(shears.node)&&shears.isDead&&s.kills===kills+1,'paper shears did not fall on tap')
        ok(!s.snipe(shears.node),'a second tap hit a dead target')
        ok(roads===JSON.stringify(s.routePoints),'signals changed the route')
        s.finish(false)
        ok(!s.signals&&!cc.isValid(v.front.node,true)&&!cc.isValid(v.water.node,true),'signals survived settlement')
    })
    // Restart while a rescue stroke is live. Scene exit may release graphics
    // components before BrushScene's own onDestroy is called.
    await page.evaluate(()=>{window.old=scene();scene().leave(true)})
    await page.waitForFunction(()=>scene()!==old&&scene()?.workshop?.open)
    await page.evaluate(()=>{
        const s=scene(),w=s.workshop
        if(w.recruit(1,cc.v2(-355,40))||w.go()||s.shift(s.heroes[0],cc.v2(-140,24)))throw Error('restart failed')
        s.leave()
    })
    await page.waitForFunction(()=>cc.director.getScene()?.name==='main')
    assert.deepEqual(errors,[])
    console.log('Signals passed: forecast, approach, freeze, multi-kill, brush stroke, expiry, settlement and scene exit.')
}
async function main(){
    const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{await run(b)}finally{await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
