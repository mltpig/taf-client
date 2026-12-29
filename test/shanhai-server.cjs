// Compare complete server reports with the frozen pre-migration simulator.
// Only player commands travel to Go. Enemy orders must match independently.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const {execFileSync}=require('node:child_process')
const ts=require('typescript')
const expansion=require('./fixtures/shanhai/ShanhaiExpansion.json')

const program=`package main

import (
    "encoding/json"
    "os"
    "local/internal/pvp"
)

type match struct {
    Formation pvp.Formation
    Stage int
    Orders []pvp.Order
}
func must(err error) { if err!=nil {panic(err)} }

func main() {
    r,err:=pvp.Load(); must(err)
    var input struct{ Legacy int; Cases []match }
    must(json.NewDecoder(os.Stdin).Decode(&input))
    var games []pvp.Battle
    // The fixture represents the original campaign. Exercise the exact
    // recovery path used by saves that predate the story snapshot.
    stages,beasts:=make([]pvp.StoryStage,input.Legacy),make([]string,input.Legacy)
    for i:=range stages {
        legacy,err:=r.RestoreStory(i); must(err)
        stages[i],beasts[i]=legacy.Story.StoryStage,legacy.Story.Beasts[0].Name
    }
    if _,err:=r.RestoreStory(input.Legacy);err==nil{panic("unexpected v1 stage")}
    for _,test:=range input.Cases {
        r,err:=r.RestoreStory(test.Stage); must(err)
        b,err:=r.StartStory(test.Stage,test.Formation); must(err)
        for _,order:=range test.Orders {
            ai:=r.StoryOrder(test.Stage,&b)
            must(r.ResolveStory(test.Stage,&b,[2]pvp.Order{order,ai},[2]bool{}))
        }
        games=append(games,b)
    }
    must(json.NewEncoder(os.Stdout).Encode(map[string]any{
        "stages":stages,"beasts":beasts,"games":games,
        "live":pvp.StoryStages(),"names":pvp.StoryBeasts(),
    }))
}
`

function server(cases){
    const root=process.env.DUE_SERVER||path.join(__dirname,'../../due-server')
    const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'shanhai-story-'))
    try{
        fs.cpSync(path.join(root,'internal/pvp'),path.join(tmp,'internal/pvp'),{recursive:true})
        fs.writeFileSync(path.join(tmp,'go.mod'),'module local\n\ngo 1.23\n')
        fs.writeFileSync(path.join(tmp,'main.go'),program)
        return JSON.parse(execFileSync('go',['run','.'],{cwd:tmp,env:{...process.env,GOWORK:'off'},
            input:JSON.stringify({legacy:stages.length,cases}),maxBuffer:64*1024*1024}))
    }finally{fs.rmSync(tmp,{recursive:true,force:true})}
}
const modules={}
function fixture(name){
    const source=fs.readFileSync(path.join(__dirname,'fixtures/shanhai',name+'.ts'),'utf8')
    const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2018,module:ts.ModuleKind.CommonJS}}).outputText
    const exports=modules['./'+name]={}
    new Function('exports','require',js)(exports,id=>modules[id])
    return exports
}
const {config,formation}=fixture('ShanhaiPvpConfig')
const {stages,beasts}=fixture('ShanhaiStages')
const {start,round}=fixture('ShanhaiRules')
let seed=53
const next=n=>(seed=seed*16807%2147483647)%n
const draw=list=>{
    const pool=list.slice()
    return Array.from({length:5},()=>pool.splice(next(pool.length),1)[0])
}
const make=()=>({team:draw(config.heroes.map(u=>u.id)),cells:draw(config.numbers.map((_,i)=>i)),spirit:1+next(4)})
const cases=[],expected=[]
for(const stage of stages.keys())for(let i=0;i<5;i++){
    const party=i<2?formation:make()
    const p=start(stage,party),b=p.room.battle
    const orders=[]
    while(b.reason==='pending'){
        const allowed=b.skills.filter(s=>s.cost<=b.mana[0])
        const skill=i&&allowed[next(allowed.length+1)]
        const choices=b.units.filter(u=>u.hp&&(u.id>0)===(skill?.aim==='ally'))
        const order=skill?{skill:skill.id,target:choices[next(choices.length)].id}:{skill:0,target:0}
        orders.push(order)
        round(p,order)
    }
    // The wire format omits private damage fields and zero meters.
    for(const row of [b.units,...b.rounds.map(r=>r.start)])for(const u of row){
        for(const k of ['beats','fx','normalDamage','ultimateDamage'])delete u[k]
        if(!u.meter)delete u.meter
    }
    cases.push({stage,formation:party,orders})
    expected.push(b)
}
const result=server(cases)
assert.deepEqual(result.names,[...beasts,...expansion.map(b=>b.name)])
assert.equal(result.live.length,result.names.length)
assert.equal(new Set(result.live.map(s=>s.mechanic)).size,result.names.length)
assert.deepEqual(expansion,JSON.parse(require('../scripts/shanhai-pvp.cjs').roster()))
for(const [i,s] of result.live.entries()){
    assert.equal(s.foes[0],i)
    assert.equal(new Set(s.foes).size,5)
    assert(s.foes.every(id=>result.names[id]))
    assert(s.name&&s.hint&&s.tip&&!/[{}]/.test(s.hint+s.tip))
}
console.log('Story live map:',result.names.length,'stages and',expansion.length,'new lords')
assert.deepEqual(result.stages,JSON.parse(JSON.stringify(stages)))
assert.deepEqual(result.beasts,beasts)
assert.equal(result.games.length,cases.length)
for(const [i,b] of result.games.entries()){
    const game=expected[i]
    for(const [j,log] of b.rounds.entries()){
        assert.deepEqual(log,game.rounds[j],'stage '+(cases[i].stage+1)+', game '+i+', round '+(j+1))
    }
    assert.deepEqual(b,game,'game '+i)
}
console.log('Story Go parity:',stages.length,'stages,',cases.length,'games,',expected.reduce((n,b)=>n+b.rounds.length,0),'rounds')
