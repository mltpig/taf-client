// Isolated release only. BRUSH_URL=http://127.0.0.1:18759/ BRUSH_OUT=/tmp/startup node test/startup-cache-web.cjs [slow|fail]
// Keep routing out of the cold/reload pair: Playwright interception disables Chromium's HTTP cache.
const assert=require('node:assert/strict')
const {chromium}=require('../scripts/medium-roster/deps.cjs')('playwright-core')
const {loginPage}=require('./account-login.cjs')
const {BRUSH_URL:site,BRUSH_OUT:out}=process.env
assert.match(site||'',/^http:\/\/127\.0\.0\.1:\d+\/$/)
const mode=process.argv[2]
assert([undefined,'slow','fail'].includes(mode)&&process.argv.length<=3,'Optional argument: slow or fail')
const preview=site+'api/v1/formation/preview'

// In-page timestamps avoid counting Playwright polling, screenshots and API fixture setup.
function observe(){
    performance.setResourceTimingBufferSize(6000)
    window.startup={samples:[]}
    function find(node,key){
        if(!node?.activeInHierarchy)return
        if(node.name===key)return node
        for(const child of node.children){const hit=find(child,key);if(hit)return hit}
    }
    window.addEventListener('touchstart',()=>{
        const started=performance.now()
        function sample(){
            const ms=Math.round(performance.now()-started)
            const curtain=find(cc.find('Canvas'),'resourceCurtain')
            if(curtain){
                const label=k=>find(curtain,k)?.getComponent(cc.Label)?.string||''
                const stage=label('stageText'),text=label('progressText'),count=label('countText')
                const last=startup.samples.at(-1)
                if(!last||text!==last.text||stage!==last.stage||count!==last.count)
                    startup.samples.push({ms,stage,text,count})
                startup.lastVisible=ms
            }else if(cc.director.getScene()?.name==='main'){
                startup.hallMs=ms
                return
            }
            requestAnimationFrame(sample)
        }
        requestAnimationFrame(sample)
    },{capture:true,once:true})
}

async function run(browser){
    const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,serviceWorkers:'block'})
    page.setDefaultTimeout(45000)
    const errors=[],posts=[],held=[],previews=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{
        if(r.url()===preview)previews.push(r)
        else if(r.method()==='POST')posts.push(r.url().slice(site.length))
    })
    await page.addInitScript(observe)
    await page.goto(site)
    let cold
    for(const name of mode?[mode]:['cold','reload']){
        if(name==='reload')await page.reload()
        assert.equal(page.url(),site)
        await page.waitForFunction(()=>window.__require&&window.cc?.find?.('Canvas/lineBtn')?.activeInHierarchy)
        assert.equal(await page.evaluate(()=>__require('CloudCommand').apiBase),site+'api/v1')
        const urls=await page.evaluate(()=>Object.values(window.__turnPages).map(row=>
            new URL('assets/resources/native/'+row[3],location.href).href))
        assert(urls.length,'Missing HD manifest')
        let failed=0
        if(mode){
            const hd=new Set(urls)
            if(mode==='fail'){
                await page.route(preview,route=>route.fulfill({status:400,json:{status:400,data:{error:'Preview unavailable'}}}))
                await page.route(url=>hd.has(url.href),route=>{
                    failed++
                    return route.fulfill({status:404,body:''})
                })
            }else await page.route(url=>hd.has(url.href),route=>{held.push(route)})
        }
        const shot=async()=>{
            if(!out)return
            await page.waitForFunction(fail=>startup.hallMs!=null||
                startup.samples.some(s=>parseInt(s.text)>=50&&(!fail||s.count.includes('待补载'))),mode==='fail')
            if(await page.evaluate(()=>startup.hallMs==null))await page.screenshot({path:out+'/'+name+'-loading.png'})
        }
        await Promise.all([loginPage(page),shot()])
        await page.waitForFunction(()=>startup.hallMs!=null)
        const {hallMs,lastVisible,samples,images}=await page.evaluate(urls=>{
            const hd=new Set(urls)
            const images=performance.getEntriesByType('resource').filter(r=>hd.has(r.name)&&r.encodedBodySize>0)
                .map(r=>({url:r.name,bytes:r.transferSize}))
            return {...startup,images}
        },urls)
        if(out)await page.screenshot({path:out+'/'+name+'-hall.png'})
        const visibleMs=lastVisible==null?0:lastVisible-samples[0].ms
        const hits=images.filter(r=>!r.bytes&&cold?.has(r.url)).length
        console.log(name,{hallMs,visibleMs,hd:images.length,hits,held:held.length,failed,
            transferredKB:Math.round(images.reduce((n,r)=>n+r.bytes,0)/1000),
            samples:samples.length,first:samples[0],middle:samples[Math.floor(samples.length/2)],last:samples.at(-1)})
        assert.deepEqual(errors,[])
        assert.deepEqual(posts.filter(p=>!/^api\/v1\/(login|getServerTime|(story|jade|roster)\/profile|chat\/(history|ticket))$/.test(p)),[],
            'Unexpected POST during startup')
        assert.equal(previews.length,1,'Expected a single PvP formation preview per login')
        const request=previews.shift()
        assert.equal(request.method(),'POST')
        assert.deepEqual(request.postDataJSON(),{source:'pvp'})
        assert.equal((await request.response())?.status(),mode==='fail'?400:200)
        if(name!=='reload')assert(samples.length,'No visible loading screen')
        let previous=-1,advanced=false
        for(const {stage,text} of samples){
            const percent=Number(text.trim().match(/^(\d+(?:\.\d+)?)\s*[%％]$/)?.[1])
            assert(stage.trim()&&percent>=0&&percent<=100&&percent>=previous,'Invalid progress: '+stage+' '+text)
            if(previous>=0&&percent>previous)advanced=true
            previous=percent
        }
        if(mode==='fail'){
            assert(failed>0,'No HD request intercepted after preview failure')
            assert.equal(images.length,0,'An HD asset escaped the 404 simulation')
            assert(samples.some(s=>s.count.includes('待补载')),'Missing fallback notice on the loading screen')
        }else if(mode==='slow'){
            assert(held.length,'No HD request intercepted')
            // 13.5s optional work budget from the tap, allowing for frame scheduling and scene transition.
            assert(hallMs>=13000&&hallMs<=16000,'Expected hall within 16s while HD requests are pending')
            await Promise.all(held.map(route=>route.continue()))
        }else if(name==='cold'){
            assert(images.some(r=>r.bytes>0),'No completed HD transfers')
            assert(advanced,'No percentage increase')
            cold=new Set(images.map(r=>r.url))
        }else{
            assert(hits>0,'No HD cache hits on reload')
        }
    }
}

chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']}).then(async browser=>{
    try{await run(browser)}finally{await browser.close()}
}).catch(e=>{console.error(e);process.exitCode=1})
