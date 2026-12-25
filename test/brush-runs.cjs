// Accelerate simulation and collision ticks only in a disposable browser.
// No changes to party stats, wave contents, rewards, cooldowns or damage.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const openingOnly=process.argv.includes('--opening')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18473/'
const chapters=(process.env.BRUSH_RUNS||'1,2,3,4,5,6,7,8,9').split(',').map(Number)
const pact=process.env.BRUSH_PACT||'none'
const chase=process.env.BRUSH_CHASE==='1'
const trial=process.env.BRUSH_TRIAL==='1'||process.argv.includes('--trials')
const party=process.env.RIVER_SQUAD?.split(',').map(Number)
if(party)assert(party.length===(pact==='solo'?2:4)&&new Set(party).size===party.length)
const layout=process.env.RIVER_LAYOUT||(process.argv.includes('--rivers')?'mixed':'')
const rush=process.env.RIVER_RUSH==='1'
const rescue=process.env.RIVER_RESCUE==='1'
const seed=Number(process.env.BRUSH_SEED)||0
async function run(browser,chapter){
    const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.stack.slice(0,650)))
    page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_FAILED'))errors.push(m.text().slice(0,220))})
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    try{
        await page.goto(url)
        await page.waitForFunction(()=>window.__require && window.cc && cc.director.getScene()?.name==='login' &&
            __require('HeroManager').default.heroData.length===__require('SmithRoster').released?.length && __require('AssetManager').default.getPrefab('awardPanel'))
        await page.evaluate(({chapter,pact,trial,layout,party})=>{
            window.mod=k=>__require(k).default
            mod('PlayerManager').initOutLine()
            window.scene=()=>mod('GameManager').getFM()?.brush
            const book=__require('BrushTypes').books[chapter-1]
            const team=party||(pact==='solo'?[10001,10010]:[10001,10010,10006,10007])
            const ledger=__require('InkEvolution')
            window.prior=ledger.ledger().bag.length
            const brush={chapter,team,pact}
            if(layout)brush.rivers=true
            if(trial)brush.trial=__require('BrushTypes').trials.find(t=>t.chapter===chapter).id
            mod('GameUtils').loadScene({name:'pve',type:1,mapId:String(book.mapId),waveId:String(book.waveId),customData:{brush}})
        },{chapter,pact,trial,layout,party})
        await page.waitForFunction(()=>scene()?.hud)
        await page.evaluate(({chase,seed,layout,rush,rescue})=>{
            window.chase=chase
            const s=scene()
            if(seed){
                let roll=seed>>>0
                Math.random=()=>((roll=(Math.imul(roll,1664525)+1013904223)>>>0)/4294967296)
            }
            window.rush=rush
            const fixed=JSON.stringify(s.routePoints)
            window.camps=[];window.decisions=[];window.studies=[]
            // Read the same live sample that the opt-in client panel receives.
            const original=s.wavePrize
            window.opening=null
            s.wavePrize=function(){
                if(s.wave===1)window.opening=s.readBalance()
                return original.call(this)
            }
            window.counters=0
            // A hidden automatic choice would leave these mechanisms installed.
            for(const [owner,names] of [
                [s,['style','letters','initialLetters','skillCount','draft','pending','waitingOffer','pickStyle','learn']],
                [s.arts,['learn','knows','choices','handSeed','owned']],
                [s.hud,['choose','offer','stylePick']],
                [s.workshop,['deal','resetDeal','reroll','take','choices','curses']],
                [s.schools,['owned']]
            ])if(owner)for(const name of names)if(name in owner)throw Error('Retired draft API '+name)
            // A player can wait for a visible strike and move an eligible hero
            // to the attacker. Use only legal points on the paper near the boat.
            window.respond=()=>{
                const target=s.harbor.active
                if(!rescue||!target||!s.shiftReady||s.fm.isPause)return
                for(const h of s.heroes)for(let i=0;i<12;i++){
                    const a=i*Math.PI/6
                    const p=cc.v2(target.node.x+79*Math.cos(a),target.node.y+79*Math.sin(a))
                    if(!s.shiftError(h,p)){
                        if(s.shift(h,p))throw Error('valid rescue rejected')
                        if(s.shiftReady)throw Error('rescue charge was not spent')
                        window.counters++
                        return
                    }
                }
            }
            window.prepare=()=>{
                const w=s.workshop
                if(!w?.open)throw Error('missing workshop')
                camps.push(w.next)
                if(layout==='edge'){
                    const corners=[[-606,-152],[-503,-152],[-415,-152],[-322,-152]]
                    for(let j=0;j<s.plan.team.length;j++)w.recruit(j,cc.v2(...corners[j]))
                }else w.recommend()
                if(!s.heroes.length)throw Error('failed to deploy')
                if(layout!=='bare'){
                    for(let i=0;i<s.heroes.length;i++)if(!s.schools.branches[i])w.train(i,layout==='ice'?2:1)
                }
                if(fixed!==JSON.stringify(s.routePoints))throw Error('deployment changed a fixed route')
                if(s.terrain||w.draw||w.price)throw Error('terrain editing is still installed')
                if(w.silver<0)throw Error('overdrawn purse')
                const err=w.go()
                if(err)throw Error(err)
            }
            if(layout)prepare()
            else s.startFight()
            if(s.place||s.shadow||s.copies!==undefined||s.shadows)throw Error('player copy API still installed')
            window.bossSeen=false
            window.phases=[]
            const phase=s.chapter.phase
            s.chapter.phase=function(m,mark,n){
                phases.push(n)
                phase.call(this,m,mark,n)
                if(n===1&&s.bossHealth>0)window.bossSeen=true
            }
            window.summary=()=>({decisions,...(layout?{layout,camps,schools:s.schools.branches,
                counters,medals:s.merits?.filter(m=>m.earned).length,silver:s.workshop.silver,rush:s.workshop.rushes}:{}),opening:window.opening,meter:s.readBalance(),waveTimes:s.waveTimes.map(t=>Math.round(t)),trial:s.plan.trial,wave:s.wave,seconds:Math.round(s.time),life:s.life,kills:s.kills,casts:s.casts,
                studies,jade:s.inkEarned,combos:s.combos,bossSeen,phases,win:s.won,gifts:s.prize.gifts,board:s.harbor.hits.length,prevent:s.harbor.prevented,team:s.heroes.length,ended:s.ended})
        },{chase,seed,layout,rush,rescue})
        let result
        for(let i=0;i<285;i++){
            result=await page.evaluate(()=>{
                const s=scene()
                for(let j=0;j<106&&!s.ended;j++){
                    if(s.workshop?.open){prepare();continue}
                    if(s.fm.isPause){
                        const sheet=s.hud.sheet?.getChildByName('paper')
                        const study=sheet?.getChildByName('study0')
                        if(study){
                            studies.push(s.wave)
                            study.emit('click')
                            continue
                        }
                        const btn=sheet?.getChildByName(window.chase?'brushChase':'brushRest')
                        if(!btn||![6,12].includes(s.wave)||!sheet.getChildByName('brushRest')||
                            !sheet.getChildByName('brushChase')||sheet.children.some(n=>/^brush(Offer|Learn|Style|Draft|Reroll|Guest)/.test(n.name)))
                            throw Error('Unexpected interruption on wave '+s.wave)
                        decisions.push(s.wave)
                        btn.emit('click')
                    }
                    if(window.rush&&s.canRush)s.rush()
                    if(s.rivers)respond()
                    const shears=s.enemies.find(m=>!m.isDead&&s.field.get(m).spec.tag==='shears')
                    if(shears)s.snipe(shears.node)
                    s.update(.05)
                    cc.director.getCollisionManager().update(.05)
                }
                return summary()
            })
            if(result.ended||errors.length||(openingOnly&&result.opening))break
        }
        console.log(JSON.stringify({chapter,pact,seed,party,...result}))
        assert.deepEqual(errors.slice(0,3),[])
        if(openingOnly){
            assert(result.opening?.samples>0,'no opening samples')
            return
        }
        assert(result.ended,'combat stalled')
        const cfg=await page.evaluate(()=>{const t=__require('ModuTables').tables;return {drops:t.jade.dropWaves,study:t.martial.waves}})
        assert.equal(result.jade,await page.evaluate(()=>__require('InkEvolution').ledger().bag.length-prior))
        assert.equal(result.jade,cfg.drops.filter(w=>w<result.wave||w===result.wave&&result.win).length)
        assert.deepEqual(result.studies,cfg.study.filter(w=>w<result.wave))
        assert.equal(new Set(result.decisions).size,result.decisions.length,'multiple choices in one break')
        assert.deepEqual(await page.evaluate(()=>{
            const cp=scene().checkpoint
            return ['arts','style','hand'].filter(key=>key in cp).concat(cp.river&&'owned' in cp.river?['owned']:[])
        }),[])
        if(result.win){
            if(layout){
                assert.deepEqual(result.camps,[1,3,6,9,12,15,18])
                if(rush)assert(result.rush>0)
            }
            assert(result.wave===18&&result.bossSeen&&result.life>0)
            assert(result.waveTimes.length===18&&result.meter.phase===6&&result.meter.samples>0)
            assert.deepEqual(result.phases,[1,2,3])
        }
        const saved=await page.evaluate(()=>__require('BrushTypes').best(scene().plan.trial||scene().plan.chapter))
        assert.equal(saved.wins,Number(result.win))
        if(layout)assert.equal(await page.evaluate(()=>__require('BrushTypes').medalCount(__require('BrushTypes').best(scene().plan.trial||scene().plan.chapter))),result.medals)
        assert.equal(!!saved.ticket,!trial&&result.win)
        if(trial)assert.equal(await page.evaluate(()=>__require('BrushTypes').best(scene().plan.chapter).wins),0)
        assert.equal(saved.wave,result.wave)
        assert.equal(saved.kills,result.kills)
    }finally{await page.close()}
}
async function main(){
    const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
    try{for(const n of chapters)await run(b,n)}finally{await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
