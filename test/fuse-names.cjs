// node test/fuse-names.cjs
// Set NAME_URL to a local Web Mobile build to also exercise the offline rename dialog.
const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const fs = require('node:fs')
const ts = require('typescript')
const read = file => fs.readFileSync(file, 'utf8')
const wordsPath = 'assets/res/nameFilter.json'
const words = JSON.parse(read(wordsPath))
const prefab = JSON.parse(read('assets/resources/prefab/set/nameLayer.prefab'))
assert.equal(prefab.find(c => c.nameFilter).nameFilter.__uuid__, JSON.parse(read(wordsPath + '.meta')).uuid)

// Each uint16 is the sorted index of one original entry. This test-only map
// restores all duplicates and the exact order of 79eda26, without a second list.
const order = fs.readFileSync('test/fixtures/name-filter-order.u16le')
const original = Array.from({length: order.length / 2}, (_, i) => words[order.readUInt16LE(2 * i)])
assert.equal(original.length, 22588)
assert.equal(crypto.createHash('sha256').update(JSON.stringify(original)).digest('hex'),
    'ba2d37375f5f97774f4cd2dc413e1a0f553ecc8e8bfdab90b675dd095e43f07b')
const reference = new Set(original)
assert.equal(words.length, reference.size)
assert(words.every((word, i) => !i || word > words[i - 1]))
const mod = {}
const js = ts.transpileModule(read('assets/scripts/app/other/TouchyWord.ts'),
    {compilerOptions:{module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES5}}).outputText
new Function('exports', js)(mod)
for (const word of words) {
    for (const probe of [word, word.toUpperCase(), word.trim(), ' ' + word, word + '\n']) {
        assert.equal(mod.checkTouchyWord(probe, words), !reference.has(probe))
    }
}
console.log('Name filter passed', {original: original.length, unique: words.length, probes: words.length * 5})

async function checkDialog(url) {
    const { chromium } = require('playwright-core')
    const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try {
        const page = await browser.newPage({viewport:{width:1280,height:720},hasTouch:true,isMobile:true})
        page.setDefaultTimeout(16000)
        let errors = 0
        page.on('pageerror', () => errors++)
        await page.route('**/*', route => route.request().url().startsWith(url) ? route.continue() : route.abort())
        await page.goto(url)
        await page.waitForFunction(() => window.cc && cc.find && cc.director.getScene()?.name === 'login' &&
            cc.find('Canvas/lineBtn')?.activeInHierarchy)
        await page.evaluate(() => {
            window.find = function find(name, root = cc.find('Canvas')) {
                if (!root?.activeInHierarchy) return
                if (root.name === name) return root
                for (const child of root.children) {
                    const match = find(name, child)
                    if (match) return match
                }
            }
        })
        const tap = async name => {
            await page.waitForFunction(n => !!find(n), name)
            const xy = await page.evaluate(n => {
                const p = find(n).convertToWorldSpaceAR(cc.v2())
                return [innerWidth * p.x / cc.winSize.width, innerHeight * (1 - p.y / cc.winSize.height)]
            }, name)
            await page.touchscreen.tap(...xy)
            await page.waitForTimeout(550)
        }
        for (const btn of ['lineBtn', 'okBtn', 'moreBtn', 'setBtn']) await tap(btn)
        assert(await page.evaluate(() => {
            const panel = find('playLayer')
            return ['nameBtn', 'uidBtn', 'codeBox', 'codeBtn', 'verTxt'].every(id => find(id, panel)) &&
                ['qqBtn', 'qqBtn2', 'qqTxt', 'commentBtn'].every(id => !find(id, panel))
        }))
        await tap('nameBtn')
        const allowed = '渡影7甲'
        assert(!reference.has(allowed))
        const count = await page.evaluate(() => {
            const view = find('nameLayer').getComponent('NameLayer')
            const list = view.nameFilter.json
            window.firstName = find('playLayer').getComponent('PlayLayer').nameTxt.string
            view.changeBox.string = list.find(s => s.length === 3)
            view.changeBox.node.emit('editing-did-ended')
            return list.length
        })
        assert.equal(count, words.length)
        await tap('okBtn')
        assert(await page.evaluate(() => !!find('nameLayer') &&
            firstName === find('playLayer').getComponent('PlayLayer').nameTxt.string))
        await page.evaluate(name => {
            const view = find('nameLayer').getComponent('NameLayer')
            view.changeBox.string = name
            view.changeBox.node.emit('editing-did-ended')
        }, allowed)
        await tap('okBtn')
        assert(await page.evaluate(name => !find('nameLayer') &&
            name === find('playLayer').getComponent('PlayLayer').nameTxt.string, allowed))
        assert.equal(errors, 0)
        console.log('Offline rename passed', {count, errors})
    } finally { await browser.close() }
}
if (process.env.NAME_URL) checkDialog(process.env.NAME_URL).catch(e => { console.error(e); process.exitCode = 1 })
