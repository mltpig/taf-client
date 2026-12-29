// Run by six.py --cinema --check, or against an already running trial.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium}=require('../../medium-roster/deps.cjs')('playwright-core')
const [origin]=process.argv.slice(2)
const out=process.env.SIX_EVIDENCE,offline=process.env.SIX_OFFLINE
const clock=require('./clock.cjs')

// Exercise actual loaded hooks on the same battle, without replacing their
// output. A broken save/restore or an undecoded image must fail validation.
function layers(){
    const calls=[],undo=[],check=(ok,msg)=>{if(!ok)throw Error(msg)}
    const order=['field.background','cast.background','motion.pose','motion.sprite',
        'motion.foreground','field.foreground','cast.foreground','hud.hud']
    const expected=[]
    for(const id of order){
        const [name,key]=id.split('.'),mod=window.Modu11[name],fn=mod?.[key]
        if(!fn)continue
        expected.push(id)
        undo.push(()=>{mod[key]=fn})
        mod[key]=function(v,p){
            if(calls.at(-1)!==id)calls.push(id)
            for(const asset of Object.values(v.assets))check(
                typeof asset==='string'?asset.startsWith('data:audio/'):asset.complete&&asset.naturalWidth>0,'asset '+id)
            const m=v.c.getTransform(),hud=name==='hud'
            const size=hud?1:v.camera.scale
            check(Math.abs(m.a-1.5*size)<.0001&&Math.abs(m.d-m.a)<.0001,'transform '+id)
            const projected=v.project(0,0)
            check(Math.abs(m.e-(hud?0:1.5*projected.x))<.001,'projection '+id)
            return fn.call(mod,v,p)
        }
    }
    try{
        const e=battle.events.find(e=>e.kind==='ultimate'&&e.hero===10034)
        seek(e.hits[0].at+45)
        check(calls.join()===expected.join(),'hook order '+calls)
    }finally{for(const reset of undo)reset()}
    // Render real frames of both a melee and a five-target cast. Tick tests
    // over full matches are separate so they don't require GPU throughput.
    let paints=0
    for(const speed of [1,2,4])for(const fps of [30,60]){
        multiplier=speed
        for(const e of [battle.events.find(e=>e.hero===10001),
            battle.events.find(e=>e.hero===-10038&&e.kind==='ultimate')]){
            seek(e.at,true)
            const hits=[]
            while(now<e.end){
                now=cinema.tick(speed*1000/fps)
                draw(false)
                check(!lastError,lastError)
                const v=cinema.current
                check(v.ms===now&&v.playing&&!v.seek&&v.speed===speed,'cursor')
                hits.push(...v.beats.flatMap(b=>b.hits))
                paints++
            }
            check(hits.length===e.hits.length&&hits.every((h,i)=>h===e.hits[i]),'live contacts')
        }
    }
    multiplier=1
    seek(0)
    return {calls,paints}
}

async function audio(page){
    if(!await page.locator('#cast-sound').count())return
    await page.evaluate(()=>{
        window.starts=0
        const start=AudioBufferSourceNode.prototype.start
        AudioBufferSourceNode.prototype.start=function(...args){
            window.starts++
            return start.apply(this,args)
        }
    })
    await page.click('#cast-sound')
    await page.waitForFunction(()=>$('cast-sound').getAttribute('aria-pressed')==='true')
    const probe=()=>page.evaluate(()=>{
        const e=battle.events.find(e=>e.hero===10034&&e.kind==='ultimate')
        const at=e.hits[0].at
        const begin=window.starts
        seek(at-5,true)
        now=cinema.tick(5)
        draw(false)
        const fired=window.starts
        draw(false)
        seek(0)
        seek(e.end)
        return [fired-begin,window.starts-fired]
    })
    assert.deepEqual(await probe(),[1,0],'missing cue or stale audio after seek')
    await page.click('#cast-sound')
    assert.deepEqual(await probe(),[0,0],'muted playback')
}

