// Usage: node scripts/combat11/field/review.cjs URL_OR_HTML OUTPUT_DIR
// Uses the real cinema loader and actual Go reports. No test-only combat art.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {chromium}=require('../../medium-roster/deps.cjs')('playwright-core')
const [source,out]=process.argv.slice(2)
const offline=!source.startsWith('http')
const wide=[1322,930]
const frames=[]
function playback(){
    const {field}=window.Modu11
    const check=(ok,key)=>{if(!ok) throw Error(key)}
    const before=JSON.stringify(battle)
    // Capture the package actually handed to the plugin, including its own
    // strict export. Avoid relying on director's private array of packages.
    const bg=field.background
    let data
    field.background=v=>{data=v.data;bg(v)}
    try {seek(0)} finally {field.background=bg}
    const read=(ms,side)=>field.sample({f:api.rosterFrame(battle,ms),ms,battle,party,cfg,data,intensity:2},side)
    const runs=[]
    for (const speed of [1,2,4]) for (const fps of [30,60]) {
        const clock=cinema.score.playback(),dt=1000*speed/fps
        const levels=[new Set(),new Set()],phases=[new Set(),new Set()],pulses=new Set()
        let ms=0
        while (ms<lengthMs()) {
            const t=clock.tick(dt)
            check(t>=ms,'time reversal')
            ms=t
            for (const side of [0,1]) {
                const s=read(ms,side)
                if (s?.opening) {
                    if (s.focus>.7) phases[side].add('gather')
                    if (s.flash>.7) phases[side].add('change')
                    if (s.size>0 && s.size<1) phases[side].add('expand')
                    if (s.feet.some(f=>f.shine>.5)) phases[side].add('response')
                    if (s.size===1 && s.bloom<.4) phases[side].add('rest')
                } else if (s && !s.active) levels[side].add(s.level)
                if (s?.pulse) pulses.add(side)
            }
        }
        check(levels.every(l=>l.size===5),'missing charge level')
        check(phases.every(l=>l.size===5),'lost opening phase')
        check(pulses.size===2,'missed benefit')
        runs.push({speed,fps,levels:levels.map(x=>x.size),phases:phases.map(x=>x.size)})
    }
    // Pixel replay must be deterministic across arbitrary jumps. Test the
    // transparent field layer separately from the HUD and the camera.
    const canvas=document.createElement('canvas')
    canvas.width=W;canvas.height=H
    const c=canvas.getContext('2d',{willReadFrequently:true})
    window.inspectField=ms=>{
        c.clearRect(0,0,W,H)
        const v={...cinema.current,c,party,battle,ms,f:api.rosterFrame(battle,ms),cfg,data}
        field.background(v);field.foreground(v)
        const pixels=c.getImageData(0,0,W,H).data
        const painted=[0,0]
        for(let i=3;i<pixels.length;i+=4) if(pixels[i]) painted[Number((i>>2)%W>=W/2)]++
        return painted
    }
    const cuts=[]
    for (const e of battle.events.filter(e=>e.kind==='awaken')) {
        const cels=new Set()
        for (let i=0;i<16;i++) {
            seek(e.at+Math.round(i*(e.end-e.at-1)/15))
            const u=cinema.current.cast.find(p=>p.id===e.hero),seat=party[e.hero]
            check(u.x===seat.x && u.y===seat.y && u.height===seat.height,'moving awakening')
            check(u.pose.clip==='awaken','missing costume')
            cels.add(frameIndex(u.id,u.pose))
        }
        check(cels.size===16,'incomplete clip')
        const ms=e.at+910
        inspectField(ms)
        const original=canvas.toDataURL()
        seek(lengthMs());inspectField(lengthMs());seek(0);inspectField(0)
        seek(ms);inspectField(ms)
        check(canvas.toDataURL()===original,'stale field state')
        cuts.push({hero:e.hero,at:e.at,end:e.end,cels:cels.size})
    }
    check(JSON.stringify(battle)===before,'report modified')
    return {runs,cuts}
}

