const assert = require('node:assert/strict')
const { tables, merge } = require('../scripts/merge-modu-text.cjs')
const load = name => require('../assets/resources/json/static_' + name + '.json')
const heroes = load('hero'), skills = load('skill'), items = load('item')
for (const [name, count] of Object.entries({ hero: 32, monster: 41, map_data: 6, special_map_data: 9 })) {
    const rows = Object.values(load(name))
    assert.equal(rows.length, count)
    assert.equal(new Set(rows.map(item => item.name)).size, count)
}
for (const file of tables) {
    const current = require('../assets/resources/json/' + file)
    const fresh = structuredClone(current)
    for (const [id, row] of Object.entries(fresh)) {
        assert.equal(String(row.id), id)
        for (const key of ['name', 'des', 'des2', 'small_des']) {
            if (!(key in row)) continue
            assert.doesNotMatch(row[key], /破灭博士|机械纪元|诺[依伊]曼|FBD|芯片|扇区|阿喵|彩蛋|电脑病毒|ERROR/, file + ' ' + id)
            assert.equal((row[key].match(/<color=/g) || []).length, (row[key].match(/<\/color>/g) || []).length, file + ' ' + id)
            row[key] = '旧文案'
        }
    }
    assert.deepEqual(merge(file, fresh, current), current)
}
const changed = structuredClone(heroes)
const legacySkills = structuredClone(skills)
Object.assign(legacySkills['100011'], {launchSound: '100011ls', hitSound: 0})
assert.deepEqual(merge('static_skill.json', legacySkills, skills), skills)
for (const skill of Object.values(skills)) {
    assert(!('launchSound' in skill || 'hitSound' in skill), 'obsolete effect in skill ' + skill.id)
}
changed['10001'].attack++
assert.equal(merge('hero', changed, heroes)['10001'].attack, heroes['10001'].attack + 1)
delete changed['10001']
assert.throws(() => merge('hero', changed, heroes))
for (const hero of Object.values(heroes)) {
    assert(skills[hero.initiativeSkill], hero.name)
    if (hero.normalSkill) assert(skills[hero.normalSkill], hero.name)
}
for (const row of Object.values(load('hero_level'))) {
    for (const cost of JSON.parse(row.cost_shard)) {
        assert.equal(items[cost.bid].name, heroes[row.hero].name + '残影')
    }
}
for (const suffix of ['', '2']) {
    const normal = load('rune' + suffix)
    for (const item of Object.values(load('rune_super' + suffix))) {
        assert.equal(item.name, '咒·' + normal[item.old_rune_id].name)
    }
}
console.log('墨渡资料及导表合并检查通过')
// Exercise the new tables in the regular npm test run as well.
require('./modu-tables.cjs')
