// Run the real login scheduler with an isolated account, fake clock and in-memory assets.
const assert=require("node:assert/strict")
const fs=require("node:fs"),ts=require("typescript")
const source=fs.readFileSync("assets/scripts/app/module/login/StartupCache.ts","utf8")
const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2018}})
const load=new Function("cc","require","exports","Date","setTimeout","clearTimeout",outputText)
const tick=()=>new Promise(done=>setImmediate(done))
const finished=task=>Promise.race([task.then(()=>true),tick().then(()=>false)])

function start(options={}){
    const timers=new Map(),api={},calls=[],reports=[]
    const story={data:{formation:{team:[10001,10002]},stage:0,stages:[{foes:[1,1]}]}}
    const state={calls,reports,story}
    const gate=options.stall&&new Promise(done=>{state.resume=done})
    function schedule(fn,ms){timers.set(fn,ms);return fn}
    state.fire=async ms=>{
        assert([...timers.values()].includes(ms),"Missing timer "+ms)
        for(const [fn,time] of timers)if(time===ms){timers.delete(fn);fn()}
        await tick()
    }
    const cc={resources:{load(path,type,done){calls.push(path);done(null,{json:{}})}}}
    const modules={
        ShanhaiService:{currentStory:()=>state.story},
        CloudCommand:{async request(path,body){
            calls.push(path+":"+body.source)
            if(options.fail)throw Error("Preview unavailable")
            return {formation:{team:[10002,10003]}}
        }},
        ShanhaiArt:{default:{assetsFor:()=>({actors:[-1,-1],paths:["inkOriginals/shanhai","inkFilms/-1_0"]})}},
        BattleView:{assetPath:i=>"field"+i,arenaView:2,cutArt:["cut"]},
        HuntPaper:{extras:()=>[],routinePages:()=>[0,2]},
        HuntSheets:{fields:{}},
        ModuTables:{tables:{medium:[{id:10003}]},uiCopy:{LoginScene:{cacheEnter:"enter"}}},
        ResourceCurtain:{ResourceCurtain:class{update(...args){reports.push(args)}}},
        TurnTexture:{
            manifest:()=>!options.noManifest,canWarm:()=>!options.saveData,busyDrawing:()=>state.busy,
            actorPaths:ids=>ids.map(id=>"inkFilms/"+id+"_0"),
            async cacheSheet(path,hd){
                calls.push((hd?"hd:":"preview:")+path)
                if(gate)await gate
                if(options.fail&&hd&&path==="inkFilms/-1_0")throw Error("Missing page")
            }
        }
    }
    load(cc,path=>modules[path.split("/").pop()],api,{now:()=>10000},schedule,id=>timers.delete(id))
    state.task=api.startupCache({},0)
    return state
}

async function check(){
    for(const options of [{saveData:true},{noManifest:true}]){
        const s=start(options)
        assert(await finished(s.task))
        assert.deepEqual([s.calls,s.reports],[[],[]])
    }
    for(const fail of [false,true]){
        const {task,calls,reports}=start({fail})
        assert(await finished(task))
        assert.equal(new Set(calls).size,calls.length,"Duplicate resource or preview")
        assert.deepEqual(reports.at(-1),["enter",calls.length,calls.length,fail?2:0])
        for(const name of ["formation/preview:pvp","field0","field2","hd:inkOriginals/shanhai",
            "hd:inkFilms/10001_0","hd:inkFilms/10002_0","hd:inkFilms/-1_0","preview:inkFilms/-1_2"])
            assert(calls.includes(name),name)
        assert.equal(calls.includes("hd:inkFilms/10003_0"),!fail)
        assert.equal(calls.includes("inkFx/inscriptions"),!fail)
    }

    const s=start({stall:true})
    assert(!await finished(s.task))
    await s.fire(3500) // Login already spent 10s of the 13.5s budget.
    assert(await finished(s.task))
    const [stage,done,total]=s.reports.at(-1)
    assert(stage==="enter"&&done<total)
    const count=s.calls.length,frames=s.reports.length
    s.busy=true
    s.resume()
    await tick()
    await s.fire(200)
    assert.equal(s.calls.length,count,"Battle drawing takes priority")
    s.busy=false
    await s.fire(200)
    assert.equal(s.calls.length,count+1,"Continue in a single background lane")
    s.story=undefined
    await s.fire(200)
    assert.equal(s.calls.length,count+1,"Logout stops new downloads")
    assert.equal(s.reports.length,frames,"No updates to the old login scene")
}
check().then(()=>console.log("Startup cache: lineups, progress, failures, budget, idle and logout passed"),
    e=>{console.error(e);process.exitCode=1})
