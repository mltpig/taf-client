// Load the actual classic scene and compare its first admissions to the shared
// table adapter. The browser profile, random seed and simulation clock are local.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {classicCases,dailyCase}=require('./classic-balance.cjs')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18473/'
const entries=process.argv.slice(2).map(Number)
const waves={...require('../assets/resources/json/static_wave_data.json'),...require('../assets/resources/json/static_special_wave_data.json')}
async function run(browser,c){
    const page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true})
    const errors=[]
    page.on('pageerror',err=>errors.push(err.stack.slice(0,650)))
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    try{
        await page.goto(url+'?balance=1')
        await page.waitForFunction(()=>window.__require&&window.cc&&cc.director.getScene()?.name==='login'&&
            __require('HeroManager').default.heroData.length===__require('SmithRoster').released?.length&&__require('AssetManager').default.getPrefab('awardPanel'))
        await page.evaluate(({type,mapId,waveId})=>{
            window.mod=k=>__require(k).default
            mod('PlayerManager').initOutLine()
            let seed=1247
            Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
            window.scene=()=>mod('GameManager').getFM()?.pveScene
            mod('GameUtils').loadScene({name:'pve',type,mapId:String(mapId),waveId:String(waveId)})
        },{type:waves[c.id].pveType,mapId:c.chapter,waveId:c.id})
        await page.waitForFunction(()=>scene()?.towers?.length>=4)
        const stats=await page.evaluate(()=>{
            const s=scene(),fm=s.fm,{DS}=__require('Global')
            cc.director.pause()
            const queue=s.outMonsters.slice()
            const read=g=>({id:+g.id,at:g.delayStep,hp:DS(g.rate)*(DS(fm.getCacheMonster(g.id).hp)+(DS(g.level)-1)*DS(fm.getCacheMonster(g.id).hpGrow))})
            const team=mod('PlayerManager').heroData.map(h=>h.id).slice(0,4)
            for(const [i,id] of team.entries()){
                const t=s.towers[[2,1,0,3][i]]
                s.createHero(mod('HeroManager').getHeroDataById(id),t.pos,t.index)
            }
            const lineup=s.heros.map(h=>+h.pid)
            s.startFight()
            const visible=!!s.canvas.getChildByName('BrushMonitor')?.active
            const p=s.classicPulses.find(r=>r.opening),end=p.start+p.seconds
            for(let n=0;n<8000&&!fm.isPause&&DS(fm.timer)<end;n++){
                s.update(1/60)
                cc.director.getCollisionManager().update(1/60)
            }
            if(s.classicGuard||s.canvas.getChildByName('classicParry')||s.canvas.getChildByName('classicTell'))
                throw Error('obsolete parry control or telegraph still present')
            return {visible,lineup,day:mod("PlayerManager").getCloneModel(),queue:queue.map(read),first:s.classicPulses[0].seconds,clock:DS(fm.timer),
                lost:fm.isWin===fm.pveLose,...s.telemetry.read()}
        })
        assert.deepEqual(errors,[])
        const daily=waves[c.id].pveType===4
        const row=daily?dailyCase(c.id,stats.day).rows[0]:c.rows[0]
        if(daily)assert.equal(new Set(stats.lineup).size,4,"duplicate or missing hero")
        assert(stats.visible)
        assert.equal(stats.first,row.seconds)
        for(const g of row.groups){
            const actors=stats.queue.filter(e=>e.id===g.id)
            assert.equal(actors.length,g.count)
            actors.forEach((a,i)=>{
                assert(Math.abs(a.at-(g.at+g.gap*i))<1e-5)
                assert(Math.abs(a.hp-g.hp)<1e-5)
            })
        }
        assert(stats.clock>0)
        if([60101,100201,100501,100499].includes(c.id)){
            assert(stats.samples>0&&stats.ttk>=1.2-1e-7&&stats.ttk<=1.4+1e-7,'opening TTK '+stats.ttk)
            assert(stats.rho>=0&&stats.rho<1,'opening load '+stats.rho)
        }
        delete stats.queue
        console.log(c.id,JSON.stringify(stats))
    }catch(e){console.error(c.id,errors.slice(0,3));throw e}
    finally{await page.close()}
}
async function main(){
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
    try{
        const cases=classicCases()
        for(const id of entries.length?entries:[60101,100201,100501,100499,100301,100701])await run(browser,cases.find(c=>c.id===id))
    }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
