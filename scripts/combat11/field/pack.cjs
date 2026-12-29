// Export just the art tables. Both the compiler log and JSON live in a private
// directory so simultaneous cinema builds never share generated files.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const {execFileSync} = require('node:child_process')
const assert = require('node:assert/strict')

module.exports = async function pack({serverRoot}) {
    let home = process.env.LUBAN_HOME || path.join(os.homedir(), '.local/share/taf-luban')
    if (!process.env.LUBAN_HOME && !fs.existsSync(home))
        home = path.join(os.homedir(), 'Documents/Codex/2026-12-21/new-chat-2/work/luban')
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'combat11-field-'))
    try {
        const conf = path.join(serverRoot, 'configs/combat11/field/luban.conf')
        execFileSync(process.env.DOTNET || path.join(home,'runtime/dotnet'), [
            process.env.LUBAN_DLL || path.join(home,'Luban/Luban.dll'), '--conf', conf,
            '-t','client','--strict','-d','json','-x','outputDataDir='+path.join(tmp,'json')
        ], {cwd:tmp})
        const read = name=>JSON.parse(fs.readFileSync(path.join(tmp,'json',name+'.json'),'utf8'))
        const charge = read('tbchargeart').sort((a,b)=>a.pct-b.pct)
        const fields = read('tbfieldart'), [cue] = read('tbfieldcue')
        const ordered = list=>list.every((n,i)=>i===0 || n>list[i-1])
        assert(charge.length===5 && charge[0].pct===0 && ordered([...charge.map(row=>row.pct),100]))
        assert(ordered([0,cue.focus,cue.change,cue.expand,cue.respond,cue.settle,1]))
        assert(cue.pulseMs>0 && cue.pulseMs<=600 && cue.gainMs>0, 'invalid feedback duration')
        assert.deepEqual(fields.map(x=>x.motif).sort(), ['bolt','lamp','leaf','moon','plume','tide'])
        for (const row of [cue,...fields]) {
            for (const key of ['home','away','base','ink','light']) {
                if (key in row) {
                    assert.match(row[key],/^[0-9a-f]{6}$/i)
                    row[key] = '#'+row[key]
                }
            }
        }
        const themes = Object.fromEntries(fields.map(row=>[row.id,row]))
        return {data:{charge,cue,themes},assets:{}}
    } finally {
        fs.rmSync(tmp,{recursive:true,force:true})
    }
}
