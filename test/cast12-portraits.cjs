// Offline test. The exporter writes only to a disposable build directory.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const { PNG } = require('pngjs')
const portrait = require('../scripts/cast12/portraits.cjs')
const root = path.resolve(__dirname, '..')

async function exportsTest() {
    const source = path.join(root, 'docs/modu/journey/12-art/A/10001-stand.png')
    const base = path.join(root, 'build/cast12')
    fs.mkdirSync(base, {recursive:true})
    const dir = fs.mkdtempSync(path.join(base, 'test-portraits-'))
    try {
        const stand = path.join(dir, 'inkOriginals/10001-stand.png')
        const icon = path.join(dir, 'icon/hero/cast10001.png')
        const meta = file => JSON.parse(fs.readFileSync(file+'.meta'))
        const exportOne = checking => portrait(10001, source, checking, dir)
        await assert.rejects(exportOne(true), /Missing or stale/)
        await assert.rejects(portrait(10034, source, false, dir), /Unknown ordinary/)
        await assert.rejects(portrait(10015, source, false, dir), /Unknown ordinary/)
        await assert.rejects(portrait(10002, source, false, dir), /Wrong standing/)
        assert.deepEqual(fs.readdirSync(dir), [])
        await exportOne(false)
        const original = meta(stand), avatar = meta(icon), frame = avatar.subMetas.cast10001
        assert(fs.readFileSync(source).equals(fs.readFileSync(stand)))
        const png = PNG.sync.read(fs.readFileSync(stand))
        assert.deepEqual([original.type, original.width, original.height], ['raw', png.width, png.height])
        const small = PNG.sync.read(fs.readFileSync(icon))
        assert.deepEqual([avatar.type, small.width, small.height], ['sprite', 100, 100])
        assert.equal(frame.rawTextureUuid, avatar.uuid)
        assert.equal(new Set([original.uuid, avatar.uuid, frame.uuid]).size, 3)
        fs.writeFileSync(icon, 'stale')
        await assert.rejects(exportOne(true), /Missing or stale/)
        assert.equal(fs.readFileSync(icon, 'utf8'), 'stale')
        await exportOne(false)
        await exportOne(true)
        assert.deepEqual(meta(stand), original)
        assert.deepEqual(meta(icon), avatar)
        for (const file of [stand, icon]) {
            const name = path.basename(file)
            assert.deepEqual(fs.readdirSync(path.dirname(file)).sort(), [name, name+'.meta'])
        }
    } finally { fs.rmSync(dir, {recursive:true, force:true}) }
}

