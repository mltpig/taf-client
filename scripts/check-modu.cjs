// Validate editable data against the same TypeScript definitions as the game.
// The generated assignment is a virtual source, never a script under assets/.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const runtime = require('./load-modu.cjs')
const root = path.join(__dirname, '..')
const assets = path.join(root,'assets')
const dir = path.join(assets,'resources/json')
const source = path.join(root,'check-modu.virtual.ts')
const opt = {module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2018,skipLibCheck:true,
    noEmit:true,experimentalDecorators:true,strictNullChecks:true}
function verifyData(tables) {
    let body='import type {tables} from "./assets/scripts/app/module/pve/ModuTables"\n'
    const metadata = new Set()
    for(const [name,data] of Object.entries(tables)){
        const file=path.join(dir,'modu_'+name+'.json.meta')
        const meta=JSON.parse(fs.readFileSync(file,'utf8'))
        assert.equal(meta.importer,'json',file)
        assert(meta.uuid && !metadata.has(meta.uuid),'Duplicate UUID '+file)
        metadata.add(meta.uuid)
        if(name==='text'){
            const scene=JSON.parse(fs.readFileSync(path.join(assets,'res/scene/login.fire'),'utf8'))
            assert(scene.some(n=>n.initialText?.__uuid__===meta.uuid),'Missing login text reference')
        }
        body+='const modu_'+name+':typeof tables.'+name+' = '+JSON.stringify(data,null,2)+'\n'
    }
    const host=ts.createCompilerHost(opt)
    const original=host.getSourceFile.bind(host)
    host.getSourceFile=(file,...args)=>file===source
        ? ts.createSourceFile(source,body,opt.target,true) : original(file,...args)
    const program=ts.createProgram([source],opt,host)
    const file=program.getSourceFile(source)
    const errors=program.getSemanticDiagnostics(file)
    if(errors.length)throw Error(errors.map(e=>{
        const start=body.lastIndexOf('const modu_',e.start)
        const name=body.slice(start+6,body.indexOf(':',start))
        const line=body.slice(start,e.start).split('\n').length
        return name+'.json:'+line+' '+ts.flattenDiagnosticMessageText(e.messageText,' ')
    }).join('\n'))
    for(const file of program.getSourceFiles()){
        if(!file.fileName.startsWith(assets+'/scripts/'))continue
        const refs=file.text.matchAll(/\buiCopy\.(\w+)\.(\w+)/g)
        for(const [,section,key] of refs)assert.equal(typeof tables.text[section]?.[key],'string',section+'.'+key)
    }
}
if(require.main===module){
    verifyData(runtime.tables)
    console.log('Validated',Object.keys(runtime.tables).length,'modu tables and all referenced captions.')
}
module.exports = verifyData
