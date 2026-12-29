// Standalone signed-wire, timeline, paint and settlement checks. No network.
const assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript")
const tables={}
for(const k of ["channel","medium","units"])tables[k]=require("../assets/resources/json/modu_"+k+".json")
const modules={"./ModuTables":{tables,onTables(){}}, "../../manager/PlayerManager":{default:{}}}
function load(name){
    const source=fs.readFileSync("assets/scripts/app/module/pve/"+name+".ts","utf8")
    const {outputText}=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2019,module:ts.ModuleKind.CommonJS}})
    const exports=modules["./"+name]={}
    new Function("exports","require","cc",outputText)(exports,k=>modules[k]||{},{color:()=>({})})
    return exports
}
const {newTrack,readActions,longestPath}=load("MediumActions")
const {checkDuel}=load("DuelService")
const {timeline,stageClock}=load("HuntMotion")
const {default:MediumStage,against}=load("MediumStage")
const {InkScene}=load("HuntInk")
load("HuntCastScore")
const {DuelWash}=load("DuelFeedback")
const copy=x=>JSON.parse(JSON.stringify(x))
const heroes=tables.units.slice(0,5),team=heroes.map(h=>h.id),foes=[36,5,6,7,8],actor=-37
const start=team.concat(foes.map(n=>-1-n)).map(id=>({
    id,ultimate:"wave",hp:id===team[0]?40:1000,maxHp:1000,rage:id===actor?100:50,shield:0
}))
const path=(target,n,flags={})=>({
    round:1,at:0,end:1050,hero:actor,target,kind:"ultimate",rage:0,...flags,
    hits:Array.from({length:n},(_,i)=>({
        at:510+58*i,target,kind:"ultimate",fx:"river",damage:flags.dodge?0:40,
        hp:start.find(u=>u.id===target).hp-(flags.dodge?0:40*(i+1)),rage:flags.dodge?50:65
    }))
})
const change=(reason,target,amount)=>({side:1,source:actor,target,reason,amount})
const events=[path(team[0],1,{guard:true}),path(team[1],6,{block:true}),path(team[2],6,{dodge:true}),path(team[3],6)]
start.find(u=>u.id===-6).hp-=10
const after=start.map(u=>{
    const last=events.find(e=>e.target===u.id)?.hits.at(-1)
    return {id:u.id,hp:last?.hp??u.hp,rage:last?.rage??(u.id===actor?0:u.rage),shield:0}
})
const changes=[change("beastDrain",team[1],-5),change("beastDrain",team[3],-5),change("beastRage",actor,10),
    change("beastHeal",-6,10),change("beastWard",-7,14)]
for(const c of changes)after.find(u=>u.id===c.target)[c.reason==="beastWard"?"shield":c.reason==="beastHeal"?"hp":"rage"]+=c.amount
const action={version:tables.channel[0].version,round:1,action:1,actor,target:team[0],kind:"ultimate",at:0,end:1050,
    events,after,changes,value:[0,0],beast:{name:"wave",hint:"splash",targets:5}}