function rosterTest() {
    // Begin with an incremental bundle, then verify the installed roster.
    const pending = []
    const raw = require('../assets/resources/json/static_hero.json')
    const roster = require('../assets/resources/json/modu_roster.json')
    const copy = require('../assets/resources/json/modu_text.json')
    function hero(id) {
        const {name,res} = raw[roster[id].costume ?? id]
        return {name,res,id:String(id)}
    }
    class Texture2D {}
    class SpriteFrame {
        constructor(tex, rect) { this.tex = tex; this.rect = rect }
        getTexture() { return this.tex }
        destroy() { this.disposed = true }
    }
    const cc = {
        _decorator:{ccclass:c=>c}, Component:class {}, Graphics:class {}, BlockInputEvents:class {}, Texture2D, SpriteFrame,
        Sprite:class { static SizeMode = { CUSTOM:0 } }, Mask:class {static Type={ELLIPSE:1}}, isValid:v=>!v.disposed,
        rect:(x,y,width,height)=>({x,y,width,height}), winSize:{width:1440, height:720},
        resources:{
            getInfoWithPath:(url,type)=> type===SpriteFrame ? url==='icon/hero/cast10002' :
                type===Texture2D && url==='inkOriginals/10002-stand',
            load:(url,type,cb)=>pending.push({url,type,cb})
        }
    }
    function box(parent, name, x, y, width, height) {
        const node = {name,x,y,width,height,children:[],active:true,
            getChildByName(key) { return this.children.find(n=>n.name===key) },
            destroy() { this.component.disposed = true; this.component.onDestroy() },
            addComponent(type) { return this.component = Object.assign(new type(), {node:this}) },
            setContentSize(w,h) { this.width = w; this.height = h }}
        parent?.children.push(node)
        return node
    }
    const modules = {
        ModuTables:{tables:{roster,medium:[{id:10034}]},uiCopy:copy,formatCopy:(s,v)=>s.replace('{0}',v)},
        MediumGuide:{fieldFor:id=>id===10034 ? {name:'field'} : undefined},
        HeroManager:{default:{getHeroDataById:hero}},
        BrushGlyph:{glyph(){}},
        BrushUi:{theme:{},box,picture:(p,url,...args)=>Object.assign(box(p,url,...args),{url}),
            medallion:(p,k,url)=>box(p,url),surface(){},text:(p,string)=>Object.assign(box(p,'label'),{string}),
            button:(p,k,x,y,w,h,click)=>Object.assign(box(p,k,x,y,w,h),{click})}
    }
    for (const name of ['Paths', 'AtlasUi', 'StandHeight', 'RosterDraw']) {
        const code = fs.readFileSync(path.join(root,'assets/scripts/app',name==='Paths'?'other':'module/pve',name+'.ts'),'utf8')
        const {outputText} = ts.transpileModule(code, {compilerOptions:{
            module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2018,experimentalDecorators:true
        }})
        new Function('cc','exports','require',outputText)(cc, modules[name]={}, k=>modules[path.basename(k)]||{})
    }
    const {portrait, towerPortrait} = modules.AtlasUi
    assert.equal(portrait(null,10002).name, 'icon/hero/cast10002')
    assert.equal(towerPortrait(null,10002).getChildByName('icon/hero/hero10015').url, 'icon/hero/cast10002')
    assert.equal(towerPortrait(null,10003).url, 'icon/hero/hero10003')
    assert.equal(portrait(null,10034).name, 'icon/hero/hero10034')
    assert.equal(portrait(null,10003).name, 'icon/hero/hero10003')
    const Draw = modules.RosterDraw.default
    function checkHeight(node,id,h){
        const [head,foot]=require('../scripts/cast12/stand.json')[id]
        const scale=node.height/1536
        assert(Math.abs(node.width-1024*scale)<.001)
        assert(Math.abs(node.y+(768-head)*scale-(768-86)*h/1536)<.001)
        assert(Math.abs(node.y+(768-foot)*scale-(768-1527)*h/1536)<.001)
    }
    function reveal(id, url, stale=false) {
        const show = new Draw()
        show.done = ()=>{}
        const {painting,ring} = show.feature(id,()=>({}),1440,'reward')
        const {component:art} = painting.children.find(n=>n.name==='drawHero'+id)
        const {url:key,type,cb} = pending.shift()
        assert.equal(key,url)
        assert.equal(type,Texture2D)
        assert.equal(!!ring,id===10034)
        const full = url.endsWith('-stand')
        const tex = {width:1024, height:full?1536:1280, refs:0,
            addRef(){ this.refs++ }, decRef(){ this.refs-- }}
        if (stale) show.done = null
        cb(null,tex)
        if (stale) {
            assert.equal(art.spriteFrame, undefined)
        } else {
            assert.equal(tex.refs,1)
            assert.equal(art.spriteFrame.rect.height, full?1536:511)
            if(full)checkHeight(art.node,id,516)
            else assert.deepEqual([art.node.width,art.node.height],[776,388])
            show.onDestroy()
            assert(art.spriteFrame.disposed)
        }
        assert.equal(tex.refs,0)
    }
    reveal(10002,'inkOriginals/10002-stand')
    reveal(10002,'inkOriginals/10002-stand',true)
    reveal(10034,'inkOriginals/10034-stand')
    reveal(10003,'inkPortrait/10003')
    for (const stale of [false,true]) {
        const parent = box(null,'gallery')
        Draw.inspect(parent,10002,()=>({}))
        Draw.inspect(parent,10002,()=>({}))
        assert.equal(parent.children.length,1)
        assert.equal(pending.length,1)
        const page = parent.getChildByName('rosterPainting')
        const close = page.getChildByName('rosterPaintingBack').click
        const {url,cb} = pending.shift()
        assert.equal(url,'inkOriginals/10002-stand')
        const tex = {width:1024,height:1536,refs:0,addRef(){this.refs++},decRef(){this.refs--}}
        if (stale) close()
        cb(null,tex)
        if (!stale) {
            const art = page.getChildByName('rosterDrawSpotlight').getChildByName('painting').getChildByName('drawHero10002')
            checkHeight(art,10002,620)
            assert.equal(tex.refs,1)
            close()
        }
        assert.equal(tex.refs,0)
        assert.equal(page.active,false)
    }
    const resources=path.join(root,'assets/resources')
    cc.resources.getInfoWithPath=url=>fs.existsSync(path.join(resources,url+'.png'))
    let shared=0
    for (const id of Object.keys(raw)) {
        const h=Object.freeze(hero(id)),original='icon/hero/'+h.res
        const face=towerPortrait(null,id)
        const parent=box(null,'team'),show=Draw.towerViewer(parent,0,0)
        const view=parent.getChildByName('towerViewPainting')
        show(h)
        if (!roster[id].ultimate) {
            assert.equal(face.url,original)
            assert(!view.active)
            continue
        }
        shared++
        assert.equal(face.component.type,cc.Mask.Type.ELLIPSE)
        assert.equal(face.getChildByName(original).url,'icon/hero/cast'+id)
        assert.equal(modules.Paths.towerIcon({...h,res:h.res+'0'}),original+'0')
        assert(view.active)
        view.click()
        assert.equal(pending.shift().url,'inkOriginals/'+id+'-stand')
        const content=parent.getChildByName('rosterPainting').getChildByName('rosterDrawSpotlight')
        const words=content.getChildByName('heroName').children.map(n=>n.string)
        assert(words.includes(h.name)&&words.some(s=>s.includes(roster[id].captions[0])))
        if (id==='10002')assert(words.includes('金砺')&&!words.includes('陆横舟'))
    }
    assert.equal(shared,19)
}

exportsTest().then(()=>{
    rosterTest()
    console.log('Cast portraits OK: isolated export, UUIDs, read-only checks, tower fallback, gallery and recruitment')
}).catch(error=>{ console.error(error); process.exitCode=1 })
