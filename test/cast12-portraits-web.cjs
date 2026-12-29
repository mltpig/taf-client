// Run against a disposable local web-mobile/API pair with PVP_BASE_PORT set.
// Sign in via the UI to a fresh test account. Never import an existing save.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {chromium} = require('../scripts/medium-roster/deps.cjs')('playwright-core')
const {loginPage} = require('./account-login.cjs')
const {checkFresh} = require('./turn-starters.cjs')
const base = Number(process.env.PVP_BASE_PORT)
assert(Number.isInteger(base) && base > 1023 && base < 65534 && base !== 18080)
const api = 'http://127.0.0.1:'+base, web = 'http://127.0.0.1:'+(base+1)
const out = process.env.BRUSH_OUT || path.resolve('build/cast12/probe/proof')
const ids = require('../assets/resources/json/modu_units.json').map(u=>u.id)
fs.mkdirSync(out,{recursive:true})

async function inspect(browser,width,height,all) {
    const page = await browser.newPage({viewport:{width,height}, isMobile:true, hasTouch:true, serviceWorkers:'block'})
    const errors = []
    page.on('pageerror',e=>errors.push(e.stack))
    page.on('console',m=>{if(m.type()==='error') console.error(m.text().slice(0,220))})
    page.setDefaultTimeout(18000)
    await page.route('**/*',r=>[web,api].includes(new URL(r.request().url()).origin) ? r.continue() : r.abort())
    await page.addInitScript(()=>{
        window.active = function find(key,n=window.cc?.find?.('Canvas')) {
            if(!n?.activeInHierarchy) return
            if(n.name===key) return n
            for(const c of n.children) {
                const child=find(key,c)
                if(child) return child
            }
        }
        window.faceOk = (node,id,medium=false)=>{
            const path='icon/hero/'+(medium?'hero':'cast')+id
            const face=node && active('portrait'+id,node)
            if(!face)return false
            const image=active('profile',face)?.getComponent(cc.Sprite)?.spriteFrame
            return image?.textureLoaded() && image._uuid===cc.resources.getInfoWithPath(path,cc.SpriteFrame)?.uuid
        }
        window.standOk = (id,h)=>{
            const view=active('drawHero'+id)
            const tex=view?.getComponent(cc.Sprite)?.spriteFrame?.getTexture()
            if(!tex||tex!==cc.resources.get('inkOriginals/'+id+'-stand',cc.Texture2D))return false
            const [top,sole]=__require('StandHeight').standLines[id]
            const k=view.height/tex.height
            return Math.abs(view.width-tex.width*k)<.01 &&
                Math.abs(view.y+(768-top)*k-(768-86)*h/1536)<.01 &&
                Math.abs(view.y+(768-sole)*k-(768-1527)*h/1536)<.01
        }
    })
    const wait = key=>page.waitForFunction(k=>!!active(k),key)
    let step='login'
    async function tap(key){
        step=key
        await wait(key)
        const [x,y]=await page.evaluate(k=>{
            const p=active(k).convertToWorldSpaceAR(cc.v2())
            return [innerWidth*p.x/cc.winSize.width,innerHeight*(1-p.y/cc.winSize.height)]
        },key)
        assert(x>=0 && x<=width && y>=0 && y<=height,key)
        await page.touchscreen.tap(x,y)
    }
    const shot=name=>page.screenshot({path:path.join(out,width+'-'+name+'.png')})
    try {
        await page.goto(web)
        await wait('loginBtn')
        assert.equal(await page.evaluate(()=>__require('CloudCommand').apiBase),api+'/api/v1')
        assert(await page.evaluate(()=>cc.game.renderType===cc.game.RENDER_TYPE_WEBGL))
        await loginPage(page)
        const {r,p}=await checkFresh(page)
        await wait('storyTeam')
        await page.waitForFunction(()=>faceOk(active('storyTeam'),10002))
        await page.waitForFunction(()=>active('storyBoss')?.getComponentsInChildren(cc.Sprite)
            .some(sprite=>sprite.spriteFrame?.textureLoaded()))
        await shot('home')
        await tap('towerMenu')
        await wait('ferryTeam')
        await page.waitForFunction(()=>{
            const icons=active('ferryTeam').children.filter(n=>n.name.startsWith('towerPortrait'))
            return icons.length && icons.every(n=>{
                const id=n.name.slice('towerPortrait'.length)
                const res=__require('HeroManager').default.getHeroDataById(id).res
                const face=n.getChildByName('icon/hero/'+res)?.getComponent(cc.Sprite)?.spriteFrame
                return face?.textureLoaded()&&face._uuid===cc.resources.getInfoWithPath('icon/hero/cast'+id,cc.SpriteFrame).uuid
            })
        })
        assert(await page.evaluate(()=>active('ferryTeam').children.every(n=>!n.name.startsWith('portrait'))))
        await shot('tower')
        await tap('ferryTeam')
        for(const [id,name] of [[10002,'金砺'],[10010,'白凝霜'],[10030,'柳十音']]){
            await tap('atlasHero'+id)
            await tap('towerViewPainting')
            await page.waitForFunction(id=>standOk(id,620),id)
            assert(await page.evaluate(name=>active('heroName',active('rosterPainting'))
                .getComponentsInChildren(cc.Label).some(l=>l.string===name),name))
            await shot('tower-stand-'+id)
            await tap('rosterPaintingBack')
            await page.waitForFunction(()=>!active('rosterPainting'))
        }
        await tap('atlasTeamBack')
        await tap('storyMenu')
        await tap('rosterHeroes')
        await page.waitForFunction(({ids,medium})=>[...ids,...medium].every(id=>{
            const n=active('rosterHero'+id)
            return n && faceOk(n,id,medium.includes(id))
        }),{ids,medium:r.mediums})
        await shot('grid')
        const sample=all?ids:[10002,10003,10010,10017,10030]
        for(const id of sample){
            await tap('rosterHero'+id)
            await page.waitForFunction(id=>!!active('rosterViewPainting') && faceOk(active('rosterViewPainting'),id),id)
            await tap('rosterViewPainting')
            await page.waitForFunction(id=>standOk(id,620),id)
            if([10001,10002,10003,10010,10017,10030].includes(id))await shot('stand-'+id)
            await tap('rosterPaintingBack')
            await page.waitForFunction(()=>!active('rosterPainting'))
        }
        await tap('rosterHero10034')
        await wait('rosterField')
        assert(!await page.evaluate(()=>!!active('rosterViewPainting')))
        await shot('medium')
        assert.deepEqual(await page.evaluate(()=>__require('RosterService').rosterProfile()),p)
        await tap('rosterTab1')
        await wait('rosterTen')
        let shown=0
        for(let draw=0;draw<Math.floor(p.tickets/r.batch) && !shown;draw++){
            const response=page.waitForResponse(res=>res.request().method()==='POST' && res.url()===api+'/api/v1/roster/action')
            await tap('rosterTen')
            const {data}=await (await response).json()
            const list=data.results.filter(e=>e.kind!=='wish')
            await wait('rosterDrawShow')
            const hero=list.find(e=>e.kind==='card' && ids.includes(e.id))
            if(hero){
                shown=hero.id
                await page.waitForFunction(id=>standOk(id,516) && active('rosterDrawSpotlight')?.opacity>245,hero.id)
                await shot('arrival-'+shown)
            }else await tap('rosterDrawSkip')
            await wait('rosterDrawResult0')
            await page.waitForFunction(({list,medium})=>list.every(({id},i)=>!id || faceOk(active('rosterDrawResult'+i),id,medium.includes(id))),{list,medium:r.mediums})
            assert.deepEqual(await page.evaluate(()=>__require('RosterService').rosterProfile()),data.profile)
            await shot('receipt')
        }
        assert.deepEqual(errors,[])
        console.log('WebGL portraits',width+'x'+height,ids.length+' heroes',r.mediums.length+' mediums',sample.length+' gallery views','real card',shown)
        return shown
    }catch(error){
        console.error('Failed at',step,errors)
        await shot('error')
        throw error
    }finally{await page.close()}
}

;(async()=>{
    const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
    try {
        const desktop=await inspect(browser,1440,720,true)
        const mobile=await inspect(browser,844,390,false)
        assert(desktop||mobile,'Neither disposable account drew an ordinary hero')
    }finally{await browser.close()}
})().catch(error=>{console.error(error); process.exitCode=1})
