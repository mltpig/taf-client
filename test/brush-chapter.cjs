// Headless rule checks. Use the shipping path table, field movement and status
// timer. Only the Cocos node, drawing backend and battle callbacks are mocked.
const assert=require("node:assert/strict")
const fs=require("node:fs"), ts=require("typescript")
const roads=require("../assets/resources/json/static_map.json")
const foes=require("../assets/resources/json/static_monster.json")
const waves={...require("../assets/resources/json/static_wave_data.json"),
    ...require("../assets/resources/json/static_special_wave_data.json")}
const stages={...require("../assets/resources/json/static_pve_stage.json"),
    ...require("../assets/resources/json/static_special_pve_stage.json"),
    ...require("../assets/resources/json/static_special_pve_stage_2.json")}
const v2=(x=0,y=0)=>({x,y})
class Node {
    constructor(p=v2()){Object.assign(this,p,{activeInHierarchy:true,opacity:255})}
    getPosition(){return v2(this.x,this.y)}
    setPosition(p){Object.assign(this,p)}
    getComponent(name){
        assert.equal(name,"InkCast")
        return {dress:key=>this.costume=key}
    }
    addChild(){}
    addComponent(){
        const g={node:this}
        for(const k of "clear moveTo lineTo close stroke fill ellipse circle rect".split(" "))
            g[k]=(...args)=>assert(args.every(Number.isFinite),k)
        return g
    }
    destroy(){this.activeInHierarchy=false}
}
const cc={Node,v2,color:()=>({}),isValid:n=>n.activeInHierarchy}
const loaded={ModuTables:require('../scripts/load-modu.cjs')}
function load(file){
    const source=fs.readFileSync(__dirname+"/../assets/scripts/"+file+".ts","utf8")
    const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES5}}).outputText
    const out=loaded[file.split("/").pop()]={}
    new Function("cc","exports","require",code)(cc,out,id=>loaded[id.split("/").pop()])
    return out
}
const {ATTRTYPE}=load("app/other/FightEnum")
load("framework/utils/Enumer")
const {WAVES,books,trials,pacts,onward,loadout}=load("app/module/pve/BrushTypes")
const balance=load("app/module/pve/BrushBalance")
const Field=load("app/module/pve/BrushField").default
const Chapter=load("app/module/pve/BrushChapter").default

function start(chapter,wave=1,pact="none",trial){
    const paths=JSON.parse(stages[waves[books[chapter-1].waveId].stage_id].route)
    if(chapter===7)paths.push(910005,910006,910007,910008,910009)
    const fm={getCacheMap:id=>({data:roads[id].data.replace("119.103","119,103")})}
    const w={
        plan:{chapter,pact,trial},wave,time:0,paths,canvas:new Node(),enemies:[],
        heroes:[10001,10006,10007,10010].map(pid=>({pid,node:new Node(v2(0,800))})),
        prizes:0,bonus:0,lost:0,muted:0,notes:[],effects:[],
        fx(kind,a,b){assert([a.x,a.y,b.x,b.y].every(Number.isFinite));w.effects.push(kind)},
        notice:s=>w.notes.push(s),rage:(h,n)=>{h.rage=(h.rage||0)+n;w.bonus+=n},harm:n=>w.lost+=n,silence:n=>w.muted=n,
        reward:()=>w.prizes++,
        point:(path,i)=>field.point(path,i),origin:m=>field.get(m).path,
        status:(...args)=>field.mark(...args),has:(...args)=>field.has(...args),
        redirect:(m,p)=>field.redirect(m,p),
        spawn(s){
            assert(paths.includes(s.path) && foes[s.id] && s.hp>0,JSON.stringify(s))
            const data=foes[s.id],attr={[ATTRTYPE.hp]:s.hp,[ATTRTYPE.speed]:data.speed}
            const m={s,data,fm,nsize:{height:JSON.parse(data.size)[1]},node:new Node(w.point(s.path,0)),
                _realValue:{getUseAttr:k=>attr[k],resetUseAttr:(k,v)=>attr[k]=v}}
            field.bind(m,s)
            w.enemies.push(m)
            rules.enter(m,s)
            return m
        },
        kill(m){m.isDead=true;rules.killed(m)},
        create:tag=>w.spawn(w.queue.find(s=>s.tag===tag)),
        advance(dt){w.time+=dt;rules.tick(dt)},
        close(){rules.dispose();field.dispose()}
    }
    const field=w.field=new Field(w,()=>w.escaped=true)
    for(const id of paths)field.put(id,JSON.parse(fm.getCacheMap(id).data)
        .map(i=>v2(75*Math.floor(i/16)-600,400-75*(i%16))))
    const rules=w.rules=new Chapter(w)
    w.queue=rules.wave(wave)
    return w
}

