// Against a Web Mobile debug build. Use an isolated browser and never call the live API.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { chromium } = require('playwright-core')
const url = process.env.RANGE_URL || 'http://127.0.0.1:18475/'
const out = process.env.RANGE_OUT

async function run(browser, width, height) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true })
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.route('**/*', r => r.request().url().startsWith(url) ? r.continue() : r.abort())
    await page.goto(url)
    await page.waitForFunction(() => window.__require && __require('HeroManager').default.heroData.length===__require('SmithRoster').released?.length)
    await page.evaluate(() => {
        window.mod = k => __require(k).default
        mod('PlayerManager').initOutLine()
        mod('GameUtils').loadScene({ name: 'pve', type: 1, mapId: 100001, waveId: 60101 })
    })
    await page.waitForFunction(() => mod('GameManager').getFM()?.pveScene?.towers?.length > 0)
    await page.waitForTimeout(700)
    const { radii, start, dest } = await page.evaluate(() => {
        const scene = window.battle = mod('GameManager').getFM().pveScene
        // Include all archived rows in this data audit even if their deployment is closed.
        const heroes = mod('StaticManager').getStaticValues('static_hero').map(h=>mod('HeroManager').getHeroDataById(h.id))
        const { attackRadius } = __require('AttackRange')
        const radii = Object.fromEntries(heroes.map(h => [h.id, attackRadius(h)]))
        const icons = scene.heroList.content.children
        const hero = icons.find(node => +node.getComponent(mod('HeroIcon')).data.id === 10002)
        const xy = p => ({ x: p.x / cc.winSize.width * innerWidth, y: (1 - p.y / cc.winSize.height) * innerHeight })
        const score = t => Math.abs(t.pos.x + 230) + Math.abs(t.pos.y)
        const tower = [...scene.towers].sort((a, b) => score(a) - score(b))[0]
        return { radii, start: xy(hero.convertToWorldSpaceAR(cc.v2())), dest: xy(scene.canvas.convertToWorldSpaceAR(tower.pos)) }
    })
    assert.equal(Object.keys(radii).length, 32)
    for (const [id, range] of Object.entries({10002: 300, 10007: 800, 10008: 0, 10019: 320, 10021: 380, 10023: 300, 10024: 400, 10025: 350, 10026: 0, 10030: 380})) {
        assert.equal(radii[id], range)
    }
    const visible = () => page.evaluate(() => {
        const roots = battle.heros.map(h => h.node)
        if (battle.selectData?.newNode) roots.push(battle.selectData.newNode)
        return roots.map(root => root.getChildByName('attackRange')).filter(n => n?.activeInHierarchy)
            .map(n => [n.width, n.height, n.getComponent(cc.Graphics).lineWidth, n.getComponent(cc.Graphics).strokeColor.a])
    })
    const shot = async name => {
        if (!out) return
        fs.mkdirSync(out, {recursive:true})
        await page.screenshot({path:out + '/' + width + '-' + name + '.png'})
    }
    const session = await page.context().newCDPSession(page)
    const touch = (type, pos) => session.send('Input.dispatchTouchEvent', {type, touchPoints:pos ? [pos] : []})
    const expected = [[600,600,2,103]]
    assert.deepEqual(await visible(), [])
    await touch('touchStart', start)
    for (let i = 1; i <= 10; i++) {
        await touch('touchMove', { x: start.x + (dest.x - start.x) * i / 10, y: start.y + (dest.y - start.y) * i / 10 })
    }
    await page.waitForTimeout(250)
    assert.deepEqual(await visible(), expected)
    await shot('drag')
    await touch('touchEnd')
    await page.waitForTimeout(150)
    assert.equal(await page.evaluate(() => battle.heros.length), 1)
    assert.deepEqual(await visible(), [])
    await page.touchscreen.tap(dest.x, dest.y)
    assert.deepEqual(await visible(), expected)
    await shot('tap')
    await page.waitForFunction(() => !battle.heros[0].node.getChildByName('attackRange').active, null, {timeout:2500})
    await shot('rest')
    await touch('touchStart', dest)
    await touch('touchCancel')
    assert.deepEqual(await visible(), [])
    await page.touchscreen.tap(dest.x, dest.y)
    await page.evaluate(() => battle.startFight())
    assert.deepEqual(await visible(), [])
    assert.deepEqual(errors, [])
    console.log('Range passed', {width, height, start, dest, hidden: Object.values(radii).filter(n => !n).length})
    await page.close()
}

;(async () => {
    const browser = await chromium.launch({channel:'chrome', args:['--enable-unsafe-swiftshader']})
    try {
        await run(browser, 1280, 720)
        await run(browser, 844, 390)
    } finally { await browser.close() }
})().catch(err => {console.error(err); process.exitCode = 1})
