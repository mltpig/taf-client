// Offline browser smoke test against a Creator 2.4.6 debug build.
const {chromium} = require('playwright-core')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const url = process.env.SCROLL_URL || 'http://127.0.0.1:18254/'
const dir = process.env.QI_OUT || '/tmp/modu-ready'
fs.mkdirSync(dir, {recursive:true})

async function run(browser, width, height, mapId, waveId) {
    const page = await browser.newPage({viewport:{width,height}, isMobile:true, hasTouch:true})
    const errors = []
    page.on('pageerror', e => {console.error(e.stack.slice(0,400));errors.push(e.message)})
    page.on('console', m => {
        if (m.type()==='error' && !m.text().includes('ERR_FAILED')) errors.push(m.text().slice(0,150))
    })
    await page.route('**/*', r => r.request().url().startsWith(url) ? r.continue() : r.abort())
    const shot = label => page.screenshot({path:dir+'/'+width+'-'+mapId+'-'+label+'.png'})
    await page.goto(url)
    await page.waitForFunction(()=>window.__require && __require('HeroManager').default.heroData.length===32)
    await page.evaluate(({mapId,waveId})=>{
        window.mod = k => __require(k).default
        mod('PlayerManager').initOutLine()
        const wave = mod('StaticManager').getWaveData(String(waveId))
        mod('GameUtils').loadScene({type:wave.pveType,name:'pve',mapId,waveId})
    }, {mapId,waveId})
    await page.waitForFunction(()=>mod('GameManager').getFM()?.pveScene?.towers?.length>0,null,{timeout:15000})
    const count = await page.evaluate(()=>{
        const s = window.s = mod('GameManager').getFM().pveScene
        const grid = window.grid = s.scroll.node.getChildByName('ScrollGrid')
        const pending = new Set([...s.mapView.roads,...s.mapView.towers].map(id=>{
            const p=s.fm.getCachPos(id)
            return p.x+','+p.y
        }))
        for (const n of grid.children) {
            if (!pending.delete(n.x+','+n.y) || n.width!==75 || n.height!==75) throw Error('grid alignment')
        }
        if (pending.size || !s.scroll.positions.activeInHierarchy) throw Error('missing placement')
        return grid.childrenCount
    })
    await shot('grid')
    await page.evaluate(()=>{
        const player=mod('PlayerManager')
        ;[10001,10002,10010,10017].forEach((id,i)=>{
            const t=s.towers[i]
            if (!player.getHeroData(id)) player._heroData.push({...player.getHeroData('10001'),id:String(id)})
            s.createHero(mod('HeroManager').getHeroDataById(id),t.pos,t.index)
        })
        s.startFight()
    })
    await page.waitForTimeout(800)
    await shot('battle')
    await page.evaluate(()=>{
        if (!grid.activeInHierarchy || s.scroll.positions.active) throw Error('grid visibility')
        for (const hero of s.heros) {
            if (hero.skillIcon.active) throw Error('premature glow')
            hero._skill.changeRage(hero._skill.getMaxRage()+1)
        }
    })
    const sample = () => page.evaluate(()=>s.heros.map(h=>{
        if (!h.skillIcon.activeInHierarchy || !h._skill.isFull()) throw Error('missing skill cue')
        return h.skillIcon.children.map(n=>{
            if (n.angle || n.getComponent(cc.Sprite).spriteFrame.name!=='readyMist') throw Error('wrong cue')
            return [n.y,n.opacity]
        })
    }))
    await page.waitForTimeout(320)
    const before=await sample()
    await shot('ready')
    await page.waitForTimeout(510)
    assert.notDeepEqual(await sample(),before)
    await page.evaluate(()=>{
        for (const h of s.heros) {
            h.addHandSkill(h.checkTarget(h._skill.getSkillData()) || s.monsters[0])
            if (h.skillIcon.activeInHierarchy || h._skill.isFull()) throw Error('lingering cue')
        }
    })
    await shot('spent')
    await page.evaluate(()=>{
        for (const hero of s.heros) hero._skill.changeRage(hero._skill.getMaxRage()+1)
    })
    const next = await sample()
    await page.waitForTimeout(260)
    assert.notDeepEqual(await sample(),next)
    assert.deepEqual(errors,[])
    console.log({width,mapId,count,heroes:before.length})
    await page.close()
}
;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try {
        await run(browser,1280,720,100001,60101)
        await run(browser,844,390,100004,60401)
    } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