async function verify(browser,file){
    const page=await browser.newPage({viewport:{width:1320,height:930},offline:!!file})
    const requests=[],errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())})
    page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
    const ready=async()=>{
        await page.waitForFunction(()=>lastError||($('loading').hidden&&battle))
        const message=await page.evaluate(async()=>{pause(true);await document.fonts.ready;return lastError})
        assert.equal(message,'')
    }
    const click=async selector=>{await page.click(selector);await ready()}
    const select=async (id,value)=>{await page.selectOption('#'+id,String(value));await ready()}
    const fightCount=()=>requests.filter(u=>u.endsWith('/api/fight')).length
    await page.goto(file?pathToFileURL(file).href:origin)
    await ready()
    const closed=async()=>{
        assert(await page.evaluate(()=>$('review').getAttribute('aria-expanded')==='false'&&
            $('review').textContent==='回看 / 选招'&&!$('review').disabled&&$('marks').hidden&&
            !$('marks').childElementCount&&!$('chapters')&&!document.querySelector('[title="本场没有触发"]')),
            'first play disclosed future chapters')
    }
    await closed()
    const first=await page.evaluate(()=>({names:cinema.names,battle}))
    assert.deepEqual(first.battle.mediums,[10034,-10038])
    assert.equal(fightCount(),file?0:1)
    if(file)assert.equal(await page.evaluate(()=>Object.keys(archive.battles).length),1470)
    const timing=await page.evaluate(clock)
    await page.evaluate(()=>{
        for(const ms of cinema.score.points.map(p=>p.at)){
            for(const time of [ms,Math.min(ms+85,lengthMs())]){
                const frame=api.rosterFrame(battle,time)
                const cam=cinema.score.camera(frame,time,2,W,H)
                for(const u of battle.units){
                    const p=party[u.id],{x}=cam.project(p.x,p.y)
                    if(p.cell!==u.cell||p.seat!==cfg.numbers[u.cell]||x<cinema.safeX-1e-6||x>W-cinema.safeX+1e-6)
                        throw Error('unsafe seat '+p.id+' '+time)
                }
            }
        }
    })
    assert(timing.stops&&timing.zero)
    console.log(file?'Offline':'Online',first.names,timing)
    const hooks=await page.evaluate(layers)
    await audio(page)
    console.log('Draw hooks',hooks)
    const frames=[]
    async function capture(name,ms,width=1320,height=930){
        await page.setViewportSize({width,height})
        const frame=await page.evaluate(ms=>{
            seek(ms)
            const v=cinema.current
            const rect=document.querySelector('.row').getBoundingClientRect()
            return {ms:now,actor:v.f.e.hero,action:v.f.e.action,scale:v.camera.scale,
                width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth,
                controls:rect.bottom<=innerHeight}
        },ms)
        assert(!frame.overflow&&frame.controls,JSON.stringify(frame))
        frames.push({name,...frame})
        if(out)await page.screenshot({path:path.join(out,name+'.jpg'),quality:92})
    }
    const events=first.battle.events
    if(!file)await capture('first-play',0)
    await page.click('#review')
    assert.equal(await page.locator('#marks button').count(),6)
    assert.equal(await page.locator('#chapters option').count(),6)
    if(!file)await capture('review-open',0)
    await page.click('#review')
    await closed()
    for(const id of [10001,10002,10034,-10038]){
        const e=events.find(e=>e.hero===id&&e.kind==='ultimate')
        await capture((file?'offline-':'live-')+Math.abs(id),e.hits[0].at+45)
    }
    const opening=events.find(e=>e.kind==='awaken')
    await capture(file?'offline-awake':'awake',opening.at+960)
    // Same source time at every camera setting. A redraw during a pause is
    // a seek, so there are no historical contacts delivered to audio hooks.
    const camera=()=>page.evaluate(()=>{
        const {camera,ms,seek,beats,f}=cinema.current
        const p=party[f.e.hero],u=cinema.current.cast.find(u=>u.id===p.id)
        return {scale:camera.scale,ms,seek,beats:beats.length,fixed:p.x===u.x&&p.y===u.y,
            transform:Array.from('abcdef',k=>movie.getTransform()[k])}
    })
    const standard=await camera()
    await page.click('#camera')
    const reduced=await camera()
    await page.click('#camera')
    const flat=await camera()
    assert(standard.scale>reduced.scale&&reduced.scale>flat.scale&&flat.scale===1)
    for(const v of [standard,reduced,flat]){
        assert(v.fixed&&v.seek&&!v.beats&&v.ms===opening.at+960)
        assert.deepEqual(v.transform,[1.5,0,0,1.5,0,0])
    }
    await page.click('#camera')
    assert.deepEqual(await camera(),standard)
    const group=events.find(e=>e.hero===-10038&&e.kind==='ultimate')
    const hit=group.hits.at(-1).at
    await page.click('#review')
    await page.selectOption('#chapters',String(group.at))
    assert.equal(await page.evaluate(()=>{pause(true);return cinema.current.f.e.hero}),group.hero)
    await page.click('#review')
    await page.evaluate(at=>seek(at),hit)
    assert.equal(await page.evaluate(()=>cinema.current.camera.focus),group.target)
    if(!file){
        for(const [w,h] of [[667,375],[844,390],[390,844]]){
            await capture('mobile-'+w,hit,w,h)
            await page.click('#review')
            assert(await page.evaluate(()=>$('marks').getBoundingClientRect().bottom<=innerHeight&&
                document.documentElement.scrollWidth<=innerWidth),'expanded review overflow '+w)
            await page.click('#review')
            if(w>390){
                await page.click('#setup')
                assert(await page.isVisible('#home'))
                await page.click('#setup')
            }
        }
        await page.setViewportSize({width:1320,height:930})
    }
    for(const expected of ['2×','4×','1×']){
        await page.click('#speed')
        assert.equal(await page.textContent('#speed'),expected)
    }
    await page.locator('#seek').evaluate((slider,ms)=>{
        slider.value=ms
        slider.dispatchEvent(new Event('input'))
    },group.at)
    assert.equal(await page.evaluate(()=>now),group.at)
    await page.click('#next');await page.click('#prev')
    assert.equal(await page.evaluate(()=>now),group.at)
    await page.click('#restart')
    await page.waitForFunction(()=>running&&now>0)
    await closed()
    await page.click('#play')
    const paused=await page.evaluate(()=>now)
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    assert.equal(await page.evaluate(()=>now),paused)
    const last=events.at(-1)
    if(!file)await capture('finish',last.hits.at(-1).at+85)
    await page.click('#review')
    await page.click('#marks button:last-child')
    assert.equal(await page.evaluate(()=>cinema.current.f.done),true)
    await page.click('#prev')
    assert.equal(await page.evaluate(()=>now),last.at)
    assert.equal(fightCount(),file?0:1,'playback sent another fight')
    assert.deepEqual(await page.evaluate(()=>battle),first.battle)
    // A mirror with a simultaneous double opening, in Go order.
    await click('#away [data-id="10034"]')
    await closed()
    await select('slot',0)
    const double=await page.evaluate(()=>{
        const list=battle.events.filter(e=>e.kind==='awaken')
        return list.map(e=>{seek(e.at+900);return [e.hero,e.action,e.at,e.end,cinema.current.camera.focus]})
    })
    assert.equal(double.length,2)
    assert.equal(double[0][1],double[1][1])
    assert.equal(double[0][3],double[1][2])
    assert.equal(double[0][0],-double[1][0])
    for(const e of double)assert.equal(e[0],e[4])
    if(!file)for(const [i,row] of double.entries())await capture('double-'+i,row[2]+900)
    await select('move',1)
    await click('#swap')
    assert.equal(await page.inputValue('#move'),'2')
    await click('#home [data-id="0"]')
    await click('#away [data-id="0"]')
    await closed()
    await page.click('#review')
    assert.equal(await page.locator('#marks button:disabled[title="本场没有触发"]').count(),5)
    await page.click('#review')
    await closed()
    assert(await page.evaluate(()=>{
        seek(lengthMs())
        return !battle.events.some(e=>e.kind==='awaken'||e.open.some(Boolean))&&
            cinema.current.f.charge.every(n=>n>0)
    }))
    await page.evaluate(clock)
    if(!file){
        const load=async (pair,slot,priority,move)=>{
            await page.evaluate(async({pair,slot,priority,move})=>{
                pick=pair
                $('slot').value=slot
                $('priority').value=priority
                $('move').value=move
                await start()
                pause(true)
                if(lastError)throw Error(lastError)
            },{pair,slot,priority,move})
        }
        await load([0,10036],0,1,2)
        const linger=await page.evaluate(()=>battle.events.find(e=>e.effects.some(
            fx=>fx.field&&fx.reason==='drain'&&!api.rosterFrame(battle,e.at).state[fx.source].hp)).end)
        await capture('linger',linger+80)
        assert(await page.evaluate(()=>cinema.current.f.open[1]&&cinema.current.f.feedback.some(
            fx=>fx.source===-10036&&fx.amount&&!cinema.current.f.state[fx.source].hp)))
        await load([10035,10036],1,0,1)
        const end=await page.evaluate(()=>lengthMs())
        await capture('assist-before',end-1)
        assert(await page.evaluate(()=>!cinema.current.f.done&&cinema.current.camera.scale<1.001&&
            !cinema.current.f.feedback.some(f=>f.reason==='feather')))
        await capture('assist-end',end)
        assert(await page.evaluate(()=>cinema.current.f.done&&cinema.current.f.feedback.some(
            f=>f.reason==='feather'&&!f.hp)))
    }
    assert(!requests.some(s=>/stand|portrait/i.test(s)))
    if(file)assert.deepEqual(requests,[])
    const lifecycle=await page.evaluate(()=>{
        seek(1200,true)
        const report=battle,score=cinema.score
        window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}))
        const cached=!running&&battle===report&&cinema.score===score&&now===1200
        window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))
        seek(1700,true)
        const restored=running&&cinema.current?.ms===1700
        const request=ticket
        window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false}))
        // Reproduce Chrome's close ordering even when the test remains foregrounded.
        Object.defineProperty(document,'hidden',{configurable:true,value:true})
        try{
            document.dispatchEvent(new Event('visibilitychange'))
            window.dispatchEvent(new Event('resize'))
        }finally{delete document.hidden}
        const released=!running&&!battle&&!cinema.current&&!cinema.score&&ticket!==request
        return {cached,restored,released,error:lastError}
    })
    assert.deepEqual(lifecycle,{cached:true,restored:true,released:true,error:''})
    await page.close()
    assert.deepEqual(errors,[])
    if(out)fs.writeFileSync(path.join(out,(file?'offline':'online')+'.json'),
        JSON.stringify({modules:first.names,timing,hooks,double,frames,lifecycle,requests:requests.length},null,2)+'\n')
    return first
}
async function main(){
    if(out)fs.mkdirSync(out,{recursive:true})
    if(offline)await require('./audit.cjs')(offline)
    const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']})
    try{
        const online=await verify(browser)
        if(offline)assert.deepEqual(await verify(browser,offline),online)
        await require('./switch.cjs')(browser,origin,out)
        console.log('Cinema OK',online.names,offline?'live = offline':'live')
    }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
