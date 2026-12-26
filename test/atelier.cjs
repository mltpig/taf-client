// Touch-only transactions on a release build. No direct calls to the shop.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18473/'
const out=process.env.BRUSH_OUT||'/tmp/modu-atelier'
fs.mkdirSync(out,{recursive:true})

async function check(browser,width,height){
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
    const cdp=await page.context().newCDPSession(page)
    const errors=[]
    page.on('pageerror',e=>{if(errors.length<4)errors.push(e.stack.slice(0,500))})
    page.on('console',m=>{if(errors.length<4&&m.type()==='error'&&!m.text().includes('ERR_FAILED'))errors.push(m.text().slice(0,240))})
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    page.setDefaultTimeout(15000)
    const shot=async id=>{
        await page.waitForTimeout(220)
        await page.screenshot({path:path.join(out,'atelier-'+width+'-'+id+'.png')})
    }
    const state=()=>page.evaluate(()=>{
        const s=scene(),w=s.workshop
        return {silver:w.silver,heroes:s.heroes.map(h=>+h.pid),team:s.plan.team,
            xy:s.heroes.map(h=>[h.node.x,h.node.y]),branches:s.schools.branches.slice(),
            open:w.open,undo:w.undoable}
    })
    const labels=()=>page.evaluate(()=>find('BrushAtelier').getComponentsInChildren(cc.Label).filter(l=>l.node.activeInHierarchy).map(l=>l.string).join(' '))
    const routes=()=>page.evaluate(()=>scene().routePoints.map(lane=>lane.map(p=>[p.x,p.y])))
    // Compare coverage on actual paths. Moving a single caster should expose
    // part of the old line and cover a previously unguarded stretch.
    const coverage=()=>page.evaluate(()=>{
        const s=scene(),samples=[]
        for(const path of s.routePoints)for(let i=1;i<path.length;i++){
            const p=path[i-1],q=path[i]
            for(let t=0;t<1;t+=.1)samples.push(s.workshop.covered({x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t}))
        }
        return samples
    })
    const coord=k=>page.evaluate(key=>loc(key),k)
    const tap=async key=>{
        if(typeof key==='string')await page.waitForFunction(k=>!!find(k),key)
        await page.touchscreen.tap(...await coord(key))
        await page.waitForTimeout(108)
    }
    const drag=async(start,end,id)=>{
        const [[a,b],[x,y]]=await Promise.all([coord(start),coord(end)])
        const point=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]})
        await point('touchStart',a,b)
        await point('touchMove',(a+x)/2,(b+y)/2)
        await point('touchMove',x,y)
        if(id)await shot(id)
        await point('touchEnd')
        await page.waitForTimeout(160)
    }
    try{
        await page.goto(url)
        await page.waitForFunction(()=>window.__require&&window.cc&&cc.find('Canvas/lineBtn')?.activeInHierarchy&&__require('AssetManager').default.getPrefab('awardPanel'))
        await page.evaluate(()=>{
            window.find=(key,n=cc.find('Canvas'))=>{
                if(!n?.activeInHierarchy)return
                if(n.name===key)return n
                for(const child of n.children){const z=find(key,child);if(z)return z}
            }
            window.loc=k=>{
                const node=typeof k==='string'?find(k):scene().canvas
                const p=node.convertToWorldSpaceAR(typeof k==='string'?cc.v2():cc.v2(...k))
                const x=innerWidth*p.x/cc.winSize.width,y=innerHeight*(1-p.y/cc.winSize.height)
                if(x<0||y<0||x>innerWidth||y>innerHeight)throw Error('off screen '+k)
                return [x,y]
            }
            window.scene=()=>__require('GameManager').default.getFM()?.brush
        })
        for(const k of ['lineBtn','okBtn','towerMenu','chapterBtn','brushStart']){
            await page.waitForFunction(k=>!!find(k),k)
            await page.waitForTimeout(350)
            await tap(k)
        }
        await page.waitForFunction(()=>!!find('BrushAtelier'))
        const opening=await state()
        assert.equal(opening.silver,160)
        const original=await routes()
        assert(original.length>0)
        assert(await page.evaluate(()=>!scene().terrain&&!scene().workshop.draw&&!find('brushLands')&&!find('TerrainPreview')))
        assert.doesNotMatch(await labels(),/画山河|地形|首笔|山峦|酒馆|雷池|竹林/)
        assert(!opening.heroes.length)
        assert.match(await labels(),/自动布阵/)
        assert(await page.evaluate(()=>{
            const active=key=>find(key)?.getComponent(cc.Graphics)?.enabledInHierarchy
            return active('brushEntries')&&active('glyph-flag')&&
                !!find('glyph-shield',find('guardBoat'))&&
                !!find('glyph-plus',find('brushSpot0'))&&!find('brushSpot2')
        }),'start should show the invasion, the boat to protect, and at most two suggested seats')
        assert(!(await coverage()).some(Boolean))
        await shot('start')
        await tap('brushRate')
        await shot('recruit')
        await tap('spotCancel')
        assert.deepEqual(await state(),opening)
        await tap('brushSpot0')
        await tap('spotHire1')
        assert.deepEqual((await state()).heroes,[opening.team[1]])
        assert.equal((await state()).silver,100)
        await tap('brushUndo')
        assert.deepEqual(await state(),opening)
        await drag([-490,-32],[-490,168])
        assert.deepEqual(await routes(),original)
        assert.deepEqual(await state(),opening)
        assert.match(await labels(),/一键开战/)
        await tap('brushWorkHelp')
        assert.match(await labels(),/拖动头像上阵，或点自动布阵/)
        assert.match(await labels(),/青线火力足.*红线薄弱/)
        const visual=await page.evaluate(()=>({
            arrows:!!find('brushEntries'),
            play:!!find('brushGo')?.getChildByName('glyph-play'),
            team:!!find('brushSuggest')?.getChildByName('glyph-team'),
            life:find('lampGauge').children.filter(n=>n.active).length,
            boss:!!find('bossTrail')
        }))
        assert.deepEqual(visual,{arrows:true,play:true,team:true,life:12,boss:true})
        await shot('help')
        assert.match(await labels(),/破纸甲.*两位侠客/)
        assert.doesNotMatch(await labels(),/画山河|地形|首笔|山峦|酒馆|雷池|竹林/)
        await tap('brushWorkClose')
        await tap('brushWorkExit')
        await tap('brushWorkClose')
        const a=[-304,35],b=[-148,85]
        await drag('brushHire2',a,'drag')
        let s=await state()
        assert.equal(s.silver,100)
        assert.deepEqual(s.heroes,[s.team[2]])
        assert(Math.hypot(s.xy[0][0]-a[0],s.xy[0][1]-a[1])<5)
        await tap(a)
        await shot('choices')
        await tap('brushHeroes')
        assert.deepEqual(await state(),s)
        await tap(a)
        await tap('brushTrain1')
        assert.deepEqual((await state()).branches,[1])
        assert.equal((await state()).silver,20)
        await tap('brushUndo')
        assert.deepEqual(await state(),s)
        await tap('brushHire2')
        await tap('brushTrain2')
        assert.deepEqual((await state()).branches,[2])
        await tap('brushUndo')
        const initial=await coverage()
        await drag(a,[-437,-90])
        assert((await state()).xy[0][0]<-430)
        const moved=await coverage()
        assert(initial.some((v,i)=>v&&!moved[i])&&moved.some((v,i)=>v&&!initial[i]))
        await shot('moved')
        await tap('brushUndo')
        assert.deepEqual(await coverage(),initial)
        assert.deepEqual(await state(),s)
        await tap('brushHire0')
        await tap(b)
        s=await state()
        assert.deepEqual(s.heroes,[s.team[2],s.team[0]])
        assert.equal(s.silver,40)
        await tap('brushHire3')
        await tap([-88,-70])
        assert.deepEqual(await state(),s)
        assert.match(await labels(),/招募还差/)
        await tap('brushHire3')
        await shot('party')
        assert.deepEqual(await routes(),original)
        await tap('brushUndo')
        await tap('brushUndo')
        assert.deepEqual(await state(),opening)
        await tap('brushSuggest')
        s=await state()
        assert.equal(s.heroes.length,2)
        await shot('recommend')
        if(width===844){
            await tap('brushUndo')
            await tap('brushUndo')
            assert.deepEqual(await state(),opening)
        }
        await tap('brushGo')
        await page.waitForFunction(()=>!find('BrushAtelier')&&scene().started&&!!find('brushGo')&&!find('brushLine'))
        const deployed=await state()
        assert(!deployed.open)
        assert.deepEqual(deployed.heroes,s.heroes)
        assert.equal(deployed.silver,s.silver)
        assert.deepEqual(await routes(),original)
        if(width===667){
            await tap('brushPause')
            await tap('brushLeave')
            await tap('towerMenu')
            await page.waitForFunction(()=>!!find('worldBtn'))
            await page.waitForTimeout(410)
            await tap('worldBtn')
            await tap('trial10008')
            await tap('brushStart')
            await page.waitForFunction(()=>!!find('BrushAtelier'))
            assert.equal(await page.evaluate(()=>scene().life),3)
            assert.match(await labels(),/孤灯守城/)
            await tap('brushWorkHelp')
            assert.match(await labels(),/三格灯火/)
            await tap('brushWorkClose')
            await tap('brushWorkExit')
            await tap('brushWorkLeave')
            await page.waitForFunction(()=>!!find('chapterBtn'))
            await page.waitForTimeout(300)
        }
        assert.deepEqual(errors,[])
        console.log('Atelier passed',width,height,'entry, help, fixed paths, drag, tap, both specializations, undo, auto, go')
    }catch(e){
        console.log(errors)
        await shot('failure')
        throw e
    }finally{await page.close()}
}

async function main(){
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
    try{for(const [w,h] of [[667,375],[844,390],[1280,720]])await check(browser,w,h)}
    finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
