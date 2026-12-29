// Open the actual standalone file with networking disabled. Use --proof
// to refresh checked-in evidence only after the complete replay passes.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict')
const {pathToFileURL} = require('node:url')
const {chromium} = require('./deps.cjs')('playwright-core')
const root = path.resolve(__dirname,'../..'), out = root+'/build/medium-roster'
const file = path.resolve(process.argv.slice(2).find(a=>!a.startsWith('--')) || out+'/五位通灵师试阵.html')
const proofs = out+'/proof', evidence = root+'/docs/modu/journey/10-evidence/play'
const viewport = {width:1400,height:900}
const ids = [10035,10036,10037,10038,10039]
const labels = ['gain','awake','group','field','fall','linger']

// The browser evaluates this function in the export's own JavaScript realm.
function auditBattle() {
    const check=(ok,msg)=>{if (!ok) throw Error(battle.route+' '+msg)}
    const {events,mediums}=battle
    const original=JSON.stringify(events)
    check(!Object.keys(images).some(k=>/portrait|stand/i.test(k)) && !$('stand').hasAttribute('src'),'portrait in combat')
    check(battle.units.length===10 && Object.keys(party).length===10,'signed IDs')
    check(Object.values(moments).every(Boolean),'missing cue')
    const openCounts=[0,0], lingering=[0,0], opened=[false,false]
    let contacts=0,effects=0,gains=0
    const recorded=new Set()
    const spriteFn=sprite
    sprite=(c,p,index)=>{
        if (c===movie && mediums.includes(p.id) && p.pose.clip==='awaken') {
            const seat=party[p.id]
            check(p.x===seat.x && p.y===seat.y && p.height===seat.height,'moving awakening')
            recorded.add(p.id+'/'+index)
        }
        return spriteFn(c,p,index)
    }
    for (const e of events) {
        const before=api.rosterFrame(battle,e.at), after=api.rosterFrame(battle,e.end)
        check(before.e===e && before.index+1===e.seq,'event '+e.seq)
        for (const u of e.after) {
            const v=after.state[u.id]
            check(u.hp===v.hp && u.rage===v.rage && u.shield===v.shield,'wrong snapshot '+e.seq+'/'+u.id)
        }
        for (const s of [0,1]) {
            check(after.charge[s]===e.charge[s] && after.open[s]===e.open[s],'meters '+e.seq)
            check(after.lamps[s]===e.lamps[s],'lamps '+e.seq)
            check(opened[s]===before.open[s],'field closed or opened early '+e.seq)
        }
        if (e.kind==='awaken') {
            const s=home(e.hero), id=Math.abs(e.hero), seq=films[id].clips.awaken
            check(!e.hits.length && !before.open[s] && after.open[s],'opening')
            check(before.state[e.hero].rage===after.state[e.hero].rage,'awakening consumed rage')
            check(e.action===before.prev.action,'awakening consumed action')
            opened[s]=true
            openCounts[s]++
            for (let i=0;i<seq.length;i++) paintBattle(e.at+i/(seq.length-1)*(e.end-e.at-1))
            for (const k of seq) check(recorded.has(e.hero+'/'+k),'awakening frame '+k)
        }
        for (const h of e.hits) {
            const f=api.rosterFrame(battle,h.at)
            const v=f.state[h.target]
            check(v.hp===h.hp && v.rage===h.rage && f.contacts[h.target].includes(h),'direct hit '+e.seq)
            check(v.shield>=0,'shield')
            contacts++
        }
        for (const fx of e.effects) {
            const f=api.rosterFrame(battle,fx.at)
            const u=f.state[fx.target]
            check(f.effects.includes(fx) && f.feedback.includes(fx),'unplayed effect')
            // A drain and a heal can settle together on the same defender.
            const last=e.effects.filter(v=>v.target===fx.target && v.at===fx.at).at(-1)
            check(u.hp===last.hp && u.rage===last.rage,'effect state '+e.seq)
            check(!api.rosterFrame(battle,fx.at-1).effects.includes(fx),'premature effect')
            check(api.rosterFrame(battle,fx.at+210).feedback.includes(fx),'lost effect across action')
            if (fx.field) {
                check(f.open[fx.side],'effect outside field')
                if (!before.state[mediums[fx.side]].hp) ++lingering[fx.side]
            }
            effects++
        }
        gains+=e.gains.filter(g=>g.reason!=='行动' && g.amount>0).length
        // Exercise real canvas sampling at action boundaries, including the
        // last contact and the first frame after a paper figure is removed.
        for (const ms of new Set([e.at,e.hits[0]?.at ?? e.at,e.hits.at(-1)?.at ?? e.at,e.end-1])) paintBattle(ms)
    }
    sprite=spriteFn
    check(openCounts.every(n=>n===1) && lingering.every(n=>n>0),'both teams must keep their field')
    check(original===JSON.stringify(events),'sampler mutated report')
    for (const id of mediums) {
        const first=events.find(e=>e.hero===id && e.kind==='ultimate')
        const h=rows[Math.abs(id)]
        check(currentTargets(first).length===5 && first.hits.length===h.beats*5,'five-target cast')
        check(api.rosterFrame(battle,first.at).state[id].rage===first.rage+report.rageMax,'incorrect ultimate cost')
    }
    seek(duration())
    check(!playing && $('action').textContent.includes('结束'),'end state')
    const death=[...moments.fall.hits,...moments.fall.effects].find(f=>f.target===hero.id && !f.hp)
    const shown={
        gain:moments.gain.end+76,
        awake:moments.awake.at+Math.floor((moments.awake.end-moments.awake.at)*.615),
        group:moments.group.hits[0].at+151,
        field:moments.field.effects.find(f=>!f.side && f.field).at+114,
        fall:death.at+Math.floor(stage.fallMs*.73),
        linger:moments.linger.effects.find(f=>!f.side && f.field).at+114
    }
    return {
        id:hero.id, name:hero.name, opponent:mediums[1], route:battle.route, version:report.version,
        events:events.length, contacts, effects, gains, lingering, shown,
        seq:Object.fromEntries(Object.entries(moments).map(([key,e])=>[key,e.seq]))
    }
}

