// Exercise the real classic targeting, charge timers, launchers, collisions and
// HP settlement. Give targets high HP so the same pair can absorb every cast.
const assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
const url=process.env.BRUSH_URL || 'http://127.0.0.1:18473/'
async function run(browser,team,hasHaste){
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.stack?.slice(0,600)))
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    try{
        await page.goto(url)
        await page.waitForFunction(()=>window.__require&&window.cc&&cc.director.getScene()?.name==='login'&&
            __require('HeroManager').default.heroData.length===19&&__require('AssetManager').default.getPrefab('awardPanel'))
        await page.evaluate(team=>{
            window.mod=id=>__require(id).default
            const player=mod('PlayerManager'),progress=__require('MartialKit')
            player.initOutLine()
            for(const id of team){
                if(!player.getHeroData(id))player._heroData.push({...player.getHeroData('10001'),id:String(id)})
                if(progress.rankOf(id)!==__require('ModuTables').tables.martial.baseKit)throw Error('base kit mismatch '+id)
            }
            window.scene=()=>mod('GameManager').getFM()?.pveScene
            mod('GameUtils').loadScene({name:'pve',type:1,mapId:'100001',waveId:'60101'})
        },team)
        await page.waitForFunction(()=>scene()?.towers?.length>=4)
        const result=await page.evaluate(team=>{
            cc.director.pause()
            let seed=1247
            Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
            const s=scene(), {ES}=__require('Global'), {ATTRTYPE}=__require('FightEnum')
            const ink=__require('InkCombat'), hits={}, skills={}
            for(const [i,id] of team.entries()){
                const seat=s.towers[i]
                s.createHero(mod('HeroManager').getHeroDataById(id),seat.pos,seat.index)
            }
            if(s.fm.brush || s.heros.length!==4)throw Error('wrong classic deployment')
            s.startFight()
            for(const h of s.heros){
                h._auto.auto=true
                hits[h.normalSkill]=hits[h.initiativeSkill]=0
                skills[h.pid]=[h.normalSkill,h.initiativeSkill]
            }
            const stats={speed:1,interval:1,factor:1,extra:0,hits,skills}
            const p=s.heros[0].node
            for(let i=0;i<2;i++){
                s.createMonster({id:'50003',rate:ES(100000),level:ES(1),pathId:'80001'})
                const mob=s.monsters[s.monsters.length-1],hurt=mob._hurtDeal
                mob.node.setPosition(p.x+60,p.y+i*30)
                mob._realValue.resetUseAttr(ATTRTYPE.speed,0)
                const hp=()=>mob._realValue.getUseAttr(ATTRTYPE.hp)
                const hit=hurt.addHurt,extra=hurt.evolutionDamage
                hurt.addHurt=function(skill,...args){
                    const before=hp()
                    hit.call(this,skill,...args)
                    if(before>hp() && skill.id in hits)hits[skill.id]++
                }
                hurt.evolutionDamage=function(...args){
                    const before=hp()
                    extra.apply(this,args)
                    if(before>hp())stats.extra++
                }
            }
            // This is a stationary range fixture. Advance only attack, actor
            // and collision clocks so the stage won't spawn unrelated targets.
            for(let i=0;i<26*60;i++){
                s.updateMove(1/60)
                cc.director.getCollisionManager().update(1/60)
                if(i%3!==2)continue
                s.updateActors(.05)
                for(const h of s.heros){
                    stats.interval=Math.min(stats.interval,ink.evolutionInterval(h))
                    for(const m of s.monsters){
                        stats.speed=Math.min(stats.speed,ink.evolutionSpeed(m))
                        stats.factor=Math.max(stats.factor,ink.evolutionFactor(h,m))
                    }
                }
            }
            return stats
        },team)
        console.log('classic',team,JSON.stringify(result))
        assert.deepEqual(errors,[])
        for(const id of team)for(const key of result.skills[id])assert(result.hits[key]>0,'no damage '+key)
        assert(result.extra>0&&result.factor>1,'no extra strikes or damage amplification')
        if(hasHaste)assert(result.interval<1)
        if(team.includes(10010))assert.equal(result.speed,0,'frost should stop the target')
    }finally{await page.close()}
}
;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{
        const rebuilt=[[10002,10018,10019,10023],[10021,10025,10030,10010]]
        const all=[...rebuilt,[10001,10003,10004,10006],[10007,10009,10011,10017],[10029,10024,10027,10001]]
        assert.equal(new Set(all.flat()).size,19)
        for(const team of all)await run(browser,team,rebuilt.includes(team))
    }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