const parse=(a,ids=foes,raw=copy(a.events))=>readActions([a],raw,start,100,1050,newTrack(),1,ids)[0]
const report={formation:{team,cells:[1,2,3,4,5]},rules:{heroes,automatic:true},room:{
    phase:"done",id:"trial",code:"000001",side:0,names:["test","beast"],battle:{
        winner:1,reason:"limit",round:1,roundLimit:1,rageMax:100,skills:[],units:start,
        rounds:[{start,queue:[actor,...start.filter(u=>u.id!==actor).map(u=>u.id)],round:1,orders:[{},{}],durationMs:1050,
            events:copy(events),actions:[action]}]
    }
}}
for(const mode of [undefined,"jadeRematch"]){
    let data=copy(report)
    for(let i=0;i<2;i++){
        checkDuel(data,undefined,foes,mode)
        const t=data.room.battle.rounds[0]
        assert.equal(t.events.length,1)
        for(const h of t.events[0].hits)assert(against(t.events[0],h.target).hits.includes(h))
        data=copy(data)
    }
    data.room.battle.rounds[0].events[0].frame.beast.targets=1
    assert.throws(()=>checkDuel(data,undefined,foes,mode))
}
// Every path of the same beast ultimate carries the same post-spend balance.
// The beast's extra gain is delayed until settlement. The next round therefore
// opens at 110, enough to spend again even without taking a hit.
const stacked=copy(report),battle=stacked.room.battle
battle.round=battle.roundLimit=2
const first=battle.rounds[0]
first.start.find(u=>u.id===actor).rage=200
for(const e of first.actions[0].events)e.rage=100
for(const h of first.actions[0].events[1].hits)h.rage=110
first.start.find(u=>u.id===team[1]).rage=95
first.actions[0].after.find(u=>u.id===actor).rage=110
first.actions[0].after.find(u=>u.id===team[1]).rage=105
first.events=copy(first.actions[0].events)
const next=copy(first)
next.round=2
next.start=first.start.map(u=>({...u,...first.actions[0].after.find(v=>v.id===u.id)}))
next.queue=next.queue.filter(id=>id!==team[0])
const last=next.actions[0]
last.action=last.round=2
last.target=team[1]
last.changes=[]
last.events=[last.events[1]]
last.events[0].round=2
last.events[0].guard=false
last.events[0].rage=10
for(const h of last.events[0].hits){h.hp-=240;h.rage=120}
next.events=copy(last.events)
last.after.find(u=>u.id===actor).rage=10
Object.assign(last.after.find(u=>u.id===team[1]),{hp:520,rage:120})
battle.rounds.push(next)
battle.units=next.start.map(u=>({...u,...last.after.find(v=>v.id===u.id)}))
for(const mode of [undefined,"jadeRematch"]){
    const data=copy(stacked)
    checkDuel(data,undefined,foes,mode)
    checkDuel(data,undefined,foes,mode)
    assert.deepEqual(data.room.battle.rounds.map(t=>t.events[0].rage),[100,10])
}
for(const edit of [
    t=>t.start[0].rage=-1,t=>t.actions[0].after[0].rage=1.5,
    t=>t.events[1].rage=t.actions[0].events[1].rage=0,
    t=>t.events[1].hits[0].rage=t.actions[0].events[1].hits[0].rage=Number.MAX_SAFE_INTEGER+1
]){
    const data=copy(stacked)
    edit(data.room.battle.rounds[0])
    assert.throws(()=>checkDuel(data,undefined,foes),String(edit))
}
assert.throws(()=>checkDuel(copy(report)))
assert.throws(()=>readActions([action],events,start,100,1050,newTrack()))
assert.throws(()=>parse(action,[1,2,3,4,5]))
const single={...action,events:[events[0]],changes:[]}
assert.equal(parse(single).frame.beast.targets,5)
assert.equal(parse({...single,beast:undefined}).frame.beast,undefined)
assert.throws(()=>parse({...single,beast:undefined,changes}))
for(const edit of [
    a=>delete a.beast,a=>a.beast=null,a=>a.actor=team[1],a=>a.kind="normal",a=>a.beast.targets=3,
    a=>a.beast.targets=6,a=>a.beast.targets=4.5,a=>a.beast.hint=" ",a=>a.beast.name="wrong",
    a=>a.events[1].guard=true,a=>a.events[1].block=1,a=>a.events[2].hits[3].damage=3,
    a=>a.events[1].hits[2].at++,a=>a.events[1].hits[0].fx="other",a=>a.events[1].hits.pop(),
    a=>a.events[0].hits[0].hp=1,a=>a.events[1].hits[1].hp=0,a=>a.events[2]=a.events[1],
    a=>a.changes[0].amount=10,a=>a.changes[1].source=-6,a=>a.changes[2].side=0,
    a=>a.changes[2].target=team[1],a=>a.changes[3].reason="beastOther",a=>a.changes[4].amount=-1
]){
    const altered=copy(action)
    edit(altered)
    assert.throws(()=>parse(altered),String(edit))
}
const wrong=copy(events)
wrong[1].block=false
assert.throws(()=>parse(action,foes,wrong))

const cast=parse(action),score=longestPath(cast.frame.events)
assert.equal(score.hits.length,6)
const surge=copy(action)
surge.changes[2].amount=150
surge.after.find(u=>u.id===actor).rage=150
assert.equal(parse(surge).frame.after.find(u=>u.id===actor).rage,150)
surge.changes[2].amount++
assert.throws(()=>parse(surge),/invalid beast change/)
const cues=timeline([cast])
for(const speed of [1,2,4]){
    const clock=stageClock([score],1050,actor,1600)
    let index=0,starts=0
    for(let ms=0;ms<1700;ms+=16*speed){
        const now=clock(ms)
        while(index<cues.length&&cues[index].at<=now){
            const {action,hit}=cues[index++]
            if(!hit)starts++
            else assert(against(action,hit.target).hits.includes(hit))
        }
    }
    assert.equal(starts,1)
    assert.equal(index,20)
}
const stage=new MediumStage({},start.map(unit=>({unit,foot:{x:unit.id,y:0},height:140})),1,50)
assert.equal(stage.owners.length,0)
const labels=[]
stage.stamp=()=>{}
stage.float=(value,x,y,alpha,good)=>labels.push([value,good])
stage.begin(cast)
stage.paint(800)
assert.equal(labels.length,0)
stage.finish(cast)
stage.paint(cast.end+20)
assert.deepEqual(labels,[["怒气 −5",false],["怒气 −5",false],["怒气 +10",true],["气血 +10",true],["护盾 +14",true]])
stage.paint(cast.end+700)
assert.equal(labels.length,5)
stage.reset()
stage.paint(cast.end+20)
assert.equal(labels.length,5)

const ink=new InkScene(),wash=new DuelWash(),points=[]
const point=(x,y)=>{assert(Number.isFinite(x)&&Number.isFinite(y));points.push([x,y])}
const g={moveTo:point,lineTo:point,circle:point,close(){},fill(){}}
function draw(now,e){
    ink.time(37,"river",score,now,256)
    points.length=0
    wash.spread(g,ink,e,-1,{x:330,y:0},{x:-165,y:-70},143,1)
    return points.slice()
}
assert(draw(420,events[0]).length>20)
assert(draw(510,events[0]).length>20)
assert.equal(draw(568,events[0]).length,0)
assert(draw(800,events[1]).length>20)
assert.equal(draw(800,events[2]).length,0)
assert.deepEqual(draw(800,events[1]),draw(800,events[1]))
assert.equal(draw(1050,events[1]).length,0)
console.log("Beast skill validation, per-target impacts, replay, 1/2/4x, settlement without a medium passed")