function auditGallery() {
    const check=(ok,msg)=>{if (!ok) throw Error(hero.name+' '+msg)}
    check($('stand').naturalWidth>0 && $('stand').src===pictures[hero.id+'stand'],'wrong gallery portrait')
    const frames=new Set()
    const spriteFn=sprite
    sprite=(c,p,i)=>{
        const film=films[p.id], [,,,w,h,px,py]=film.frames[i]
        const scale=p.height/film.height
        if(clipKey==='idle')check(Math.abs(p.height-305)<.001,'headdress reduced idle height')
        check(p.x-scale*px>=0 && p.x+scale*(w-px)<=540 && p.y-scale*py>=0 && p.y+scale*(h-py)<=423,'clipped cel '+i)
        frames.add(i)
        return spriteFn(c,p,i)
    }
    for (const formID of ['base','bright']) {
        $(formID).click()
        for (const btn of Array.from($('clips').children)) {
            btn.click()
            for (let i=0;i<clipSet.length;i++) {
                jumpClip(i)
                check(Number($('frameSeek').value)===i,'seek '+clipKey+' '+i)
            }
        }
    }
    sprite=spriteFn
    check(frames.size===films[hero.id].frames.length,'unused paper cells '+frames.size)
    $('clip-awaken').click()
    jumpClip(Math.floor(clipSet.length*.62))
    return frames.size
}

