// Run against a local checkout. The source itself is not distributed with the game.
const vm = require('node:vm')
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert')
const source = process.argv[2]
assert(source, 'Supply the root of a PixelFX checkout')
const snapshot = source.endsWith('.json') ? JSON.parse(fs.readFileSync(source)) : null
const context = vm.createContext({}, {codeGeneration:{strings:false,wasm:false}})
const modules = new Map()
const body = `
import { createFrame, createFx, clearFrame } from "./src/core/index.js"
import * as sparks from "./src/fx/impacts/hit-spark.js"
import * as bow from "./src/fx/moves/arrow-shot.js"
import * as snow from "./src/fx/ice/frost-nova.js"
export const evidence=[sparks,bow,snow].map(f=>{
    const frame=createFrame(...f.meta.size)
    const fx=createFx(f,{x:f.meta.origin[0],y:f.meta.origin[1]})
    let n=0,color=0,light=0
    while (!fx.done() && n<300){
        n++
        fx.update(1/30)
        clearFrame(frame)
        fx.draw(frame,'back')
        fx.draw(frame,'front')
        if(frame.color.some(Boolean))color++
        if(frame.light.some(Boolean))light++
    }
    return [f.meta.name,n,color,light,fx.done()]
})`
async function run() {
    const entry = new vm.SourceTextModule(body,{identifier:'test.js',context})
    await entry.link((request,parent)=>{
        const key = path.posix.join(path.posix.dirname(parent.identifier),request)
        assert(/^src\/[a-z_0-9/-]+\.js$/.test(key),key)
        if(!modules.has(key)){
            const code = snapshot ? snapshot[key] : fs.readFileSync(path.join(source,key),'utf8')
            modules.set(key,new vm.SourceTextModule(code,{identifier:key,context}))
        }
        return modules.get(key)
    })
    await entry.evaluate({timeout:10000})
    const effects=entry.namespace.evidence
    assert(effects.every(([name,steps,color,light,done])=>color && light && done))
    console.log(JSON.stringify({node:process.version,modules:modules.size,effects},null,2))
}
run().catch(err=>{console.error(err);process.exitCode=1})
