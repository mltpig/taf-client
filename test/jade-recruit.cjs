// Use the same guest, first-clear tickets and permanent acquisition path as
// the client. Story support alone cannot enter a hunt or an equipped rematch.
const starters=require("./turn-starters.cjs")
const assert=require('node:assert/strict')
const {randomUUID}=require('node:crypto')

module.exports=async function recruitFive(request){
    const {profile:initial,rules}=await request('roster/profile')
    starters.checkOwners(initial)
    starters.checkRewards(initial,rules,2)
    const direct=await request('jade/profile')
    assert.equal(direct.canHunt,true)
    starters.checkParty(direct.profile.loadout)
    let p=initial
    const act=async(op,fields={})=>{
        const response=await request('roster/action',{op,rev:p.rev,requestId:randomUUID(),...fields})
        p=response.profile
    }
    await act('signin')
    assert.equal(p.counted,rules.starters.length+1)
    assert.ok(!rules.starters.includes(p.signin))
    await act('draw',{count:rules.batch})
    assert.deepEqual([p.choices,p.firstChoice,p.draws,p.wishes,p.tickets],[1,true,10,1,53])
    const id=[...rules.storySupport,...rules.pool].find(id=>!p.heroes[id].stars&&p.heroes[id].shards<rules.compose)
    assert.ok(id)
    await act('choose',{id})
    assert.ok(p.counted>=7&&p.heroes[id].stars)
    assert.equal(p.choices,0)
    const jade=await request('jade/profile')
    assert.equal(jade.canHunt,true)
    assert.deepEqual(jade.profile.loadout,direct.profile.loadout)
    assert.ok(jade.profile.loadout.team.every(id=>p.heroes[id].stars))
    return jade
}
