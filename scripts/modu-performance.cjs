// Usage: node scripts/modu-performance.cjs <before> <after> <reports.json>
// Each build directory has ta/assets/scripts and release/web-mobile.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const [before,after,reportFile] = process.argv.slice(2)
const read = file => fs.readFileSync(file)
function walk(dir){
    return fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
        const file=path.join(dir,entry.name)
        return entry.isDirectory()?walk(file):entry.isFile() && !entry.name.startsWith('.')?[file]:[]
    })
}
function measure(dir){
    const src = walk(path.join(dir,'ta/assets/scripts')).filter(p=>p.endsWith('.ts'))
    const web = path.join(dir,'release/web-mobile')
    const files = walk(web)
    const main = read(path.join(web,'assets/main/index.js'))
    const modules=[...main.toString().matchAll(/(\w+):\[function\(/g)].map(m=>m[1]).sort()
    const bytes=list=>list.reduce((n,file)=>n+fs.statSync(file).size,0)
    return {modules,files:files.length,allWebBytes:bytes(files),jsBytes:bytes(files.filter(p=>p.endsWith('.js'))),
        appBytes:main.length,tsBytes:bytes(src),tsLines:src.reduce((n,p)=>n+read(p).toString().split('\n').length,0)}
}
const left=measure(before),right=measure(after)
assert.deepEqual(left.modules,right.modules)
const moduleCount=left.modules.length
delete left.modules;delete right.modules
const bytes={before:left,after:right}
const rows=JSON.parse(read(reportFile))
function median(series){
    const a=series.slice().sort((a,b)=>a-b)
    return +((a[(a.length-1)>>1]+a[a.length>>1])/2).toFixed(3)
}
const startup=[0,1].map(index=>median(rows.filter(r=>+r.label.split('-')[1]===index).map(r=>r.startup)))
const workloads={}
for(const kind of new Set(rows.map(r=>r.kind))){
    const group=rows.filter(r=>r.kind===kind)
    for(const key of ['damage','routes','effectFrames','hits','peak','effectPeak']){
        assert.equal(new Set(group.map(r=>r[key])).size,1,kind+' '+key)
    }
    const modes=[0,1].map(index=>group.filter(r=>+r.label.split('-')[1]===index))
    assert(modes[0].length && modes[0].length===modes[1].length)
    const results=modes.map(mode=>{
        const stats={}
        for(const key of ['startup','main','battle','componentsAtEntry'])stats[key]=median(mode.map(r=>r[key]))
        for(const key of ['logic','update','cpu','draw','interval'])stats[key]=[0,1,2].map(n=>median(mode.map(r=>r[key][n])))
        return stats
    })
    const {hits,peak,effectPeak}=group[0]
    workloads[kind]={hits,peak,effectPeak,runsPerVersion:modes[0].length,before:results[0],after:results[1]}
}
console.log(JSON.stringify({moduleCount,bytes,startup,workloads},null,2))
