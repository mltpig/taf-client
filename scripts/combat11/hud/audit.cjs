// A live Go report is the oracle. Inspect only the HUD projection, with the
// TS adapter + sampler used unchanged in both browser entry points.
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path')
const ts=require('../../medium-roster/deps.cjs')('typescript')
const {formations}=require('../../six-fields/pair.js')
const root=path.resolve(__dirname,'../../..'), serverRoot=process.env.SERVER_ROOT||path.resolve(root,'../due-server')
const origin=process.argv[2], api={}, host={}
for(const name of ['MediumRosterTrial','SixFieldsTrial']){
    const file=root+'/assets/scripts/app/module/pve/'+name+'.ts'
    const src=fs.readFileSync(file,'utf8')
    new Function('exports',ts.transpileModule(src,{compilerOptions:{
        module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020
    }}).outputText)(api)
}
new Function('window',fs.readFileSync(__dirname+'/index.js','utf8'))(host)
const {describe}=host.Modu11.hud
const counts={short:0,earlyEmpty:0}, samples={}, regression=[]
function count(key,setup,ms){
    counts[key]=(counts[key]||0)+1
    samples[key]??={...setup,ms}
}
// The sampler alone sees the complete report. A HUD projection may not
// inspect even future array length, actor identity or action number.
function restricted(item,allowed){
    return new Proxy(item,{get(obj,key){
        if(!allowed.includes(key))throw Error('unpublished field: '+String(key))
        return obj[key]
    }})
}
function isolate(v,original){
    const {f,battle}=v
    if(f.done)return
    const current=restricted(f.e,['hero','action','round','kind','name',
        ...(Object.keys(f.contacts).length?['guard','target','crit','defenses']:[])])
    const prefix=battle.events.slice(0,f.index)
    prefix.push(current)
    const onlyHistory=new Proxy(prefix,{get(list,key){
        if(typeof key!=='string'||!/^\d+$/.test(key)||+key>f.index)
            throw Error('HUD accessed hidden event '+String(key)+' after '+f.index)
        return list[key]
    }})
    const replay=events=>describe({...v,f:{...f,e:current},
        battle:restricted({...battle,events},['units','mediums','events'])})
    assert.deepEqual(replay(onlyHistory),original)
    // Counterfactual inputs for the projection only. Do not replay or resolve
    // them: the sampled public frame and every prior event stay identical.
    assert.deepEqual(replay(prefix),original)
    assert.deepEqual(replay(prefix.concat(battle.events.slice(f.index+1).reverse())),original)
}

