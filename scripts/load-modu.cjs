// Run the real client-side validation and publication code in Node.
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const root = path.join(__dirname, '../assets')
function readAssets() {
    const dir = path.join(root, 'resources/json')
    const rows = Object.create(null)
    for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json'))) {
        rows[path.basename(f, '.json')] = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
    }
    return rows
}
function createRuntime(assets = readAssets()) {
    const source = fs.readFileSync(path.join(root, 'scripts/app/module/pve/ModuTables.ts'), 'utf8')
    const js = ts.transpileModule(source, {
        compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2018}
    }).outputText
    const api = {}
    new Function('exports', js)(api)
    api.installTables(assets)
    return api
}
module.exports = Object.assign(createRuntime(), {readAssets, createRuntime})
