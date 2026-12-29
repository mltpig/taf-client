// Smoke the built Web Mobile client. Painted heroes must cast without summoning guards.
const {chromium}=require('playwright-core')
const fs=require('node:fs'),path=require('node:path')
const assert=require('node:assert/strict')
const url=process.env.BRUSH_URL||'http://127.0.0.1:'+(process.env.CAST_PORT||18473)+'/'
const out=process.env.BRUSH_OUT||process.env.CAST_OUT||'/tmp/modu-brush'
fs.mkdirSync(out,{recursive:true})

async function run(browser){
    const page=await browser.newPage({viewport:{width:1440,height:810}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort())
    await page.goto(url)
    await page.waitForFunction(()=>window.__require&&window.cc&&cc.director.getScene()?.name==='login'&&
        __require('HeroManager').default.heroData.length===__require('SmithRoster').released?.length&&__require('AssetManager').default.getPrefab('awardPanel'))
    await page.evaluate(()=>{
        window.M=id=>__require(id).default
        M('PlayerManager').initOutLine()
        const book=__require('BrushTypes').books[3]
        const brush={chapter:4,trial:10004,team:[10001,10010,10021,10027],pact:'none'}
        M('GameUtils').loadScene({name:'pve',type:1,mapId:String(book.mapId),waveId:String(book.waveId),customData:{brush}})
    })
    await page.waitForFunction(()=>M('GameManager').getFM()?.brush?.hud)
    await page.evaluate(()=>{
        const s=window.scene=M('GameManager').getFM().brush
        s.deploy(6)
    })
    await page.waitForFunction(()=>scene.heroes.length===4&&scene.heroes.every(h=>
        h.cast.tower?.paper?.sprite?.spriteFrame?.textureLoaded()))
    await page.evaluate(()=>{
        const s=scene
        s.startFight()
        if(!s.started||s.heroes.length!==4)throw Error('missing starting heroes')
        if('summon' in s.field||'soldiers' in s.field)throw Error('paper guard mechanics still present')
        // Keep the first target alive while all four cast animations begin.
        s.queue[0].hp=100000
        for(const h of s.heroes)s.rage(h,h._skill.getMaxRage()+1)
    })
    await page.waitForFunction(()=>scene.time>1&&scene.enemies.some(m=>!m.isDead))
    await page.evaluate(()=>{
        const target=scene.enemies.find(m=>!m.isDead)
        for(const h of scene.heroes)if(h._skill.isFull())scene.pressSkill(h,target.node.getPosition())
    })
    await page.waitForFunction(()=>scene.casts>=4&&scene.time>=2)
    const rigs=await page.evaluate(()=>{
        scene.fm.pauseGame()
        for(const name of ['PaperBulwark','PaperGuard','brushEcho'])
            if(scene.canvas.getChildByName(name))throw Error('unexpected '+name)
        if(scene.canvas.getComponentsInChildren(dragonBones.ArmatureDisplay)
            .some(d=>d.node.activeInHierarchy&&/^h\d+$/.test(d.armatureName)))throw Error('legacy hero rig')
        const figures=scene.canvas.getComponentsInChildren(M('TowerFigure')).filter(g=>g.enabledInHierarchy)
        for(const h of scene.heroes){
            const g=h.cast.tower,p=g?.paper
            if(h.cast.gesture||!figures.includes(g)||!p?.illustrated||p.film.id!==+h.pid||
                cc.find('headIcon/inkRig/hero'+h.pid,h.node)!==p.node||
                !p.sprite.enabledInHierarchy||!p.sprite.spriteFrame?.textureLoaded())
                throw Error('wrong painted hero '+h.pid)
        }
        return figures.length
    })
    assert.equal(rigs,4)
    await page.screenshot({path:path.join(out,'brush-strike.png')})
    assert.deepEqual(errors,[])
    console.log('Verified four hero casts and four hero rigs without paper guards.')
}

;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{await run(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
