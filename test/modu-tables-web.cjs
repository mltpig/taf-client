// BRUSH_URL points at an isolated Creator Web Mobile debug build.
// Only this browser's JSON responses change. Source tables and saves stay intact.
const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const url = process.env.BRUSH_URL || 'http://127.0.0.1:18384/'
const edit = {
    modu_progression(row) {
        row.silver = 213
        row.recruit[0] = 37
        row.life = 5
    },
    modu_text(row) {
        row.BrushAtelier.autoArrange = '自动上阵'
    },
    modu_chapters(rows) {
        rows[0].replace[1][0].at = 0.25
    }
}
async function run() {
    const browser = await chromium.launch({channel:'chrome', args:['--enable-unsafe-swiftshader']})
    try {
        const page = await browser.newPage({viewport:{width:667,height:375},hasTouch:true,isMobile:true})
        const changes = new Set(), errors = []
        page.on('pageerror', e => errors.push(e.message))
        await page.route('**/*', async r => {
            const address = r.request().url()
            if (!address.startsWith(url)) return r.abort()
            if (!/\/import\/.*\.json(?:\?|$)/.test(address)) return r.continue()
            const response = await r.fetch()
            const body = await response.text()
            if (!Object.keys(edit).some(k => body.includes('"'+k+'"'))) return r.fulfill({response})
            const data = JSON.parse(body)
            function patch(value) {
                if (!Array.isArray(value)) return
                if (value.length>=3 && typeof value[1]==='string' && Object.hasOwn(edit,value[1])) {
                    edit[value[1]](value[2])
                    changes.add(value[1])
                } else value.forEach(patch)
            }
            patch(data)
            return r.fulfill({response,json:data})
        })
        await page.goto(url)
        await page.waitForFunction(()=>window.__require && window.cc && cc.find('Canvas/lineBtn')?.activeInHierarchy)
        await page.evaluate(()=>{
            window.find = function find(key,n=cc.find('Canvas')){
                if(!n?.activeInHierarchy)return
                if(n.name===key)return n
                for(const child of n.children){const z=find(key,child);if(z)return z}
            }
            window.scene=()=>__require('GameManager').default.getFM()?.brush
        })
        const tap=async key=>{
            await page.waitForFunction(k=>!!find(k),key)
            await page.waitForTimeout(300)
            const xy=await page.evaluate(k=>{
                const p=find(k).convertToWorldSpaceAR(cc.v2())
                return [innerWidth*p.x/cc.winSize.width,innerHeight*(1-p.y/cc.winSize.height)]
            },key)
            await page.touchscreen.tap(...xy)
        }
        for(const key of ['lineBtn','okBtn','towerMenu','chapterBtn','brushStart'])await tap(key)
        await page.waitForFunction(()=>!!find('BrushAtelier'))
        assert.deepEqual([...changes].sort(),Object.keys(edit).sort())
        const state=()=>page.evaluate(()=>{
            const s=scene()
            return {
                life:s.life, silver:s.workshop.silver, heroes:s.heroes.length,
                first:__require('BrushBalance').formation(s.plan,s.paths,1)[0].at,
                labels:find('BrushAtelier').getComponentsInChildren(cc.Label)
                    .filter(l=>l.node.activeInHierarchy).map(l=>l.string)
            }
        })
        const start=await state()
        assert.equal(start.life,5)
        assert.equal(start.silver,213)
        assert.equal(start.first,0.25*0.71)
        assert.ok(start.labels.includes('自动上阵'))
        assert.ok(start.labels.includes('37'))
        if(process.env.BRUSH_OUT){
            fs.mkdirSync(process.env.BRUSH_OUT,{recursive:true})
            await page.screenshot({path:process.env.BRUSH_OUT+'/configured.png'})
        }
        await tap('brushSpot0')
        await tap('spotHire1')
        await page.waitForFunction(()=>scene().heroes.length===1)
        assert.equal((await state()).silver,176)
        await tap('brushUndo')
        await page.waitForFunction(()=>scene().heroes.length===0)
        assert.equal((await state()).silver,213)
        assert.deepEqual(errors,[])
        console.log('Modified build responses passed: life 5, first enemy at',start.first,
            'seconds, UI 自动上阵, recruit price 37, balance 213 → 176 → 213')
    } finally { await browser.close() }
}
run().catch(e=>{console.error(e);process.exitCode=1})
