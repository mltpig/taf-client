// Run on an isolated Creator 2.4.6 Web Mobile debug build, with PLAY_URL pointing to localhost.
const {chromium} = require('playwright-core')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const url = process.env.PLAY_URL || 'http://127.0.0.1:18263/'
const out = process.env.PLAY_OUT || '/tmp/lantern-verify'
fs.mkdirSync(out, {recursive:true})
async function check(browser, width, height, full, brushOnly = false) {
    const page = await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
    const failures = []
    page.on('pageerror', e => {console.log(e.stack); failures.push(e.message)})
    page.on('console', m => {if(m.type()==='error' && !m.text().includes('ERR_FAILED')) failures.push(m.text().slice(0,240))})
    await page.route('**/*', r => {
        const target = r.request().url()
        if (target.startsWith(url)) return r.continue()
        // Show the normal entry at 1440, then explicitly choose offline. No real accounts or servers.
        if (width===1440 && /^http:\/\/127\.0\.0\.1:18080\/api\/v1\/(login|getServerTime)$/.test(target)) {
            const time = Date.now()
            const data = target.endsWith('/login')
                ? {time, uid:'local', guestKey:'test', token:'test', expiresAt:time+3600000}
                : {time, verNum:0}
            return r.fulfill({json:{status:0,data}, headers:{
                'Access-Control-Allow-Origin':'*',
                'Access-Control-Allow-Headers':'Authorization, Content-Type',
                'Access-Control-Allow-Methods':'POST, OPTIONS'
            }})
        }
        return r.abort()
    })
    await page.goto(url)
    page.setDefaultTimeout(15000)
    const wait = ms => page.waitForTimeout(ms)
    const screenshot = async name => {
        await wait(250)
        await page.screenshot({path:out+'/'+width+'-'+name+'.png'})
        console.log(width, name)
    }
    await page.waitForFunction(()=>window.cc && cc.find && cc.director.getScene()?.name==='login' && cc.find('Canvas/lineBtn')?.activeInHierarchy)
    await page.evaluate(()=>{
        window.find = function(name, root=cc.find('Canvas')) {
            if (!root.activeInHierarchy) return
            if (root.name===name) return root
            for (const child of root.children) {
                const value=window.find(name,child)
                if (value) return value
            }
        }
    })
    async function tap(name) {
        await page.waitForFunction(n=>!!find(n),name)
        const [x,y] = await page.evaluate(n=>{
            const pt=find(n).convertToWorldSpaceAR(cc.v2(0,0))
            return [innerWidth*pt.x/cc.winSize.width,innerHeight*(1-pt.y/cc.winSize.height)]
        },name)
        assert(x>0 && y>0 && x<width && y<height,name)
        await page.touchscreen.tap(x,y)
        await wait(510)
    }
    await page.waitForFunction(()=>window.__require && __require('HeroManager').default.heroData.length===32)
    await page.waitForFunction(()=>!!find('loginBtn'))
    await wait(1850)
    assert.equal(await page.evaluate(()=>find('txtLoad').getComponent(cc.Label).string),
        width===1440 ? '进入游戏' : '点击重试')
    if (!brushOnly) await screenshot('login')
    await tap('lineBtn')
    await tap('okBtn')
    await page.waitForFunction(()=>!!find('全服聊天'))
    assert.equal(await page.evaluate(()=>find('ferryHull').getComponent(cc.Sprite).spriteFrame.name), 'homeFerry')
    const homeButtons = await page.evaluate(()=>{
        const names = []
        function collect(n) {
            if (!n.activeInHierarchy) return
            if (n.getComponent(cc.Button)) names.push(n.name)
            n.children.forEach(collect)
        }
        collect(cc.find('Canvas'))
        return names.sort()
    })
    assert.deepEqual(homeButtons, ['chapterBtn','brushBtn','mapBtn','worldBtn','bookBtn','moreBtn','全服聊天'].sort())
    if (brushOnly) {
        const size = await page.evaluate(()=>{
            const canvas=cc.find('Canvas')
            window.brushCount=0
            canvas.on('open-brush',()=>window.brushCount++)
            const bounds=n=>{
                const corner=n.convertToWorldSpaceAR(cc.v2(-n.anchorX*n.width,-n.anchorY*n.height))
                return cc.rect(corner.x,corner.y,n.width,n.height)
            }
            const area=bounds(find('brushBtn'))
            const chapter=bounds(find('chapterBtn'))
            if (area.intersects(chapter)) throw Error('brush overlaps chapter')
            if (area.xMin<0 || area.yMin<0 || area.xMax>cc.winSize.width || area.yMax>cc.winSize.height) throw Error('brush outside viewport')
            return [area.width*innerWidth/cc.winSize.width,area.height*innerHeight/cc.winSize.height]
        })
        assert(size.every(n=>n>=44))
        await tap(width===667 ? 'brushCaption' : width===1600 ? 'brushNib' : 'brushBtn')
        assert.equal(await page.evaluate(()=>window.brushCount),1)
        await page.waitForFunction(()=>!!find('BrushBook') && !!find('brushBack'))
        await screenshot('brush')
        await tap('brushBack')
        assert(await page.evaluate(()=>!find('BrushBook') && !find('moreMenu') && !find('mapSelectLayer')))
        assert.deepEqual(failures,[])
        console.log(width,'brushBtn',size)
        await page.close()
        return
    }
    await screenshot('main')
    const outside = async () => {await page.touchscreen.tap(15, height/2); await wait(510)}
    await tap('moreBtn')
    await screenshot('more')
    assert(await page.evaluate(()=>['adBtn','rankBtn','awardBtn','exchangeBtn','ruleBtn','setBtn'].every(k=>!!find(k))))
    await tap('chapterName')
    assert(await page.evaluate(()=>!find('moreMenu') && !find('mapSelectLayer')))
    await tap('moreBtn')
    await tap('setBtn')
    assert(await page.evaluate(()=>!!find('playLayer') && !find('moreMenu')))
    await outside()
    if (full) {
        for (const [key, layer, type, tabs] of [
            ['mapBtn','mapLayer',30,[['normal2Btn',32]]],
            ['worldBtn','mapLayer',31,[['special2Btn',33]]],
            ['bookBtn','bookLayer',10,[['runeBtn',11],['rune2Btn',13],['monsterBtn',12]]],
        ]) {
            await tap(key)
            await screenshot(key)
            const selected=()=>page.evaluate(n=>{
                const layer=find(n)
                if (!layer) return null
                if(n==='mapLayer')return layer.getComponent('MapLayer').tabType
                if(n==='bookLayer')return layer.getComponent('BookLayer').bookType
            },layer)
            assert.equal(await selected(),type,key)
            for (const [tab, expected] of tabs) {
                await tap(tab)
                assert.equal(await selected(),expected,tab)
            }
            await tap('backBtn')
        }
        for(const [key,layer] of [['adBtn','adLayer'],['exchangeBtn','exchangeLayer'],['ruleBtn','tipsLayer'],['全服聊天','WorldChat']]){
            if (layer!=='WorldChat') await tap('moreBtn')
            await tap(key)
            await screenshot(layer==='adLayer'?key:layer)
            assert(await page.evaluate(n=>!!find(n) && !find('moreMenu'),layer),key)
            if (layer==='WorldChat') await tap('关闭')
            else if (layer==='adLayer') await tap('backBtn')
            else await outside()
        }
        for(const key of ['rankBtn','awardBtn']){
            await tap('moreBtn')
            await tap(key)
            assert(await page.evaluate(()=>!find('moreMenu')&&!find('rankLayer')&&!find('awardLayer')))
        }
        await page.waitForFunction(()=>!find('messageHint'))
    }
    await tap('defend')
    await screenshot('difficulty')
    await tap('challengeBtn')
    await page.waitForFunction(()=>__require('GameManager').default.getFM()?.pveScene?.towers?.length>0)
    await wait(500)
    await screenshot('placement')
    // Use the live starting roster and map positions. Leave all save and backend state untouched.
    await page.evaluate(()=>{
        const s=window.scene=__require('GameManager').default.getFM().pveScene
        const roster=__require('PlayerManager').default.bookData
        roster.slice(0,4).forEach((h,i)=>{
            const t=s.towers[i]
            s.createHero(__require('HeroManager').default.getHeroDataById(h.id),t.pos,t.index)
        })
    })
    await tap('fightBtn')
    await wait(1700)
    await screenshot('battle')
    for (const shot of ['first-lamp','lamps']) {
        const before = await page.evaluate(()=>{
            if (!scene.fm.canRandom()) scene.fm.addRandom()
            const credits = scene.fm.getRandom()
            scene.fm.selectRune()
            return credits
        })
        await page.waitForFunction(()=>!!find('runeSelectItem'))
        assert(await page.evaluate(()=>!!find('runeList') && !find('runeBg_1')))
        await tap('runeSelectItem')
        await screenshot(shot)
        assert.equal(await page.evaluate(()=>scene.fm.getRandom()), before)
        await tap('runeBtn')
        assert.equal(await page.evaluate(()=>scene.fm.getRandom()), before-1)
    }
    assert.deepEqual(failures,[])
    await page.close()
}
;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{
        await check(browser,844,390,true)
        await check(browser,667,375,false)
        await check(browser,1440,720,false)
        await check(browser,667,375,false,true)
        await check(browser,844,390,false,true)
        await check(browser,1600,720,false,true)
    }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