async function run() {
    fs.mkdirSync(proofs,{recursive:true})
    const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']})
    try {
        const p=await browser.newPage({viewport,offline:true})
        const errors=[], blocked=[], saved=[], summary=[]
        p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
        p.on('request',r=>{if (/^https?:/.test(r.url())) blocked.push(r.url())})
        p.on('console',msg=>{if (msg.type()==='error') errors.push(msg.text().slice(0,256))})
        const snap=async name=>{
            saved.push(name)
            await p.screenshot({path:proofs+'/'+name,...(name.endsWith('.jpg')?{quality:95}:{})})
        }
        await p.goto(pathToFileURL(file).href)
        await p.waitForFunction(()=>window.trial?.ready===true,null,{timeout:20000})
        assert.deepEqual(await p.evaluate(()=>data.report),JSON.parse(fs.readFileSync(out+'/战报.json')))
        const select=async id=>{
            await p.click('#hero'+id)
            await p.waitForFunction(n=>trial.ready && battle.mediums[0]===n,id)
        }
        for (const id of ids) {
            await select(id)
            const result=await p.evaluate(auditBattle)
            for (const key of labels) {
                await p.click('#'+key)
                const time=await p.evaluate(()=>clock)
                assert(Math.abs(time-await p.evaluate(k=>cueTime(k),key))<410,id+' '+key+' button')
                await p.evaluate(ms=>trial.seek(ms),result.shown[key])
                await snap(id+'-'+key+'.jpg')
            }
            await p.click('#mode')
            await p.evaluate(()=>$('stand').decode())
            result.gallery=await p.evaluate(auditGallery)
            await snap(id+'-book.jpg')
            await p.click('#clipNext')
            const frame=await p.evaluate(()=>clipIndex())
            await p.click('#clipPrev')
            assert.equal(await p.evaluate(()=>clipIndex()),frame-1)
            await p.click('#mode')
            assert.equal(await p.evaluate(()=>clock),result.shown.linger)
            console.log(id,result.name,result.events+' events',result.contacts+' hits',result.effects+' effects',result.gallery+' gallery cels')
            summary.push(result)
        }
        await p.click('#restart')
        await p.click('#play')
        const at=await p.evaluate(()=>clock)
        await p.waitForTimeout(180)
        assert.equal(await p.evaluate(()=>clock),at)
        await p.click('#next')
        assert((await p.evaluate(()=>clock))>at)
        await p.keyboard.press('ArrowLeft')
        assert.equal(await p.evaluate(()=>clock),0)
        for (const label of ['2×','4×','0.5×','1×']) {
            await p.click('#speed')
            assert.equal(await p.textContent('#speed'),label)
        }
        await p.evaluate(async()=>{
            await Promise.all([trial.select(10037),trial.select(10039),trial.select(10035)])
            if (trial.battle.mediums[0]!==10035) throw Error('stale replay after switching')
            trial.seek(trial.moments.group.hits[0].at+151)
        })
        for (const [width,height] of [[844,390],[667,375],[390,844],[320,680],[360,720],[1280,720],[1024,768],[720,600]]) {
            await p.setViewportSize({width,height})
            await p.evaluate(()=>window.scrollTo(0,0))
            const layout=await p.evaluate(()=>({
                width:document.documentElement.scrollWidth, bottom:$('buttons').getBoundingClientRect().bottom
            }))
            assert(layout.width<=width && layout.bottom<=height,JSON.stringify({width,height,layout}))
            if ([844,667,390].includes(width)) await snap('phone-'+width+'.png')
            await p.click('#mode')
            await p.evaluate(()=>$('stand').decode())
            assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'gallery overflow '+width)
            await p.click('#mode')
        }
        assert.deepEqual(errors,[])
        assert.deepEqual(blocked,[])
        fs.writeFileSync(proofs+'/audit.json',JSON.stringify(summary,null,2)+'\n')
        if (process.argv.includes('--proof')) {
            fs.mkdirSync(evidence,{recursive:true})
            for (const file of [...saved,'audit.json']) fs.copyFileSync(proofs+'/'+file,evidence+'/'+file)
        }
        console.log('Offline battle playback, all paper frames, controls and eight viewport sizes passed.')
    } finally {await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
