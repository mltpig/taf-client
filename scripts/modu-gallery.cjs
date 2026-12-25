const fs = require('node:fs')
const path = require('node:path')
const load = k => require('../assets/resources/json/static_' + k + '.json')
const art = '../../assets/resources/icon/'
const maps = Object.values(load('map_data')).map((x, i) => [x.name, x.des, art + 'monster/s' + (i + 1) + '.png'])
const heroes = Object.values(load('hero')).map(x => [x.name, x.des.split('\n')[0], art + 'hero/' + x.res + '.png', load('skill')[x.initiativeSkill].name])
const monsters = Object.values(load('monster')).map(x => [x.name, x.des.split('\n')[0], art + 'monster/' + ({90061:'monster10004',90062:'monster10005',90081:'monster10006',90082:'monster10007'}[x.id] || x.res) + '.png'])
const loot = [...Object.values(load('rune')), ...Object.values(load('rune2')).filter(x => x.id < 100000)]
    .map(x => [x.name, x.des, art + 'rune/' + x.img + '.png', x.type === 1 ? '秘籍' : '至宝'])
const dir = path.resolve(__dirname, '../docs/modu')
const data = [maps, heroes, monsters, loot]
for (const [, , url] of data.flat()) if (!fs.existsSync(path.resolve(dir, url))) throw Error(url)
fs.writeFileSync(path.join(dir, 'catalog.js'), 'const catalog = ' + JSON.stringify(data, null, 1) + '\n')
