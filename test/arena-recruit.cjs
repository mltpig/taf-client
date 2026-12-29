// Fresh local accounts can already duel. Also verify the first two campaign
// rewards and the first recruitment without changing tutorial preferences.
const assert=require('node:assert/strict')
const starters=require('./turn-starters.cjs')
module.exports=async function recruitArenaParty(page,port){
    await page.waitForFunction(()=>window.__require&&__require('RosterService').rosterReady()&&
        __require('ShanhaiService').currentStory()?.data)
    assert.equal(await page.evaluate(()=>__require('CloudCommand').apiBase),'http://127.0.0.1:'+port+'/api/v1')
    const skipped=await page.evaluate(()=>__require('ShanhaiService').currentStory().data.skipped)
    await starters.checkFresh(page)
    await starters.signin(page)
    await starters.opening(page)
    const drawn=await starters.drawFirst(page)
    const party=await page.evaluate(async()=>{
        const r=__require('RosterService'),s=__require('ShanhaiService').currentStory()
        const rules=r.rosterRules()
        const id=[...rules.storySupport,...rules.pool].find(id=>!r.ownsHero(id)&&r.rosterProfile().heroes[id].shards<rules.compose)
        await r.rosterAction({op:'choose',id})
        if(!r.ownsHero(id)||r.rosterProfile().choices)throw Error('First choice not recruited')
        return {owned:r.ownedCount(),choice:id,skipped:s.data.skipped}
    })
    assert.equal(party.owned,drawn.counted+1)
    assert.equal(party.skipped,skipped)
    console.log('Arena party recruited',party)
}
