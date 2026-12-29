// Against the loopback Go server. Expected benefits are read from Go's
// cumulative proc counters, independently of the client's effects filter.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict')
const dep=require('../../medium-roster/deps.cjs'), ts=dep('typescript')
const {formations}=require('../../six-fields/pair.js')
const root=path.resolve(__dirname,'../../..')
const serverRoot=process.env.SERVER_ROOT||path.resolve(root,'../due-server')
const origin=process.argv[2], out=process.argv[3]
const api={}, win={}
for (const name of ['MediumRosterTrial','SixFieldsTrial']) {
    const src=fs.readFileSync(path.join(root,'assets/scripts/app/module/pve/'+name+'.ts'),'utf8')
    new Function('exports',ts.transpileModule(src,{compilerOptions:{
        module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020
    }}).outputText)(api)
}
new Function('window',fs.readFileSync(path.join(__dirname,'index.js'),'utf8'))(win)
const {sample}=win.Modu11.field
const stats={matches:0,mirrors:0,empty:0,actions:0,hits:0,zero:0,multi:0,openings:0,double:0,
    procs:0,linger:0,absorbedOnly:0,excluded:{},levels:[0,0,0,0,0]}
function verify(raw,cfg,data) {
    const battle=api.sixBattle(cfg,raw)
    assert.equal(battle.winner,raw.winner)
    const party=Object.fromEntries(battle.units.map(u=>[u.id,{...u,x:u.cell%3*150,y:Math.floor(u.cell/3)*100}]))
    const view=ms=>({battle,cfg,data,party,ms,f:api.rosterFrame(battle,ms),intensity:2})
    let seq=0, procs=[0,0],clock=0
    const {threshold,openMs}=cfg.channel[0]
    const lastProc=[-Infinity,-Infinity]
    for (const action of raw.actions) {
        const attack=battle.events[seq++]
        assert.equal(attack.action,action.action)
        assert.equal(attack.at,clock)
        stats.actions++
        stats.hits+=attack.hits.length
        stats.zero+=attack.hits.filter(h=>h.damage===0).length
        if (action.events.length>1) stats.multi++
        clock=attack.end
        const end=view(clock), before=view(clock-1)
        const opens=action.opened||[]
        if (opens.length===2) stats.double++
        for (const fx of attack.effects) {
            if (!fx.field || fx.kind==='status') stats.excluded[fx.reason]=(stats.excluded[fx.reason]||0)+1
            else if (!fx.amount && fx.absorbed) stats.absorbedOnly++
        }
        for (const side of [0,1]) {
            const id=battle.mediums[side], s=sample(end,side)
            const added=action.procs[side]-procs[side]
            assert.equal(end.f.charge[side],action.value[side])
            const within=at=>at-lastProc[side]<data.cue.pulseMs
            assert.equal(!!sample(before,side)?.pulse,within(clock-1),'early or lost pulse')
            if (added) {
                stats.procs+=added
                lastProc[side]=clock
                assert.equal(s.pulse,1)
                assert(s.active && s.size===1)
                if (!end.f.state[id].hp) stats.linger+=added
            }
            assert.equal(!!s?.pulse,within(clock),'field proc counter disagreement')
            if (!id || (!end.f.state[id].hp && !end.f.open[side])) {
                assert.equal(s,null)
                continue
            }
            assert.equal(s.owner.id,id)
            if (!s.active) {
                const level=[25,50,75,90].filter(n=>action.value[side]*100>=threshold*n).length
                assert.equal(s.level,level)
                stats.levels[level]++
                assert.equal(s.size,0)
            } else {
                const alive=battle.units.filter(u=>Math.sign(u.id)===Math.sign(id) && end.f.state[u.id].hp)
                assert.deepEqual(s.feet.map(f=>f.p.id).sort(),alive.map(u=>u.id).sort())
            }
        }
        procs=action.procs
        for (const [i,id] of opens.entries()) {
            const opening=battle.events[seq++], side=Number(id<0)
            assert.deepEqual([opening.kind,opening.hero,opening.at,opening.end],['awaken',id,clock,clock+openMs])
            const start=view(clock), cut=view(clock+openMs*.5)
            assert(sample(start,side).opening)
            assert.equal(sample(start,side).size,0)
            if (opens.length===2) {
                const other=sample(start,1-side)
                assert.equal(other.size,i,'second insertion must not flash a complete field')
                assert.notEqual(other.color,sample(start,side).color)
                assert.notEqual(other.team,sample(start,side).team)
            }
            assert.equal(api.rosterPose(id,undefined,cut.f,cut.ms,{}).clip,'awaken')
            assert.equal(sample(cut,side).flash,1)
            const spread=sample(view(clock+openMs*.7),side)
            assert(spread.size>0 && spread.size<1 && spread.feet.some(f=>f.shine))
            clock=opening.end
            assert.equal(sample(view(clock),side).size,1)
            stats.openings++
        }
    }
    assert.equal(seq,battle.events.length)
    assert(view(clock).f.done)
}
async function main() {
    const {data}=await require('./pack.cjs')({root,serverRoot,dir:__dirname})
    const cfg=await (await fetch(origin+'/api/config')).json()
    const version=cfg.channel[0].version, ids=[0,...cfg.medium.map(h=>h.id)]
    assert.equal(version,'MR8')
    for (const slot of cfg.default.team.keys()) for (const left of ids) for (const right of ids)
        for (const move of [0,1,2]) for (const priority of [0,1]) {
            const teams=formations(cfg,[left,right],slot,move)
            const res=await fetch(origin+'/api/fight',{method:'POST',headers:{'Content-Type':'application/json'},
                body:JSON.stringify({teams,version,priority})})
            assert(res.ok)
            try { verify(await res.json(),cfg,data) }
            catch (err) {console.error({left,right,slot,move,priority}); throw err}
            if (left===right) left ? stats.mirrors++ : stats.empty++
            stats.matches++
        }
    assert(stats.levels.every(Number) && stats.double && stats.linger && stats.empty && stats.mirrors)
    console.log(version,stats)
    if (out) {
        fs.mkdirSync(out,{recursive:true})
        fs.writeFileSync(path.join(out,'matrix.json'),JSON.stringify({version,...stats},null,2)+'\n')
    }
}
main().catch(e=>{console.error(e);process.exitCode=1})
