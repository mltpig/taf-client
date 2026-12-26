// Run from the Creator project root with node test/modu-stage.cjs
const assert = require('node:assert/strict')
const fs = require('node:fs')
const zlib = require('node:zlib')
const root = 'assets/resources/'
const json = path => JSON.parse(fs.readFileSync(path, 'utf8'))
const manifest = json('docs/modu/stage/inventory.json')
const owned = ['icon/common', 'icon/fight', 'icon/big', 'font', 'map', 'inkStage']
const ids = new Set()
for (const dir of owned) {
    for (const name of fs.readdirSync(root + dir)) {
        if (name.endsWith('.meta') || name.startsWith('.')) continue
        const file = dir + '/' + name
        const row = manifest[file]
        assert(row && row.source, file)
        const meta = json(root + file + '.meta')
        const frames = Object.values(meta.subMetas)
        const keys = [meta.uuid, ...frames.map(f => f.uuid)]
        assert.deepEqual(keys, row.uuid, file)
        for (const id of keys) {
            assert(id && !ids.has(id), file)
            ids.add(id)
        }
        if (name.endsWith('.png')) {
            const png = fs.readFileSync(root + file)
            const [frame] = frames
            assert.equal(frame.rawTextureUuid, meta.uuid)
            assert.equal(png.readUInt32BE(16), frame.rawWidth, file)
            assert.equal(png.readUInt32BE(20), frame.rawHeight, file)
            assert(frame.borderTop + frame.borderBottom < frame.height, file)
            assert(frame.borderLeft + frame.borderRight < frame.width, file)
        }
        if (name.endsWith('.fnt')) {
            const text = fs.readFileSync(root + file, 'utf8')
            const page = text.match(/page id=0 file="([^"]+)"/)[1]
            assert.equal(meta.textureUuid, json(root + dir + '/' + page + '.meta').uuid)
            assert.equal(Array.from(text.matchAll(/char id=(\d+)/g), m => String.fromCharCode(+m[1])).join(''), '+-0123456789')
        }
    }
}
const labels = (a, i) => a[i]._components.map(r => a[r.__id__])
const node = (a, name) => {
    const i = a.findIndex(n => n.__type__ === 'cc.Node' && n._name === name)
    assert(i >= 0, name)
    return labels(a, i)
}
const stats = manifest['font/mplus_hzk_12.ttf'].uuid[0]
const callers = []
function checkFiles(dir) {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
        const path = dir + '/' + entry.name
        if (entry.isDirectory()) checkFiles(path)
        else if (/\.(fire|prefab)$/.test(path)) {
            const raw = fs.readFileSync(path, 'utf8')
            const a = JSON.parse(raw)
            if (raw.includes(stats)) callers.push(entry.name)
            for (const m of raw.matchAll(/"__id__":\s*(\d+)/g)) assert(a[+m[1]], path)
            for (const [i, n] of a.entries()) {
                for (const c of n._children || []) assert.equal(a[c.__id__]._parent.__id__, i, path)
            }
        }
    }
}
checkFiles('assets/res/scene')
checkFiles(root + 'prefab')
// This is a numeric and attribute subset. General UI text must use a full font.
assert.deepEqual(callers.sort(), ['flyAttr.prefab', 'heroItem.prefab'])
const main = json('assets/res/scene/main.fire')
// Even a disabled landscape is loaded from the scene before the first UI frame.
for (const name of ['login','main','load','update']) {
    const scene = name === 'main' ? main : json('assets/res/scene/' + name + '.fire')
    assert(!node(scene, 'gameBg').some(c => c._spriteFrame), name + ' should start on a solid background')
}
for (const name of ['bookBtn','rankBtn','awardBtn','adBtn','mapBtn','worldBtn','setBtn','ruleBtn']) {
    assert(node(main, name).some(n => n.__type__ === 'cc.Button'), name)
}
for (const name of ['ferryHull','ferryShadow','ferryLight']) assert(node(main, name).some(n => n._spriteFrame))
const brush = manifest['inkStage/MoDuBrush.ttf'].uuid[0]
assert.deepEqual(main.filter(n => n._N$file?.__uuid__ === brush).map(n => n._string).sort(), ['墨渡','守渡','入影'].sort())
for (const name of ['randomLayer', 'machineLayer']) {
    const script = 'assets/scripts/app/module/pve/' + name[0].toUpperCase() + name.slice(1) + '.ts'
    for (const file of [script, root + 'prefab/fight/' + name + '.prefab']) {
        assert(!fs.existsSync(file) && !fs.existsSync(file + '.meta'), file)
    }
}
for (const name of ['runeSelectLayer', 'machineSelectLayer']) {
    const list = json(root + 'prefab/fight/' + name + '.prefab')
    assert(node(list, 'runeList').some(n => n.__type__ === 'cc.ScrollView'))
    assert(node(list, 'runeBtn').some(n => n.__type__ === 'cc.Button'))
}
for (const map of Object.values(json(root + 'json/static_map_data.json'))) {
    for (const key of ['bank', 'crossing']) assert(manifest['inkStage/' + key + map.index + '.jpg'])
}
const maps = fs.readdirSync(root + 'map').filter(n => n.endsWith('.tmx'))
assert.equal(maps.length, 14)
for (const map of maps) {
    const text = fs.readFileSync(root + 'map/' + map, 'utf8')
    const tiles = new Map(Array.from(text.matchAll(/firstgid="(\d+)" source="([^"]+)"/g), m => [+m[1],m[2]]))
    for (const d of text.matchAll(/<data encoding="base64" compression="zlib">\s*([^<]+)</g)) {
        const buf = zlib.inflateSync(Buffer.from(d[1], 'base64'))
        for (let off = 0; off < buf.length; off += 4) {
            const id = buf.readUInt32LE(off) & 0x1fffffff
            if (id) assert(manifest['map/' + tiles.get(id)], map + ' gid ' + id)
        }
    }
}
console.log('墨渡界面、字体、地图与 UUID 检查通过')
