// node scripts/cast12/portraits.cjs [--preview] [--check] [10001 ...]
// --preview writes only under build/cast12/portraits. The legacy tower
// portraits (hero<ID>) and skill sheets (<ID>.png) are never destinations.
const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const { createCanvas, loadImage } = require('../medium-roster/deps.cjs')('@napi-rs/canvas')
const root = path.resolve(__dirname, '../..')
const resources = path.join(root, 'assets/resources')
const units = require('../../assets/resources/json/modu_units.json')
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'))

// [left, top, side, backdrop] for each 1024 x 1536 original. Negative top
// offsets keep room above high crowns after circular masking.
const faces = {
    10001: [465, 7, 300, '#b13e36'],
    10002: [446, -40, 303, '#ad6930'],
    10003: [402, -4, 304, '#395993'],
    10004: [390, 17, 350, '#66518b'],
    10006: [446, 20, 302, '#ca523b'],
    10007: [552, 60, 276, '#776145'],
    10009: [461, 72, 312, '#307863'],
    10010: [487, 51, 308, '#5885a6'],
    10011: [397, 16, 302, '#984444'],
    10017: [468, 13, 300, '#9b723c'],
    10018: [437, 33, 302, '#596893'],
    10019: [499, 53, 278, '#487480'],
    10021: [478, 17, 308, '#7a577c'],
    10023: [513, 46, 288, '#9c5437'],
    10024: [404, -1, 301, '#53885c'],
    10025: [414, 38, 302, '#bf6339'],
    10027: [478, 23, 296, '#34796e'],
    10029: [449, 20, 304, '#5c67a0'],
    10030: [401, 29, 310, '#8b5274']
}

function checkStand(stand) {
    assert(stand.width === 1024 && stand.height === 1536, 'Recheck face framing after changes in source dimensions')
    const ctx = createCanvas(64, 96).getContext('2d')
    ctx.drawImage(stand, 0, 0, 64, 96)
    const pixels = ctx.getImageData(0, 0, 64, 96).data
    let clear = 0, ink = 0
    for (let i = 3; i < pixels.length; i += 4) {
        if (pixels[i] < 8) clear++
        if (pixels[i] > 224) ink++
    }
    assert(clear > 300 && ink > 300, 'Expected a transparent full-length painting')
}

function icon(stand, crop, color) {
    const [x, y, size] = crop
    assert(crop.length === 3 && crop.every(Number.isFinite) && size > 0 &&
        x < stand.width && y < stand.height && x+size > 0 && y+size > 0, 'Invalid face crop')
    const canvas = createCanvas(100, 100), ctx = canvas.getContext('2d')
    const bg = ctx.createLinearGradient(14, 0, 68, 100)
    bg.addColorStop(0, '#16222b')
    bg.addColorStop(.57, color)
    bg.addColorStop(1, '#ffdfa6')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, 100, 100)
    ctx.imageSmoothingQuality = 'high'
    // Draw into the canvas clip so negative top offsets keep their padding.
    const s = 100 / size
    ctx.drawImage(stand, -x*s, -y*s, stand.width*s, stand.height*s)
    return canvas.toBuffer('image/png')
}

function publish(file, bytes, width, height, checking, sprite) {
    const metaFile = file+'.meta'
    const prior = fs.existsSync(metaFile) ? read(metaFile) : null
    const template = sprite ? 'icon/hero/hero10003.png.meta' : 'inkOriginals/10003.png.meta'
    const meta = read(path.join(resources, template))
    Object.assign(meta, { width, height, uuid:prior?.uuid || randomUUID() })
    if (sprite) {
        const sub = meta.subMetas.hero10003
        sub.uuid = prior?.subMetas?.[sprite]?.uuid || randomUUID()
        sub.rawTextureUuid = meta.uuid
        meta.subMetas = { [sprite]:sub }
    }
    const matches = fs.existsSync(file) && bytes.equals(fs.readFileSync(file))
    if (checking) {
        assert(matches, 'Missing or stale '+file)
        assert.deepEqual(prior, meta, metaFile)
        return
    }
    fs.mkdirSync(path.dirname(file), {recursive:true})
    if (!matches) fs.writeFileSync(file, bytes)
    if (JSON.stringify(prior) !== JSON.stringify(meta)) fs.writeFileSync(metaFile, JSON.stringify(meta, null, 2))
}

module.exports = async function portrait(id, source, checking = false, output = resources) {
    id = Number(id)
    assert(units.some(u => u.id === id), 'Unknown ordinary turn hero '+id)
    assert.equal(path.basename(source), id+'-stand.png', 'Wrong standing painting for '+id)
    const png = fs.readFileSync(source)
    assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a', 'Expected PNG: '+source)
    const stand = await loadImage(source)
    checkStand(stand)
    const [x,y,size,color] = faces[id]
    const crop = [x,y,size]
    const avatar = icon(stand, crop, color)
    const sprite = 'cast'+id
    publish(path.join(output, 'inkOriginals', id+'-stand.png'), png, stand.width, stand.height, checking)
    publish(path.join(output, 'icon/hero', sprite+'.png'), avatar, 100, 100, checking, sprite)
    return crop
}

if (require.main === module) {
    const args = process.argv.slice(2)
    const ids = args.filter(v => v !== '--check' && v !== '--preview').map(Number)
    const output = args.includes('--preview') ? path.join(root, 'build/cast12/portraits') : resources
    const checking = args.includes('--check')
    async function run() {
        for (const id of ids.length ? ids : units.map(u => u.id)) {
            const files = ['A','B'].map(group => path.join(root, 'docs/modu/journey/12-art', group, id+'-stand.png'))
            const found = files.filter(file => fs.existsSync(file))
            assert.equal(found.length, 1, 'Expected one standing painting for '+id)
            const crop = await module.exports(id, found[0], checking, output)
            console.log(id, checking ? 'checked' : 'exported', crop)
        }
    }
    run().catch(error => { console.error(error); process.exitCode = 1 })
}
