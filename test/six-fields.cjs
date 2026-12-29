// Run via taf-server/test/journey/six.py --check. Verify both live requests
// and a completely disconnected export using the same browser interactions.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium}=require('../scripts/medium-roster/deps.cjs')('playwright-core')
const origin=process.argv[2], out=process.env.SIX_EVIDENCE
const online=async(page,side,id)=>{
    await page.click('#'+(side?'away':'home')+' button[data-id="'+id+'"]')
    await ready(page)
}
async function ready(page){
    await page.waitForFunction(()=>lastError||($('loading').hidden&&battle),null,{timeout:18000})
    const error=await page.evaluate(()=>{pause(true);return lastError})
    assert.equal(error,'')
}
async function capture(page,name){
    if(!out)return
    fs.mkdirSync(out,{recursive:true})
    await page.evaluate(async()=>{await document.fonts.ready;window.scrollTo(0,0)})
    await page.screenshot({path:path.join(out,name+'.jpg'),quality:88,fullPage:!name.startsWith('mobile-')})
}
async function viewer(browser,offline){
    const p=await browser.newPage({viewport:{width:1280,height:890},offline:!!offline})
    const errors=[],requests=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    p.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())})
    p.on('request',r=>{if(r.url().startsWith('http'))requests.push(r.url())})
    await p.goto(offline?pathToFileURL(offline).href:origin)
    await ready(p)
    const sample=()=>p.evaluate(()=>[battle.route,battle.mediums,battle.events,battle.units,battle.winner,battle.reason])
    const initial=await sample()
    assert.deepEqual(initial[1],[10034,-10035])
    if(offline){
        await online(p,0,10039)
        await online(p,1,10039)
        await p.selectOption('#slot','4');await ready(p)
        await p.selectOption('#move','1');await ready(p)
        await p.click('#swap');await ready(p)
        assert.equal(await p.inputValue('#move'),'2')
        const check=await p.evaluate(()=>[battle.mediums,battle.units.find(u=>u.id===10039).cell,+$('priority').value])
        assert.deepEqual(check,[[10039,-10039],await p.evaluate(()=>cfg.default.cells[4]),1])
        assert.deepEqual(requests,[])
    }else{
        const ids=await p.evaluate(()=>cfg.medium.map(h=>h.id))
        const seen=new Set(), tags=new Set()
        for(const [i,id] of ids.entries()){
            await online(p,0,id)
            await online(p,1,ids[(i+1)%ids.length])
            const result=await p.evaluate(id=>{
                const check=(condition,why)=>{if(!condition)throw Error(why)}
                check(battle.mediums[0]===id,'left id')
                const h=cfg.medium.find(x=>x.id===id), me=battle.units.find(x=>x.id===id)
                const info=document.querySelector('#note0 details')
                check(info.dataset.medium===String(id)&&!info.textContent.includes('undefined'),'details')
                check(info.textContent.includes('气血 '+me.maxHp)&&h.hp===me.maxHp&&h.speed===me.speed,'panel vs server')
                check(info.textContent.includes(h.ultimate)&&info.textContent.includes(h.normalName),'skill names')
                check(!Object.keys(images).some(k=>/stand|portrait/i.test(k)),'battle portrait')
                const poses=new Set(),procs=new Set()
                for(const e of battle.events){
                    const m=e.kind==='awaken'
                    const f=paintBattle(e.at)
                    check(f.e===e,'time')
                    if(m){
                        const home=party[e.hero],film=films[Math.abs(e.hero)],seq=film.clips.awaken
                        const cels=new Set()
                        for(let j=0;j<seq.length;j++){
                            const ms=e.at+(j+.5)/seq.length*(e.end-e.at)
                            const frame=paintBattle(ms),u=position(home,frame,ms)
                            check(u.x===home.x&&u.y===home.y&&u.height===home.height,'awakening moved')
                            check(u.pose.clip==='awaken','wrong pose')
                            cels.add(frameIndex(e.hero,u.pose))
                        }
                        check(cels.size>1,'no animation')
                        poses.add(e.hero)
                    }
                    for(const fx of e.effects)procs.add(fx.reason)
                    if(e.hits.length)paintBattle(e.hits.at(-1).at)
                    if(e.effects.length)paintBattle(e.end+120)
                }
                const first=battle.events.find(e=>e.hero===id&&e.kind==='awaken')
                const big=battle.events.find(e=>e.hero===id&&e.kind==='ultimate'&&e.at>first?.at)
                const shot=big||first
                if(shot)seek(shot.at+.638*(shot.end-shot.at))
                return {ids:[...poses],effects:[...procs],sign:battle.mediums}
            },id)
            assert.deepEqual(result.sign,[id,-ids[(i+1)%ids.length]])
            result.ids.forEach(x=>seen.add(Math.abs(x)))
            result.effects.forEach(x=>tags.add(x))
            await capture(p,String(id))
        }
        assert.equal(seen.size,6)
        for(const tag of ['shield','feather','drain','herb','spring','thunder','light','lamp'])assert(tags.has(tag),tag)
        await p.click('#note0 summary')
        assert(await p.locator('#note0 details p').first().isVisible())
        await p.click('#note0 summary')
        console.log('Browser: six fields, stationary awakenings and both teams', [...tags])
        await online(p,0,0);await online(p,1,0)
        assert(await p.evaluate(()=>{
            seek(lengthMs())
            return battle.events.at(-1).charge.every(n=>n>0)&&battle.events.every(e=>!e.open.some(Boolean)&&e.kind!=='awaken')
        }))
        await online(p,0,10034);await online(p,1,10034)
        await p.click('#swap');await ready(p)
        assert.deepEqual(await p.evaluate(()=>battle.mediums),[10034,-10034])
        await p.selectOption('#slot','2');await ready(p)
        await p.selectOption('#priority','0');await ready(p)
        await p.click('#restart');await p.click('#play')
        await p.click('#next');await p.click('#prev')
        assert.equal(await p.evaluate(()=>now),0)
        await p.click('#speed');assert.equal(await p.textContent('#speed'),'2×')
        await p.evaluate(()=>{
            const jump=battle.events.find(e=>e.kind==='awaken')
            seek(jump.at+(jump.end-jump.at)*.59)
        })
        for(const [width,height] of [[844,390],[667,375],[390,844]]){
            await p.setViewportSize({width,height})
            assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width)
            if(width!==390){
                await p.click('#setup')
                assert(await p.locator('#home').isVisible())
                await p.click('#setup')
            }
            await capture(p,'mobile-'+width)
        }
        assert(requests.filter(u=>u.endsWith('/api/fight')).length>=14)
        assert(!requests.some(u=>/stand|portrait/i.test(u)))
    }
    await p.close()
    assert.deepEqual(errors,[])
    return initial
}
async function main(){
    await require('./six-sampler.cjs')(origin)
    const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']})
    try{
        const initial=await viewer(b)
        if(process.env.SIX_OFFLINE){
            assert.deepEqual(await viewer(b,process.env.SIX_OFFLINE),initial)
            console.log('Offline replay matches live Go playback, no network')
        }
    }finally{await b.close()}
}
main().catch(err=>{console.error(err);process.exitCode=1})
