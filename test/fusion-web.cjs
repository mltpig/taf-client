// Compare two Web Mobile builds with unmodified game clocks outside the test profile.
const { chromium } = require('playwright-core')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const {createHash} = require('node:crypto')
const out = process.env.FUSE_OUT || '/tmp/modu-perf'
const urls = (process.env.FUSE_URLS || 'http://127.0.0.1:18601/,http://127.0.0.1:18602/').split(',')
const rounds = Number(process.env.ROUNDS || 3)
const workloads = (process.env.CASES || 'normal,dense').split(',')
fs.mkdirSync(out,{recursive:true})
const summarize = series => {
    const a = series.slice().sort((a,b)=>a-b)
    return [a[Math.floor(a.length*.5)],a[Math.floor(a.length*.95)],a.reduce((n,v)=>n+v,0)/a.length].map(v=>+v.toFixed(3))
}

async function sample(browser,url,kind,label) {
    const page=await browser.newPage({viewport:{width:1280,height:720},isMobile:true,hasTouch:true})
    const errors=[], warnings=new Set()
    page.on('pageerror',e=>errors.push(e.stack?.slice(0,360)))
    page.on('console',m=>{
        if(m.type()==='warning')warnings.add(m.text().slice(0,135))
        if(m.type()==='error' && !m.text().includes('ERR_FAILED'))errors.push(m.text().slice(0,200))
    })
    await page.route('**/*', r=>r.request().url().startsWith(url)?r.continue():r.abort())
    try {
        await page.goto(url)
        await page.waitForFunction(()=>window.__require && window.cc && cc.find && cc.director.getScene()?.name==='login' &&
            cc.find('Canvas/lineBtn')?.activeInHierarchy && __require('AssetManager').default.getPrefab('awardPanel'))
        const startup = await page.evaluate(()=>{
            window.mod=n=>__require(n).default
            const time=performance.now()
            mod('PlayerManager').initOutLine()
            window.mainStart=time
            mod('GameUtils').loadScene({name:'main',type:0})
            return time
        })
        await page.waitForFunction(()=>cc.director.getScene().name==='main' && cc.find('Canvas')?.getComponentsInChildren(cc.Label).some(l=>l.string.includes('侠客 ')))
        const main = await page.evaluate(()=>performance.now()-mainStart)
        await page.waitForTimeout(230)
        await page.evaluate(()=>{
            const global=__require('Global')
            let seed=46542
            const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
            for(const [obj,key] of [[global,'random1'],[global,'random2'],[mod('LaunchCircleActor').prototype,'createBullet']]){
                const original=obj[key]
                obj[key]=function(...args){
                    const keep=Math.random
                    Math.random=random
                    try{return original.apply(this,args)}finally{Math.random=keep}
                }
            }
            window.battleStart=performance.now()
            mod('GameUtils').loadScene({name:'pve',type:1,mapId:100001,waveId:60101})
        })
        await page.waitForFunction(()=>mod('GameManager').getFM()?.pveScene?.towers?.length>0)
        const battle = await page.evaluate(()=>performance.now()-battleStart)
        await page.waitForTimeout(200)
        const stats=await page.evaluate(async kind=>{
            const fm=mod('GameManager').getFM(), s=fm.pveScene, player=mod('PlayerManager')
            const dense=kind==='dense' || kind==='fast'
            const nodes=s.canvas.getComponentsInChildren(cc.Component).length
            const heroes=dense?[10003,10006,10024,10029]:[10001,10017,10010,10002]
            heroes.forEach((id,i)=>{
                if(!player.getHeroData(id))player._heroData.push({...player._heroData[0],id:String(id)})
                const t=s.towers[[2,1,0,3][i]]
                s.createHero(mod('HeroManager').getHeroDataById(id),t.pos,t.index)
            })
            const cpu=[], logic=[], update=[],interval=[],draw=[], trace=[],hits=[],fx=[]
            let frame=0, start=0, last=0
            const {DS}=__require('Global')
            const proto=mod('RealValue').prototype, change=proto.changeHp
            proto.changeHp=function(hp){
                const prev=DS(this.realFight.hp)
                change.call(this,hp)
                if(DS(this.realFight.hp)<prev)hits.push([frame,prev-DS(this.realFight.hp)])
            }
            // The engine may have cached a component update, so time the simulation callback itself.
            const move=s.updateActors.bind(s)
            let elapsed=0
            s.updateActors=function(dt){
                const t=performance.now()
                move(dt)
                elapsed+=performance.now()-t
            }
            const gl=cc.game._renderContext
            let calls=0
            if(gl?.drawElements)for(const method of ['drawArrays','drawElements']){
                const orig=gl[method]
                gl[method]=function(...args){calls++;return orig.apply(this,args)}
            }
            function prepare() {
                cc.director._deltaTime=1/60
                start=performance.now()
                elapsed=0;calls=0
            }
            function updated(){update.push(performance.now()-start)}
            const wave=fm.stageDatas[dense?5:2]
            const fire=(i,id,x,y)=>s.heros[i].addLaunchStart(String(id),id===100022?s.heros[i]:cc.v2(x,y))
            const cues=dense?[[9,0,100032,50,0],[24,1,100062,12,12],[42,2,100242,68,0],[59,3,100292,67,17]]:
               [[9,0,100012,310,12],[22,2,100102,0,0],[40,1,100172,290,99],[59,3,100022,0,0]]
            await new Promise((resolve,reject)=>{
                const timer=setTimeout(()=>reject(new Error('battle timeout')),30000)
                function after(){
                    const now=performance.now()
                    cpu.push(now-start);interval.push(now-last);last=now
                    logic.push(elapsed); draw.push(calls||cc.renderer.drawCalls)
                    fx.push(fm.ink.active.length)
                    trace.push(s.monsters.map(a=>[a.pid,a.node.x,a.node.y]))
                    if(++frame===210){
                        clearTimeout(timer)
                        cc.director.off(cc.Director.EVENT_BEFORE_UPDATE,prepare)
                        cc.director.off(cc.Director.EVENT_AFTER_UPDATE,updated)
                        cc.director.off(cc.Director.EVENT_AFTER_DRAW,after)
                        fm.pauseGame()
                        resolve()
                        return
                    }
                    if(frame===4)for(let i=0;i<(dense?26:8);i++){
                        s.createMonster({id:'50003',rate:wave.hp_rate,level:wave.lv,pathId:'80001'})
                        s.monsters[s.monsters.length-1].node.setPosition(-25+i%5*56,-24+Math.floor(i/5)*52)
                    }
                    for (const [when,i,id,x,y] of cues)if(frame===when)fire(i,id,x,y)
                }
                cc.director.on(cc.Director.EVENT_BEFORE_UPDATE,prepare)
                cc.director.on(cc.Director.EVENT_AFTER_UPDATE,updated)
                cc.director.on(cc.Director.EVENT_AFTER_DRAW,after)
                s.startFight()
                if(kind==='fast')fm.setTimeScale(3)
            })
            return {cpu,logic,update,interval,draw,trace,hits,fx,nodes,heroes:s.heros.length}
        },kind)
        assert.equal(stats.heroes,4)
        assert(stats.hits.length>0 && Math.max(...stats.fx)>0)
        const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex')
        const report={label,kind,startup,main,battle,componentsAtEntry:stats.nodes,peak:Math.max(...stats.trace.map(a=>a.length)),hits:stats.hits.length,
          damage:digest(stats.hits),routes:digest(stats.trace),effectPeak:Math.max(...stats.fx),effectFrames:digest(stats.fx)}
        for(const name of ['cpu','logic','update','interval','draw'])report[name]=summarize(stats[name].slice(20))
        fs.writeFileSync(out+'/'+label+'.json',JSON.stringify({report,errors,warnings:[...warnings],stats}))
        if(label.endsWith('-0'))await page.screenshot({path:out+'/'+label+'.png'})
        console.log(label,JSON.stringify(report))
        assert.deepEqual(errors,[])
        return report
    }catch(e){console.error(errors,[...warnings].slice(0,5)); throw e}
    finally{await page.close()}
}
;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
    try{
        const reports=[]
        for(let r=0;r<rounds;r++)for(const kind of workloads){
            const order=urls.map((url,i)=>[url,i])
            if(r%2)order.reverse()
            const pair=[]
            for(const [url,i] of order){
                const data=await sample(browser,url,kind,kind+'-'+i+'-'+r)
                reports.push(data);pair.push(data)
                fs.writeFileSync(out+'/reports.json',JSON.stringify(reports,null,2))
            }
            for(const key of ['damage','routes','effectFrames'])assert.equal(new Set(pair.map(t=>t[key])).size,1,kind+' '+key)
        }
    }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
