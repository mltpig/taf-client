// Validate drafts without loading a scene or requesting an account.
const assert=require('node:assert/strict')
const fs=require('node:fs'),ts=require('typescript'),path=require('node:path')
function load(file,require){
    const source=fs.readFileSync(path.join(__dirname,'../assets/scripts/app/module/pve/',file+'.ts'),'utf8')
    const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2018,module:ts.ModuleKind.CommonJS}}).outputText
    const api={}
    new Function("exports","require",js)(api,require)
    return api
}
const tables={}
for(const key of ['channel','field','medium','text'])tables[key]=require('../assets/resources/json/modu_'+key+'.json')
const uiCopy=tables.text
const formatCopy=(template,...args)=>template.replace(/\{(\d+)\}/g,(_,i)=>String(args[+i]))
const fields=load('MediumGuide',()=>({tables,uiCopy,formatCopy}))
const starters=[11,12,13,14,10034],owned=new Set(starters)
const api=load('FormationCopy',file=>file==='./MediumGuide'?fields:({
    ownsHero:id=>owned.has(id), rosterRules:()=>({starters,storySupport:[15],storyBorrow:1})
}))
for(const mode of ["story","jade","pvp"]){
    assert.equal(api.validOwnership(mode,starters),true)
    assert.equal(api.validOwnership(mode,[11,12,13,14,15]),mode==="story")
    assert.equal(api.validOwnership(mode,[11,12,13,15,16]),false)
    assert.equal(api.validOwnership(mode,[11,12,13,16,17]),false)
}
owned.add(16)
assert.equal(api.validOwnership("story",[11,12,13,16,17]),true)
assert.equal(api.validOwnership("jade",[11,12,13,16,17]),false)
owned.add(17)
for(const mode of ["story","jade","pvp"])assert.equal(api.validOwnership(mode,[11,12,13,16,17]),true)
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
const casters=tables.medium.map(u=>u.id)
assert.equal(casters.length,6)
const castBoard={...hunt,heroes:hunt.heroes.concat(tables.medium)}
for(const id of casters){
    const field=fields.fieldFor(id)
    const members=[11,12,13,14,id]
    assert.equal(fields.teamField(members),field)
    assert(fields.fitsTeam(members))
    assert.deepEqual(copy({team:members,cells},castBoard),{team:members,cells})
    assert.doesNotMatch(fields.triggerHint(field)+fields.benefit(field),/undefined|NaN|\{\d+\}/)
    const next=casters.find(other=>other!==id)
    assert(fields.fitsTeam(members,4,next))
    assert(!fields.fitsTeam(members,3,next))
    assert.equal(copy({team:[11,12,13,id,next],cells},castBoard),undefined)
    assert.deepEqual(fields.deployable([11,id,next,12,13,14]),[11,id,12,13,14])
}
for(const bad of [undefined,{},null,{team,cells:[2,3,6,8,8]},{team,cells:[1,2,3,4,-1]},
    {team,cells:[2,3,6,5,9]},{team,cells:[1,2,3,4,5.5]},{team:team.slice(1),cells},
    {team:[11,12,13,14,14],cells},{team:[11,12,13,14,100],cells},{team,cells:cells.slice(1)}]){
    assert.equal(copy(bad),undefined)
}
console.log('Formation copy checks passed: compatible fields, ownership, isolation and invalid sources')
