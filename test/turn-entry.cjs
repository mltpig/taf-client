// Resolve the actual combat loaders in controlled orders, without an account.
const assert=require("node:assert/strict")
const fs=require("node:fs"),ts=require("typescript")
const cc={isValid:n=>!!n?.alive,Component:class{},_decorator:{ccclass:x=>x},warn(){}}
const modules={
    TurnTexture:{prefetchPaths:()=>{}},ShanhaiCels:{portraits:{}},
    BrushUi:{box:(p,name)=>({alive:true,name}),text:()=>({}),theme:{}},
    DuelPages:{clear:n=>{n.alive=false},key:()=>({})},
    ModuTables:{tables:{stage:[{heroHeight:200}]}}
}
function load(name){
    const src=fs.readFileSync("assets/scripts/app/module/pve/"+name+".ts","utf8")
    const {outputText}=ts.transpileModule(src,{compilerOptions:{
        module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,experimentalDecorators:true
    }})
    const out=modules[name]={}
    new Function("require","exports","cc",outputText)(key=>modules[key.slice(2)]||{},out,cc)
    return out.default
}

async function campaign(){
    let warm,waiting,entered=0,retries=0
    const wait=id=>new Promise((resolve,reject)=>{waiting[id]={resolve,reject}})
    modules.BattleView={prepareView:()=>wait("view")}
    modules.HuntPaper={preparePaper:()=>wait("party"),warmPaper:ids=>{warm=ids}}
    modules.DuelField={default:class{constructor(){entered++}}}
    const Art=load("ShanhaiArt"),Battle=load("ShanhaiBattle")
    Art.draw=(parent,id)=>wait(id)
    Art.warm([10002],[0,4,1,2,3])
    assert.deepEqual(warm,[10002,-7,-1,-5],"species IDs must map to actor IDs")
    const page={alive:true},units=[10002,-1,-2].map(id=>({id}))
    const scene=Object.assign(Object.create(Battle.prototype),{
        c:{},page,bodies:{},team:[10002],index:0,timer:{schedule(){}},
        service:{data:{room:{battle:{units}}}}
    })
    modules.DuelPages.key=(_,name)=>{if(name==="storyRetry")retries++;return {}}
    for(const state of ["fail","closed","retry"]){
        page.alive=true
        waiting={}
        const ready=scene.load()
        assert.deepEqual(Object.keys(waiting).sort(),["-1","-2","party","view"],"start all jobs together")
        waiting.view.resolve()
        waiting.party.resolve()
        waiting[-1].resolve()
        await new Promise(done=>setImmediate(done))
        assert.equal(entered,0,"wait for every actor")
        if(state==="closed")page.alive=false
        if(state==="fail")waiting[-2].reject(Error("missing sheet"))
        else waiting[-2].resolve()
        await ready
        assert.equal(entered,state==="retry"?1:0)
        assert.equal(retries,1,"no retry prompt on closed pages")
    }
}

function drill(){
    const Practice=load("DuelPractice")
    const packet={id:"trial",stage:1,side:0,battle:{
        units:[{id:10001,cell:0},{id:-10001,cell:0}],rageMax:100,spirits:[1,1]
    }}
    let reveals=0
    const rules={spiritMax:100}
    const scene=Object.assign(Object.create(Practice.prototype),{d:packet,rules,reveal(){reveals++}})
    const settled={...packet,done:true,battle:{...packet.battle,rounds:[{}]}}
    for(const change of [{id:"other"},{stage:2},{side:1},
        {battle:{...settled.battle,spirits:[2,1]}},
        {battle:{...settled.battle,units:[{id:10002,cell:0},packet.battle.units[1]]}}]){
        assert(!scene.revealOrder({...settled,...change},rules))
        assert.equal(scene.d,packet)
    }
    assert(scene.revealOrder(settled,rules))
    assert.equal(scene.d,settled)
    assert(!scene.revealOrder(settled,rules))
    assert.equal(reveals,1)
}
campaign().then(drill).then(()=>console.log("Parallel encounter, retry, late completion and drill reuse passed"))
    .catch(error=>{console.error(error);process.exitCode=1})
