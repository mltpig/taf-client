// Exercise the same two TS modules as the viewer without loading any artwork.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const {formations,partner}=require('../scripts/six-fields/pair.js')
const ts = require('typescript')
const api = {}
for (const name of ['MediumRosterTrial', 'SixFieldsTrial']) {
    const src = fs.readFileSync(__dirname+'/../assets/scripts/app/module/pve/'+name+'.ts', 'utf8')
    const js = ts.transpileModule(src, {compilerOptions:{module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2020}})
    new Function('exports', js.outputText)(api)
}

function snapshot(frame, units, reset) {
    for (const u of units) {
        const v = frame.state[u.id]
        assert.equal(v.hp, u.hp)
        assert.equal(v.rage, u.rage)
        assert.equal(v.shield, reset ? 0 : u.shield)
    }
}

function check(cfg, raw, pair, stats) {
    const b = api.sixBattle(cfg, raw), sample = ms=>api.rosterFrame(b, ms)
    assert.deepEqual(b.mediums, [pair[0],-pair[1]||0])
    assert.deepEqual([b.winner,b.reason], [raw.winner,raw.reason])
    snapshot(sample(0), raw.units, false)
    let n=0, clock=0, charge=[0,0], active=[false,false]
    for (const a of raw.actions) {
        const e=b.events[n++], before=sample(clock), opened=a.opened||[]
        assert.equal(before.e,e)
        assert.deepEqual([e.action,e.round,e.hero,e.kind,e.target,e.at,e.end],
            [a.action,a.round,a.actor,a.kind,a.target,clock,clock+a.end-a.at])
        assert.deepEqual(before.charge, charge)
        assert.deepEqual(before.open, active)
        const hits=a.events.flatMap(c=>c.hits).sort((h,k)=>h.at-k.at)
        assert.equal(e.hits.length,hits.length)
        for (const [j,h] of hits.entries()) {
            const at=clock+h.at-a.at
            assert.deepEqual(e.hits[j], {...h,at})
            const f=sample(at), v=f.state[h.target]
            assert.equal(v.hp,h.hp)
            assert.equal(v.rage,h.rage)
            assert.equal(f.state[a.actor].rage,a.events[0].rage)
            assert.equal(v.shield,before.state[h.target].shield-f.contacts[h.target].reduce((x,y)=>x+(y.absorbed||0),0))
        }
        stats.hits+=hits.length
        for (const g of e.gains) charge[g.side]+=g.amount
        assert.deepEqual(charge,a.value)
        assert.equal(e.effects.length+e.gains.length,(a.changes||[]).length)
        for (const fx of e.effects) {
            assert(sample(e.end).feedback.includes(fx))
            assert(a.changes.some(c=>c.source===fx.source && c.target===fx.target &&
                c.reason===fx.reason && Math.abs(c.amount)===fx.amount))
            if (!fx.field) continue
            assert(active[fx.side])
            const owner=b.mediums[fx.side]
            assert.equal(fx.source,owner)
            if (!before.state[owner].hp && fx.kind!=='status' && fx.amount) stats.posthumous++
        }
        clock=e.end
        if (opened.length===2) stats.simultaneous++
        for (const id of opened) {
            const side=Number(id<0), awake=b.events[n++]
            assert.equal(pair[side],Math.abs(id))
            assert.equal(active[side],false)
            assert.equal(charge[side],cfg.channel[0].threshold)
            active[side]=true
            assert.equal(sample(clock).e,awake)
            assert.deepEqual([awake.kind,awake.action,awake.hero,awake.hits.length,awake.end],
                ['awaken',a.action,id,0,clock+cfg.channel[0].openMs])
            snapshot(sample(awake.end-1),a.after,false)
            clock=awake.end
            stats.openings++
        }
        const after=sample(clock)
        assert.deepEqual(after.charge,charge)
        assert.deepEqual(after.open,active)
        snapshot(after,after.done?raw.final:a.after,after.e.round!==a.round)
        for (const [side,id] of pair.entries()) {
            if (active[side] && !after.state[side?-id:id].hp && !after.done) stats.lingering++
        }
    }
    assert.equal(n,b.events.length)
    assert(sample(clock).done)
    stats.actions+=raw.actions.length
    stats.matches++
}

async function verify(origin) {
    const cfg=await (await fetch(origin+'/api/config')).json(), version=cfg.channel[0].version
    const ids=[0,...cfg.medium.map(h=>h.id).sort((x,y)=>x-y)]
    assert.deepEqual(ids,[0,10034,10035,10036,10037,10038,10039])
    assert.equal(cfg.default.team.length,5)
    const stats={matches:0,actions:0,hits:0,openings:0,simultaneous:0,lingering:0,posthumous:0}
    const examples=new Map()
    for (const slot of cfg.default.team.keys()) for (const left of ids) for (const right of ids) {
        const pair=[left,right]
        let original
        for(const move of [0,1,2]) for(const priority of [0,1]) {
            const teams=formations(cfg,pair,slot,move)
            const res=await fetch(origin+'/api/fight',{method:'POST',headers:{'Content-Type':'application/json'},
                body:JSON.stringify({version,teams,priority})})
            assert.equal(res.status,200)
            const raw=await res.json()
            assert.deepEqual(raw.units.map(x=>x.cell),teams.flatMap(t=>t.cells))
            try {check(cfg,raw,pair,stats)}
            catch (err) {throw Error(`${version} slot=${slot} pair=${pair} move=${move} priority=${priority}`, {cause:err})}
            if(priority!==0||!left||!right||left===right)continue
            const result=raw.actions.at(-1).procs[0]
            if(!move)original={winner:raw.winner,result}
            if(move!==1||original.winner!==1||raw.winner!==0||!result)continue
            const seat=j=>cfg.numbers[cfg.default.cells[j]]
            const diff=result-original.result
            if(!examples.has(left)||examples.get(left).diff<diff){
                examples.set(left,{left,right,from:seat(slot),to:seat(partner(cfg,slot)),before:original.result,after:result,diff})
            }
        }
    }
    console.log('Same loadout, changed one pair of seats (selected examples, not win rates)')
    console.table([...examples.values()])
    assert(stats.openings && stats.simultaneous && stats.lingering && stats.posthumous)
    console.log('Six fields TS / Go',version,stats)
    return stats
}
module.exports=verify
if (require.main===module) verify(process.argv[2]).catch(err=>{console.error(err);process.exitCode=1})
