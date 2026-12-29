// The battle ID and the costume key differ for Lu. Resolve the same key
// for both the idle rig and every piece of the attack.
const fs=require('node:fs'),ts=require('typescript')
const source=require('../jade-film-render.cjs')
const manifest=require('../../docs/modu/cast/motion.json')
const roster=require('../../assets/resources/json/modu_roster.json')
const edges={}
const file=require.resolve('../../assets/scripts/app/model/hero/InkEdges.ts')
new Function('exports',ts.transpileModule(fs.readFileSync(file,'utf8'),{
    compilerOptions:{module:ts.ModuleKind.CommonJS}
}).outputText)(edges)
module.exports=style=>{
    const id=roster[style.id].costume||style.id
    const index=id-(id>10014?10002:10001)
    const book='inkCast/paperPlayers'+['','B','C','D'][Math.floor(index/8)]
    return source('inkCast/riverPlayers'+(manifest[id].group+1),book,'h'+id,style.filmHeight,edges.inkEdges['h'+id])
}
