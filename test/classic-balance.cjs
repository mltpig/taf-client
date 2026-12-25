// Exercise the same TypeScript scheduler used by PveScene, not copied numbers.
// Returns the first six-phase cycle for finite and endless campaign entries.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),ts=require('typescript')
const game=path.join(__dirname,'..','assets'), modules={ModuTables:require('../scripts/load-modu.cjs')}
function load(name){
    if(modules[name])return modules[name]
    const source=fs.readFileSync(path.join(game,'scripts/app/module/pve',name+'.ts'),'utf8')
    const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2018,module:ts.ModuleKind.CommonJS}}).outputText
    const out=modules[name]={}
    new Function('require','exports',js)(key=>load(path.basename(key)),out)
    return out
}
const data=name=>require(path.join(game,'resources/json/static_'+name+'.json'))
const maps={...data('map_data'),...data('special_map_data')}
const waves={...data('wave_data'),...data('special_wave_data')}
const stages={...data('pve_stage'),...data('special_pve_stage'),...data('special_pve_stage_2')}
const enemies=data('monster')
const {classicScore,classicGroup,CLASSIC_DPS}=load('ClassicBalance')
const {OPENING_TTK,load:loadFactor}=load('BrushBalance')
function sourceRows(id){
    const chain=[],seen=new Set()
    for(let key=waves[id].stage_id;stages[key];key=stages[key].next_id){
        assert(!seen.has(key),'stage cycle '+key)
        seen.add(key)
        chain.push(stages[key])
    }
    return chain
}
function campaign(map,id,clone=100001){
    const entry=waves[id],endless=entry.type===2
    const table=sourceRows(id)
    // Clone mode uses its own levels and awards but borrows monsters and
    // routes from the map chosen at entry.
    let alternate
    if(entry.pveType===4){
        const base=maps[clone]
        alternate=sourceRows(endless?base.waveInfinite:base.waveNormal+entry.difficulty-1)
        assert.equal(alternate.length,table.length)
    }
    const all=classicScore(table.map(r=>r.type),endless,entry.pveType)
    const totals=new Map()
    const rows=all.map(p=>{
        const row=table[p.source],original=(alternate||table)[p.source]
        const groups=JSON.parse(original.monsters).map(([id,n])=>{
            const mob=enemies[id],base=mob.hp+(row.lv-1)*mob.hpGrow
            const g=classicGroup(p,id,n,mob.type,base,row.hp_rate)
            assert(g.at>=0&&g.at+(g.count-1)*g.gap<p.seconds&&g.hp>0&&Number.isFinite(g.hp))
            const key=p.source+'/'+id
            totals.set(key,(totals.get(key)||0)+g.count)
            if(p.part+1===p.parts)assert.equal(totals.get(key),n)
            return g
        })
        return {...p,groups,paths:JSON.parse(original.route),round:row.round}
    }).filter(p=>p.start<900)
    assert.equal(rows.at(-1).start+rows.at(-1).seconds,900)
    assert.deepEqual(Array.from(new Set(rows.map(p=>p.phase))),[1,2,3,4,5,6])
    return {id:Number(id),chapter:map.id,name:map.name,difficulty:entry.difficulty,endless,dps:CLASSIC_DPS,
        lanes:rows.find(p=>p.groups.some(g=>g.normal)).paths.length,rows}
}
function classicCases(){
    const list=[]
    for(const map of Object.values(maps)){
        let wave=map.waveNormal
        for(let i=0;i<map.waveNormalNum;i++){
            list.push(campaign(map,wave))
            wave=waves[wave].nextId
        }
        list.push(campaign(map,map.waveInfinite))
    }
    assert.equal(new Set(list.map(x=>x.id)).size,132)
    return list
}
function dailyCase(id,index){
    const map=Object.values(data("map_data")).find(m=>m.index===index)
    assert(map)
    return campaign(maps[10003],id,map.id)
}
module.exports={classicCases,dailyCase}
if(require.main===module){
    checkResolution()
    const list=classicCases()
    for(const map of Object.values(data('map_data')))
        for(const id of [100301,100302,100303,100399])campaign(maps[10003],id,map.id)
    const summary=list.map(c=>{
        const first=c.rows.find(p=>p.opening)
        const g=first.groups.find(g=>g.normal)
        const ttk=g.hp/c.dps
        // HP/DPS is saturated service time, not elapsed time between discrete
        // hits. Validate the actual TTK target in the browser test.
        assert(ttk>0&&ttk<=OPENING_TTK[1])
        const same=classicGroup(first,g.id,g.count*first.parts,1,99999,100)
        assert.equal(same.hp,g.hp,"opening health must not depend on later growth")
        assert.equal(same.gap,g.gap)
        const demand=loadFactor(g.count,first.seconds,4/ttk)
        assert(demand.rho<1,'opening overload '+c.id)
        return {id:c.id,name:c.name,endless:c.endless,pulses:c.rows.length,ttk:+ttk.toFixed(3),load:+demand.rho.toFixed(3)}
    })
    if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(summary,null,2)+'\n')
    console.log('Classic tables:',list.length,'entries, 24 clone combinations. Max opening reference load:',Math.max(...summary.map(x=>x.load)))

}

