// These reports use real PvE AI orders against legal arrangements of
// the default party. There is no account, live service or server mutation.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process')
const root=path.resolve(__dirname,'../..')
function reports(){
    const server=path.resolve(process.env.DUE_SERVER||path.join(root,'../due-server'))
    const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'shanhai-reports-'))
    try{
        fs.cpSync(path.join(server,'internal/pvp'),path.join(tmp,'internal/pvp'),{recursive:true})
        fs.copyFileSync(path.join(__dirname,'report.go'),path.join(tmp,'main.go'))
        fs.writeFileSync(path.join(tmp,'go.mod'),'module local\n\ngo 1.23\n')
        return JSON.parse(execFileSync('go',['run','.'],{cwd:tmp,env:{...process.env,GOWORK:'off'},maxBuffer:32<<20}))
    }finally{fs.rmSync(tmp,{force:true,recursive:true})}
}
// Reconstruct the exact pre-action unit state. Keep all damage, rage, hit
// timestamps and order flags as resolved by the server, relative to the cut.
function excerpt({log,index},hold){
    const start=structuredClone(log.start)
    const units=new Map(start.map(u=>[u.id,u]))
    for(const e of log.events.slice(0,index)){
        const actor=units.get(e.hero),target=units.get(e.target)
        actor.rage=e.rage
        if(e.heroMeter!=null)actor.meter=e.heroMeter
        if(e.targetMeter!=null)target.meter=e.targetMeter
        for(const h of e.hits){
            const u=units.get(h.target)
            u.hp=h.hp
            u.rage=h.rage
            u.shield-=h.absorbed||0
        }
    }
    const event=log.events[index],durationMs=event.end-event.at
    const hits=event.hits.map(h=>({...h,at:h.at-event.at}))
    const events=[{...event,at:0,end:durationMs,hits}]
    const playbackMs=durationMs+(event.kind==='ultimate'?hold:0)
    assert.equal(units.get(event.target).hp-hits.reduce((sum,h)=>sum+h.damage,0),hits.at(-1).hp)
    assert.equal(log.playbackMs,log.durationMs+log.events.filter(e=>e.kind==='ultimate').length*hold)
    return {...log,start,events,durationMs,playbackMs}
}
function prepare(){
    const {team,shots,rageMax,hold}=reports()
    const films={1:-7,2:-5,5:-1,6:-6,8:-4}
    const defense=[]
    const take=shots.map(({id,stage,mechanic,beats,cast,receive})=>{
        const round=excerpt(cast,hold),e=round.events[0]
        const unit=round.start.find(u=>u.id===-id)
        const target=round.start.find(u=>u.id===e.target)
        assert.equal(e.hero,-id)
        assert.equal(unit.rage,rageMax)
        assert.equal(e.hits.length,beats)
        if(id>30){
            const counter=excerpt(receive,hold),event=counter.events[0]
            const hero=counter.start.find(u=>u.id===event.hero)
            assert.equal(event.target,-id)
            defense.push({id,stage,mechanic,hero:event.hero,name:unit.name,skill:event.kind==='ultimate'?hero.ultimate:'普攻',
                actor:hero.name,target:unit.name,round:counter,beats:event.hits.length,
                sourceMs:receive.log.events[receive.index].at,hurt:true})
        }
        return {id,stage,mechanic,beats,legacy:films[id]||0,hero:unit.id,name:unit.name,
            skill:unit.ultimate,target:target.name,sourceMs:cast.log.events[cast.index].at,round}
    })
    return {take,defense,team,rageMax,shots}
}
if(require.main===module){
    const {take,defense}=prepare()
    for(const s of take)console.log(s.id,s.name,s.skill,'×'+s.beats,'→',s.target,'@',s.round.round,
        '←',defense.find(t=>t.id===s.id)?.actor||'—')
    console.log(take.length,'shots,',take.reduce((sum,s)=>sum+s.beats,0),'contacts')
}
module.exports={prepare}
