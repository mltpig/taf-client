// After node scripts/tinglan/build.cjs, exercise the exported file offline.
const {chromium}=require(require.resolve('playwright-core',{paths:[
    __dirname,require('node:os').homedir()+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node'
]}))
const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url')
const dir=path.resolve('build/tinglan'),file=process.argv[2]||dir+'/江听澜试阵.html'
async function run(){
    const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']})
    try{
        const p=await browser.newPage({viewport:{width:1320,height:870},offline:true})
        const errors=[]
        p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
        p.on('console',m=>{if(m.type()==='error')console.error(m.text())})
        const snap=name=>p.screenshot({path:dir+'/'+name+'.png',fullPage:true})
        await p.goto(pathToFileURL(path.resolve(file)).href)
        await p.waitForSelector('#loading',{state:'hidden',timeout:13000})
        let sawFall=false
        for(let route=0;route<2;route++){
            await p.click('#route'+route)
            const result=await p.evaluate(()=>{
                pause(true)
                const check=(ok,msg)=>{if(!ok)throw Error(msg)}
                check(!images.portrait&&!images.stand&&!$('scroll').style.backgroundImage,'battle loaded a skill portrait')
                const home=party[hero.id],draw=paperCel
                let inPlace=0
                paperCel=(c,p,index)=>{
                    if(p.id===hero.id&&films[hero.id].clips.awaken.includes(index)){
                        const [, , , ,h, ,foot]=films[hero.id].frames[index]
                        check(p.x===home.x&&p.y===home.y&&p.height===home.height&&foot===h,'awakening moved off seat')
                        inPlace++
                    }
                    return draw(c,p,index)
                }
                const open=opening(),count=films[hero.id].clips.awaken.length
                for(let i=0;i<count;i++)paintBattle(open.at+(i+.5)/count*(open.end-open.at))
                paperCel=draw
                check(inPlace===count,'missing awakening cels')
                for(const e of battle.events){
                    const before=api.trialFrame(battle,e.at),after=api.trialFrame(battle,e.end)
                    check(before.e===e,'event order')
                    for(const h of e.hits){
                        const frame=api.trialFrame(battle,h.at)
                        check(frame.state[h.target].hp===h.hp,'hit HP')
                        check(frame.state[h.target].shield>=0,'shield')
                    }
                    for(const u of e.after){
                        const v=after.state[u.id]
                        check(v.hp===u.hp&&v.rage===u.rage&&v.shield===(after.e.round===e.round?u.shield:0),'snapshot')
                    }
                    if(e.kind==='awaken')check(!before.open[0]&&after.open[0]&&!e.hits.length,'opening')
                    if(e.kind==='ultimate')check(before.state[e.hero].rage===report.rageMax+e.rage,'ultimate cost')
                    for(const ms of [e.at,e.hits[0]?.at??e.end-10,e.end-1])paintBattle(ms)
                }
                const sea=seaEvent()
                seek(duration())
                check(!!$('action').textContent.includes('结束'),'ended')
                return [new Set(sea.hits.map(h=>h.target)).size,sea.hits.length,battle.events.length]
            })
            assert.deepEqual(result.slice(0,2),[5,15])
            console.log('route',route,result)
            const shots=route?[]:[['normal',.42],['awake',.604],['shield',1.13],['sea',.658],['absorb',.61]]
            if(await p.locator('#fall').count()){
                shots.push(['fall',.85])
                sawFall=true
            }
            for(const [key,fraction]of shots){
                await p.click('#'+key)
                await p.evaluate(([k,r])=>{
                    const e=api.trialFrame(battle,clock).e
                    seek(e.at+(e.end-e.at)*r)
                },[key,fraction])
                await snap(key)
            }
        }
        assert(sawFall,'both trials missed the knockout')
        await p.click('#restart');await p.click('#play')
        const at=await p.evaluate(()=>clock)
        await p.waitForTimeout(130);assert.equal(await p.evaluate(()=>clock),at)
        await p.click('#next');assert((await p.evaluate(()=>clock))>at)
        await p.click('#speed');assert.equal(await p.textContent('#speed'),'2×')
        await p.click('#heroTab')
        await p.waitForFunction(()=>images.stand?.naturalWidth>0&&!!$('scroll').style.backgroundImage)
        for(const title of ['立绘','呼吸','听潮','回位','受击','倒下','万川归海','觉醒']){
            await p.click('#clip'+title)
            await p.evaluate(()=>{
                hold(true)
                for(let j=0;j<clipSet.length;j++){clipTime=(j+.5)*clipLength/clipSet.length;drawBook()}
                clipTime=.60*clipLength;drawBook()
            })
            if(title==='觉醒')await snap('book')
            if(title==='呼吸')await p.click('#transform')
        }
        await p.click('#battleTab')
        await p.evaluate(()=>{choose(0);seek(seaEvent().at+660)})
        for(const [width,height]of [[844,390],[667,375],[390,844]]){
            await p.setViewportSize({width,height});await p.evaluate(()=>window.scrollTo(0,0));await p.waitForTimeout(100)
            await p.screenshot({path:dir+'/phone'+width+'.png'})
            assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        }
        assert.deepEqual(errors,[])
        console.log('Both battles, seek, pause, next, gallery and mobile layouts OK')
    }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
