// Black-box checks on the five modules embedded in the actual offline export.
// No test-only report or different renderer. Run once per release candidate.
const {chromium}=require('../medium-roster/deps.cjs')('playwright-core')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const [file,out]=process.argv.slice(2)
async function inspect(){
    const {hud,field,motion}=window.Modu11
    const check=(yes,msg)=>{if(!yes)throw Error(msg+' @'+now)}
    const scenes=[],scans=[],gaps=[],edges=[]
    let screen,world,film
    const celDraws=new Map()
    const saved={hud:hud.hud,background:field.background,sprite:motion.sprite}
    hud.hud=function(v){screen=v;return saved.hud.call(this,v)}
    field.background=function(v){world=v;return saved.background.call(this,v)}
    motion.sprite=function(v,p){
        film=v.data.film
        if(!p.motion)return saved.sprite.call(this,v,p)
        const draw=v.c.drawImage
        let count=0
        v.c.drawImage=function(...args){count++;return draw.apply(this,args)}
        try{return saved.sprite.call(this,v,p)}
        finally{delete v.c.drawImage;celDraws.set(p.id,count)}
    }
    async function load(key){
        const [a,b,s,p,m]=key.split('-').map(Number)
        pick=[a,b]
        $('slot').value=s
        $('priority').value=p
        $('move').value=m
        await start()
        pause(true)
        check(!lastError&&$('loading').hidden,lastError||'load failed')
        check($('marks').hidden&&!$('marks').childElementCount&&!$('chapters'),'future report visible '+key)
        scenes.push(key)
    }
    function sample(ms){
        celDraws.clear()
        seek(ms)
        check(!lastError&&screen.ms===ms&&world.ms===ms,'layer out of sync')
        const visible=hud.describe(screen)
        const {f,battle}=screen
        // The current screen must still work if the rest of the report is withheld.
        const cut={...battle,events:battle.events.slice(0,f.index+1)}
        const prefix=hud.describe({...screen,battle:cut,priority:Number($('priority').value)})
        check(JSON.stringify(prefix.order)===JSON.stringify(visible.order),'future-dependent order')
        return visible
    }
    for(const slot of [1,2,4]){
        await load('10034-10038-'+slot+'-0-0')
        $('review').click()
        check(!$('marks').hidden&&$('chapters'),'review did not open')
        $('review').click()
        check(!$('marks').childElementCount,'review left stale controls')
    }
    for(const [slot,at,drop,id] of [[0,21250,21953,-10002],[1,20720,21212,10002]]){
        await load('10034-10038-'+slot+'-0-0')
        for(const ms of [at,drop-1,drop]){
            const m=sample(ms)
            const alive=screen.f.state[id].hp>0
            check(alive===(ms<drop)&&alive===m.order.includes(id),'early removal '+id)
            scans.push({slot,ms,id,alive,pending:m.order})
        }
    }
    await load('10034-10034-2-1-0')
    for(const ms of [20186,20283,20380]){
        sample(ms)
        const a=screen.cast.find(u=>u.id===screen.f.e.hero)
        const t=screen.cast.find(u=>u.id===screen.f.e.target)
        check(Math.abs(a.id)===10001&&Math.abs(t.id)===10002,'probe IDs')
        // Read the actual baked cel, not a logical tip supplied by the effect.
        const point=(p,i)=>{
            const row=film.frames[p.motion.id],k=p.height/film.height
            return [p.x+Math.sign(p.id)*row[i]*k,p.y+row[i+1]*k]
        }
        const blade=point(a,9),grip=point(t,7)
        const gap=Math.hypot(blade[0]-grip[0],blade[1]-grip[1])
        gaps.push({ms,gap,blade,grip,draws:[celDraws.get(a.id),celDraws.get(t.id)]})
    }
    for(const [key,ms] of [['10035-10037-1-0-1',50380],['10036-10037-2-1-1',54533]]){
        await load(key)
        sample(ms)
        const a=screen.cast.find(u=>u.id===screen.f.e.hero)
        const [,,,width,,px]=film.frames[a.motion.id]
        const project=x=>world.project(a.x+Math.sign(a.id)*(x-px)*a.height/film.height,a.y).x
        const left=Math.min(project(0),project(width)),right=Math.max(project(0),project(width))
        edges.push({key,ms,left,right})
    }
    await load('10034-10034-0-0-0')
    const pair=battle.events.filter(e=>e.kind==='awaken')
    check(pair.length===2&&pair[0].action===pair[1].action&&pair[0].end===pair[1].at,'double opening')
    for(const [i,e] of pair.entries()){
        sample(e.at+900)
        for(const s of [0,1]){
            const unit=field.sample(world,s)
            check(unit.opening===(unit.owner.id===e.hero),'mirrored awakening')
            check(screen.cast.find(u=>u.id===unit.owner.id).x===unit.owner.x,'caster moved')
            if(i===1&&unit.owner.id!==e.hero)check(unit.active,'first field missing')
        }
    }
    await load('0-0-1-0-0')
    sample(lengthMs())
    check([0,1].every(s=>!field.sample(world,s)&&!screen.f.open[s]),'empty field triggered')
    await load('10034-10038-1-0-0')
    const report=JSON.stringify(battle)
    const signatures=[]
    for(const ms of [2140,14840,20135,21185,24335,46010]){
        sample(ms)
        const pixels=$('movie').toDataURL()
        sample(500)
        sample(ms)
        check($('movie').toDataURL()===pixels,'seek image differs')
        signatures.push(ms)
    }
    check(report===JSON.stringify(battle),'replay mutated report')
    return {modules:cinema.names,scenes,scans,gaps,edges,signatures}
}
async function run(){
    const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']})
    try{
        const p=await b.newPage({viewport:{width:1320,height:930},offline:true}),errors=[]
        p.on('pageerror',e=>errors.push(e.message))
        p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
        await p.goto(pathToFileURL(file).href)
        await p.waitForFunction(()=>lastError||($('loading').hidden&&battle))
        await p.evaluate(async()=>{pause(true);await document.fonts.ready})
        const results=await p.evaluate(inspect)
        console.log(JSON.stringify(results,null,2))
        assert.deepEqual(errors,[])
        assert.deepEqual(results.modules,['motion','field','cast','hud'])
        if(out){
            fs.mkdirSync(out,{recursive:true})
            fs.writeFileSync(path.join(out,'review.json'),JSON.stringify(results,null,2)+'\n')
        }
        assert(results.edges.every(x=>x.left>=-0.01&&x.right<=1280.01),'clipped paper')
        assert(results.gaps.every(x=>x.draws.every(n=>n===1)),'split character cel')
        assert(results.gaps.every(x=>x.gap<1),'baked contact missed the guard by a pixel or more')
    }finally{await b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
