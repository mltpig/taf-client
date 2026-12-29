// node scripts/medium-roster/paper-test.cjs
// Run real HuntPaper, HuntSheets and MediumRosterTrial with just the Creator
// resource, sprite and coordinate APIs simulated. No service or progress data.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict')
const {createHash} = require('node:crypto'), {PNG} = require('pngjs'), ts = require('typescript')
const assets = path.resolve(__dirname,'../../assets')
const res = assets+'/resources/', scripts = assets+'/scripts/app/module/pve/'
const read = file=>JSON.parse(fs.readFileSync(file))
const table = key=>read(res+'json/modu_'+key+'.json')
const [stage] = table('stage'), ids = [10035,10036,10037,10038,10039]
const live = new Set(), sprites = new Set(), scheduled = new Set()
let missing

const cc = {
    JsonAsset:class {}, Texture2D:class {}, Sprite:{SizeMode:{CUSTOM:0}},
    isValid:n=>n&&!n.dead, rect:(...a)=>a, v2:(x,y)=>({x,y}),
    SpriteFrame:class {
        constructor(texture,rect){
            const [x,y,w,h]=rect
            assert(live.has(texture.path) && x>=0 && y>=0 && w>0 && h>0 &&
                x+w<=texture.width && y+h<=texture.height,texture.path+' '+rect)
            this.path=texture.path
            this.rect=rect
            sprites.add(this)
        }
        destroy(){assert(sprites.delete(this),'double frame release')}
    },
    resources:{load(key,type,done){
        // A failed page returns before the remaining successful callbacks.
        if(key===missing) return queueMicrotask(()=>done(Error('missing '+key)))
        const asset={
            path:key,
            addRef(){assert(!live.has(key),'duplicate load '+key);live.add(key)},
            decRef(){assert(live.delete(key),'double release '+key)}
        }
        if(type===cc.JsonAsset) asset.json=read(res+key+'.json')
        else {
            assert.equal(type,cc.Texture2D)
            const png=fs.readFileSync(res+key+'.png')
            asset.width=png.readUInt32BE(16)
            asset.height=png.readUInt32BE(20)
        }
        setImmediate(()=>done(null,asset))
    }}
}
function box(){
    return {
        addComponent(type){
            assert.equal(type,cc.Sprite)
            return this.sprite={
                schedule(fn){scheduled.add(fn);this.tick=fn},
                unschedule(fn){assert(scheduled.delete(fn))}
            }
        },
        setContentSize(...size){this.size=size}, setAnchorPoint(...anchor){this.anchor=anchor},
        convertToWorldSpaceAR:v=>v, destroy(){this.dead=true}
    }
}
function load(name,deps={}){
    const source=fs.readFileSync(scripts+name+'.ts','utf8')
    const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}})
    const api={}
    new Function('exports','require','cc',js.outputText)(api,key=>deps[key],cc)
    return api
}
const trial=load('MediumRosterTrial')
const paper=load('HuntPaper',{'./BrushUi':{box},'./HuntSheets':load('HuntSheets'),'./ModuTables':{tables:{stage:[stage]}}})
const metaFiles = new Set([scripts+'MediumRosterTrial.ts.meta',res+trial.mediumRosterTable+'.json.meta'])
const pageHashes = new Map(), cellHashes = new Map()
function remember(map,digest,file){
    assert(!map.has(digest),file+' duplicates '+map.get(digest))
    map.set(digest,file)
}
const hash = bytes=>createHash('sha256').update(bytes).digest('hex')
function texture(key,icon=false){
    const file=res+key+'.png', bytes=fs.readFileSync(file)
    const meta=read(file+'.meta')
    metaFiles.add(file+'.meta')
    remember(pageHashes,hash(bytes),file)
    assert.equal(meta.type,icon?'sprite':'raw',file)
    assert.equal(meta.width,bytes.readUInt32BE(16),file)
    assert.equal(meta.height,bytes.readUInt32BE(20),file)
    if(icon){
        const frame=meta.subMetas[path.basename(key)]
        assert.equal(frame.rawTextureUuid,meta.uuid,key)
        assert.equal(frame.width,meta.width,key)
        assert.equal(frame.height,meta.height,key)
    }
    return bytes
}
function checkRegistry(){
    // Check both texture UUIDs and sprite sub-assets. rawTextureUuid is a
    // reference, so only actual UUID declarations count toward collisions.
    const seen = new Map()
    function visit(info,file,sub=''){
        assert(info.uuid,file+sub+' missing UUID')
        remember(seen,info.uuid,file+sub)
        for(const [key,child] of Object.entries(info.subMetas||{}))visit(child,file,sub+'#'+key)
    }
    for(const file of metaFiles) visit(read(file),file)
    let metacount=0
    for(const name of fs.readdirSync(assets,{recursive:true})){
        if(!name.endsWith('.meta')) continue
        metacount++
        const file=path.join(assets,name)
        if(metaFiles.has(file))continue
        // Existing assets may have older nested subMeta formats.
        JSON.parse(fs.readFileSync(file),(key,value)=>{
            if(key==='uuid')assert(!seen.has(value),file+' reuses '+seen.get(value))
            return value
        })
        if(file.endsWith('.png.meta') && fs.existsSync(file.slice(0,-5))){
            const digest=hash(fs.readFileSync(file.slice(0,-5)))
            assert(!pageHashes.has(digest),file+' same PNG as '+pageHashes.get(digest))
        }
    }
    console.log(seen.size+' UUIDs checked against '+metacount+' asset metas, '+pageHashes.size+' distinct PNG files')
}

