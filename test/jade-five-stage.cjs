// BRUSH_URL=http://127.0.0.1:18272/ node test/jade-five-stage.cjs
// Exercise the built Cocos renderer with Go reports. No logins, saves or API
// calls. Use jade-online.cjs separately for the actual in-game flow.
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {execFileSync}=require('node:child_process')
const {chromium}=require('./jade-roster.cjs')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18272/'
const out=process.env.BRUSH_OUT
assert(['127.0.0.1','localhost','[::1]'].includes(new URL(url).hostname),'Use a loopback BRUSH_URL')

// Jade also loads the roster tables when building a five-hero report.
// The last parties exercise immunity and dodges against actual boss ultimates.
function reports(){
    const root=process.env.DUE_SERVER||path.join(__dirname,'../../due-server')
    const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'jade-five-stage-'))
    try{
        for(const name of ['jade','pvp','roster'])fs.cpSync(path.join(root,'internal',name),path.join(tmp,'internal',name),{recursive:true})
        fs.copyFileSync(path.join(root,'go.mod'),path.join(tmp,'go.mod'))
        fs.writeFileSync(path.join(tmp,'main.go'),`package main
import ("encoding/json"; "os"; "taf-server/internal/jade")
func main() {
    t,err:=jade.Load()
    if err!=nil {panic(err)}
    games:=[]jade.Battle{}
    add:=func(region,tier int,team,cells []int){
        games=append(games,t.SimulateFive("stage",team,cells,region,tier,nil))
    }
    for region,h:=range t.Hunts {
        for tier:=range t.Abyss.Tiers {add(region,tier,h.Team,h.Cells)}
    }
    add(0,0,[]int{10011,10007,10025,10029,10004},[]int{1,4,5,2,6})
    add(0,1,[]int{10018,10004,10030,10007,10027},[]int{6,4,1,5,8})
    add(2,1,[]int{10017,10027,10030,10009,10024},[]int{4,5,2,1,8})
    if err=json.NewEncoder(os.Stdout).Encode(games);err!=nil {panic(err)}
}`)
        return JSON.parse(execFileSync('go',['run','.'],{cwd:tmp,env:{...process.env,GOWORK:'off'},maxBuffer:16*1024*1024}))
    }finally{fs.rmSync(tmp,{recursive:true,force:true})}
}

async function sample(games){
    const {bossForRegion,uiCopy}=__require('ModuTables')
    const {preparePaper}=__require('HuntPaper'),{checkBattle}=__require('JadeService')
    const Playback=__require('HuntPlayback').default,{box,picture}=__require('BrushUi')
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
    const actors=new Set(),bosses=new Set()
    const stats={reports:games.length,events:0,hits:0,meters:0,zero:0,guard:0,block:0,dodge:0,immune:0,crit:0}
    for(const raw of games){
        const before=JSON.stringify(raw),b=checkBattle(raw),boss=bossForRegion(b.region)
        const check=(ok,msg)=>{if(!ok)throw Error(boss.name+' / '+b.tier+' @ '+Math.round(scene.time*1000)+' ms '+msg)}
        const page=box(cc.find('Canvas'),'fiveStage',0,0,1440,720)
        page.zIndex=29999
        page.scale=Math.min(cc.winSize.width/1440,cc.winSize.height/720)
        picture(page,'abyssTerrace',0,0,1440,810)
        const canvas=box(page,'actors',218*1.1,-24,1440,720)
        canvas.setScale(1.1,1.1*.915)
        await preparePaper(b.team,[-boss.id])
        bosses.add(boss.id)
        for(const id of b.team)actors.add(id)
        // Supply the scene's node slots only. Use the original action and
        // reaction sheets, meter markers and hit queue. Step the report
        // directly to inspect even the fastest contacts between frames.
        const scene={canvas,time:0,fm:{ink:{cast(){}}},fx(){},heroes:b.team.map(pid=>({
            pid,node:box(canvas,'hero'+pid,0,0,1,1),bloodItem:{}
        }))}
        const state=Object.fromEntries(b.units.map(u=>[u.id,{...u,meter:u.meter??0}]))
        const log=new Playback(scene,b)
        const step=ms=>{scene.time=ms/1000;log.tick()}
        try{
            check(log.alive(true)===5&&log.alive(false)===1,'missing actor')
            const until=performance.now()+10000
            while(log.rift&&!log.rift.blade.ready&&performance.now()<until)await frame()
            check(!log.rift||log.rift.blade.ready,'missing sword film')
            let hits=0
            for(const e of b.events){
                stats.events++
                step(e.at)
                state[e.hero].rage=e.rage
                const actor=log.fighters[e.hero],target=log.fighters[e.target]
                step(e.hits[0].at-1)
                check(state[e.hero].meter===actor.meter&&state[e.target].meter===target.meter,'early meter')
                for(const [i,h] of e.hits.entries()){
                    if(i===0){
                        for(const [id,v] of [[e.hero,e.heroMeter],[e.target,e.targetMeter]]){
                            if(v==null)continue
                            state[id].meter=v
                            stats.meters++
                            if(v===0)stats.zero++
                        }
                    }
                    hits++
                    Object.assign(state[h.target],{hp:h.hp,rage:h.rage})
                    // The queue drains same-time followups together.
                    if(e.hits[i+1]?.at===h.at)continue
                    step(h.at)
                    check(log.hits===hits,'lost or repeated contact')
                    for(const f of log.lineup){
                        const u=state[f.unit.id]
                        check(f.hp===u.hp&&f.rage===u.rage&&f.meter===u.meter,'state mismatch '+u.name)
                        check(Number.isFinite(f.node.x)&&Number.isFinite(f.node.y),'invalid sprite '+u.name)
                    }
                    if(h.at!==e.hits[0].at)continue
                    const value=e.heroMeter??e.targetMeter,owner=e.heroMeter!=null?actor:target
                    if(value!=null)check(log.meterNotice.includes(String(value))&&
                        log.meterNotice.includes(owner.unit.passive.name),'missing meter notice')
                    if(e.kind==='normal')step(h.at+36) // delay on the normal-hit label
                    for(const key of ['immune','block','dodge','crit','guard']){
                        if(!e[key])continue
                        const label=target.tally,word=uiCopy.Duel[key==='guard'?'guarded':key]
                        check(label.node.active&&label.string.includes(word),'missing '+key+' in '+label.string)
                        if(e.dodge||e.immune){
                            check(!log.cast?.pigment.receiver.active&&target.paper.clip!=='flinch','reaction on miss')
                            check(!/\d/.test(label.string),'damage on miss')
                        }
                        if(e.dodge)check(Math.abs(target.node.x-target.foot.x)>1,'no sidestep')
                        if(++stats[key]===1&&window.saveHuntFrame){await frame();await frame();await window.saveHuntFrame(key)}
                    }
                }
            }
            step(b.durationMs)
            check(log.done&&log.hp===state[-1].hp,'incomplete replay')
            check(JSON.stringify(raw)===before,'playback changed the saved report')
            stats.hits+=hits
        }finally{log.dispose();page.destroy();await frame()}
    }
    return {...stats,actors:actors.size,bosses:bosses.size}
}