async function review(page){
    const errors=[],requests=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())})
    await page.goto(offline?pathToFileURL(source).href:source)
    await page.waitForFunction(()=>lastError||($('loading').hidden&&battle))
    const modules=await page.evaluate(async()=>{
        pause(true)
        if(lastError)throw Error(lastError)
        await document.fonts.ready
        return cinema.names
    })
    assert(modules.includes('field'))
    async function load(left,right,slot=1,move=0,priority=0) {
        return page.evaluate(async ([l,r,slot,move,priority])=>{
            pick=[l,r]
            $('slot').value=slot;$('move').value=move;$('priority').value=priority
            await start();pause(true)
            if(lastError)throw Error(lastError)
            return battle.events
        },[left,right,slot,move,priority])
    }
    async function frame(key,ms,size=wide) {
        assert(Number.isFinite(ms),key)
        const [width,height]=size
        await page.setViewportSize({width,height})
        const info=await page.evaluate(ms=>{
            seek(ms)
            const {f,intensity}=cinema.current
            if(document.documentElement.scrollWidth>innerWidth)throw Error('layout overflow')
            return {pair:pick,slot:+$('slot').value,move:+$('move').value,priority:+$('priority').value,
                ms:now,actor:f.e.hero,action:f.e.action,charge:f.charge,intensity,open:f.open}
        },ms)
        const opts={path:path.join(out,key+'.jpg'),quality:93}
        if(size===wide)await page.locator('#movie').screenshot(opts)
        else await page.screenshot(opts)
        frames.push({key,width,height,...info})
    }
    fs.mkdirSync(out,{recursive:true})
    const events=await load(10034,10038)
    const timeline=await page.evaluate(playback)
    const [tide,bolt]=events.filter(e=>e.kind==='awaken')
    for(const pct of [25,50,75,90]){
        const e=events.find(e=>e.charge[0]>=pct)
        await frame('charge-'+pct,e.end+135)
    }
    for(const e of [tide,bolt]){
        const name=e===tide?'tide':'bolt'
        for(const [stage,elapsed] of Object.entries({gather:478,change:934,spread:1210,team:1440,recover:1750}))
            await frame(name+'-'+stage,e.at+elapsed)
    }
    await frame('both',bolt.end)
    for(const reason of ['shield','thunder']){
        const fx=events.flatMap(e=>e.effects).find(fx=>fx.reason===reason)
        await frame(reason,fx.at+95)
    }
    for(const [w,h] of [[667,375],[844,390],[390,844]])
        await frame('mobile-'+w,(w===844?bolt:tide).at+945,[w,h])
    await page.click('#camera')
    await frame('reduced',bolt.at+945)
    await page.click('#camera')
    await frame('flat',bolt.at+945)
    await page.click('#camera')
    const mirror=(await load(10034,10034)).filter(e=>e.kind==='awaken')
    assert.equal(mirror.length,2)
    assert.equal(mirror[0].action,mirror[1].action)
    assert.equal(mirror[0].end,mirror[1].at)
    for(const [i,e] of mirror.entries())await frame('double-'+(i+1),e.at+940)
    await frame('double-rest',mirror[1].end)
    const post=await load(10038,10038,1,2)
    const linger=post.find(e=>e.effects.some(fx=>fx.source===10038&&fx.reason==='thunder')
        && !e.after.find(p=>p.id===10038).hp)
    await frame('linger',linger.end+106)
    const masks=[]
    for(const [l,r] of [[10034,0],[0,10038],[0,0]]){
        const list=await load(l,r,4)
        const open=list.find(e=>e.kind==='awaken')
        const at=open?[open.at+930,open.at+1360,open.end]:[list.find(e=>e.charge.every(v=>v===100)).end]
        for(const ms of at) {
            const mask=await page.evaluate(ms=>{seek(ms);return inspectField(ms)},ms)
            assert.deepEqual(mask.map(Boolean),[!!l,!!r])
            masks.push({pair:[l,r],ms,mask})
        }
        if(!l&&!r)await frame('none',at[0])
    }
    for(const pair of [[10035,10036],[10037,10039]]){
        const list=await load(...pair)
        const opens=list.filter(e=>e.kind==='awaken')
        assert.equal(opens.length,2)
        for(const e of opens)await frame('open-'+Math.abs(e.hero),e.at+935)
        await frame('fields-'+pair[0],opens[1].end)
    }
    assert.deepEqual(errors,[])
    assert(!requests.some(u=>/stand|portrait/i.test(u)))
    if(offline)assert.deepEqual(requests,[])
    const report={offline,modules,timeline,masks,frames}
    fs.writeFileSync(path.join(out,'frames.json'),JSON.stringify(report,null,2)+'\n')
    console.log({offline,modules,frames:frames.length,cuts:timeline.cuts,playbacks:timeline.runs.length,masks:masks.length})
}
async function main(){
    const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']})
    try {await review(await browser.newPage({offline,viewport:{width:wide[0],height:wide[1]}}))}
    finally {await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
