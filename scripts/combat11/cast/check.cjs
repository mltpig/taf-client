// Usage: node scripts/combat11/cast/check.cjs http://127.0.0.1:PORT [cinema.html] [evidence]
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium}=require('../../medium-roster/deps.cjs')('playwright-core')
const [origin,file,out]=process.argv.slice(2)
async function setup(p,url){
    const errors=[],requests=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())})
    await p.goto(url)
    await p.waitForFunction(()=>lastError||($('loading').hidden&&battle))
    const init=await p.evaluate(async()=>{
        pause(true)
        await document.fonts.ready
        if(lastError)throw Error(lastError)
        return {names:cinema.names,route:battle.route}
    })
    assert(init.names.includes('cast'))
    assert.equal(init.route,'MR8')
    return {requests,errors}
}
async function pair(p){
    return p.evaluate(async()=>{
        pick=[10038,10034]
        $('slot').value='0'
        await start()
        pause(true)
        if(lastError)throw Error(lastError)
        const cast=id=>battle.events.find(e=>e.hero===id&&e.kind==='ultimate')
        const receipt=key=>battle.events.find(e=>e.effects.some(f=>f.reason===key)).end
        const sky=cast(10038),river=cast(-10034)
        const phases=e=>Array.from(new Set(e.hits.map(h=>h.at)))
        return {battle,sky:phases(sky),river:phases(river),marks:{
            charge:sky.at+409,bolt:sky.hits.at(-1).at,dragon:river.at+340,
            wave:river.hits.at(-1).at,ward:receipt('shield')+65,echo:receipt('thunder')+48
        }}
    })
}
async function check(b,data,lengths,file){
    const p=await b.newPage({viewport:{width:1320,height:920},offline:!!file})
    const {requests,errors}=await setup(p,file?pathToFileURL(file).href:origin)
    assert.equal(await p.getAttribute('#cast-sound','aria-pressed'),'false')
    // Observe the browser's actual BufferSource nodes. No mocked audio.
    await p.evaluate(()=>{
        const live=new Set(),proto=AudioBufferSourceNode.prototype
        const start=proto.start,stop=proto.stop
        const log=window.probe={count:0,max:0,starts:[],live:()=>live.size}
        proto.start=function(...args){
            log.count++;live.add(this)
            log.starts.push([now,this.buffer.length])
            log.max=Math.max(log.max,live.size)
            this.addEventListener('ended',()=>live.delete(this))
            return start.apply(this,args)
        }
        proto.stop=function(...args){live.delete(this);return stop.apply(this,args)}
    })
    const first=await p.evaluate(()=>{
        const s=Modu11.cast.score(battle),hit=s.cues.find(q=>q.key==='crack')
        const e=battle.events.find(e=>e.hits.some(h=>h.at===hit.at))
        if(e.target!==hit.target||e.hits.filter(h=>h.target===hit.target).length!==2)throw Error('expected truncated primary')
        const begin=e.hits[0].at
        seek(begin-1,true);cinema.paint(begin,false);pause(true)
        return [begin,hit.at]
    })
    assert.equal(await p.evaluate(()=>probe.count),0)
    await p.click('#cast-sound')
    await p.waitForFunction(()=>$('cast-sound').getAttribute('aria-pressed')==='true')
    const sound=await p.evaluate(([a,b])=>{
        const ok=(v,k)=>{if(!v)throw Error(k)}
        const play=ms=>{now=ms;draw(false)}
        seek(a-1,true);play(a)
        ok(probe.count>0,'no Web Audio')
        const n=probe.count
        play(a);play(a)
        ok(probe.count===n,'hit-stop repeated')
        play(b)
        ok(probe.count>=n+3,'break + kill + hit missing')
        $('play').click()
        ok(!running&&!probe.live(),'pause')
        const count=probe.count
        seek(b+1);seek(a);seek(b,true);play(b+1)
        ok(probe.count===count,'seek replayed history')
        play(b+1800)
        ok(probe.count===count,'stale jump')
        seek(a-1,true);play(a)
        ok(probe.live()>0,'resume')
        $('cast-sound').click()
        ok(!probe.live(),'mute')
        const muted=probe.count
        play(b)
        ok(probe.count===muted,'muted source')
        pause(true)
        return {breakMs:b,peakVoices:probe.max,starts:probe.count}
    },first)
    assert(sound.peakVoices<=data.voices)
    const {battle:sample,sky,river,marks}=await pair(p)
    assert.equal(sky.length,5)
    assert.equal(river.length,4)
    const results=await p.evaluate(({sky,river,data})=>{
        const {batches,cues}=Modu11.cast.score(battle)
        const target=sky.concat(river)
        const steps=[],seen=new Set(),layers=new Map()
        for(const e of battle.events){
            for(const beat of batches.get(e)){
                if(!target.includes(beat.at))continue
                layers.set(beat.at,batches.get(e))
                if(beat.hits.length!==5||!beat.hits.some(h=>h.target===e.target))throw Error('target count')
                seek(beat.at-1)
                const before=cinema.current.f.contacts
                seek(beat.at)
                const after=cinema.current.f.contacts
                for(const hit of beat.hits){
                    if(before[hit.target]?.includes(hit)||!after[hit.target]?.includes(hit))throw Error('contact boundary')
                }
            }
        }
        const keys=new Set(['spark','foam','crash','thunder'])
        for(const speed of [1,2,4])for(const fps of [30,60]){
            const player=cinema.score.playback(),actual=[]
            let ms=0,ticks=0
            while(ms<cinema.score.end){
                const prev=ms
                ms=player.tick(1000*speed/fps)
                if(++ticks>20000)throw Error('stalled')
                for(const beat of cinema.score.between(prev,ms))if(target.includes(beat.at)){
                    const sound=cues.filter(q=>q.at===beat.at&&keys.has(q.key))
                    if(sound.length!==1||ms-prev>speed*data.staleMs)throw Error('sound interval')
                    const active=Modu11.cast.contacts(layers.get(beat.at),ms,sky.includes(beat.at)?data.boltTail:data.waterTail)
                    if(!active.some(g=>g.at===beat.at)||active.some(g=>g.at>ms))throw Error('unpainted beat')
                    actual.push(beat.at)
                    seen.add(beat.at)
                }
            }
            if(String(actual)!==String(target))throw Error('omitted contact')
            steps.push([speed,fps,actual.length])
        }
        return {steps,keys:seen.size}
    },{sky,river,data})
    assert.equal(results.keys,9)
    // Drive the actual renderer and audio nodes, not just the contact index.
    // Synchronous stepping deliberately gives voices no idle wall time.
    await p.click('#cast-sound')
    const audioRuns=await p.evaluate(({sky,river,lengths})=>{
        const rows=[]
        for(const speed of [1,2,4])for(const fps of [30,60]){
            multiplier=speed
            for(const [id,expected,soft,loud] of [[10038,sky,'spark','thunder'],[-10034,river,'foam','crash']]){
                const action=battle.events.find(e=>e.hero===id&&e.kind==='ultimate')
                probe.starts.length=0
                seek(action.at,true)
                while(now<action.hits.at(-1).at){
                    now=cinema.tick(speed*1000/fps)
                    draw(false)
                }
                const nodes=probe.starts.filter(([,n])=>n===lengths[soft]||n===lengths[loud])
                if(nodes.length!==expected.length)throw Error('voice count '+JSON.stringify([speed,fps,id,nodes]))
                for(const [i,[ms,n]] of nodes.entries()){
                    if(ms<expected[i]||n!==lengths[i===nodes.length-1?loud:soft])throw Error('early or wrong voice')
                }
                rows.push([speed,fps,id,nodes.length])
            }
        }
        multiplier=1
        pause(true);draw()
        return {rows,peak:probe.max}
    },{sky,river,lengths})
    await p.click('#cast-sound')
    assert(audioRuns.peak<=data.voices)
    if(out){
        fs.mkdirSync(out,{recursive:true})
        for(const [k,at] of Object.entries(marks)){
            if(file&&k!=='dragon')continue
            await p.evaluate(at=>seek(at),at)
            await p.locator('#movie').screenshot({path:path.join(out,(file?'offline-':'')+k+'.jpg'),quality:93})
        }
        if(!file)for(const [width,height,k] of [[667,375,'bolt'],[844,390,'wave'],[390,844,'dragon']]){
            await p.setViewportSize({width,height})
            await p.evaluate(at=>{seek(at);scrollTo(0,0)},marks[k])
            await p.screenshot({path:path.join(out,'screen-'+width+'.jpg'),quality:93})
            assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&
                $('cast-sound').getBoundingClientRect().bottom<=innerHeight))
        }
    }
    assert.deepEqual(await p.evaluate(()=>battle),sample)
    assert.deepEqual(errors,[])
    if(file)assert.deepEqual(requests,[])
    const metrics={mode:file?'offline':'online',sound,sky,river,marks,...results,audioRuns}
    console.log(JSON.stringify(metrics))
    await p.close()
    return sample
}
async function main(){
    const root=path.resolve(__dirname,'../../..')
    const {data,assets}=await require('./pack.cjs')({root,serverRoot:process.env.SERVER_ROOT||path.resolve(root,'../due-server')})
    const lengths=Object.fromEntries(Object.entries(assets).map(([k,url])=>[k,(Buffer.from(url.split(',')[1],'base64').length-44)/2]))
    assert.equal(new Set(Object.values(lengths)).size,Object.keys(assets).length)
    const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']})
    try{
        const online=await check(b,data,lengths)
        if(file)assert.deepEqual(await check(b,data,lengths,file),online)
    }finally{await b.close()}
}
module.exports={setup,pair}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1})