// Run the same wire validator against Go reports without a browser build.
function checkReports(games){
    const ts=require('typescript')
    const data=require('../scripts/load-modu.cjs')
    const source=fs.readFileSync(path.join(__dirname,'../assets/scripts/app/module/pve/JadeService.ts'),'utf8')
    const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2018}}).outputText
    const api={}
    new Function('exports','require',js)(api,id=>id==='./ModuTables'?data:{})
    for(const b of games){
        const before=JSON.stringify(b)
        assert.equal(api.checkBattle(b),b)
        assert.equal(JSON.stringify(b),before)
        if(b.region!==0)assert.equal(b.tide,undefined)
    }
    const b=games[0],steps=b.events.filter(e=>e.tide)
    assert.deepEqual(b.tide.path,[1,4,5])
    assert.equal(steps.find(e=>e.tide.stage==='break').hero,10001)
    assert.equal(steps.find(e=>e.tide.stage==='surge').round,b.tide.firstRound)
    const corrupt=structuredClone(b)
    corrupt.events.find(e=>e.tide).tide.stage='bad'
    assert.throws(()=>api.checkBattle(corrupt),/invalid tide step/)
    assert.throws(()=>api.checkBattle({...b,tide:undefined}),/invalid tide step|invalid encounter action/)
    console.log('Go / JadeService replay checks passed',games.length)
}
async function main(){
    const games=reports()
    if(process.argv.includes('--reports'))return checkReports(games)
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{
        const page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true,isMobile:true})
        const errors=[]
        page.on('pageerror',e=>errors.push(e.message))
        await page.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin&&
            r.request().method()==='GET'?r.continue():r.abort())
        if(out){
            fs.mkdirSync(out,{recursive:true})
            await page.exposeFunction('saveHuntFrame',async key=>{
                assert(['guard','block','immune','dodge','crit'].includes(key))
                await page.screenshot({path:path.join(out,'hunt-'+key+'.png')})
            })
        }
        await page.goto(url)
        await page.waitForFunction(()=>window.__require&&window.cc&&cc.find('Canvas/lineBtn')?.activeInHierarchy&&
            __require('ModuTables').tables?.units?.length)
        const result=await page.evaluate(sample,games)
        assert.deepEqual(errors,[])
        assert.equal(result.actors,19)
        assert.equal(result.bosses,5)
        for(const key of ['guard','block','immune','dodge','crit','zero'])assert(result[key]>0,'uncovered outcome '+key)
        if(out)fs.writeFileSync(path.join(out,'five-stage.json'),JSON.stringify(result,null,2)+'\n')
        console.log('Five-hero Cocos playback passed',result)
    }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
