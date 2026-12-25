// The actual school and field logic runs against a lightweight Cocos adapter.
// The actor shells count strikes, emit hits and record visible effects.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const ts=require('typescript')
const roster=require('../assets/resources/json/static_hero.json')
const point=(x=0,y=0)=>({x,y})
const cc={v2:point}
const ranks=new Map()
const modules={ModuTables:require('../scripts/load-modu.cjs'),InkEvolution:{rankOf:id=>ranks.get(id)??2}}
function load(path){
    const src=fs.readFileSync(__dirname+'/../assets/scripts/app/'+path+'.ts','utf8')
    const code=ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES5,module:ts.ModuleKind.CommonJS}}).outputText
    const exports=modules[path.split('/').pop()]={}
    new Function('cc','require','exports',code)(cc,id=>modules[id.split('/').pop()]||{},exports)
    return exports
}
load('other/FightEnum')
load('module/pve/BrushTypes')
const Field=load('module/pve/BrushField').default
const {school,default:Schools}=load('module/pve/BrushSchools')

function battle(id=10001,b=0){
    const hits=[],marks=[],fx=[],notes=[]
    const hero={pid:String(id),node:point(),attackProgress:0,strikes:0,addAtkAct(){hero.strikes++}}
    const s={
        started:true,ended:false,enemies:[],heroes:[hero],time:0,boat:point(150,0),harbor:{active:null},
        chapter:{guarded:m=>m.ward,breakWard(m){m.ward=false}},
        power:()=>100,
        rage(h,val){h.rage=(h.rage||0)+val},
        fx(kind,p,q,r,d){assert([p.x,p.y,q.x,q.y,r,d].every(Number.isFinite));fx.push(kind)},
        cutChain(m){m.cut=true},
        notice(label){notes.push(label)},
        has:(m,k)=>s.field.has(m,k),
        status(m,k,t,v){
            if(m.ward&&k==='freeze')return
            marks.push({m,k,t,v})
            s.field.mark(m,k,t,v)
        },
        hit(h,m,val,k){
            assert(h&&s.heroes.includes(h)&&s.enemies.includes(m))
            assert(!m.isDead&&Number.isFinite(val)&&val>0)
            hits.push({h,m,val,k})
            m.hp-=m.ward ? .03*val : val
            if(m.hp<=0)m.isDead=true
        }
    }
    const field=s.field=new Field(s,()=>{})
    field.put(1,[point(-300,0),point(300,0)])
    const schools=new Schools(s)
    schools.branches=[b]
    function unit(x=56,y=0,tag='normal',hp=10000){
        const node=Object.assign(point(x,y),{setPosition(p){this.x=p.x;this.y=p.y}})
        const m={node,hp,isDead:false,ward:tag==='ward',_realValue:{getUseAttr:()=>m.hp}}
        field.bind(m,{id:50001,path:1,hp,tag,at:0})
        field.get(m).along=x+300
        s.enemies.push(m)
        return m
    }
    function run(t=.05){
        for(let i=0;i<Math.round(t/.05);i++){
            s.time+=.05
            schools.tick(.05)
        }
    }
    return {s,hero,schools,hits,marks,fx,notes,unit,run}
}
const roles=new Set()
for(const data of Object.values(roster)){
    const role=school(data.id)
    roles.add(role.name)
    assert.equal(role.branches.length,2)
    assert.notEqual(role.branches[0].name,role.branches[1].name)
    for(let b=0;b<3;b++){
        const action=b?role.branches[b-1]:role
        assert(action.desc.length<=20&&action.reach>=role.reach)
        const {s,unit,run,hits,hero,schools}=battle(data.id,b)
        const defender=unit(action.reach+1,0,'ward')
        run(.15)
        assert.equal(hits.length,0,'no attack outside school reach')
        const decoy=unit(24)
        defender.node.x=action.reach-1
        run(.15)
        assert.equal(hero.strikes,1)
        assert.equal(defender.ward,!b,'trained role breaks the ward, untrained does not')
        assert(hits.some(hit=>hit.m===defender),action.name)
        assert(schools.factor(hero,decoy)>=1)
        const n=hits.length
        schools.tick(0)
        assert.equal(hits.length,n)
        s.ended=true
        schools.tick(2)
        assert.equal(hits.length,n)
        schools.dispose()
    }
}
assert.equal(roles.size,8)
// Interception, movement, line of fire, support and execution all change
// which enemy gets through. Bosses cannot be infinitely pinned by a monk.
{
    const {s,unit,run}=battle(10019,1)
    const wave=Array.from({length:5},(_,i)=>unit(40+i*20))
    run()
    assert.equal(wave.filter(m=>s.has(m,'freeze')).length,4)
    assert.equal(s.field.move(wave[0],80,.2),null)
    assert(s.field.move(wave[4],80,.2))
    assert(s.has(wave[1],'weak'))
    run(2)
    assert(!s.has(wave[1],'freeze'))
}
{
    const {s,unit,run}=battle(10005,2)
    const boss=unit(96,0,'boss'),ordinary=unit(56)
    run()
    assert(!s.has(boss,'freeze'))
    assert.equal(ordinary.node.x,1)
    assert.equal(boss.node.x,96)
}
for(const [b,status,expected] of [[0,null,1],[0,'slow',2],[0,'freeze',2],[1,null,2],[1,'slow',2]]){
    const {unit,run,schools,hits,hero,s}=battle(10017,b)
    const m=unit(60)
    if(status)s.status(m,status,1)
    unit(185);unit(70,80)
    run()
    assert.equal(hits.length,expected)
    assert.equal(schools.factor(hero,m),status?1.32:1)
    if(b===1)assert.equal(hits[0].val,status?360:280)
    run(1)
    assert.equal(schools.factor(hero,m),1)
}
{
    const {unit,s,run,hero,schools}=battle(10012,1)
    const near={pid:'10001',node:point(90,0)},far={pid:'10002',node:point(600,0)}
    s.heroes.push(near,far)
    const m=unit()
    run()
    assert.equal(hero.rage,14)
    assert.equal(near.rage,14)
    assert.equal(far.rage,undefined)
    assert(schools.factor(near,m)>schools.factor(far,m))
}
// Liu's path grants ally rage and courage in InkCombat. Extra school effects
// must not fire a second time or grant the alternative path.
for(const rank of [0,1,2,3]){
    ranks.set(10030,rank)
    const {unit,s,run,hero,schools,hits}=battle(10030,1)
    const near={pid:'10001',node:point(90,0)}
    s.heroes.push(near)
    const m=unit()
    run()
    assert(hits.length)
    assert.equal(hero.rage,undefined)
    assert.equal(near.rage,undefined)
    assert.equal(schools.factor(near,m),1)
}
ranks.clear()
{
    const {unit,run}=battle(10024,1)
    const m=unit(200);m.hp=2700
    unit(40)
    run()
    assert(m.isDead)
}
for(const status of [null,'slow','freeze']){
    const {unit,hits,run,s}=battle(10008,1)
    const wave=Array.from({length:7},(_,i)=>unit(25+20*i))
    if(status)s.status(wave[0],status,1)
    run()
    assert.equal(hits.length,status?5:3)
}
{
    // A monk actually holding a target primes the archer and the thunder chain.
    const {unit,hits,run,s,schools}=battle(10005,0)
    const archer={pid:'10017',node:point(0,0)},mage={pid:'10008',node:point(0,0)}
    s.heroes.push(archer,mage)
    schools.branches.push(0,1)
    const wave=Array.from({length:6},(_,i)=>unit(30+20*i))
    run()
    assert(s.has(wave[0],'freeze'))
    assert(hits.some(x=>x.k==='cross'&&x.m===wave[2]))
    assert.equal(hits.filter(x=>x.k==='storm').length,5)
    assert.equal(schools.factor(mage,wave[0]),1)
    assert.equal(schools.factor(mage,wave[5]),1)
}
for(const rank of [0,1]){
    for(const {id} of Object.values(roster)){
        ranks.set(id,rank)
        for(let branch=0;branch<=2;branch++){
            const {s,unit,run,hero,hits,marks,schools}=battle(id,branch)
            const m=unit(60),ward=unit(70,0,'ward')
            const move=branch?school(id).branches[branch-1]:school(id)
            assert.doesNotMatch(move.desc,/定住|拦住|砸晕|震退|冻住|一击击杀/)
            assert(move.desc.length<=20)
            m.hp=2500
            run(.4)
            assert(hits.length,move.name+' must retain direct damage')
            assert.equal(m.node.x,60)
            assert(!m.isDead,'no early execution')
            assert(!marks.some(e=>e.k==='freeze'))
            assert(ward.ward,'training cannot unlock ward break')
            if(!rank){
                assert.doesNotMatch(move.desc,/减速|怒气|定身|提高|多受/)
                assert.equal(marks.length,0)
                assert.equal(hero.rage,undefined)
                s.field.mark(m,'slow',1)
                assert.equal(schools.factor(hero,m),1)
            }
        }
    }
}
// The caster hits nearby targets once per cast. No extra attacks between casts.
ranks.clear()
for(const [branch,count] of [[0,1],[1,2],[2,3]]){
    const {unit,run,hits,hero,fx,marks}=battle(10027,branch)
    const first=unit(30)
    unit(150) // within cast range but outside the impact radius
    const targets=[first,unit(40),unit(50),unit(60)].slice(0,count)
    const rules=modules.ModuTables.tables.combat.schools.puppet
    const interval=branch===2?rules.heavyInterval:rules.interval
    run(interval)
    assert.equal(hero.strikes,1)
    assert.deepEqual(hits.map(hit=>hit.m),targets)
    assert.deepEqual(marks.filter(e=>e.k==='freeze').map(e=>e.m),targets)
    assert(hits.every(hit=>hit.h===hero && hit.k==='echo'))
    assert(!fx.includes('summon'))
    run(.3)
    assert.equal(hero.strikes,2)
    assert.equal(hits.length,2*count)
}
console.log('Schools passed: 32 heroes, eight roles, 16 specializations, evolution gates, direct hits, bounded chains and disposal')
