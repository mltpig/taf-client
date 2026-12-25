// Preserve the new copy when importing a fresh export of the legacy balance sheets.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')

const source = path.resolve(__dirname, '../assets/resources/json')
const tables = new Set(('achieve_data ad daily_data hero item job map_data monster rune rune2 ' +
    'rune_super rune_super2 sign_data skill special_map_data tips_data').split(' ').map(k => 'static_' + k + '.json'))
const fields = ['name', 'des', 'des2', 'small_des']
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'))

function merge(file, fresh, current) {
    for (const [key, row] of Object.entries(fresh)) {
        const ref = current[key]
        assert(ref && ref.id === row.id && String(row.id) === key, file + ' 未匹配 ID ' + key)
        // The archived workbook still exports two retired effects columns.
        if (file === 'static_skill.json') {
            delete row.launchSound
            delete row.hitSound
        }
        for (const field of fields) {
            if (!(field in ref)) continue
            assert(typeof row[field] === 'string', file + ' 缺少文本列 ' + field + ' @' + key)
            row[field] = ref[field]
        }
    }
    assert.equal(Object.keys(fresh).length, Object.keys(current).length, file + ' 记录数量变动，请先核对增删的 ID')
    return fresh
}

if (require.main === module) {
    const [input, output] = process.argv.slice(2)
    assert(input && output, 'node scripts/merge-modu-text.cjs <新导出的 JSON 目录> <不存在的输出目录>')
    assert(fs.realpathSync(input) !== fs.realpathSync(source), '请从独立的导出目录读取')
    const files = fs.readdirSync(input).filter(file => tables.has(file))
    assert(files.length, '未发现需要合并的文案表')
    const merged = files.map(file => [file, merge(file, read(path.join(input, file)), read(path.join(source, file)))])
    fs.mkdirSync(output)
    for (const [file, data] of merged) {
        fs.writeFileSync(path.join(output, file), JSON.stringify(data), { flag: 'wx' })
    }
    console.log('已合并 ' + merged.length + ' 张文案表。若数值有变，请同时核对技能与奖励说明。')
}
module.exports = { tables, merge }
