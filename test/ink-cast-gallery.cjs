// Offline gallery interactions. The separate ink-cast-web test covers actual Cocos playback.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const path=require('node:path')
const fs=require('node:fs')
const out=process.env.CAST_OUT || '/tmp/moducast'
;(async()=>{
    const browser=await chromium.launch({args:['--enable-unsafe-swiftshader'],
        executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'})
    try{
        fs.mkdirSync(out,{recursive:true})
        const page=await browser.newPage({viewport:{width:1440,height:950}})
        const errors=[]
        page.on('pageerror',e=>errors.push(e.message))
        await page.goto('file://'+path.resolve('docs/modu/cast/motion.html'))
        await page.waitForFunction(()=>parts.length===73 && time>0)
        const shot=async name=>{
            await page.evaluate(()=>window.scrollTo(0,0))
            await page.waitForTimeout(200)
            await page.screenshot({path:out+'/'+name+'.png'})
        }
        await shot('folio')
        await page.locator('#bones').click()
        await shot('bones')
        await page.locator('#hands').click()
        assert(await page.evaluate(()=>closeUp&&speed===.5&&time>=6.1))
        await shot('fingerBones')
        await page.locator('#hands').click()
        await page.locator('#bones').click()
        for(const v of [0,1,2]){
            await page.locator('#views button').nth(v).click()
            await page.waitForFunction(v=>+stage.dataset.angle===v&&paused,v)
            assert.equal(await page.locator('#sheet').getAttribute('href'),'views/turn10010.png')
            await shot('view'+v)
        }
        await page.locator('#views button').nth(1).click()
        await page.locator('#split').click()
        assert(await page.evaluate(()=>paused&&separate))
        await shot('split')
        await page.locator('#pause').click()
        assert(await page.evaluate(()=>!paused&&!separate))
        const lists=await page.evaluate(()=>groups)
        assert.deepEqual(lists.map(s=>s.length),[32,13,28])
        for(const [i,rows] of lists.entries()){
            await page.locator('#tabs button').nth(i).click()
            const buttons=page.locator('#grid button:visible')
            assert.equal(await buttons.count(),rows.length)
            if(i===1)await shot('boss')
            if(i===2)await shot('crowd')
            for(const [n,row] of rows.entries()){
                await buttons.nth(n).click()
                assert.equal(await page.locator('#name').textContent(),row.name)
                assert.equal(await page.locator('#march').isDisabled(),i!==0)
                assert.equal(await page.locator('#sequence').isVisible(),!!row.cels)
                if(row.cels){
                    assert.equal(await page.locator('#sheetLink').getAttribute('href'),row.sheet)
                    if([50002,50022,50031].includes(row.id)){
                        for(const cel of [0,1,3,2]){
                            await page.locator('#sequence button').nth(cel).click()
                            await page.waitForFunction(c=>paused&&+stage.dataset.angle===c,cel)
                        }
                        for(const ix of require('../docs/modu/cast/monsters.json')[row.id].walk){
                            await page.locator('#advance').click()
                            await page.waitForFunction(c=>paused&&+stage.dataset.angle===c,ix)
                        }
                        await shot(row.id===50002?'nightGallery':'paper'+row.id)
                    }
                }
                if(!i)assert.equal(await page.locator('#actions button').nth(2).isDisabled(),!row.normal)
                await page.locator('#actions button').nth(i?2:3).click()
                const changed=await page.evaluate(()=>{
                    const actor=actors[index],p=parts[index][0],a=actor.monster?2.57:6.21
                    draw(stage,p,a,1,actor)
                    const start=p.r.nodes.map(b=>b.angle-(b.p?.angle||0))
                    draw(stage,p,a+.21,1,actor)
                    return p.r.nodes.filter((b,k)=>Math.abs(b.angle-(b.p?.angle||0)-start[k])>1e-4).length
                })
                assert(changed>=3,row.name)
            }
        }
        await page.locator('#tabs button').nth(0).click()
        await page.locator('#grid button').nth(28).click()
        await page.locator('#hands').click()
        await page.waitForTimeout(380)
        await shot('pipa')
        await page.locator('#hands').click()
        await page.locator('#tabs button').nth(0).click()
        await page.locator('#actions button').nth(3).click()
        await page.waitForTimeout(300)
        await page.locator('#pause').click()
        await page.locator('#speed').click()
        await page.locator('#turn').click()
        await page.locator('#march').click()
        assert(await page.evaluate(()=>paused&&showWalk&&flip===-1&&speed===.5&&index===9))
        await shot('march')
        await page.setViewportSize({width:390,height:810})
        assert(await page.evaluate(()=>document.documentElement.scrollWidth===390))
        for(const [hash,id,bones] of [['fox',50031,27],['wraith',50022,10]]){
            await page.goto('about:blank')
            await page.goto('file://'+path.resolve('docs/modu/cast/motion.html')+'#'+hash)
            await page.waitForFunction(()=>parts.length===73&&time>=2.5)
            assert.deepEqual(await page.evaluate(()=>[actors[index].id,parts[index][0].r.nodes.length]),[id,bones])
            assert(await page.evaluate(()=>document.documentElement.scrollWidth===390))
        }
        assert.deepEqual(errors,[])
        console.log('Verified 32 heroes, 13 bosses, 28 other monsters and lamps, 36 paper cels including fox and wraith, deep links, local joint movement, pause, speed, mirror, bones, march, 390px layout.')
    }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
