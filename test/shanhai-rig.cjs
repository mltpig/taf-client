// Run the battle sampling code on each species. The stub only provides a
// texture rect + sprite; grid generation and frame switching use real code.
const fs=require('node:fs'),ts=require('typescript'),assert=require('node:assert/strict')
const lib={},dir='assets/scripts/app/module/pve/'
let refs=0
const cc={game:{renderType:1,RENDER_TYPE_WEBGL:1},_decorator:{ccclass:T=>T},Component:class {},
    isValid:obj=>!!obj,Sprite:{SizeMode:{CUSTOM:0},Type:{MESH:4,SIMPLE:0}},
    rect:(x,y,width,height)=>({x,y,width,height}),
    SpriteFrame:class {
        constructor(texture,rect){this.texture=texture;this.rect=rect}
        getRect(){return this.rect}
        getOriginalSize(){return this.rect}
        isRotated(){return false}
        getOffset(){return {x:0,y:0}}
        getTexture(){return this.texture}
        textureLoaded(){return true}
        destroy(){assert(!this.vertices)}
    },
    resources:{load(path,type,done){
        const meta=JSON.parse(fs.readFileSync('assets/resources/'+path+'.png.meta','utf8'))
        assert.equal(meta.packable,false)
        done(null,{...meta,addRef(){refs++},decRef(){refs--}})
    }}}
function load(name){
    if(lib[name])return lib[name]
    const opts={module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,experimentalDecorators:true}
    const source=fs.readFileSync(dir+name+'.ts','utf8')
    const code=ts.transpileModule(source,{compilerOptions:opts}).outputText
    const api=lib[name]={}
    new Function('exports','require','cc',code)(api,load,cc)
    return api
}
const stage=require('../assets/resources/json/modu_stage.json')
const styles=require('../assets/resources/json/modu_styles.json')
lib['./ModuTables']={tables:{stage,styles}}
lib['./BrushUi']={box(parent,key,x,y,width,height){
    return {width,height,setAnchorPoint(){},addComponent(){return {node:this,setVertsDirty(){}}},
        setContentSize(w,h){this.width=w;this.height=h},setScale(){}}
}}
lib['./HuntPaper']={idleActor(parent,id){
    const {clips}=require('../assets/resources/inkFilms/'+id+'.json')
    return {node:{},dispose(){},sample(name,t){
        const frames=clips[name]
        this.index=frames[name==='breath'?Math.floor(t*frames.length):Math.round(t*(frames.length-1))]
    }}
}}
const Art=load('./ShanhaiArt').default
const {strikeFrame}=load('./ShanhaiRig')
const action={at:100,end:720,hits:[{at:380}]}
const steps=stage[0].restFrames[0],dt=stage[0].breathMs/1000/steps
assert.equal(steps,32)
assert.equal(strikeFrame(100,380,720,379),6)
assert.equal(strikeFrame(100,380,720,380),7)
assert.equal(strikeFrame(100,380,720,719),15)

function key(art){
    if(art.actor)return art.actor.index
    const {x,y,triangles}=art.sprite.spriteFrame.vertices
    if(![15,16,27,31,43].includes(art.chapter)){
        const rect=art.sprite.spriteFrame.getRect()
        const foot=x.length-8
        assert.equal(x[foot],rect.width/2)
        assert.equal(y[foot],rect.height)
    }
    // Weights must never fold triangles over a joint or reverse the texture.
    for(let i=0;i<triangles.length;i+=3){
        const a=triangles[i],b=triangles[i+1],c=triangles[i+2]
        const area=(x[b]-x[a])*(y[c]-y[a])-(x[c]-x[a])*(y[b]-y[a])
        assert(area<0,'folded grid '+art.chapter+' at '+art.normalFrame)
    }
    return [...x,...y].map(n=>n.toFixed(2)).join(',')
}

async function check(){
    for(let id=1;id<=50;id++){
        const art=new Art()
        await art.load(-id,100,false,true)
        if(id>=31)await art.page('Hit'+(5+Math.floor((id-31)/4)),'hurt')
        const cycle=new Set(),poses=new Set()
        art.update(0)
        const start=key(art)
        for(let i=0;i<steps;i++){cycle.add(key(art));art.update(dt)}
        assert.equal(cycle.size,32,'idle '+id)
        assert.equal(key(art),start,'wrap '+id)
        // 60 Hz. A long render frame or a repeat of the same report
        // timestamp must not trigger an idle update over a contact.
        for(let i=0;i<38;i++){
            art.perform(action,action.at+i*1000/60,0)
            const pose=key(art)
            poses.add(pose)
            art.update(dt)
            assert.equal(key(art),pose)
        }
        assert.equal(poses.size,16,'strike '+id)
        art.perform(action,380,0)
        assert.equal(art.normalFrame,7)
        if(id>=31)assert.equal(art.reaction,4)
        for(let i=1;i<=3;i++){
            art.perform(undefined,0,i)
            if(id>=31)assert.equal(art.reaction,i)
        }
        art.perform(undefined,0,0)
        assert.equal(key(art),start,'resume '+id)
        art.onDestroy()
        const thumb=new Art()
        await thumb.load(-id,80,true,false)
        thumb.update(dt)
        assert(!thumb.mesh&&!thumb.actor)
        thumb.onDestroy()
        assert.equal(refs,0,'texture retention '+id)
    }
    cc.game.renderType=0
    const simple=new Art()
    await simple.load(-41,100,false,true)
    const node=simple.sprite.node
    assert(!simple.sprite.spriteFrame.vertices)
    const angle=node.angle
    simple.perform(action,380,0)
    assert(Number.isFinite(node.angle)&&node.angle!==angle)
    simple.onDestroy()
    assert.equal(refs,0)
    console.log('Shanhai idle/strike: 50 species, 32/16 distinct poses, no inverted triangles, contacts and reactions OK')
}
check().catch(err=>{console.error(err);process.exitCode=1})
