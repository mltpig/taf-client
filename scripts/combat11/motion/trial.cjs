// Test fixture only. Use the real HTTP responses and the same TS as six-fields.
const fs=require('node:fs'),path=require('node:path')
const {formations}=require('../../six-fields/pair.js')
const dep=require('../../medium-roster/deps.cjs'),ts=dep('typescript')
const root=path.resolve(__dirname,'../../..')
const serverRoot=process.env.SERVER_ROOT||path.resolve(root,'../due-server')
const read=file=>fs.readFileSync(path.join(root,file),'utf8')
const runtime=['MediumRosterTrial','SixFieldsTrial'].map(name=>{
    const src=read('assets/scripts/app/module/pve/'+name+'.ts')
    const js=ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS}}).outputText
    return '((exports)=>{'+js+'})(api);'
}).join('\n')
const api={}
new Function('api',runtime)(api)
const sample=[10034,10038,3,1,0]
async function load(origin){
    const cfg=await (await fetch(origin+'/api/config')).json(),version=cfg.channel[0].version
    if(version!=='MR8')throw Error('Expected MR8, got '+version)
    const pack=await require('./pack.cjs')({root,dir:__dirname,serverRoot})
    async function report([left,right,slot,priority,move]){
        const teams=formations(cfg,[left,right],slot,move)
        const res=await fetch(origin+'/api/fight',{method:'POST',headers:{'Content-Type':'application/json'},
            body:JSON.stringify({version,teams,priority})})
        if(!res.ok)throw Error(await res.text())
        return res.json()
    }
    return {cfg,pack,report}
}
module.exports={root,serverRoot,load,sample,runtime,api,read,dep}