// A single zero-rank caster cannot fake crossfire with a multi-hit move.
{
    const w=start(1,4),m=w.create("ward")
    w.rules.focus(m,10001,1)
    w.rules.focus(m,10001,1)
    assert(w.rules.guarded(m))
    w.advance(1.55)
    w.rules.focus(m,10010,1)
    assert(w.rules.guarded(m))
    w.rules.focus(m,10001,1)
    assert(!w.rules.guarded(m))
    w.close()
}
{
    const w=start(2),m=w.create("charge"),r=w.create("charge")
    w.rules.focus(m,10001,m.s.hp*.15)
    w.rules.focus(m,10010,m.s.hp*.15)
    w.rules.focus(r,10001,r.s.hp*.29)
    w.advance(2.6)
    assert(w.has(m,"weak")&&w.has(r,"haste"))
    w.close()
}
for(const method of ["freeze","crossfire","damage","school"]){
    const w=start(1,4)
    const guard=w.create("ward")
    assert(w.rules.multiplier(guard)<.1)
    if(method==="freeze")w.status(guard,"freeze",1)
    if(method==="crossfire")w.flanked=m=>m===guard
    if(method==="school")w.rules.breakWard(guard)
    if(method==="damage"){
        guard._realValue.resetUseAttr(ATTRTYPE.hp,guard.s.hp*.98)
        w.advance(.12)
        assert(w.rules.guarded(guard))
        guard._realValue.resetUseAttr(ATTRTYPE.hp,guard.s.hp*.97)
    }
    w.advance(.12)
    assert.equal(w.rules.multiplier(guard),1)
    assert(!w.rules.guarded(guard))
    assert(w.heroes.every(h=>h.rage===6/w.heroes.length))
    w.rules.breakWard(guard)
    assert.equal(w.bonus,6,"guard may only break once")
    w.close()
}
{
    const w=start(6,1,"none",10009),ward=w.create("ward")
    w.advance(4.1)
    assert(w.rules.guarded(ward),"the chapter's haste timer cannot remove an untouched ward")
    w.status(ward,"freeze",.5)
    w.advance(.12)
    assert(!w.rules.guarded(ward))
    w.close()
}
// Move a full pack through the first bend using the real track interpolation.
// The check includes speed normalization and the spacing of the first six enemies.
for(const n of [1,2]){
    const w=start(1,n)
    const path=w.paths[3]
    const pack=w.queue.filter(s=>s.path===path && s.id===50001 && s.tag==="normal").slice(0,6)
    assert.equal(pack.length,6)
    const crossings=pack.map(s=>{
        const m=w.spawn(s), speed=m._realValue.getUseAttr(ATTRTYPE.speed)
        for(let frame=1;frame<=200;frame++){
            const p=w.field.move(m,speed,.05)
            if(p && p.x>=w.point(path,1).x)return s.at+frame*.05
        }
        assert.fail("wolf failed to reach the first bend")
    })
    assert(crossings[5]-crossings[0]<4 && crossings[0]>0)
    assert(w.rules.preview(n).includes("下口"))
    if(n===1)assert(w.rules.hint.includes("阿禾"))
    w.close()
}
assert.equal(books.length,9)
assert.equal(WAVES,18)
// The pacing table is a budget, not an instruction to idle until a deadline.
const score=Array.from({length:WAVES},(_,i)=>balance.pace(i+1))
assert.equal(score.reduce((s,b)=>s+b.seconds,0),900)
assert.equal(new Set(score.map(b=>b.name)).size,6)
for(const [i,beat] of score.entries()){
    assert.equal(beat.index,Math.floor(i/3)+1)
    assert.equal(beat.wave,i+1)
    assert(beat.seconds>0&&beat.pressure>0&&beat.pressure<=1.5)
    if(i){
        const last=score[i-1]
        assert.equal(beat.start,last.start+last.seconds)
        assert(i%3?beat.pressure>last.pressure:beat.pressure<last.pressure)
    }
}
for(const count of [2,6,12,30,60]){
    assert.equal(balance.pace(1,count).index,1)
    assert.equal(balance.pace(count,count).index,6)
}
assert.deepEqual(balance.OPENING_TTK,[1.2,1.4])
assert.equal(balance.load(0,0,0).rho,0)
assert.equal(balance.load(4,2,0).rho,Infinity)
assert.deepEqual(balance.load(4,2,4),{lambda:2,mu:4,rho:.5})

