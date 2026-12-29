// Reproduce samples using only the MR8 loopback viewer or an offline archive.
// Usage: node scripts/combat11/hud/review.cjs URL_OR_HTML OUTPUT_DIR
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {chromium}=require('../../medium-roster/deps.cjs')('playwright-core')
const [source,out]=process.argv.slice(2)
const offline=!source.startsWith('http')
const sizes={wide:[1322,914],narrow:[667,375],phone:[390,844],large:[844,390]}
async function review(page){
    const errors=[],requests=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.on('request',r=>{if(r.url().startsWith('http'))requests.push(r.url())})
    await page.goto(offline?pathToFileURL(source).href:source)
    await page.waitForFunction(()=>lastError||($('loading').hidden&&battle))
    const modules=await page.evaluate(async()=>{
        pause(true)
        if(lastError)throw Error(lastError)
        await document.fonts.ready
        return cinema.names
    })
    assert(modules.includes('hud'))
    fs.mkdirSync(out,{recursive:true})
    const frames=[],layout={}
    async function load(left,right,slot=1,priority=0,move=0){
        await page.evaluate(async ({left,right,slot,priority,move})=>{
            pick=[left,right]
            $('slot').value=slot
            $('priority').value=priority
            $('move').value=move
            await start()
            pause(true)
            if(lastError)throw Error(lastError)
        },{left,right,slot,priority,move})
    }
    async function capture(key,when,size='wide'){
        const [width,height]=sizes[size]
        await page.setViewportSize({width,height})
        // The baseline uses the full 1280 x 550 playfield inside its 1px frame.
        await page.evaluate(wide=>{
            $('movie').parentElement.style.width=wide?'1282px':''
        },size==='wide')
        if(!layout[width])layout[width]=await page.evaluate(require('./layout.cjs'))
        const at=typeof when==='number'?when:await page.evaluate(when)
        assert(Number.isFinite(at),key)
        const info=await page.evaluate(ms=>{
            const hud=window.Modu11.hud, render=hud.hud
            let axis
            hud.hud=v=>{
                const {order,pendingCount,tied}=hud.describe(v)
                axis={order,pendingCount,tied}
                return render(v)
            }
            try{seek(ms)}finally{hud.hud=render}
            const {e}=api.rosterFrame(battle,ms)
            return {pair:pick,slot:+$('slot').value,move:+$('move').value,priority:+$('priority').value,
                ms,round:e.round,action:e.action,actor:e.hero,...axis,canvas:$('movie').clientWidth,overflow:document.documentElement.scrollWidth>innerWidth}
        },at)
        assert.deepEqual(info.tied,[])
        assert(!info.overflow,key)
        if(size==='wide')assert.equal(info.canvas,1280)
        frames.push({key,width,height,...info})
        const options=process.env.HUD_JPEG?{path:path.join(out,key+'.jpg'),quality:94}:{path:path.join(out,key+'.png')}
        if(size==='wide'){
            const {x,y}=await page.locator('#movie').boundingBox()
            options.clip={x:Math.round(x),y:Math.round(y),width:1280,height:550}
        }
        await page.screenshot(options)
        return info
    }
    await load(10034,10038)
    await capture('guard',()=>battle.events.find(e=>e.hero===10001&&e.guard).hits[0].at+25)
    await capture('sword',()=>battle.events.find(e=>e.hero===10001&&e.kind==='ultimate').hits.at(-1).at+15)
    await capture('thunder',()=>battle.events.find(e=>e.effects.some(fx=>fx.reason==='thunder')).end+90)
    await capture('tide',()=>battle.events.find(e=>e.effects.some(fx=>fx.reason==='shield')).end+90)
    await capture('mobile-390',()=>battle.events.find(e=>e.effects.some(fx=>fx.reason==='shield')).end+90,'phone')
    await capture('mobile-667',()=>battle.events.find(e=>e.hero===10001&&e.guard).hits[0].at+25,'narrow')
    await capture('mobile-844',()=>battle.events.find(e=>e.hero===-10038&&e.kind==='ultimate').hits.at(-1).at+10,'large')
    await capture('shatter',()=>battle.events.find(e=>e.hero===-10038&&e.kind==='ultimate').hits.at(-1).at+10)
    await capture('sea',()=>battle.events.find(e=>e.kind==='ultimate'&&e.hero===10034).hits.at(-1).at+10)
    await load(10034,10038,0)
    for(const at of [21250,21952,21953]){
        const info=await capture('queue-'+at,at)
        assert.equal(info.action,26)
        assert.equal(info.pendingCount,at<21953?4:3)
        assert.deepEqual(info.order,at<21953?[-10002,-10006,10006]:[-10006,10006,10034])
    }
    // Only one Gu on the field. Initial priority cannot be inferred from
    // that first actor. Both the HTTP and archive paths must bind the choice.
    for(const first of [0,1]){
        await load(10034,0,3,first)
        const info=await capture('priority-'+first,0)
        assert.deepEqual(info.order.slice(0,2),first?[-10001,10001]:[10001,-10001])
    }
    await load(10034,10034,0)
    await capture('mirror',()=>battle.events.find(e=>e.kind==='awaken').at+950)
    await load(10034,10037,0)
    await capture('double',()=>battle.events.find(e=>e.effects.length>1).end+100,'phone')
    await load(0,10036,0,1,2)
    await capture('drain',()=>battle.events.find(e=>e.effects.some(x=>x.reason==='drain'&&!e.after.find(u=>u.id===x.source).hp)).end+100)
    await load(0,10039,0)
    await capture('light',()=>battle.events.find(e=>e.effects.some(x=>x.reason==='light')).end+100)
    await load(0,0)
    await capture('plain',()=>battle.events[4].at+90)
    assert.deepEqual(errors,[])
    assert(!requests.some(u=>/stand|portrait/i.test(u)))
    if(offline)assert.deepEqual(requests,[])
    fs.writeFileSync(path.join(out,'frames.json'),JSON.stringify({offline,modules,frames,layout},null,2)+'\n')
    console.log(modules,offline?'offline':'online',frames.map(f=>[f.key,f.ms,f.canvas]),layout)
}
async function main(){
    const browser=await chromium.launch({headless:true,channel:'chrome',args:['--disable-gpu']})
    try{await review(await browser.newPage({viewport:{width:1322,height:914},offline}))}
    finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
