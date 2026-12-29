// Run the same deterministic tick tests over all saved responses. Optionally
// compare the embedded server payloads against an unmodified MR8 build.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {gunzipSync}=require('node:zlib')
const ts=require('../../medium-roster/deps.cjs')('typescript')
const directorScore=require('./timing.js'),clock=require('./clock.cjs')
const root=path.resolve(__dirname,'../../..')
function archive(file){
    const text=fs.readFileSync(file,'utf8'),tag='window.sixArchive='
    const i=text.indexOf(tag)
    assert(i>=0,'not a standalone export')
    return JSON.parse(text.slice(i+tag.length,text.indexOf(';\nconst api=',i)))
}
async function audit(file,reference){
    const kit=archive(file),config=kit.config
    const {data}=await require('./pack.cjs')({serverRoot:process.env.SERVER_ROOT||path.resolve(root,'../due-server')})
    const api={}
    for(const name of ['MediumRosterTrial','SixFieldsTrial']){
        const src=fs.readFileSync(path.join(root,'assets/scripts/app/module/pve/'+name+'.ts'),'utf8')
        const js=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}})
        new Function('exports',js.outputText)(api)
    }
    const keys=Object.keys(kit.battles)
    assert.equal(keys.length,1470)
    if(reference){
        const other=archive(reference)
        assert.deepEqual(config,other.config)
        assert.deepEqual(keys,Object.keys(other.battles))
        for(const key of keys)assert(kit.battles[key]===other.battles[key],'changed response '+key)
        console.log('Identical MR8 config and '+keys.length+' compressed responses')
    }
    const total={games:0,actions:0,contacts:0,batches:0,zero:0,stops:0,ticks:0,double:0,afterExit:0,assist:0}
    for(const key of keys){
        const raw=JSON.parse(gunzipSync(Buffer.from(kit.battles[key],'base64')))
        const duel=api.sixBattle(config,raw)
        const units=Object.fromEntries(duel.units.map(u=>[u.id,u]))
        const score=directorScore(duel,units,data)
        let stats
        try{stats=clock({score,duel,config})}catch(e){throw Error(key+' '+e.message,{cause:e})}
        total.games++
        total.actions+=raw.actions.length
        total.contacts+=stats.runs[0].hits
        total.batches+=score.points.filter(p=>p.hits.length).length
        total.zero+=stats.zero
        total.stops+=stats.stops
        total.ticks+=stats.runs.reduce((n,r)=>n+r.ticks,0)
        total.double+=raw.actions.filter(a=>a.opened?.length===2).length
        for(const e of duel.events){
            if(e.effects.length){
                const state=api.rosterFrame(duel,e.at).state
                total.afterExit+=e.effects.filter(fx=>fx.field&&fx.kind!=='status'&&fx.amount&&!state[fx.source].hp).length
            }
        }
        if(!duel.events.at(-1).hits.some(h=>!h.hp))total.assist++
    }
    console.log('Director 1/2/4x at 30/60 fps',total)
    return total
}
module.exports=audit
if(require.main===module)audit(...process.argv.slice(2)).catch(e=>{console.error(e);process.exitCode=1})