// Verify the actual generated queue, including fixed positions and trials. The
// opening utilization bound assumes one server at the slow edge of target TTK.
// The separate client meter measures real kills over busy time in play.
const rates=score.map(()=>0)
for(let c=1;c<=books.length;c++)for(const rivers of [false,true])
for(const trial of [undefined,trials.find(t=>t.chapter===c).id]){
    const w=start(c,1,"none",trial)
    w.plan.rivers=rivers
    const originalPaths=w.paths.slice()
    for(const beat of score){
        const n=beat.wave
        w.wave=n
        const q=w.rules.wave(n)
        assert.deepEqual(q,balance.formation(w.plan,w.paths,n))
        assert(q.some(e=>e.reinforcement)&&q.some(e=>!e.reinforcement))
        assert(q.every(e=>w.paths.includes(e.path)&&foes[e.id]&&e.hp>0))
        assert(q.every((e,i)=>!i||q[i-1].at<=e.at))
        assert.equal(q[0].at,0)
        assert(q[q.length-1].at<beat.seconds)
        const enemies=q.filter(e=>e.id!==50000&&e.tag!=="letter")
        assert(enemies.every((e,i)=>!i||e.at-enemies[i-1].at<=8))
        const queue=balance.load(enemies.length,beat.seconds,1/balance.OPENING_TTK[1])
        rates[n-1]+=queue.lambda
        if(n===1)assert(queue.rho<1)
        if(n===WAVES){
            const boss=q.find(e=>e.tag==="boss")
            assert(boss.at>beat.seconds/2)
            assert(q.filter(e=>e.reinforcement).every(e=>e.at<boss.at))
            assert.equal(balance.crossing(c,n,boss),29)
        }
        // Vary the player's state before retrying. No feedback to HP or rate.
        w.life=1
        w.time+=120
        w.kills=200
        assert.deepEqual(w.rules.wave(n),q)
        assert.deepEqual(w.paths,originalPaths)
    }
    w.close()
}
for(let i=1;i<rates.length;i++)assert(i%3?rates[i]>rates[i-1]:rates[i]<rates[i-1])

