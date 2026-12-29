// Check every preset against HTTP Go reports. No synthetic battles or HP.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {formations}=require('../../six-fields/pair.js')
const ts=require('../../medium-roster/deps.cjs')('typescript')
const api={},win={}
for(const name of ['MediumRosterTrial','SixFieldsTrial']){
    const src=fs.readFileSync(__dirname+'/../../../assets/scripts/app/module/pve/'+name+'.ts','utf8')
    new Function('exports',ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(api)
}
new Function('window',fs.readFileSync(__dirname+'/index.js','utf8'))(win)
async function audit(origin){
    const cfg=await(await fetch(origin+'/api/config')).json()
    const version=cfg.channel[0].version,ids=[0,...cfg.medium.map(m=>m.id)]
    assert.equal(version,'MR8')
    const stats={matches:0,actions:0,contacts:0,batches:0,silent:0,water:0,sky:0,truncated:0,
        shieldOnly:0,breaks:0,awaken:0,ward:0,echo:0,deadOwner:0,kill:0,block:0}
    for(const slot of cfg.default.team.keys())for(const left of ids)for(const right of ids)
        for(const priority of [0,1])for(const move of [0,1,2]){
            const teams=formations(cfg,[left,right],slot,move)
            const raw=await(await fetch(origin+'/api/fight',{method:'POST',headers:{'Content-Type':'application/json'},
                body:JSON.stringify({teams,version,priority})})).json()
            const b=api.sixBattle(cfg,raw)
            const before=JSON.stringify(b)
            const {batches,cues}=win.Modu11.cast.score(b)
            assert.equal(JSON.stringify(b),before)
            const expected=new Set(),confirmed=new Set()
            const accents=['crack','kill','ward','echo','awaken','clang']
            const expect=(key,at,target)=>{
                expected.add(key+'@'+at)
                confirmed.add(key+'@'+at+'#'+target)
            }
            let n=0,clock=0
            for(const a of raw.actions){
                const e=b.events[n++],groups=batches.get(e),base=clock-a.at
                const hits=a.events.flatMap(r=>r.hits).sort((x,y)=>x.at-y.at)
                assert.deepEqual(groups.flatMap(g=>g.hits),hits.map(h=>({...h,at:h.at+base})))
                assert.deepEqual(groups.map(g=>g.at),Array.from(new Set(hits.map(h=>h.at+base))))
                const sample=a.kind==='ultimate'&&[10034,10038].includes(Math.abs(a.actor))
                const total=cfg.medium.find(h=>h.id===Math.abs(a.actor))?.beats
                if(sample){
                    stats[Math.abs(a.actor)===10034?'water':'sky']++
                    if(a.events.some(r=>r.hits.length<total))stats.truncated++
                }
                const atStart=api.rosterFrame(b,clock)
                const used={}
                function inspect(h,amount,at){
                    if(h.absorbed){
                        used[h.target]=(used[h.target]||0)+h.absorbed
                        if(used[h.target]===atStart.state[h.target].shield)expect('crack',at,h.target)
                        if(!amount)stats.shieldOnly++
                    }
                    if(amount>0&&h.hp===0)expect('kill',at,h.target)
                }
                for(const r of a.events){
                    if(r.block)expect('clang',base+r.hits[0].at,r.target)
                    for(const h of r.hits)inspect(h,h.damage,h.at+base)
                }
                for(const g of groups){
                    const sounds=cues.filter(q=>q.at===g.at&&!accents.includes(q.key))
                    const live=g.hits.some(h=>h.damage||h.absorbed)
                    assert.equal(sounds.length,Number(live),'one attack per batch')
                    if(!live)stats.silent++
                    else{
                        assert(g.hits.some(h=>h.target===sounds[0].target&&(h.damage||h.absorbed)))
                        if(sample)assert((Math.abs(a.actor)===10034?['foam','crash']:['spark','thunder']).includes(sounds[0].key))
                    }
                }
                clock=base+a.end
                for(const c of a.changes||[]){
                    if(['thunder','shield'].includes(c.reason)){
                        expect(c.reason==='shield'?'ward':'echo',clock,c.target)
                        if(!atStart.state[c.source].hp)stats.deadOwner++
                    }
                    if(c.amount<0&&['thunder','feather','lamp','bell'].includes(c.reason)||c.absorbed)
                        inspect({...c,hp:a.after.find(u=>u.id===c.target).hp},-c.amount,clock)
                }
                for(const id of a.opened||[]){
                    expect('awaken',clock,id)
                    n++
                    clock+=cfg.channel[0].openMs
                }
                stats.contacts+=hits.length
                stats.batches+=groups.length
            }
            const seen=new Set()
            for(const q of cues){
                assert(!seen.has(q.key+'@'+q.at))
                seen.add(q.key+'@'+q.at)
                if(!accents.includes(q.key))continue
                assert(confirmed.has(q.key+'@'+q.at+'#'+q.target))
                assert(expected.delete(q.key+'@'+q.at))
                stats[({crack:'breaks',clang:'block'})[q.key]||q.key]++
            }
            assert.equal(expected.size,0)
            stats.actions+=raw.actions.length
            stats.matches++
        }
    assert.equal(stats.matches,1470)
    assert(stats.water&&stats.sky&&stats.deadOwner&&stats.shieldOnly&&stats.breaks&&stats.truncated)
    return stats
}
audit(process.argv[2]).then(x=>console.log(JSON.stringify(x,null,2))).catch(e=>{console.error(e);process.exitCode=1})
