#!/usr/bin/env node
// node scripts/cast12/review.cjs
// Serve only build/cast12/review. No links back to the workspace or dev server.
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '../..')
const resources = path.join(root, 'assets/resources')
const {stand:standLines} = require('./stature.cjs')
const before = path.join(root, 'build/cast12/before')
const out = path.join(root, 'build/cast12/review')
const read = file => fs.readFileSync(file, 'utf8')
const json = file => JSON.parse(read(file))
const table = name => json(path.join(resources, 'json/modu_' + name + '.json'))
const stage = table('stage')[0], units = table('units')
const styles = table('styles').filter(style => style.id > 0 && units.some(u => u.id === style.id))
const rules = path.join(process.env.DUE_SERVER || path.join(root, '../due-server'), 'internal/pvp/luban/tbrule.json')
// A standalone client checkout may not have the sibling server. These are the
// default PvP report times, before hit stops, camera cuts and additional hits.
const {normalMs, normalHitMs, ultimateMs, ultimateHitMs, recoverMs} = fs.existsSync(rules)
    ? json(rules)[0]
    : {normalMs:620, normalHitMs:280, ultimateMs:1050, ultimateHitMs:510, recoverMs:250}

function copy(file, name) {
    const dest = path.join(out, name)
    fs.mkdirSync(path.dirname(dest), {recursive:true})
    // Clones remain independent even if art is being regenerated in parallel.
    fs.copyFileSync(file, dest, fs.constants.COPYFILE_FICLONE)
    return name + '?v=' + fs.statSync(file).mtimeMs.toString(36)
}
function edition(id, old, previous = false) {
    const folder = previous ? path.join(root,'build/cast12',id === 10004 ? 'anatomy2' : 'upright','previous') : old ? before : resources
    const prefix = path.join(folder, 'inkFilms', String(id))
    const data = fs.existsSync(prefix + '.json') && json(prefix + '.json')
    if (previous && !data) return
    const film = old || data?.edition === 'ink12' ? data : null
    if (film && (!film.clips?.breath?.length || !film.frames?.length || !film.pages || !film.height)) {
        throw Error('缺少有效的动作数据 ' + prefix)
    }
    const base = (previous ? 'seated/' : old ? 'before/' : 'ink12/') + id
    const pages = Array.from({length:film?.pages || 0}, (_, i) => {
        const file = prefix + '_' + i + '.png'
        return fs.existsSync(file) ? copy(file, base + '_' + i + '.png') : null
    })
    const filename = 'icon/hero/' + (old ? 'hero' : 'cast') + id + '.png'
    const icon = fs.existsSync(path.join(folder,filename)) ? path.join(folder,filename) : path.join(resources,filename)
    // RosterDraw uses the top two fifths of the original wide portrait sheet.
    const stand = old ? path.join(before, 'inkPortrait', id + '.jpg')
                      : path.join(folder, 'inkOriginals', id + '-stand.png')
    const painting = old && !fs.existsSync(stand) ? path.join(resources, 'inkPortrait', id + '.jpg') : stand
    return {
        film, pages,
        lines: old || previous ? null : standLines[id],
        icon: fs.existsSync(icon) ? copy(icon, base + '-icon.png') : null,
        stand: fs.existsSync(painting) ? copy(painting, base + (old ? '-portrait.jpg' : '-stand.png')) : null
    }
}

// Use the shipped idle frames for proportion comparisons. These have the
// same registration as the duel renderer, including floating characters.
function idleReference(prefix,folder,id,name) {
    const {height,frames,clips:{breath}} = json(prefix+'.json')
    const pages = []
    for (const index of new Set(breath.map(i => frames[i][0]))) {
        pages[index] = copy(prefix+'_'+index+'.png',folder+'/'+id+'_'+index+'.png')
    }
    const film = {height,frames:frames.map((row,i) => breath.includes(i) ? row : null),clips:{breath}}
    return {id,name,film,pages}
}
const mediums = table('medium').map(({id,name}) =>
    idleReference(path.join(resources,'inkFilms',String(id)),'medium',id,name))
const heroes = styles.map(({id, routine, finisher}) => {
    const {name, ultimate, beats, role} = units.find(u => u.id === id)
    const durations = big => {
        const first = big ? ultimateHitMs : normalHitMs
        const length = big ? ultimateMs : normalMs
        const release = role === 'ranged' ? first - Math.min(first * .55, stage.shotMs) : first
        const last = big && beats > 1 ? length - recoverMs : first
        const until = Math.min(length, Math.max(release + stage.holdMs, last))
        return [release, until - release, length - until]
    }
    const actions = [
        ['breath', '待机', [stage.breathMs]],
        ...routine.map((key,i) => [key, '普攻' + '一二三'[i], durations(false)]),
        [finisher, '绝招', durations(true)],
        ['flinch', '受击', [stage.hurtMs]],
        ['fall', '倒地', [stage.fallMs]],
        ['ritual', '施法', [ultimateMs]],
        ['icon', '头像'], ['stand', '立绘']
    ]
    const prefix=path.join(root,'build/cast12/breath/before',String(id))
    const previousIdle=fs.existsSync(prefix+'.json') ? idleReference(prefix,'previous-idle',id) : undefined
    return {id, name, ultimate, role, actions, old:edition(id,true), current:edition(id,false), seated:edition(id,false,true), previousIdle}
})
for (const name of ['FerryKai.ttf','plainXuan.jpg','battle_mist.png','sealRed.png']) {
    copy(path.join(resources,'inkStage',name),name)
}
const moves = styles.reduce((n, style) => n + style.routine.length, 0)
const ready = heroes.filter(h => h.current.film).length
const template = ext => read(path.join(__dirname, 'review.' + ext))
const html = template('html')
    .replace('/*STYLE*/', () => template('css'))
    .replace('/*DATA*/', () => JSON.stringify({heroes,moves,ready,mediums}).replace(/</g, '\\u003c'))
    .replace('/*PLAYER*/', () => template('js'))
fs.writeFileSync(path.join(out,'index.html'), html)
console.log('侠客审片 · ' + heroes.length + ' 位侠客 · ' + moves + ' 式普攻 · ' + ready + ' 位已接入\n' + out)
