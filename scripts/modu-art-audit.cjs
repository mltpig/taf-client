// Track the original Cocos image paths independently of new art and working-tree status.
const fs = require('node:fs')
const { execFileSync } = require('node:child_process')
const { createHash } = require('node:crypto')
process.chdir(require('node:path').join(__dirname, '..'))
const base = process.argv.slice(2).find(a => !a.startsWith('--')) || '79eda2692497e3f6c09ea8cafbdcefd146b14193'
const tree = execFileSync('git', ['ls-tree', '-r', '-z', base, '--', 'assets/resources'], {encoding: 'utf8'})
const groups = { '界面与场景': [], '侠客与敌群': [], '技能与物品': [] }
for (const line of tree.split('\0')) {
    const [entry, file] = line.split('\t')
    if (!file || !/\.(png|jpe?g)$/i.test(file)) continue
    const group = /\/icon\/(hero|monster|prop|lord)\//.test(file) ? '侠客与敌群' :
        /\/(animation|particle|plist|icon\/rune)\//.test(file) ? '技能与物品' : '界面与场景'
    let state = '原路径缺失'
    if (fs.existsSync(file)) {
        const bytes = fs.readFileSync(file)
        const oid = createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex')
        state = oid === entry.split(' ')[2] ? '内容相同' : '内容变动'
    }
    groups[group].push({file, state})
}
for (const [name, rows] of Object.entries(groups)) {
    const count = state => rows.filter(row => row.state === state).length
    console.log(name, rows.length, '内容变动', count('内容变动'), '内容相同', count('内容相同'), '原路径缺失', count('原路径缺失'))
    if (process.argv.includes('--list')) for (const row of rows) {
        if (row.state !== '内容变动') console.log(row.state, row.file)
    }
}