// Independent oracle from Go's initial units and previous published states.
// Each speed band gets a rank before we remove dead or already active units.
function queueAtOpen(cfg,raw,units,round,priority){
    const live=raw.units.filter(u=>units.some(p=>p.id===u.id&&p.hp>0))
    const bands=[...new Set(live.map(u=>u.speed))].sort((x,y)=>y-x)
    const result=[]
    let lead=priority^(1-(round%2))
    for(const speed of bands){
        const group=live.filter(u=>u.speed===speed)
        group.sort((a,b)=>(Number(a.id<0)^lead)-(Number(b.id<0)^lead)||
            cfg.numbers[a.cell]-cfg.numbers[b.cell])
        result.push(...group.map(u=>u.id))
        if(group[0].id*group.at(-1).id<0)lead^=1
    }
    return result
}
function inspect(cfg,raw,setup,data){
    const battle=api.sixBattle(cfg,raw)
    const party=Object.fromEntries(battle.units.map(u=>[u.id,u]))
    const c={canvas:{clientWidth:1280}}
    const input=ms=>({f:api.rosterFrame(battle,ms),ms,c,W:1280,cfg,battle,party,data,priority:setup.priority})
    const read=ms=>describe(input(ms))
    count('matches',setup,0)
    let previous=[0,0],queue=[],published=raw.units,round=0
    for(const [i,e] of battle.events.entries()){
        const server=raw.actions[e.action-1], v=input(e.at), start=describe(v)
        if(round!==e.round){
            round=e.round
            queue=queueAtOpen(cfg,raw,published,round,setup.priority)
        }
        queue=queue.filter(id=>published.some(u=>u.id===id&&u.hp>0))
        if(e.kind!=='awaken'){
            assert.equal(queue.shift(),server.actor,'public order disagrees with Go')
            published=server.after
        }
        isolate(v,start)
        count('restricted',setup,e.at)
        const expected=queue.slice(0,start.layout.next)
        if(start.order.length<expected.length)counts.short++
        if(!start.order.length&&expected.length)counts.earlyEmpty++
        assert.equal(start.pendingCount,queue.length)
        assert.deepEqual(start.order,expected)
        assert.deepEqual(start.tied,[])
        if(setup.left===10034&&setup.right===10038&&!setup.move&&!setup.slot&&!setup.priority&&e.action===26){
            for(const ms of [21250,21952,21953]){
                const frame=input(ms), display=describe(frame)
                isolate(frame,display)
                assert.equal(frame.f.e.action,26)
                assert.equal(display.pendingCount,ms<21953?4:3)
                assert.deepEqual(display.order,ms<21953?[-10002,-10006,10006]:[-10006,10006,10034])
                regression.push({ms,hp:frame.f.state[-10002].hp,pendingCount:display.pendingCount,order:display.order})
            }
        }
        assert.equal(start.actor,e.hero)
        assert(!start.hits.length&&!start.skill.includes('终局'))
        assert.deepEqual(start.teams.map(t=>t.value),previous)
        if(start.order.length)count('withNext',setup,e.at)
        for(const [j,t] of start.teams.entries()){
            assert.equal(t.id,battle.mediums[j])
            if(!t.id)assert.equal(t.tag,'无阵')
        }
        if(e.kind==='awaken'){
            assert.equal(start.teams[Number(e.hero<0)].tag,'觉醒中')
            count('open',setup,e.at)
            continue
        }
        count('actions',setup,e.at)
        const before=api.rosterFrame(battle,e.at).state
        const sums={}
        for(const hit of e.hits){
            const id=hit.target, from=server.events.find(a=>a.target===id)
            const state=sums[id]??={count:0,damage:0,absorbed:0}
            state.count++
            state.damage+=hit.damage
            state.absorbed+=hit.absorbed||0
            const atHit=input(hit.at), view=describe(atHit), item=view.hits.find(h=>h.target===id)
            const pending=queue.filter(id=>atHit.f.state[id].hp>0)
            assert.deepEqual(view.order,pending.slice(0,view.layout.next))
            assert.equal(view.pendingCount,pending.length)
            if(!hit.hp&&queue.includes(hit.target))count('pendingFell',setup,hit.at)
            assert.equal(item.count,state.count)
            assert.equal(item.damage,state.damage)
            assert.equal(item.absorbed,state.absorbed)
            assert.equal(item.guard,!!from.guard)
            assert.equal(item.critical,!!from.crit)
            assert.equal(item.defense,from.block?'格挡':from.immune?'免疫':from.dodge?'闪避':undefined)
            const broken=state.absorbed>0&&state.absorbed===before[id].shield
            assert.equal(item.broken,broken)
            if(hit.absorbed&&broken)count('shattered',setup,hit.at)
            if(!hit.damage)count('zero',setup,hit.at)
            if(item.defense)count(item.defense,setup,hit.at)
            if(state.count===1){
                assert(!read(hit.at-1).hits.some(h=>h.target===id))
                if(item.guard)count('guard',setup,hit.at)
                if(item.critical)count('crit',setup,hit.at)
            }
            if(view.hits.length===5&&view.hits.every(h=>h.count===1))
                if(id===e.hits[0].target)count('five',setup,hit.at)
            count('hits',setup,hit.at)
        }
        const end=read(e.end)
        previous=server.value
        assert.deepEqual(end.teams.map(t=>t.value),previous)
        if(server.opened?.length===2)count('both',setup,e.end)
        assert.equal(end.effects.length,e.effects.length)
        if(e.effects.length>1)count('multiple',setup,e.end)
        for(const [k,fx] of e.effects.entries()){
            assert(!read(e.end-1).effects.some(x=>x.at===e.end))
            const item=end.effects[k]
            assert.equal(item.source,fx.source)
            assert.equal(item.target,fx.target)
            assert.equal(item.field,fx.field)
            assert(item.detail.includes(fx.name))
            const change=server.changes.find(x=>x.reason===fx.reason&&x.target===fx.target)
            assert.equal(change.source,item.source)
            if(fx.kind!=='status'&&change.amount)assert(item.amount.includes(String(Math.abs(change.amount))))
            if(!before[fx.source].hp&&fx.kind!=='status'&&fx.amount){
                assert.equal(end.teams[fx.side].tag,'退场留阵')
                count('linger',setup,e.end)
            }
            if(fx.absorbed)count('procAbsorbed',setup,e.end)
            count(fx.reason,setup,e.end)
        }
        if(i===battle.events.length-1)assert(end.skill.includes('终局')&&!end.actor&&!end.order.length)
    }
}
async function main(){
    const {data,assets}=await require('./pack.cjs')({root,serverRoot})
    const cfg=await (await fetch(origin+'/api/config')).json()
    const version=cfg.channel[0].version
    assert.equal(version,'MR8')
    const ids=[0,...cfg.medium.map(m=>m.id)]
    assert.deepEqual(Object.keys(assets).map(Number),ids.slice(1))
    for(const slot of cfg.default.team.keys())for(const left of ids)for(const right of ids)
        for(const move of [0,1,2])for(const priority of [0,1]){
            const setup={left,right,slot,move,priority}
            const teams=formations(cfg,[left,right],slot,move)
            const res=await fetch(origin+'/api/fight',{method:'POST',headers:{'Content-Type':'application/json'},
                body:JSON.stringify({version,teams,priority})})
            assert(res.ok)
            try{inspect(cfg,await res.json(),setup,data)}
            catch(e){throw Error(JSON.stringify(setup),{cause:e})}
        }
    for(const k of ['hits','guard','zero','five','both','linger','shattered','shield','thunder','drain','herb','spring','light','lamp'])
        assert(counts[k],k)
    assert.equal(counts.restricted,counts.actions+counts.open)
    assert.equal(regression.length,3)
    console.log(JSON.stringify({version,counts,regression,samples},null,2))
}
main().catch(e=>{console.error(e);process.exitCode=1})
