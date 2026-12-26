// Both scenes use the same hero kit and hit pipeline. The jade ledger is tested in jade-voyage.cjs.
const assert=require('node:assert/strict'), fs=require('node:fs'), ts=require('typescript')
const modules={ModuTables:require('../scripts/load-modu.cjs')}
const cc={sys:{localStorage:{removeItem(){}}}}
function load(file){
    const source=fs.readFileSync('assets/scripts/app/'+file+'.ts','utf8')
    const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES5}}).outputText
    const out=modules[file.split('/').pop()]={}
    new Function('cc','exports','require',js)(cc,out,p=>modules[p.split('/').pop()])
    return out
}
const {ATTRTYPE}=load('other/FightEnum')
const {released}=load('model/SmithRoster')
const live=load('module/pve/MartialKit')
const {martial,effects}=modules.ModuTables.tables
for(const id of released){
    assert.equal(live.rankOf(id),martial.baseKit)
    assert(live.rankOf(id)>=effects.combos.rank,'combos are available before any grinding')
    assert.equal(live.pathOf(id),0)
    const art=live.evolutionOf(id)
    assert(art.base&&art.first&&art.second)
    assert.equal(live.heroStory(id,'hero'),['hero',art.base,art.first,art.second].join('\n'))
}
assert.equal(live.rankOf(12345),0)
function simulate(rank,route=0){
    // Keep fault and branch coverage for the internal combat gates, without
    // restoring a rank currency or mutating players' save data.
    modules.MartialKit={...live,rankOf:()=>rank,pathOf:()=>route}
    const combat=load('module/pve/InkCombat')
    const log=[]
    const s={heros:[],monsters:[],workshop:{silver:0},power:()=>100,
        field:{get:()=>({spec:{tag:'normal'}}),back:(m,n)=>log.push(['push',m,n])},
        hit:(h,m,n,k)=>{assert(Number.isFinite(n)&&n>0);log.push([k,m,n])},
        has:(m,k)=>!!m[k],fx(){},
        status(m,k,t,v){log.push([k,m,t,v]);m[k]=true}}
    const fm={brush:s,pveScene:s}
    const hero=(id)=>({pid:String(id),fm,node:{},_skill:{changeRage:n=>log.push(['rage',id,n])}})
    const foe=(x)=>({data:{type:0},node:{x,y:0,getPosition:()=>({x,y:0})},fm,_realValue:{getUseAttr:k=>k===ATTRTYPE.hp?100:1000}})
    const [m,q]=s.monsters=[foe(0),foe(40),foe(50),foe(60),foe(70),foe(80),foe(200)]
    const [bai,shen]=s.heros=[hero(10010),hero(10001)]
    const hit=(h,t=m)=>combat.evolutionContact(h,t,100,true)
    hit(bai);hit(bai)
    assert(!m.freeze)
    if(rank)assert.deepEqual(log[0],['slow',m,1.5,.25])
    hit(bai)
    assert.equal(!!m.freeze,rank>=2)
    assert.equal(!!q.slow,rank===3&&route===0)
    hit(bai)
    assert.equal(log.some(a=>a[0]==='evolution'),rank===3&&route===1)
    hit(shen)
    assert.equal(combat.evolutionFactor(shen,m),rank?1.15:1)
    const sana=hero(10027)
    hit(sana)
    assert.equal(log.some(a=>a[0]==='execute'),rank>=2)
    if(rank){
        const other=s.monsters[3],index=log.length
        hit(bai,other)
        assert.deepEqual(log[index],['slow',other,1.5,.25])
        hit(bai,other);hit(bai,other);hit(bai,other)
        assert(!log.slice(index).some(row=>row[0]==='freeze'&&row[1]!==other))
        assert(!log.slice(index).some(row=>row[0]==='evolution'&&row[2]===90))
    }
    const nick=hero(10006)
    const lone=s.monsters[6]
    hit(nick,lone)
    const start=log.length
    for(let i=0;i<60;i++)combat.evolutionTick(s,.05)
    const dots=log.slice(start).filter(a=>a[1]===lone&&a[0]==='evolution')
    assert.equal(dots.length,rank?3:0)
    if(rank)assert.equal(dots[0][2],rank===3&&!route?80:40)
    // Both modes must remain free of periodic silver and rage from 唐小满.
    const tang=hero(10025),checkpoint=log.length
    s.heros=[tang,shen]
    for(let i=0;i<24;i++)hit(tang,lone)
    assert.equal(s.workshop.silver,0)
    fm.brush=null
    for(let i=0;i<24;i++)hit(tang,lone)
    assert.equal(combat.evolutionFactor(shen,lone),1)
    assert.equal(log.length,checkpoint)
    fm.brush=s
    for(const id of released){
        const h=hero(id)
        s.heros=[h,shen]
        for(let i=0;i<12;i++)hit(h)
        assert(combat.evolutionFactor(h,m)>0)
        assert(combat.evolutionInterval(h)>0)
    }
    assert.equal(s.workshop.silver,0)
    if(!rank)assert.deepEqual(log,[])
}
for(const rank of [0,1,2,3])simulate(rank)
simulate(3,1)
console.log('Hero combat passed:',released.length,'base kits, innate combos, status timers and contact hooks')
