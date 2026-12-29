// Single-file export. Only cmd/mediumroster produces gameplay data.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict')
const {createHash} = require('node:crypto'), {execFileSync} = require('node:child_process')
const dep = require('./deps.cjs'), ts = dep('typescript'), sharp = dep('sharp')
const root = path.resolve(__dirname,'../..'), res = root+'/assets/resources/'
const out = root+'/build/medium-roster', cache = out+'/webp'
const read = file=>fs.readFileSync(path.resolve(__dirname,file),'utf8')
const json = file=>JSON.parse(read(res+file+'.json'))
const source = read('../../assets/scripts/app/module/pve/MediumRosterTrial.ts')
const script = ts.transpileModule(source,{compilerOptions:{
    target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS
}}).outputText
const api = {}
new Function('exports',script)(api)
const raw = execFileSync('go',['run','./cmd/mediumroster'],{cwd:root+'/../due-server',maxBuffer:16*1024*1024})
const report = JSON.parse(raw), heroes = json(api.mediumRosterTable)
assert.deepEqual(heroes,report.heroes,'Luban client/server tables differ')
assert.deepEqual(heroes.map(h=>h.id),[10035,10036,10037,10038,10039])
const styles = Object.fromEntries(json('json/modu_styles').map(s=>[s.id,s]))
const roster = json('json/modu_roster'), units = json('json/modu_units')
const films = {}, pictures = {}, stage = json('json/modu_stage')[0]
const uri = (type,bytes)=>'data:'+type+';base64,'+bytes.toString('base64')
const digest = buf=>createHash('sha256').update(buf).digest('hex')

// Re-encode only the embedded copy. Original crops and foot coordinates
// remain in source pixels even when older supporting actors use smaller pages.
async function picture(key,file,quality=88,scale=1) {
    const bytes = fs.readFileSync(res+file+'.png')
    const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20)
    const alphaQuality = scale<1?92:98
    const name = cache+'/'+digest(bytes)+'-'+quality+'-'+alphaQuality+'-'+scale+'.webp'
    if (!fs.existsSync(name)) {
        let image = sharp(bytes)
        if (scale<1) image = image.resize(Math.round(width*scale))
        fs.writeFileSync(name,await image.webp({quality,alphaQuality}).toBuffer())
    }
    pictures[key] = uri('image/webp',fs.readFileSync(name))
    return [width,height]
}

function checkClips(id,film,medium) {
    const check = (clip,length)=>assert.equal(film.clips[clip]?.length,length,id+' '+clip)
    const move = (prefix,frames)=>frames.forEach((n,i)=>check(prefix+i,n))
    if (medium) {
        for (const form of [false,true]) {
            const keys = api.mediumClips(form)
            ;[keys.idle,keys.hurt,keys.fall].forEach((clip,i)=>check(clip,stage.restFrames[i]))
            move(keys.normal,stage.normalFrames)
            move(keys.ultimate,stage.ultimateFrames)
        }
        assert(film.clips.awaken?.length>1,id+' awakening')
    } else {
        for (const prefix of styles[id].routine) move(prefix,stage.normalFrames)
        move(styles[id].finisher,stage.ultimateFrames)
    }
    for (const seq of Object.values(film.clips)) {
        assert(seq.length && seq.every(i=>Number.isInteger(i) && film.frames[i]),id+' invalid film sequence')
    }
}

async function character(id) {
    const art = api.mediumArt(id), medium = heroes.some(h=>h.id===id)
    const film = films[id] = json(art.film)
    checkClips(id,film,medium)
    film.sizes = []
    for (let i=0;i<film.pages;++i) {
        film.sizes.push(await picture(id+'_'+i,art.film+'_'+i,medium?86:78,medium?1:Math.min(1,128/film.height)))
    }
    for (const frame of film.frames) {
        const [page,x,y,w,h] = frame, [pw,ph] = film.sizes[page]
        assert(frame.length===11 && x>=0 && y>=0 && w>0 && h>0 && x+w<=pw && y+h<=ph,id+' invalid crop')
    }
    if (!medium) return
    await picture(id+'stand',art.stand,89,.75)
    await picture(id+'icon',art.icon,95)
    for (const [kind,w,h] of [['circle',512,256],['ward',192,192],['wave',192,256]]) {
        assert.deepEqual(await picture(id+kind,art[kind],83),[w*4,h*3],id+' '+kind)
    }
}

async function build() {
    fs.mkdirSync(cache,{recursive:true})
    for (const {id} of heroes) {
        assert(!roster[id] && !styles[id] && !units.some(u=>u.id===id),id+' overlaps with live roster')
        assert(report.battles.some(b=>b.mediums[0]===id),id+' missing trial')
    }
    const ids = new Set(report.battles.flatMap(b=>b.units.map(u=>Math.abs(u.id))))
    for (const id of ids) await character(id)
    await picture('back','inkStage/moonFerry',90)
    const kai = uri('font/ttf',fs.readFileSync(res+'inkStage/FerryKai.ttf'))
    const payload = JSON.stringify({report,styles,films,stage,pictures}).replace(/</g,'\\u003c')
    const code = 'const api = {}; ((exports)=>{'+script+'})(api);\nconst data = '+payload+';\n'
    const html = read('index.html').replace('/*KAI*/',()=>kai).replace('/*ROSTER*/',()=>
        code+read('player-stage.js')+'\n'+read('player.js'))
    const dest = out+'/五位通灵师试阵.html'
    fs.writeFileSync(dest,html)
    fs.writeFileSync(out+'/战报.json',raw)
    console.log(dest,(fs.statSync(dest).size/1048576).toFixed(2),'MiB')
    console.log('Go',report.version,report.battles.length,'battles',digest(raw))
}
build().catch(e=>{console.error(e);process.exitCode=1})
