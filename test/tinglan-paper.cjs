// Real HuntPaper and HuntSheets, with just the Creator resource and sprite APIs stubbed.
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript')
const {PNG}=require('pngjs')
const [{id}]=require('../assets/resources/json/modu_tinglan.json')
const [stage]=require('../assets/resources/json/modu_stage.json')
const root='assets/resources/',base='inkFilms/'+id,live=new Set()
let fail
const cc={
    JsonAsset:class {},Texture2D:class {},Sprite:{SizeMode:{CUSTOM:0}},
    rect:(...args)=>args,isValid:n=>n&&!n.dead,
    SpriteFrame:class {
        constructor(texture,rect){
            const [x,y,w,h]=rect
            assert(rect.every(Number.isInteger)&&x>=0&&y>=0&&x+w<=texture.width&&y+h<=texture.height,texture.path)
            this.path=texture.path
            this.rect=rect
        }
        destroy(){assert(!this.dead);this.dead=true}
    },
    resources:{load(path,type,done){
        if(path===fail)return done(Error('missing '+path))
        const asset={path,addRef(){assert(!live.has(path));live.add(path)},decRef(){assert(live.delete(path))}}
        if(type===cc.JsonAsset)asset.json=JSON.parse(fs.readFileSync(root+path+'.json'))
        else{
            assert.equal(type,cc.Texture2D)
            const {width,height}=PNG.sync.read(fs.readFileSync(root+path+'.png'))
            Object.assign(asset,{width,height})
        }
        done(null,asset)
    }}
}
function box(){
    return {addComponent(type){assert.equal(type,cc.Sprite);return this.sprite={}},
        setContentSize(...size){this.size=size},setAnchorPoint(...anchor){this.anchor=anchor},
        destroy(){this.dead=true}}
}
function load(name,deps){
    const source=fs.readFileSync('assets/scripts/app/module/pve/'+name+'.ts','utf8')
    const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}})
    const api={}
    new Function('exports','require','cc',js.outputText)(api,key=>deps[key],cc)
    return api
}
const paper=load('HuntPaper',{'./TurnTexture':load('TurnTexture'),'./BrushUi':{box},'./HuntSheets':load('HuntSheets'),'./ModuTables':{tables:{stage:[stage]}}})
async function check(){
    const {clips,frames}=JSON.parse(fs.readFileSync(root+base+'.json'))
    const idle=await paper.idleActor({},id,stage.heroHeight)
    assert.deepEqual(live,new Set([base,...clips.breath.map(i=>base+'_'+frames[i][0])]))
    assert.equal(clips.breath.length,stage.restFrames[0])
    const first=idle.node.sprite.spriteFrame
    idle.dispose()
    assert(first.dead&&!live.size)

    fail=base+'_0'
    await assert.rejects(paper.preparePaper([id],[]),/missing inkFilms/)
    assert.equal(live.size,0)
    fail=null
    const team=[10002,id]
    await paper.preparePaper(team,[])
    const [old,hero]=team.map(key=>new paper.PaperActor({},key,stage.heroHeight))
    assert.equal(paper.originalSheet(id).path,'inkOriginals/'+id)
    const ally=old.node.sprite.spriteFrame
    assert.equal(ally.path.split('_')[0],'inkFilms/'+team[0])
    const moves=['breath','flinch','fall','awaken','brightBreath','brightFlinch','brightFall']
    for(const stem of ['tidePalm','tideSea','brightPalm','brightSea'])
        for(const phase of [0,1,2])moves.push(stem+phase)
    for(const name of moves){
        const seq=clips[name]
        assert(new Set(seq).size>1,name)
        seq.forEach((index,i)=>{
            hero.sample(name,/breath$/i.test(name)?(i+.5)/seq.length:i/(seq.length-1))
            const [page,x,y,w,h,px,py]=frames[index],n=hero.node,f=n.sprite.spriteFrame
            assert.equal(f.path,base+'_'+page)
            assert.deepEqual(f.rect,[x,y,w,h])
            assert.deepEqual(n.size,[w,h])
            assert(Number.isFinite(px)&&Number.isFinite(py))
            assert.deepEqual(n.anchor,[px/w,1-py/h])
        })
    }
    // Awakened and ordinary idle loops must sample the same cel as the replay.
    for(const name of ['breath','brightBreath']){
        for(let i=0;i<=1000;i++){
            hero.sample(name,i/1000)
            const size=clips[name].length
            assert.equal(hero.index,Math.min(size-1,Math.floor(i/1000*size)),name+' '+i)
        }
    }
    hero.dispose()
    assert(!ally.dead&&!live.has(base))
    old.dispose()
    assert(ally.dead&&!live.size)
    console.log('HuntPaper',id,moves.length,'clips verified with',team[0])
}
check().catch(error=>{console.error(error);process.exitCode=1})
