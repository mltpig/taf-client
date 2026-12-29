// Contract shared by isolated account, formation, campaign and arena tests.
// The story, ticket rewards and unlocks all come from the live services.
const assert=require('node:assert/strict')
const team=[10001,10010,10034,10007,10002],cells=[2,3,6,8,5]
function checkRules(r){
    assert.deepEqual(r.starters,team)
    assert.deepEqual(r.storySupport,[10006])
    assert.equal(r.storyBorrow,1)
    assert.equal(r.initialTickets,50)
    assert.equal(r.batch,10)
    assert.equal(r.firstStage,2)
    assert.equal(r.firstTickets,10)
}
function checkParty(formation){
    assert.deepEqual(formation.team,team)
    assert.deepEqual(formation.cells,cells)
}
function checkOwners(p){
    assert.equal(p.counted,team.length)
    assert.equal(p.signin,0)
    for(const h of Object.values(p.heroes))assert.equal(h.stars,team.includes(h.id)?1:0,'starting stars '+h.id)
    for(const id of team)assert.equal(p.heroes[id].stars,1)
    assert.equal(p.heroes[10006].stars,0)
}
async function checkFresh(page){
    const state=await page.evaluate(()=>{
        const r=__require('RosterService'),s=__require('ShanhaiService').currentStory().data
        return {r:r.rosterRules(),p:r.rosterProfile(),formation:s.formation,stage:s.best.length,room:!!s.room,
            automatic:s.rules.automatic,mediums:__require('ModuTables').tables.medium.map(h=>h.id)}
    })
    const {r,p,mediums}=state
    checkRules(r)
    checkOwners(p)
    checkParty(state.formation)
    assert.equal(state.stage,0)
    assert.equal(state.room,false)
    assert.equal(state.automatic,true)
    assert.deepEqual(team.filter(id=>mediums.includes(id)),[10034])
    assert.equal(mediums.length,6)
    assert.deepEqual([...r.mediums].sort(),[...mediums].sort())
    assert(mediums.every(id=>r.pool.includes(id)))
    assert.equal(p.tickets,r.initialTickets)
    assert.deepEqual([p.draws,p.choices,p.wishes,p.trainingShards,p.first,p.firstChoice],[0,0,0,0,false,false])
    return state
}
function checkRewards(p,r,stage){
    checkRules(r)
    const first=stage>=r.firstStage
    assert.equal(p.first,first)
    assert.equal(p.tickets,r.initialTickets+3+(first?r.firstTickets:0))
    assert.equal(p.trainingShards,2)
    assert.equal(p.paid.filter(Boolean).length,1)
    assert.equal(p.draws,0)
}
// No direct database writes. Each reward is verified before the next win.
async function opening(page,leave=true){
    for(const stage of [0,1]){
        const report=await page.evaluate(async({stage,leave})=>{
            const story=__require('ShanhaiService').currentStory(),r=__require('RosterService')
            await story.send('start',{stage})
            while(story.data.room.phase==='playing'){
                const {id,battle}=story.data.room
                await story.send('order',{id,round:battle.round,skill:0,target:0})
            }
            const {id,battle}=story.data.room
            const opened=battle.rounds.flatMap(t=>t.actions.flatMap(a=>a.opened||[]))
            if(leave||stage===0)await story.send('leave',{id})
            await r.refreshRoster()
            return {best:story.data.best.length,winner:battle.winner,opened,p:r.rosterProfile(),rules:r.rosterRules(),tasks:r.rosterWeek()}
        },{stage,leave})
        assert.equal(report.best,stage+1)
        assert.equal(report.winner,0)
        if(stage===0)assert(report.opened.includes(10034),'starter medium did not awaken')
        checkRewards(report.p,report.rules,stage+1)
        assert.equal(report.p.paid[report.tasks.findIndex(t=>t.id==='channel')],true)
        assert.equal(report.p.weekly[report.tasks.findIndex(t=>t.id==='story')],stage+1)
    }
}
async function signin(page){
    const p=await page.evaluate(async()=>{
        const r=__require('RosterService')
        await r.rosterAction({op:'signin'})
        return r.rosterProfile()
    })
    assert.equal(p.counted,6)
    assert.equal(p.tickets,50)
    assert(p.signin>0&&!team.includes(p.signin)&&p.heroes[p.signin].stars===1)
}
async function drawFirst(page){
    const state=await page.evaluate(async()=>{
        const r=__require('RosterService'),{batch}=r.rosterRules()
        const before=r.rosterProfile().tickets
        const result=await r.rosterAction({op:'draw',count:batch})
        return {before,result,p:r.rosterProfile()}
    })
    const {p,result,before}=state
    assert.equal(before,63)
    assert.deepEqual([p.draws,p.choices,p.wishes,p.firstChoice,p.tickets],[10,1,1,true,53])
    assert.equal(result.filter(x=>x.kind!=='wish').length,10)
    assert.equal(result.filter(x=>x.kind==='wish').length,1)
    return p
}
module.exports={team,cells,checkRules,checkOwners,checkParty,checkFresh,checkRewards,opening,signin,drawFirst}