function checkFilm(id){
    const art=trial.mediumArt(id)
    assert.deepEqual(art,trial.mediumArt(-id))
    metaFiles.add(res+art.film+'.json.meta')
    const film=read(res+art.film+'.json'), {height,frames,pages,clips}=film
    assert(height>0 && Number.isInteger(pages) && pages>0,String(id))
    assert.equal(frames.length,96,id+' original frames')
    const lengths={awaken:16}
    for(const bright of [false,true]){
        const names=trial.mediumClips(bright)
        ;[names.idle,names.hurt,names.fall].forEach((key,i)=>lengths[key]=stage.restFrames[i])
        stage.normalFrames.forEach((n,i)=>lengths[names.normal+i]=n)
        stage.ultimateFrames.forEach((n,i)=>lengths[names.ultimate+i]=n)
        assert.equal(new Set(clips[names.idle]).size,8,id+' '+names.idle)
    }
    assert.equal(Object.keys(lengths).length,19)
    assert.deepEqual(Object.keys(clips).sort(),Object.keys(lengths).sort())
    for(const [name,seq] of Object.entries(clips)){
        const label=id+' '+name
        assert.equal(seq.length,lengths[name],label)
        assert(seq.every(i=>Number.isInteger(i)&&frames[i]),label+' missing cel')
        assert(new Set(seq).size>1,label+' static')
    }
    assert.equal(new Set(clips.awaken).size,16,id+' awakening')
    assert.equal(new Set(Object.values(clips).flat()).size,frames.length,id+' unused frame')
    for(const key of ['icon','stand','source','circle','ward','wave'])texture(art[key],key==='icon')
    assert.equal(new Set(frames.map(row=>row[0])).size,pages,id+' unused page')
    for(let page=0;page<pages;page++){
        const png=PNG.sync.read(texture(art.film+'_'+page))
        frames.forEach((row,i)=>{
            const [p,x,y,w,h,px,py]=row, name=id+' frame '+i
            assert(row.length===11 && Number.isInteger(p) && p>=0 && p<pages,name)
            if(p!==page)return
            assert([x,y,w,h].every(Number.isInteger) && w>0 && h>0 && x>=0 && y>=0 &&
                x+w<=png.width && y+h<=png.height,name+' crop '+row)
            // Coordinates are local to the crop. A lifted figure can leave
            // its projected foot below the bottom of the cut-out.
            assert(Number.isFinite(px) && px>=-.25*height && px<=w+.25*height &&
                Number.isFinite(py) && py>=.35*h && py<=h+.85*height,name+' foot '+[px,py])
            const pixels=Buffer.alloc(w*h*4)
            for(let j=0;j<h;j++){
                const start=((y+j)*png.width+x)*4
                png.data.copy(pixels,j*w*4,start,start+w*4)
            }
            let visible=0
            for(let j=3;j<pixels.length;j+=4)if(pixels[j]>=32)visible++
            assert(visible>w*h*.005,name+' empty or near empty')
            remember(cellHashes,w+'x'+h+' '+hash(pixels),name)
        })
    }
    return film
}
function clear(){
    assert.deepEqual([...live],[],'assets left after release')
    assert.equal(sprites.size,0,'sprite frames left after release')
    assert.equal(scheduled.size,0,'idle callback left after release')
}
async function preview(id,film){
    const base=trial.mediumArt(id).film
    const idlePages=new Set([base,...film.clips.breath.map(i=>base+'_'+film.frames[i][0])])
    const idle=()=>paper.idleActor({},id,stage.heroHeight)
    missing=base
    await assert.rejects(idle(),/missing inkFilms/)
    clear()
    missing=base+'_0'
    await assert.rejects(paper.preparePaper([id],[]),/missing inkFilms/)
    clear()
    missing=undefined
    const [a,b]=await Promise.all([idle(),idle()])
    assert.deepEqual(live,idlePages)
    const first=a.node.sprite.spriteFrame
    assert.equal(first,b.node.sprite.spriteFrame)
    const menu=new paper.PaperActor({},id,stage.heroHeight,true)
    menu.node.sprite.tick(stage.breathMs/4000)
    assert.equal(menu.index,Math.floor(stage.restFrames[0]/4))
    a.dispose();b.dispose()
    assert(sprites.has(first))
    await paper.preparePaper([id],[])
    const actor=new paper.PaperActor({},id,stage.heroHeight)
    actor.sample('awaken',.5)
    actor.dispose()
    assert.deepEqual(live,idlePages)
    assert(sprites.has(first))
    menu.dispose()
    clear()
}
function checkActor(actor,id,film){
    const {film:base,source}=trial.mediumArt(id)
    assert.equal(paper.originalSheet(id).path,source)
    assert.equal(actor.zoom,stage.heroHeight/film.height)
    const canvas={convertToNodeSpaceAR:v=>v}
    for(const [name,seq] of Object.entries(film.clips)){
        const loop=/breath$/i.test(name)
        seq.forEach((index,i)=>{
            const t=loop?(i+.5)/seq.length:i/(seq.length-1)
            const row=actor.sampleCurrent(name,t)
            assert.deepEqual(row,film.frames[index])
            const [p,x,y,w,h,px,py]=row, n=actor.node, f=n.sprite.spriteFrame
            assert.equal(actor.index,i)
            assert.equal(f.path,base+'_'+p)
            assert.deepEqual(f.rect,[x,y,w,h])
            assert.deepEqual(n.size,[w,h])
            assert.deepEqual(n.anchor,[px/w,1-py/h])
            for(const [key,k] of [['weapon',7],['edge',9]]){
                const expected=row[k]==null||row[k+1]==null?null:{x:row[k]-px,y:py-row[k+1]}
                assert.deepEqual(actor.grip(canvas,key),expected)
            }
        })
        if(loop)for(let j=0;j<=1000;j++){
            actor.sample(name,j/1000)
            assert.equal(actor.index,Math.min(seq.length-1,Math.floor(j/1000*seq.length)))
        }
    }
}
async function main(){
    const rows=read(res+trial.mediumRosterTable+'.json')
    assert.deepEqual(rows.map(row=>row.id),ids)
    const roster=table('roster'), styles=table('styles'), units=table('units')
    const films=new Map()
    for(const id of ids){
        assert(!roster[id] && !styles.some(u=>u.id===id) && !units.some(u=>u.id===id),id+' already live')
        const film=checkFilm(id)
        films.set(id,film)
        await preview(id,film)
    }
    checkRegistry()
    await paper.preparePaper([10002,...ids],[])
    const ally=new paper.PaperActor({},10002,stage.heroHeight)
    const frame=ally.node.sprite.spriteFrame
    assert(frame.path.startsWith('inkFilms/10002_'))
    for(const [id,film] of films){
        const actor=new paper.PaperActor({},id,stage.heroHeight)
        checkActor(actor,id,film)
        actor.dispose()
        assert(!live.has(trial.mediumArt(id).film) && sprites.has(frame))
        console.log('HuntPaper',id,film.pages+' pages, '+film.frames.length+' cels, '+Object.keys(film.clips).length+' clips')
    }
    ally.dispose()
    clear()
    console.log(cellHashes.size+' unique cut-outs, preview, failed loads, retry, shared frames and release verified')
}
main().catch(error=>{console.error(error);process.exitCode=1})
