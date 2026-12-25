// Optional Chrome regression. BRUSH_URL points at the built client, BRUSH_OUT
// receives screenshots. No fabricated measurements or accelerated battle ticks.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const url=new URL(process.env.BRUSH_URL||'http://127.0.0.1:18473/')
const out=process.env.BRUSH_OUT||'/tmp/modu-monitor'
fs.mkdirSync(out,{recursive:true})

async function check(browser,width,height,optIn){
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
    const errors=[]
    page.setDefaultTimeout(18000)
    page.on('pageerror',e=>errors.push(e.stack.slice(0,680)))
    await page.route('**/*',r=>r.request().url().startsWith(url.origin+'/')?r.continue():r.abort())
    const shot=id=>page.screenshot({path:path.join(out,'meter-'+width+'-'+id+'.png')})
    const visible=key=>page.evaluate(k=>!!find(k),key)
    const labels=()=>page.evaluate(()=>meterText())
    const tap=async key=>{
        const p=await page.evaluate(k=>loc(k),key)
        await page.touchscreen.tap(...p)
        await page.waitForTimeout(125)
    }
    try{
        const target=new URL(url)
        if(optIn)target.searchParams.set('balance','1')
        else target.searchParams.delete('balance')
        await page.goto(target.href)
        await page.waitForFunction(()=>window.__require&&window.cc&&cc.director.getScene()?.name==='login'&&
            __require('HeroManager').default.heroData.length===__require('SmithRoster').released?.length&&__require('AssetManager').default.getPrefab('awardPanel'))
        await page.evaluate(()=>{
            const mod=k=>__require(k).default
            mod('PlayerManager').initOutLine()
            window.scene=()=>mod('GameManager').getFM()?.brush
            window.find=(key,node=cc.find('Canvas'))=>{
                if(!node?.activeInHierarchy)return
                if(node.name===key)return node
                for(const child of node.children){const match=find(key,child);if(match)return match}
            }
            window.loc=key=>{
                const n=find(key)
                if(!n)throw Error('Missing '+key)
                const pos=n.convertToWorldSpaceAR(cc.v2())
                return [innerWidth*pos.x/cc.winSize.width,innerHeight*(1-pos.y/cc.winSize.height)]
            }
            window.meterText=()=>find('BrushMonitor').getComponentsInChildren(cc.Label)
                .filter(l=>l.node.activeInHierarchy).map(l=>l.string).join(' ')
            const book=__require('BrushTypes').books[0]
            const brush={chapter:1,team:[10001,10010,10006,10007],pact:'none',rivers:true}
            mod('GameUtils').loadScene({name:'pve',type:1,mapId:String(book.mapId),waveId:String(book.waveId),customData:{brush}})
        })
        await page.waitForFunction(()=>scene()?.workshop?.open)
        assert.equal(await visible('BrushMonitor'),optIn)
        if(!optIn){
            assert(await page.evaluate(()=>!scene().canvas.getChildByName('BrushMonitor')),
                'default play must not allocate a hidden panel')
            await page.keyboard.press('F8')
        }
        await page.waitForFunction(()=>find('monitorDetails')&&meterText().includes('首波 TTK'))
        assert.match(await labels(),/首波 TTK 待测/)
        assert.match(await labels(),/船灯 6\/6/)

        const cdp=await page.context().newCDPSession(page)
        const [x,y]=await page.evaluate(()=>loc('monitorTab'))
        for(const [type,dx,dy] of [['touchStart',0,0],['touchMove',85,31],['touchEnd',85,31]]){
            await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:x+dx,y:y+dy}]})
        }
        await page.waitForFunction(old=>loc('monitorTab')[0]>old+60,x)
        assert(await visible('monitorDetails'),'drag toggled the panel')
        assert.deepEqual(await page.evaluate(()=>[scene().heroes.length,scene().workshop.silver]),[0,160])
        await tap('monitorTab')
        assert(!(await visible('monitorDetails')))
        assert.match(await labels(),/负荷/)
        await tap('brushSuggest')
        await tap('brushGo')
        await page.waitForFunction(()=>scene().started&&scene().shiftReady)
        await tap('brushSkill0')
        assert(await page.evaluate(()=>scene().fm.isPause))
        const paused=await page.evaluate(()=>[scene().time,scene().speed,scene().shiftReady])
        await tap('monitorTab')
        assert(await visible('monitorDetails'))
        assert.deepEqual(await page.evaluate(()=>[scene().time,scene().speed,scene().shiftReady]),paused)
        await tap('brushSkill0')
        await page.waitForFunction(()=>!scene().fm.isPause)
        await page.keyboard.press('F8')
        assert(!(await visible('BrushMonitor')))
        await page.keyboard.press('F8')
        await page.waitForFunction(()=>find('monitorDetails')&&meterText().includes('1 / 18 波'))
        if(optIn){
            await page.waitForFunction(()=>/首波 TTK [0-9.]+ 秒/.test(meterText()))
            assert.doesNotMatch(await labels(),/NaN|undefined|Infinity/)
        }
        await shot('battle')
        await tap('brushPause')
        assert(await visible('brushResume'))
        if(optIn){
            await page.waitForTimeout(360)
            const data=await page.evaluate(()=>scene().readBalance())
            const rendered=await labels()
            assert(rendered.includes(data.ttk.toFixed(2)+' 秒 · '+data.samples+'只'))
            assert(rendered.includes('在途 '+data.alive))
            assert(rendered.includes('船灯 '+data.life+'/'+data.maxLife))
            assert(rendered.includes(data.title))
        }
        await tap('monitorTab')
        assert(await page.evaluate(()=>scene().fm.isPause))
        await tap('brushResume')
        await page.waitForFunction(()=>!scene().fm.isPause)
        await page.evaluate(()=>scene().leave())
        await page.waitForFunction(()=>cc.director.getScene()?.name==='main')
        await page.keyboard.press('F8')
        assert(!(await visible('BrushMonitor')))
        assert.deepEqual(errors,[])
        console.log('Monitor passed',width,height,'opt-in',optIn,'drag, fold, selection, pause, keyboard and scene exit')
    }catch(e){
        await shot('failure')
        console.error(errors.slice(0,3))
        throw e
    }finally{await page.close()}
}

async function main(){
    const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
    try{
        await check(b,667,375,false)
        await check(b,1280,720,true)
    }finally{await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