// Every contract must telegraph the boss once, just before its arrival.
for(const {id} of pacts)for(const rivers of [false,true]){
    const w=start(1,WAVES,id)
    w.plan.rivers=rivers
    const q=w.rules.wave(WAVES)
    const boss=q.find(e=>e.tag==="boss")
    w.advance(boss.at-2.55)
    assert(!w.effects.includes("boss"))
    w.advance(.1)
    w.advance(.5)
    assert.equal(w.effects.filter(f=>f==="boss").length,1)
    w.close()
}
for(let c=1;c<=9;c++)for(let n=1;n<=WAVES;n++){
    const w=start(c,n),q=w.queue
    const opening=q.filter(s=>!s.reinforcement)
    assert(w.rules.hint && q[0].at===0 && opening[opening.length-1].at-opening[0].at<=23)
    assert(q.every((s,i)=>!i || q[i-1].at<=s.at))
    const preview=w.rules.preview(n)
    assert(preview && !/undefined|越岸|击破河灯|打破归灯|破灯|拉线|收线|牵线|格挡|精防|画牢|留笔|笔力/.test(preview+w.rules.hint))
    assert.equal(w.rules.preview(WAVES+1),"")
    const before=[w.rules.hint,w.effects.length,w.notes.length,w.enemies.length]
    w.rules.preview(WAVES)
    assert.deepEqual([w.rules.hint,w.effects.length,w.notes.length,w.enemies.length],before)
    const attacks=q.filter(s=>s.id!==50000 && s.tag!=="letter")
    const lanes=new Set(attacks.map(s=>s.path))
    if(n<=2)assert.equal(lanes.size,2)
    if(n>=13)assert(lanes.size>=4)
    if(n<7)assert(!q.some(s=>s.tag==="shears"))
    if(n===7 || q.some(s=>s.tag==="shears")){
        const scissors=q.find(s=>s.tag==="shears")
        assert(scissors && preview.includes("纸剪手") && preview.includes("点杀"))
        assert(attacks.filter(s=>s.path===scissors.path && s.at>scissors.at && s.at<scissors.at+4).length>=5)
    }
    if(n===6 || n===12)assert(preview.includes("先锋"))
    if(n===WAVES)assert(preview.includes(foes[q.find(s=>s.tag==="boss").id].name))
    if(q.some(s=>s.tag==="lamp"||s.tag==="night"))
        assert(q.filter(s=>s.tag==="lamp"||s.tag==="night").every(s=>s.id===50000))
    assert.equal(q.filter(s=>s.tag==="captain").length,Number(n===6 || n===12))
    assert.equal(q.filter(s=>s.tag==="boss").length,Number(n===WAVES))
    if(c===7)assert(q.every(s=>s.tag==="night" ? s.path<=910004 : s.path>=910005 && s.path<=910008))
    if(c===3 && n<10)assert(q.every(s=>s.path<=(n<5?80022:80023)))
    if(c===3 && (n===5 || n===10))assert.equal(q.find(s=>s.path===(n===5?80023:80024)).at,8.5)
    q.forEach(w.spawn)
    w.advance(.1)
    if(n===6 || n===12){
        w.kill(w.enemies.find(e=>e.s.tag==="captain"))
        assert.equal(w.lost,0,"captain rewards belong to the post-wave choice")
        if(c===1)assert(w.notes.some(s=>s.includes("阿禾")))
    }
    if(n===WAVES){
        const boss=w.enemies.find(m=>m.s.tag==="boss")
        const cap=w.rules.limitDamage(boss,1e8)
        assert(cap>0 && cap<boss.s.hp/2)
        assert.equal(w.rules.phaseOf(boss),1)
        const speed=boss._realValue.getUseAttr(ATTRTYPE.speed)
        assert(!w.notes.some(s=>s.includes("将越岸")),"spawn must not trigger a leak alarm on loops")
        boss.node.setPosition(w.field.move(boss,speed,28.9))
        assert(!w.escaped)
        w.advance(8)
        w.advance(8)
        assert.equal(w.rules.phaseOf(boss),3)
        assert.equal(w.rules.limitDamage(boss,1e8),1e8)
        assert(!w.notes.some(s=>s.includes("越岸")),"the boat alone owns approach warnings")
        assert(w.notes.length>=3,books[c-1].name)
        assert(w.enemies.length<q.length+12,"unbounded phase summons")
    }
    w.close()
}
{
    const w=start(1)
    w.kill(w.create("lamp"))
    assert.equal(w.prizes,1)
    assert.equal(w.bonus,18)
    const b=start(1,18),m=b.create("boss")
    assert.equal(b.rules.multiplier(m),.5)
    b.kill(b.enemies.find(e=>e.s.tag==="lamp"))
    assert.equal(b.rules.multiplier(m),1)
    assert.equal(b.prizes,0)
}
{
    const w=start(2),m=w.create("charge"),r=w.create("charge")
    w.status(m,"freeze",4)
    w.advance(2.6)
    assert(w.has(m,"weak") && !w.has(m,"haste") && w.has(r,"haste"))
    const b=start(2),horse=b.create("charge")
    b.status(horse,"slow",4)
    b.advance(2.6)
    assert(b.has(horse,"weak") && !b.has(horse,"haste"))
}
{
    const w=start(3,5)
    w.advance(5)
    assert(w.effects.includes("boss") && w.rules.hint.includes("冰缝"))
    const b=start(3,18),m=b.create("boss")
    const front=b.point(m.s.path,1), back=v2(2*m.node.x-front.x,2*m.node.y-front.y)
    assert.equal(b.rules.multiplier(m,front),.55)
    assert.equal(b.rules.multiplier(m,back),1.9)
    m._realValue.resetUseAttr(ATTRTYPE.hp,m.s.hp*.6)
    b.advance(.1)
    assert.equal(b.rules.phaseOf(m),1,"fast bursts must still telegraph the opening stance")
    b.advance(1.2)
    assert.equal(b.rules.multiplier(m,front),.35)
    assert(b.has(m,"brace")&&!b.has(m,"freeze"),"the gate does not trigger hero control bonuses")
    assert.equal(b.field.move(m,20,.1),null)
    b.status(m,"freeze",.6)
    assert.equal(b.rules.multiplier(m,front),1.9)
    b.advance(.7)
    assert.equal(b.rules.multiplier(m,front),.35,"the gate remains raised after a shorter player freeze")
    m._realValue.resetUseAttr(ATTRTYPE.hp,m.s.hp*.2)
    b.advance(1.3)
    assert.equal(b.rules.multiplier(m,front),1)
    assert(b.has(m,"weak"))
}
{
    const w=start(4,18)
    w.create("boss")
    assert.equal(w.muted,8)
    w.kill(w.enemies.find(m=>m.s.tag==="letter"))
    assert.equal(w.muted,0)
}
{
    const w=start(5),first=w.create("double"),second=w.create("double")
    w.kill(first)
    w.advance(3.1)
    const twins=w.enemies.filter(m=>m.s.tag==="twin")
    assert.equal(twins.length,1)
    assert.notEqual(twins[0].s.path,second.s.path)
    w.kill(twins[0])
    assert(w.has(second,"weak"))
}
{
    const w=start(6),m=w.create("normal")
    assert(w.has(m,"slow"))
    w.advance(4.1)
    assert(w.has(m,"haste"))
    const a=start(6,2),b=start(6,3),c=start(6,4)
    assert.equal(a.field.factor(a.create("normal")),.5)
    const prey=b.create("normal")
    assert.equal(b.rules.multiplier(prey,b.heroes[0].node),1)
    b.heroes[0].node.setPosition(prey.node)
    assert.equal(b.rules.multiplier(prey,b.heroes[0].node),1.7)
    b.heroes[0].node.setPosition(v2(0,800))
    b.status(prey,"freeze",1)
    assert.equal(b.rules.multiplier(prey,b.heroes[0].node),1.7)
    b.advance(1.1)
    assert.equal(b.rules.multiplier(prey,b.heroes[0].node),1)
    c.kill(c.create("normal"))
    assert.equal(c.bonus,3)
}
{
    const w=start(7),m=w.create("normal")
    w.advance(.2)
    assert(w.has(m,"blind"))
    w.kill(w.create("night"))
    w.advance(.4)
    assert(!w.has(m,"blind"))
    assert.equal(w.rules.multiplier(m),1.5)
}
for(const frozen of [true,false]){
    const w=start(8),m=w.create("normal")
    w.advance(5)
    if(frozen)w.status(m,"freeze",4)
    w.advance(2.6)
    assert.equal(w.origin(m)===m.s.path,frozen)
    assert.equal(w.has(m,"weak"),frozen)
}
for(const method of ["hero","freeze","none"]){
    const guard=method!=="none"
    const w=start(9),m=w.create("normal"),p=w.point(960001,1)
    m.node.setPosition(p)
    w.advance(.1)
    assert(w.notes.some(s=>s.includes("1.6 秒")))
    if(method==="hero")w.heroes[0].node.setPosition(p)
    else if(guard)w.status(m,method,2)
    w.advance(1.7)
    assert.equal(w.lost,0)
    const chase=w.enemies.filter(e=>e.s.tag==="pursuit")
    assert.equal(chase.length,guard?0:2)
    assert(chase.every(e=>w.origin(e)!==m.s.path))
    w.advance(8)
    w.advance(1.7)
    assert.equal(w.enemies.length,1+chase.length,"pursuit cannot summon more pursuit")
    assert.equal(w.bonus,guard?6:0)
}
{
    const w=start(9,18),boss=w.create("boss")
    w.advance(8.1)
    const guards=w.enemies.filter(m=>["retainer","drummer"].includes(m.s.tag))
    assert.equal(guards.length,w.heroes.length)
    assert(guards.every(m=>!m.node.costume))
    w.kill(guards[0])
    assert(w.has(boss,"weak"))
}
{
    const w=start(1)
    w.advance(4)
    assert.match(w.rules.hint,/六只?狼.*集火/)
    w.create("lamp")
    assert(w.rules.hint.includes("白签信匣"))
    const a=start(1,3)
    assert(a.has(a.create("armor"),"armor"))
    assert(a.has(a.create("charge"),"slow"))
    const late=start(1,13)
    const fast=late.queue.find(s=>s.id===50002),slow=late.queue[0]
    const arrival=s=>{
        const m=late.spawn(s)
        const path=JSON.parse(roads[s.path].data)
        let length=0
        for(let i=1;i<path.length;i++){
            const a=late.point(s.path,i-1),b=late.point(s.path,i)
            length+=Math.hypot(a.x-b.x,a.y-b.y)
        }
        return s.at+length/m._realValue.getUseAttr(ATTRTYPE.speed)
    }
    assert.notEqual(fast.path,slow.path)
    assert(fast.at-slow.at>=4 && Math.abs(arrival(fast)-arrival(slow))<1)
    const b=start(1,18)
    b.create("boss")
    b.advance(8)
    assert.deepEqual(b.enemies.filter(m=>m.s.id===50002).map(m=>m.s.path),[80003,80004])
    assert(b.rules.preview(18).includes("断锚"))
}
{
    const w=start(2,18),m=w.create("boss")
    w.advance(8)
    w.status(m,"freeze",3)
    w.advance(2.6)
    assert(w.has(m,"weak") && !w.has(m,"haste"))
}
{
    const w=start(5,18),m=w.create("boss")
    w.kill(w.enemies.find(e=>e.s.tag==="twin"))
    assert(w.has(m,"weak"))
}
{
    const w=start(6,18),m=w.create("boss")
    assert(w.has(m,"armor"))
    w.advance(8)
    assert.equal(w.rules.multiplier(m,w.heroes[0].node),1)
    w.heroes[0].node.setPosition(m.node)
    assert.equal(w.rules.multiplier(m,w.heroes[0].node),1.7)
    w.advance(8)
    assert.equal(w.bonus,26)
}
{
    const w=start(7,18),m=w.create("boss")
    w.kill(w.create("night"))
    assert.equal(w.rules.multiplier(m),1.5)
    w.advance(8)
    assert.equal(w.rules.multiplier(m),1)
    w.kill(w.enemies.find(e=>!e.isDead && e.s.tag==="night"))
    assert.equal(w.rules.multiplier(m),1.5)
}
{
    const w=start(8,3),a=w.create("normal"),rush=w.queue.find(s=>s.id===90032)
    w.advance(rush.at)
    const b=w.spawn(rush)
    w.advance(5-rush.at)
    w.advance(2.6)
    assert.equal(w.origin(a),b.s.path)
    assert.equal(w.origin(b),a.s.path)
}
for(const stop of [false,true]){
    const w=start(9,18),m=w.create("boss")
    w.advance(8)
    assert(w.rules.hint.includes("先斩鼓手"))
    if(stop)w.kill(w.enemies.find(e=>e.s.tag==="drummer"))
    w.advance(3.2)
    assert.equal(w.has(m,"haste"),!stop)
}
assert(!pacts.some(p=>p.id==="book"||p.id==="ghost"))
assert.equal(new Set(trials.map(x=>x.chapter)).size,9)
assert.equal(trials.find(x=>x.id===10007).name,"听刃行")
{
    const old={team:[10001,10010,10006,10007],pens:["wall","prison"],pact:"mirror"}
    let raw=JSON.stringify(old)
    cc.sys={localStorage:{getItem:()=>raw,setItem:(key,value)=>{assert.equal(key,"modu.lamp.team");raw=value}}}
    const current={team:old.team,pact:"resolve"}
    assert.deepEqual(loadout(),current)
    assert.deepEqual(JSON.parse(raw),current)
    for(const pact of ["book","ghost"]){
        raw=JSON.stringify({...old,pact})
        assert.deepEqual(loadout(),{team:old.team,pact:"none"})
        assert.deepEqual(JSON.parse(raw),{team:old.team,pact:"none"})
    }
    raw=JSON.stringify({...old,team:[10001,10001,10006,10007]})
    assert.equal(loadout(),null)
    assert.equal(JSON.parse(raw).pact,"mirror")
    delete cc.sys
}
const original=require('../assets/resources/json/static_special_map_data.json')
let current={chapter:1,team:[10001,10010],pact:'solo'}
for(let i=1;i<=9;i++){
    assert.equal(current.chapter,i)
    current=onward(current)
}
for(const t of trials){
    assert.equal(current.trial,t.id)
    assert.equal(current.chapter,t.chapter)
    assert.equal(t.name,original[t.id].name)
    assert.equal(current.pact,'solo')
    assert.deepEqual(current.team,[10001,10010])
    current=onward(current)
    for(let n=1;n<=WAVES;n++){
        const w=start(t.chapter,n,'none',t.id),q=w.queue
        assert(q.every((e,i)=>w.paths.includes(e.path)&&foes[e.id]&&e.hp>0&&(!i||q[i-1].at<=e.at)))
        assert.equal(q.filter(e=>e.tag==='boss').length,Number(n===18))
        assert(!/undefined/.test(w.rules.preview(n)))
        const count=tag=>q.filter(e=>e.tag===tag).length
        if(t.id===10003)assert(count('double')>=2)
        if(t.id===10004)assert(count('letter')>=1)
        if(t.id===10005)assert(count('charge')>=3)
        if(t.id===10009)assert(count('ward')>=2)
        if(t.id===10010)assert(count('shears')>=1)
        if(t.id===10002){w.kill(w.create('night'));assert.equal(w.lost,-1)}
        if(t.id===10007&&count('captain')){
            const captain=w.create('captain')
            w.kill(captain)
            w.rules.killed(captain)
            assert.equal(w.lost,-1,"one recovered light per defeated captain")
        }
        w.close()
    }
}
assert.equal(current.trial,trials[0].id)
// Blue paper armour must be breakable without editing the map.
for(const method of ['crossfire','freeze']){
    const w=start(2,5)
    w.plan.rivers=true
    w.queue=w.rules.wave(5)
    let together=false
    w.flanked=()=>together
    const enemy=w.create('coat')
    w.advance(.12)
    assert(w.rules.multiplier(enemy)<1)
    if(method==='crossfire')together=true
    if(method==='freeze')w.status(enemy,'freeze',1)
    w.advance(.12)
    assert.equal(w.rules.multiplier(enemy),1)
    assert(!w.has(enemy,'armor')&&w.has(enemy,'weak'))
    w.advance(.2)
    assert.equal(w.notes.filter(n=>n==='纸甲散').length,1)
    w.close()
}
console.log("Brush chapters passed: 648 scheduled waves, 6 stages, fixed HP, boss alerts, previews and counters")
