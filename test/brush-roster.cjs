// Smoke the built Web Mobile client in one offline browser. No source injection.
// BRUSH_URL=http://127.0.0.1:18473/ node test/brush-roster.cjs
const assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
const url=process.env.BRUSH_URL || 'http://127.0.0.1:18473/'

async function run(browser) {
    const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true})
    const errors=[], played=new Set()
    page.setDefaultTimeout(12000)
    page.on('pageerror',e=>errors.push((e.stack||e.message).slice(0,950)))
    page.on('console',m=>{
        if(m.type()==='error'&&!m.text().includes('ERR_FAILED')) errors.push(m.text().slice(0,400))
    })
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    await page.goto(url)
    await page.waitForFunction(()=>window.__require && window.cc && cc.director.getScene()?.name==='login' &&
        __require('HeroManager').default.heroData.length===19 && __require('AssetManager').default.getPrefab('awardPanel'))
    const ids=await page.evaluate(()=>{
        window.M=id=>__require(id).default
        M('PlayerManager').initOutLine()
        window.battle=()=>M('GameManager').getFM()?.brush
        window.checkRoster=()=>{
            const s=battle()
            const rigs=s.canvas.getComponentsInChildren(M('TowerFigure')).filter(g=>g.enabledInHierarchy)
            if(rigs.length!==s.heroes.length||s.canvas.getComponentsInChildren(dragonBones.ArmatureDisplay)
                .some(d=>d.node.activeInHierarchy&&/^h\d+$/.test(d.armatureName)))
                throw Error('unexpected hero rigs '+rigs.length)
            for(const h of s.heroes){
                const g=h.cast.tower,p=g?.paper,id=+h.pid
                const rig=cc.find('headIcon/inkRig',h.node)
                if(h.cast.gesture||!rigs.includes(g)||g.node!==rig||!p?.illustrated||p.film.id!==id||
                    p.node!==rig.getChildByName('hero'+id)||!p.sprite.enabledInHierarchy||
                    !p.sprite.spriteFrame?.textureLoaded()||rig.children.filter(c=>c.activeInHierarchy).length!==1)
                    throw Error('unexpected hero body '+id)
                // InkTerrace compensates for the board's perspective on the
                // parent. Measure the final drawing in screen coordinates.
                const point=(x,y)=>p.node.convertToWorldSpaceAR(cc.v2(x,y)),base=point(0,0)
                const length=q=>Math.hypot((q.x-base.x)*cc.view.getScaleX(),(q.y-base.y)*cc.view.getScaleY())
                const ratio=length(point(100,0))/length(point(0,100))
                if(!(Math.abs(ratio-1)<.005))throw Error('stretched hero '+id+' '+ratio)
            }
            if(s.canvas.getChildByName('brushEcho'))throw Error('unexpected player copy')
        }
        const units=M('UnitManager')
        // Count real launchers and projectiles after the engine has constructed them.
        for(const key of ['createLaunch','createBullet']){
            const original=units[key]
            units[key]=function(...args){
                const actor=original.apply(this,args)
                const skill=key==='createLaunch'?args[0].bAttr:args[1]
                const stat=window.trace?.[skill.id]
                if(skill.copyPower!=null||skill.shadowPoint!=null)throw Error('copied skill '+skill.id)
                if(actor&&stat){
                    if(key==='createLaunch'){
                        if(!battle().heroes.includes(args[0].attacker)||+args[0].attacker.pid!==stat.hero)
                            throw Error('unexpected caster for '+skill.id)
                        stat.launch++
                    }else stat.bullet++
                }
                return actor
            }
        }
        return M('HeroManager').heroData.map(h=>+h.id)
    })
    assert.equal(new Set(ids).size,19)
    for(let chapter=1;chapter<=9;chapter++) {
        const team=chapter===9?[10001,10010,10006,10007]:Array.from({length:4},(_,i)=>ids[((chapter-1)*4+i)%ids.length])
        await page.evaluate(({chapter,team})=>{
            const book=__require('BrushTypes').books[chapter-1]
            const brush={chapter,team,pens:['wall','prison'],pact:'none'}
            const old=battle()
            if(old&&!old.fm.isPause)old.fm.pauseGame()
            M('GameUtils').loadScene({name:'pve',type:1,mapId:String(book.mapId),waveId:String(book.waveId),customData:{brush}})
        },{chapter,team})
        await page.waitForFunction(chapter=>cc.director.getScene()?.name==='pve' &&
            battle()?.plan?.chapter===chapter && !!battle().hud,chapter)
        await page.evaluate(()=>{
            const s=battle()
            window.trace={}
            if(s.shadows||s.echoCast||s.place)throw Error('player copy controls still present')
            // This isolated launcher probe brings all four arrivals forward.
            s.deploy(6)
        })
        await page.waitForFunction(()=>battle().heroes.length===4&&battle().heroes.every(h=>
            h.cast.tower?.paper?.sprite?.spriteFrame?.textureLoaded()))
        const lineup=await page.evaluate(()=>{
            const s=battle()
            s.startFight()
            if(!s.started)throw Error('startFight blocked')
            // Keep the first real spawn alive through all four heroes' cast animations.
            s.queue[0].hp=100000
            if(s.arts.choices||s.learn)throw Error('Retired technique draft still enabled')
            checkRoster()
            for(const h of s.heroes){
                trace[h.initiativeSkill]={hero:+h.pid,launch:0,bullet:0,manual:false}
                s.rage(h,h._skill.getMaxRage()+1)
            }
            return {heroes:s.heroes.map(h=>+h.pid)}
        })
        assert.deepEqual(lineup.heroes,team)
        await page.waitForFunction(()=>{
            const s=battle()
            // Give auto-targeting first chance. Exercise the manual skill command
            // when the first enemy is beyond the hero's automatic targeting range.
            const target=s.enemies.find(m=>!m.isDead)
            if(s.time>1 && target)for(const h of s.heroes){
                const t=trace[h.initiativeSkill]
                if(!t.launch&&!t.manual&&h._skill.isFull()){
                    t.manual=true
                    s.pressSkill(h,cc.v2(target.node.x,target.node.y))
                }
            }
            s.update(.15)
            checkRoster()
            return s.time>=3.2 || s.ended || s.fm.isPause
        },null,{polling:50,timeout:5500})
        const result=await page.evaluate(()=>{
            const s=battle()
            return {title:s.title,casts:s.casts,seconds:s.time,trace:Object.values(trace)}
        })
        console.log(chapter,result.title,'casts',result.casts,'heroes',team.join(','),
            'manual aim',result.trace.filter(t=>t.manual).map(t=>t.hero).join(',')||'none')
        assert.deepEqual(errors.slice(0,5),[])
        assert.equal(result.trace.length,4)
        assert(result.seconds>=3.2)
        for(const t of result.trace){
            assert(t.launch && t.bullet,JSON.stringify(t))
            played.add(t.hero)
        }
        assert(result.casts>=4)
    }
    assert.equal(played.size,19)
    console.log('9 chapters, 19 unique heroes, single-body firing verified')
}

;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    const timer=setTimeout(()=>browser.close(),110000)
    try{await run(browser)}
    finally {clearTimeout(timer); await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