// Run the real PveScene / Camp deadline and result methods against a small
// clock. No GPU or live save. Monsters die immediately unless admission is
// intentionally held back to exercise saturation, timeout and boss defeat.
function checkResolution(){
    const cc={_decorator:{ccclass:C=>C},rect:()=>({})}
    const stub={
        Global:{ES:x=>x,DS:x=>x,random1:()=>0},FightEnum:{PVESTATE:{ready:0},PVETYPE:{endless:2}},
        GameView:{default:class{}},BrushTelemetry:{default:class{}},BrushMonitor:{default:class{}},
        ClassicBalance:modules.ClassicBalance,
        StaticManager:{default:{getWaveData:id=>waves[id],getPveStages:id=>{
            const a=[]
            for(let r=stages[id];r;r=stages[r.next_id])a.push(r)
            return a
        }}}
    }
    function compile(file){
        const s=fs.readFileSync(path.join(game,'scripts/app/module',file+'.ts'),'utf8')
        const out=stub[path.basename(file)]={}
        const js=ts.transpileModule(s,{compilerOptions:{target:ts.ScriptTarget.ES2018,module:ts.ModuleKind.CommonJS,experimentalDecorators:true}}).outputText
        new Function('cc','require','exports',js)(cc,key=>stub[path.basename(key)]||{},out)
        return out.default
    }
    const Pve=compile('pve/PveScene'),Camp=compile('pveCamp/PveCampScene')
    function enter(waveId){
        const s=waves[waveId].pveType===6?new Camp():new Pve()
        let finished=0,spawned=0
        const fm=s.fm={waveId,timer:0,curMonster:0,getCacheMonster:id=>enemies[id],pveLose:-1,pveWin:1}
        s.showFightEnd=()=>{finished++}
        s.createMonster=item=>{
            assert(item.delayStep<=fm.timer)
            spawned++
        }
        s.dispatchEvent_=()=>{}
        s.init()
        const advance=()=>{
            fm.timer+=.05
            fm.countTime-=.05
            s.updateMonster(.05)
            if(s.checkFightEnd())return true
            s.updateRefreshModel()
            return false
        }
        return {s,fm,advance,settlements:()=>finished,spawned:()=>spawned}
    }
    for(const id of [100201,100202,100203,100501,100502,100503,100599,100299,60199]){
        const {s,fm,advance,settlements,spawned}=enter(id)
        const rows=sourceRows(id),infinite=waves[id].type===2
        while(fm.timer<910&&!advance()){}
        if(infinite&&id!==100599){
            assert.equal(settlements(),0)
            assert(s.classicPulse.start>=900,'endless should enter a second cycle')
            assert.equal(fm.awards.length,JSON.parse(rows[s.classicPulse.source].award).length)
        }else if(id===100599){
            assert.equal(settlements(),1)
            assert.equal(fm.isWin,-1)
            assert(fm.timer>900&&fm.timer<900.1)
        }else{
            assert.equal(settlements(),1)
            assert.equal(fm.isWin,1)
            assert(fm.timer<=900)
            const expected=rows.flatMap(r=>JSON.parse(r.monsters)).reduce((n,group)=>n+group[1],0)
            assert.equal(spawned(),expected)
            assert.deepEqual(fm.awards,JSON.parse(rows.at(-1).award))
            assert.equal(fm.curWave,rows.at(-1).round)
        }
    }
    const full=enter(100501)
    full.s.monsters=Array(20).fill({})
    while(full.fm.timer<48)assert(!full.advance())
    assert.equal(full.spawned(),0)
    assert.equal(full.s.stageIndex,1)
    full.s.monsters=[]
    while(full.fm.timer<60)assert(!full.advance())
    assert(full.spawned()>0&&full.s.stageIndex===2)
    const boss=enter(100201)
    while(!boss.fm.isBoss)assert(!boss.advance())
    boss.fm.curMonster=1
    while(boss.fm.timer<910&&!boss.advance()){}
    assert.equal(boss.fm.isWin,-1)
    assert.equal(boss.settlements(),1)
    assert.deepEqual(boss.fm.awards,[])
    const stuck=enter(60101)
    stuck.fm.upMonster=true
    stuck.fm.slowTime=0
    assert(stuck.advance())
    assert.equal(stuck.fm.isWin,-1)
}
