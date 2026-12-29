// Deterministic queue/load stress, not a bot playing Cocos. Read the same
// TypeScript schedules and static tables as the client on *every* invocation.
// node scripts/brush-stress.cjs [output.json] [seed] [draws per entry]
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript')
const assert=require('node:assert/strict'),crypto=require('node:crypto')
const root=path.resolve(__dirname,'..'),cache={ModuTables:require("./load-modu.cjs"),LocalDataManager:{progressPrefix:""}},fingerprint=crypto.createHash('sha256')
const config=cache.ModuTables.tables
fingerprint.update(JSON.stringify(config))
fingerprint.update(fs.readFileSync(path.join(root,'assets/scripts/app/module/pve/ModuTables.ts')))
function load(name){
    if(cache[name])return cache[name]
    const source=fs.readFileSync(path.join(root,'assets/scripts/app/module/pve',name+'.ts'),'utf8')
    fingerprint.update(source)
    const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2018,module:ts.ModuleKind.CommonJS}}).outputText
    const module=cache[name]={}
    new Function('require','exports',js)(id=>load(path.basename(id)),module)
    return module
}
function table(name){
    const src=fs.readFileSync(path.join(root,'assets/resources/json/static_'+name+'.json'),'utf8')
    fingerprint.update(src)
    return JSON.parse(src)
}
const types=load('BrushTypes'),balance=load('BrushBalance'),growth=load('BrushGrowth')
const {CLASSIC_DPS}=load('ClassicBalance')
const {classicCases}=require('../test/classic-balance.cjs')
const waves={...table('wave_data'),...table('special_wave_data')}
const stages={...table('pve_stage'),...table('special_pve_stage'),...table('special_pve_stage_2')}
const roster=table('hero')
for(const id in config.roster)if(config.roster[id].ultimate){
    Object.assign(roster[id],config.native.heroDefaults,config.native.hero[id])
}
for(const id of ['map_data','special_map_data','monster'])table(id)
const seed=Number(process.argv[3]||1247),runs=Number(process.argv[4]||600)
assert(Number.isSafeInteger(seed)&&Number.isSafeInteger(runs)&&runs>0)
function random(id){
    let state=(seed^id)>>>0
    return ()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296)
}
const q=(list,p)=>list.sort((a,b)=>a-b)[Math.ceil(list.length*p)-1]
const round=n=>Number(n.toFixed(4))
function checkUpgrades(){
    const gains=[]
    for(const h of Object.values(roster)){
        const stat=n=>h.attack?growth.rankPower(h.attack,h.atkGrow,n):growth.supportRage(h.rage,n)
        for(let n=2;n<=config.progression.softCap;n++)gains.push(stat(n)/stat(n-1)-1)
        // Endless XP can bank across levels. Validate each released rank.
        for(let n=config.progression.softCap+1;n<=500;n++)if(stat(n)!==stat(n-1))gains.push(stat(n)/stat(n-1)-1)
    }
    gains.push(growth.TRAINED-1)
    assert(gains.every(x=>Number.isFinite(x)&&Math.log1p(x)>=Math.log1p(.12)-1e-9))
    return {checks:gains.length,minimum:round(Math.min(...gains)),specialization:round(growth.TRAINED-1)}
}
function brushCases(){
    const all=[]
    for(const rivers of [true,false])for(const c of [...types.books,...types.trials]){
        const chapter=c.chapter||types.books.indexOf(c)+1,book=types.books[chapter-1]
        const plan={chapter,rivers,trial:c.chapter?c.id:undefined,pact:'none'}
        const paths=JSON.parse(stages[waves[book.waveId].stage_id].route)
        if(book.appendPaths)paths.push(...book.appendPaths)
        const rows=Array.from({length:types.WAVES},(_,i)=>{
            const n=i+1,step=balance.pace(n)
            const groups=balance.formation(plan,paths,n).filter(e=>e.id!==config.balance.cargo&&e.tag!=='letter'&&e.tag!=='skiff')
                .map(e=>({...e,count:1,gap:0,normal:e.tag==='normal',boss:e.tag==='boss'}))
            return {...step,opening:n===1,phase:step.index,groups}
        })
        all.push({mode:rivers?'rivers':'fixed',id:c.id||chapter,name:c.name,chapter,rows,dps:CLASSIC_DPS})
    }
    return all
}
function schedule(c){
    return c.rows.map(r=>{
        const mobs=[]
        for(const g of r.groups){
            if(!c.mode&&!g.normal&&!g.boss)continue
            for(let i=0;i<g.count;i++)mobs.push({at:g.at+i*g.gap,hp:g.hp,normal:g.normal})
        }
        mobs.sort((a,b)=>a.at-b.at)
        assert(mobs.every(m=>m.hp>0&&Number.isFinite(m.hp)&&m.at>=0&&m.at<r.seconds))
        return {mobs,seconds:r.seconds,phase:r.phase,opening:r.opening}
    })
}
// Saturated first-wave throughput uses a reference single-target service lane
// per starting hero. Later phases solve the inverse problem: team DPS required
// to drain the wave by its budget. This avoids inventing the player's build.
// The suffix bound accounts for work arriving late that cannot be done early.
function sample(c,index){
    const slots=c.mode?config.progression.arrivals.filter(n=>n===1).length:config.progression.starters.length
    const rows=schedule(c),rand=random(Math.imul(index+1,2654435761))
    const openings=rows.filter(r=>r.opening&&r.mobs.length)
    assert(openings.length===1,c.id+' needs one opening')
    assert.equal(rows.reduce((s,r)=>s+r.seconds,0),900)
    const opening=openings[0]
    const lambda=opening.mobs.length/opening.seconds
    const medians=[],loads=[],delays=[],peaks=Array.from({length:Math.max(...rows.map(r=>r.phase))},()=>[])
    let overloaded=0,late=0
    for(let run=0;run<runs;run++){
        // Shared random numbers across candidate balance patches. No change to
        // HP, arrival order, or the user's saves. Vary sustained DPS by ±12%
        // per party and hit efficiency by ±10% per target.
        const strength=.88+.24*rand()
        const free=new Float64Array(slots),stress=peaks.map(()=>0),kills=[]
        let busy=0,worstWait=0
        for(const row of rows){
            let suffix=0,required=0
            for(let i=row.mobs.length-1;i>=0;i--){
                const m=row.mobs[i]
                const work=m.hp/(strength*(.9+.2*rand()))
                suffix+=work
                required=Math.max(required,suffix/(row.seconds-m.at))
                m.service=work/c.dps
            }
            const phase=row.phase-1
            stress[phase]=Math.max(stress[phase],required)
            if(row!==opening)continue
            for(const m of row.mobs){
                let slot=0
                for(let j=1;j<slots;j++)if(free[j]<free[slot])slot=j
                const start=Math.max(m.at,free[slot])
                // Baseline deliberately excludes optional burst skills, player
                // input, critical combos and finishers. Real TTK is logged by
                // BrushTelemetry in a separate browser run.
                const service=m.service
                free[slot]=start+service
                worstWait=Math.max(worstWait,start-m.at)
                busy+=service
                if(m.normal)kills.push(service)
            }
        }
        const mu=slots*opening.mobs.length/busy
        const {rho}=balance.load(opening.mobs.length,opening.seconds,mu)
        if(rho>=1)overloaded++
        if(Math.max(...free)>opening.seconds)late++
        loads.push(rho);medians.push(q(kills,.5));delays.push(worstWait)
        stress.forEach((n,i)=>peaks[i].push(n))
    }
    const median=round(q(medians,.5)),p95=round(q(loads,.95))
    const flags=[]
    if(p95>=1)flags.push('saturation')
    if(median<balance.OPENING_TTK[0]||median>balance.OPENING_TTK[1])flags.push('ttk')
    return {mode:c.mode||'classic',id:c.id,name:c.name,chapter:c.chapter,endless:!!c.endless,
        lambda:round(lambda),ttkP50:median,rhoP50:round(q(loads,.5)),rhoP95:p95,
        overloaded,late,maxWaitP95:round(q(delays,.95)),phaseDpsP95:peaks.map(a=>round(q(a,.95))),flags}
}
const all=[...brushCases(),...classicCases()]
const report={seed,runs,episodes:runs*all.length,sha256:fingerprint.digest('hex'),upgrades:checkUpgrades(),cases:all.map(sample)}
const flagged=report.cases.filter(r=>r.flags.length)
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(report,null,2)+'\n')
console.log(report.episodes,'queue simulations;',all.length,'entries;',runs,'per entry; seed',seed)
console.log('minimum gain',report.upgrades.minimum,'maximum opening P95 load',Math.max(...report.cases.map(r=>r.rhoP95)))
console.log('flags',flagged.length,flagged.map(r=>r.mode+'/'+r.id+' '+r.flags+' '+r.ttkP50+'/'+r.rhoP95).join(', '))
if(flagged.length)process.exitCode=1
