// Exercise the real TypeScript rules with no scene or Cocos scheduler.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const ts=require('typescript')
const roster=require('../assets/resources/json/static_hero.json')
const code=fs.readFileSync('assets/scripts/app/module/pve/BrushArts.ts','utf8')
const compiled=ts.transpileModule(code,{compilerOptions:{target:ts.ScriptTarget.ES5,module:ts.ModuleKind.CommonJS}})
const mod={}, v2=(x=0,y=0)=>({x,y})
const ranks=new Map()
const evolution={rankOf:id=>ranks.get(id)??2,pathOf:()=>0}
new Function('exports','cc','require',compiled.outputText)(mod,{v2},id=>{
    if(id==='./ModuTables')return require('../scripts/load-modu.cjs')
    assert.equal(id,'./InkEvolution')
    return evolution
})
const Arts=mod.default

function fixture(team,points=[[0,0],[60,0],[120,0],[180,0],[0,75],[0,-75],[0,150],[0,-150]]) {
    const events={hits:[],fx:[],notices:[],statuses:[],rage:[]}
    const world={
        plan:{team},
        heroes:team.map(id=>({pid:String(id),node:v2(-180,0),initiativeSkill:String(roster[id].initiativeSkill)})),
        enemies:points.map(([x,y])=>({node:v2(x,y),isDead:false})),
        power:h=>Math.max(40,roster[h.pid].attack),
        hit(h,m,damage,kind){
            assert.ok(damage>0 && Number.isFinite(damage))
            assert.ok(!m.isDead && this.enemies.includes(m))
            events.hits.push({h,m,damage,kind})
        },
        fx(kind,a,b,r,t) {
            assert.ok([a.x,a.y,b.x,b.y,r,t].every(Number.isFinite),kind)
            events.fx.push({kind,a,b,r,t})
        },
        notice(msg){ events.notices.push(msg) },
        status(m,kind,t){ events.statuses.push({m,kind,t}) },
        has(){return false},
        rage(h,n){ events.rage.push({h,n}) },
    }
    const arts=new Arts(world)
    function advance(seconds) {
        for(let i=0;i<Math.round(seconds*20);i++) arts.tick(.05)
    }
    function strike(index,m=world.enemies[0],amount=100) {
        const h=world.heroes[index]
        arts.strike(h,m,Number(h.initiativeSkill),amount,false)
    }
    return {world,arts,events,advance,strike}
}

{
    const {arts}=fixture([10001,10010])
    for(const name of ['learn','choices','owned','knows','handSeed'])assert(!(name in arts))
}
for (const [a,b,kind,label] of [
    [10010,10001,'shatter','碎玉'],[10004,10029,'storm','惊蛰'],
    [10006,10007,'wildfire','燎原'],[10024,10003,'venom','百蛊'],[10019,10030,'chord','琴甲']
]) {
    const {world,arts,events,strike,advance}=fixture([a,b])
    strike(0,undefined,0)
    if (kind!=='chord') strike(1)
    assert.equal(events.hits.length,0)
    strike(0)
    if (kind==='chord') arts.cast(world.heroes[1],v2())
    else strike(1)
    if(kind==="wildfire")assert.deepEqual(events.notices,[])
    else assert.ok(events.notices[0].includes(label))
    assert.ok(events.hits.some(h=>h.kind===kind))
    const count=events.hits.length
    strike(1)
    assert.equal(events.hits.length,count)
    assert.equal(arts.combos,1)
    world.enemies[0].isDead=true
    world.enemies.splice(1,1)
    advance(7)
    if (kind!=='chord') {
        const total=events.hits.length
        strike(1,world.enemies[1])
        assert.equal(events.hits.length,total)
    }
}
for (const team of [[10004,10029],[10006,10007]]) {
    const {world,events,strike}=fixture(team)
    strike(0)
    strike(1,world.enemies[1])
    assert.ok(events.hits.length,'a different target in the same pool should react')
}
for(const [a,b] of [[10010,10001],[10004,10029],[10006,10007],[10024,10003],[10019,10030]]){
    for(const pair of [[0,2],[1,2],[2,0],[2,1]]){
        ranks.clear()
        ranks.set(a,pair[0]);ranks.set(b,pair[1])
        const {world,arts,strike,advance}=fixture([a,b])
        strike(0);strike(1)
        arts.cast(world.heroes[1],v2())
        advance(1)
        assert.equal(arts.combos,0,'both sides of a combo require rank 2')
    }
}
{
    ranks.clear()
    const {arts,events,advance,strike}=fixture([10006,10007])
    strike(0);strike(1)
    const hits=events.hits.length
    assert(hits>0)
    arts.dispose()
    advance(2)
    assert.equal(events.hits.length,hits,'disposed combinations must cancel delayed hits')
}
for(const swordRank of [0,1,2]){
    ranks.clear()
    ranks.set(10010,3);ranks.set(10001,swordRank)
    const {arts,strike}=fixture([10010,10001])
    strike(0);strike(1)
    assert.equal(arts.combos,Number(swordRank>=2),'rank 3 Bai still needs a rank 2 sword partner')
}
console.log('BrushArts passed: 5 native combos, tier gates, target selection, delayed strikes and disposal')
