// Validate drafts without loading a scene or requesting an account.
const assert=require('node:assert/strict')
const fs=require('node:fs'),ts=require('typescript'),path=require('node:path')
const source=fs.readFileSync(path.join(__dirname,'../assets/scripts/app/module/pve/FormationCopy.ts'),'utf8')
const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2018,module:ts.ModuleKind.CommonJS}}).outputText
const api={}
new Function("exports","require",js)(api,()=>({}))
const profile={team:[11,12,13,14,15],cells:[2,3,6,8,5],spirit:2,rev:42,uid:5,bag:[1]}
const hunt={heroes:profile.team.map(id=>({id})),numbers:[8,5,2,7,4,1,9,6,3]}
const duel={...hunt,spirits:[{id:1},{id:2}]}
const copy=(value,r=duel)=>api.compatibleParty(value,5,r)
const {team,cells,spirit}=profile
assert.deepEqual(copy(profile,hunt),{team,cells})
assert.deepEqual(copy(profile),{team,cells,spirit})
assert.deepEqual(copy({...profile,spirit:42}),{team,cells})
assert.deepEqual(copy({team,cells}),{team,cells})
const draft=copy(profile)
draft.team.reverse()
draft.cells[0]=1
assert.equal(team[0],11)
assert.equal(cells[0],2)
for(const bad of [undefined,{},null,{team,cells:[2,3,6,8,8]},{team,cells:[1,2,3,4,-1]},
    {team,cells:[2,3,6,5,9]},{team,cells:[1,2,3,4,5.5]},{team:team.slice(1),cells},
    {team:[11,12,13,14,14],cells},{team:[11,12,13,14,100],cells},{team,cells:cells.slice(1)}]){
    assert.equal(copy(bad),undefined)
}
console.log('Formation copy checks passed: compatible fields, ownership, isolation and invalid sources')
