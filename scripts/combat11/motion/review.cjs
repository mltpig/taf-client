// Inspect both single files without a network and the live Go viewer with one.
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const {dep}=require('./trial.cjs'),{chromium}=dep('playwright-core')
const [source,compare,archive,out]=process.argv.slice(2)
const errors=[]
const file=s=>pathToFileURL(path.resolve(s)).href
const picture=(page,name,fullPage=false)=>page.screenshot({type:'jpeg',quality:92,fullPage,path:path.join(out,name+'.jpg')})
async function open(browser,url,offline){
    const page=await browser.newPage({viewport:{width:1344,height:805},offline})
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    if(offline)page.on('request',r=>{if(r.url().startsWith('http'))errors.push(r.url())})
    await page.goto(url)
    return page
}
async function inspect(browser){
    const page=await open(browser,file(compare),true)
    await page.waitForSelector('#moves button',{timeout:8000}).catch(()=>{throw Error(errors.join(',')||'no controls')})
    for(const [id,name,lines] of [
        [10001,'沈照红',[
            ['横斩',620,704,788,844,900,1020],
            ['上挑',6240,6340,6424,6480,6590,6700],
            ['穿刺',24400,24540,24624,24680,24885,24980],
            ['血雨万剑',17386,17560,17656,17753,17850,18050]
        ]],
        [10002,'陆横舟',[
            ['挺身护卫',1930,2000,2070,2140,2200,2320],
            ['格挡硬直',100,176,248,280,350,472],
            ['退步回稳',3380,3413,3460,3526,3590,3670],
            ['潮盾碎裂',19756,19788,19821,19864,19928,20090]
        ]]
    ]){
        const jpg=await page.evaluate(require('./sheet.cjs'),{id,name,lines})
        fs.writeFileSync(path.join(out,id+'.jpg'),Buffer.from(jpg,'base64'))
    }
    const timings=[]
    for(const [i,key] of ['sweep','rise','thrust','rain','guard','block','hurt','crack'].entries()){
        await page.locator('#moves button').nth(i).click()
        if(i===6)await page.locator('#forward').click()
        if(i===7)await page.locator('#forward').click()
        const stamp=await page.evaluate(()=>now)
        timings.push(stamp)
        if(i===3)await page.locator('#hits button').last().click()
        await picture(page,'pair-'+key,true)
    }
    assert.deepEqual(timings,[900,6480,24680,17560,2140,280,3413,19821])
    await page.locator('#back').click()
    assert.equal(await page.evaluate(()=>now),19788)
    await page.locator('#speed').selectOption('4')
    await page.locator('#play').click()
    await page.waitForFunction(()=>playing&&now!==19788)
    await page.locator('#play').click()
    assert.equal(await page.evaluate(()=>playing),false)
    for(const [w,h] of [[390,844],[667,375],[844,390]]){
        await page.setViewportSize({width:w,height:h})
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    }
    console.log('Offline comparison',timings)
    await page.close()
}
async function battlePage(browser,offline){
    const page=await open(browser,offline?file(archive):source,offline)
    await page.waitForFunction(()=>lastError||($('loading').hidden&&battle))
    const info=await page.evaluate(async()=>{
        if(lastError)throw Error(lastError)
        pause(true)
        pick=[10034,10038];$('slot').value='3';$('priority').value='1'
        await start();pause(true);await document.fonts.ready
        if(lastError)throw Error(lastError)
        return {modules:cinema.names,winner:battle.winner,events:battle.events}
    })
    assert(info.modules.includes('motion'))
    // Drive the loaded director's cursor and paint the first-contact frames,
    // using fixed deltas rather than assuming a headless browser's frame rate.
    const traces=await page.evaluate(()=>{
        const tracked=battle.events.filter(e=>Math.abs(e.hero)===10001)
        const first=new Map(tracked.map(e=>[e.hits[0].at,e]))
        const traces=[]
        for(const speed of [2,4]){
            multiplier=speed
            const times=[]
            seek(0)
            let t=0
            while(t<cinema.score.end){
                t=cinema.tick(speed*1000/30)
                if(!first.has(t)||times.at(-1)===t)continue
                const e=first.get(t)
                cinema.paint(t,false)
                const v=cinema.current,hero=v.cast.find(p=>p.id===e.hero)
                if(!hero.motion||hero.y!==party[e.target].y||Math.abs(hero.tip.x-hero.motion.meet)>.01||
                    v.f.contacts[e.target][0].at!==t)throw Error('Missing contact '+speed+'x at '+t)
                times.push(t)
            }
            traces.push(times)
        }
        multiplier=1
        seek(0)
        return {expected:Array.from(first.keys()),traces}
    })
    assert.equal(traces.expected.length,14)
    for(const t of traces.traces)assert.deepEqual(t,traces.expected)
    console.log(offline?'offline':'live','30fps 2x & 4x',traces.expected)
    for(const [name,ms,w,h,key] of [
        ['sweep',900,1332,845,'sweepOut'],['rise',6480,1332,845,'riseOut'],
        ['thrust',24680,1332,845,'thrustOut'],['first',17560,1332,845,'rain1'],
        ['pass',17850,1332,845,'rainOut'],['shield',19850,1332,845,'crack'],
        ['667',280,667,375,'lock'],['844',17753,844,390,'rain3'],['390',19850,390,844,'crack']
    ]){
        await page.setViewportSize({width:w,height:h})
        const result=await page.evaluate(t=>{
            seek(t)
            const v=cinema.current
            const keys=v.cast.map(p=>p.motion?.key)
            return {keys,ms:v.ms,overflow:document.documentElement.scrollWidth>innerWidth}
        },ms)
        assert(result.keys.includes(key)&&!result.overflow&&result.ms===ms,JSON.stringify(result))
        const filename=(offline?'offline-':'live-')+name
        if(w<1000)await picture(page,filename)
        else await page.locator('#movie').screenshot({type:'jpeg',quality:92,path:path.join(out,filename+'.jpg')})
    }
    await page.setViewportSize({width:1332,height:845})
    for(const [key,input,times] of [
        ['pins',[10034,10034,2,1,0],[20185,20186,20283,20380]],
        ['mirror',[10034,10034,2,0,0],[20283,20380]],
        ['right',[10035,10037,1,0,1],[50380]],
        ['left',[10036,10037,2,1,1],[54533]]
    ]){
        await page.evaluate(async([left,right,slot,priority,move])=>{
            pick=[left,right]
            $('slot').value=slot;$('priority').value=priority;$('move').value=move
            await start();pause(true)
            if(lastError)throw Error(lastError)
        },input)
        for(const t of times){
            const measured=await page.evaluate(ms=>{
                seek(ms)
                const {cast,f,project}=cinema.current
                const a=cast.find(p=>p.id===f.e.hero),b=cast.find(p=>p.id===f.e.target)
                return [a.motion.key,a.tip,b.motion?.grip,b.motion?.crack,project(a.x,a.y)]
            },t)
            if(key==='pins'||key==='mirror'){
                const [,s,g,crack]=measured
                if(t!==20185)assert(Math.hypot(s.x-g.x,s.y-g.y)<.1)
                assert.equal(crack,t<20186?undefined:20186)
            }else assert.equal(measured[0],'rainOut3')
            const filename=(offline?'offline-':'live-')+key+'-'+t+'.jpg'
            await page.locator('#movie').screenshot({type:'jpeg',quality:92,path:path.join(out,filename)})
        }
    }
    await page.evaluate(async()=>{
        pick=[10034,10038];$('slot').value='3';$('priority').value='1';$('move').value='0'
        await start();pause(true)
        if(lastError)throw Error(lastError)
    })
    await page.locator('#camera').click()
    await page.locator('#camera').click()
    const foot=await page.evaluate(()=>{
        seek(17560)
        const {cast,intensity}=cinema.current
        return [intensity,cast.find(p=>p.id===10001).y,party[-10002].y]
    })
    assert.equal(foot[0],0)
    assert.equal(foot[1],foot[2])
    await page.close()
    return info
}
async function main(){
    fs.mkdirSync(out,{recursive:true})
    const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']})
    try{
        await inspect(browser)
        if(process.env.MOTION_PAIR_ONLY){assert.deepEqual(errors,[]);return}
        const online=await battlePage(browser,false),offline=await battlePage(browser,true)
        assert.deepEqual(online,offline)
        assert.deepEqual(errors,[])
        console.log('Online and offline',online.modules,online.events.length,'events, winner',online.winner)
    }finally{await browser.close()}
}
main().catch(e=>{console.error(e,errors);process.exitCode=1})
