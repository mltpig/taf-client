// Gate only the in-page HTTP responses. All successful reports still come
// from the real loopback Go server. No timers stand in for request ordering.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
module.exports=async function verifySwitch(browser,origin,out){
    const p=await browser.newPage({viewport:{width:1320,height:930}})
    const errors=[],scenarios=[]
    p.on('pageerror',e=>errors.push(e.message))
    const ready=async id=>{
        await p.waitForFunction(id=>lastError||($('loading').hidden&&battle?.mediums[0]===id),id)
        const state=await p.evaluate(()=>{
            pause(true)
            return [lastError,battle?.mediums[0],$('play').disabled,$('seek').disabled,
                $('review').disabled,$('marks').childElementCount,cinema.current?.battle===battle]
        })
        assert.deepEqual(state,['',id,false,false,false,0,true])
    }
    const locked=async(id,failed=false)=>{
        const state=await p.evaluate(()=>{
            for(const key of ['play','prev','next','restart','review','speed','camera'])$(key).click()
            seek(1200,true)
            return {
                selected:+document.querySelector('#home [aria-pressed="true"]').dataset.id,
                clear:!battle&&!party&&!cinema.score&&!cinema.current&&!running&&!now&&
                    !$('time').textContent&&!$('note0').textContent&&!$('note1').textContent&&
                    !$('marks').childElementCount&&$('marks').hidden&&$('seek').value==='0',
                blocked:[...document.querySelectorAll('.play button:not(#setup),#seek')].every(el=>el.disabled),
                setup:['setup','swap','slot','priority','move'].every(k=>!$(k).disabled),
                loading:!$('loading').hidden,failed:!!lastError,retry:!!$('retry')
            }
        })
        assert.deepEqual(state,{selected:id,clear:true,blocked:true,setup:true,loading:true,failed,retry:failed})
    }
    const capture=async name=>{
        if(out)await p.screenshot({path:path.join(out,name+'.jpg'),quality:90})
    }
    await p.goto(origin)
    await ready(10034)
    await p.click('#review')
    const withSound=!!await p.locator('#cast-sound').count()
    if(withSound){
        await p.evaluate(()=>{
            window.soundLog={start:0,stop:0}
            for(const name of ['start','stop']){
                const fn=AudioBufferSourceNode.prototype[name]
                AudioBufferSourceNode.prototype[name]=function(...args){
                    soundLog[name]++
                    return fn.apply(this,args)
                }
            }
        })
        await p.click('#cast-sound')
    }
    // A held route is released explicitly by the test. The source battle
    // and its controls must disappear before any response is observable.
    let next
    await p.route('**/api/fight',route=>{
        if(!next)return route.continue()
        const deliver=next
        next=null
        deliver(route)
    })
    const hold=()=>new Promise(resolve=>{next=resolve})
    const fail=route=>route.fulfill({status:503,body:'test: service temporarily unavailable'})
    const pending=hold()
    const audio=await p.evaluate(()=>{
        const at=battle.events.find(e=>e.hero===10034&&e.kind==='ultimate').hits[0].at
        seek(at-5,true)
        now=cinema.tick(5)
        draw(false)
        document.querySelector('#home [data-id="10035"]').click()
        return window.soundLog||null
    })
    if(withSound)assert.deepEqual(audio,{start:1,stop:1})
    const route=await pending
    await locked(10035)
    await capture('switch-loading')
    await fail(route)
    await p.waitForSelector('#retry')
    await locked(10035,true)
    await capture('switch-failed')
    if(withSound)assert.deepEqual(await p.evaluate(()=>soundLog),audio)
    await p.click('#retry')
    await ready(10035)
    scenarios.push('delay / 503 / retry')
    if(withSound)await p.click('#cast-sound')
    // Resolve a valid older response after a newer error. It must neither
    // remove the retry prompt nor install a mismatched battle.
    const old=hold()
    await p.evaluate(()=>{pick[0]=10036;window.older=start()})
    const slow=await old
    const real=await slow.fetch()
    assert.equal(real.status(),200)
    const newer=hold()
    await p.click('#home [data-id="10037"]')
    await fail(await newer)
    await p.waitForSelector('#retry')
    await slow.fulfill({response:real})
    await p.evaluate(()=>window.older)
    await locked(10037,true)
    scenarios.push('late success after new error')
    // Leave the failed formation, then complete two requests out of order.
    for(const stale of ['failure','success']){
        const delayed=hold()
        await p.evaluate(()=>{pick[0]=10034;window.older=start()})
        const previous=await delayed
        const winner=stale==='failure'?10039:10035
        await p.click('#home [data-id="'+winner+'"]')
        await ready(winner)
        if(stale==='failure')await fail(previous)
        else await previous.continue()
        await p.evaluate(()=>window.older)
        await ready(winner)
        scenarios.push('late '+stale+' after new success')
    }
    assert.deepEqual(errors,[])
    const result={audio,scenarios}
    if(out)fs.writeFileSync(path.join(out,'switch.json'),JSON.stringify(result,null,2)+'\n')
    await p.close()
    console.log('Formation switch OK',result)
}
