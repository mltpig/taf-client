// Resolve the artist at export time only. The client consumes the same
// style, pose and stage tables and the same complete paper-frame format.
const studios={
    rain:'close',hammer:'close',fist:'close',
    lance:'long',halberd:'long',sheath:'long',
    needle:'launch',arrow:'launch',wheel:'launch',seal:'launch',
    moon:'caster',spear:'caster',frost:'caster',brush:'caster',mirror:'caster',
    smoke:'caster',lotus:'caster',string:'caster',lute:'caster'
}
function forStyle(s){
    if(!studios[s.art])throw Error('No paper source for '+s.art)
    return require('./'+studios[s.art]+'/index.cjs')
}
async function prepare(styles){
    for(const group of new Set(styles.map(forStyle))){
        if(group.prepare)await group.prepare(styles.filter(s=>forStyle(s)===group))
    }
}
module.exports={forStyle,prepare}
