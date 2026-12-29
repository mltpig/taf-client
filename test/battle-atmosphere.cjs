// Exercise the material boundary without a running scene, account or server.
const assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript")
const src=fs.readFileSync(__dirname+"/../assets/scripts/app/module/pve/BattleAtmosphere.ts","utf8")
const {outputText}=ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES2019,module:ts.ModuleKind.CommonJS}})
let effect,complete,created=0,destroyed=0
const cc={
    EffectAsset:class {},Vec2:class {},Vec4:class {},
    game:{renderType:1,RENDER_TYPE_CANVAS:0},
    isValid:v=>v!=null&&!v.disposed,
    resources:{
        get(path,type){assert.equal(path,"inkFx/atmosphere");assert.equal(type,cc.EffectAsset);return effect},
        load(path,type,cb){complete=cb}
    },
    Material:{create(){
        created++
        return {destroy(){assert(!this.disposed);this.disposed=true;destroyed++}}
    }}
}
const api={}
const profileSrc=fs.readFileSync(__dirname+"/../assets/scripts/app/module/pve/SkillFxProfiles.ts","utf8")
const table={}
new Function("exports",ts.transpileModule(profileSrc,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(table)
new Function("exports","cc","require",outputText)(api,cc,name=>{
    assert.equal(name,"./SkillFxProfiles")
    return table
})
const {mountLandscape,battleAtmosphere}=api
const stage={
    parent:{getChildByName:name=>name==="battleView"?root:null},
    convertToWorldSpaceAR(p,out){out.x=p.x+100;out.y=p.y+40;return out}
}
const root={},native={},image={
    node:{width:1440,height:720,convertToNodeSpaceAR(p,out){out.x=p.x-100;out.y=p.y-40;return out}},
    material:native,spriteFrame:{},
    getMaterial(){return this.material},
    setMaterial(i,m){
        assert.equal(i,0)
        return this.material=m===native?m:{setProperty(name,value){this[name]={...value}}}
    }
}
const bell={kind:"ultimate",hero:-10036,at:100,end:1150,hits:[610,610,716,804,900].map(at=>({at,damage:10}))}
const bolt={...bell,hero:10038}
const target={foot:{x:288,y:-58},height:100}
const before=JSON.stringify({bell,bolt,target})
const sample=(time,e=bell)=>battleAtmosphere(stage,e,time,target)
assert.equal(sample(610),false)
mountLandscape(root,image)
assert.equal(sample(610),false)
assert.equal(sample(1200),false)
effect=new cc.EffectAsset()
complete(null,effect)
assert.equal(image.material,native,"late load revived a skipped action")

assert(sample(360))
const mat=image.material
assert(mat.keyLight.z>0&&mat.keyLight.z<.2)
assert(sample(510))
assert(mat.keyLight.z>.5&&mat.keyLight.z<.9)
assert(sample(610))
assert.deepEqual(mat.keyLight,{x:.7,y:.5,z:1,w:1})
assert(mat.pigment.x>0&&mat.pigment.x<1)
const stopped=JSON.stringify(mat)
assert(sample(610))
assert.equal(JSON.stringify(mat),stopped)
assert(sample(695))
assert(mat.keyLight.w<1)
assert(sample(900))
assert.equal(mat.keyLight.w,1)
assert(sample(1110))
assert(mat.keyLight.z<.12)
assert.equal(sample(1180),false)
assert.equal(image.material,native)
assert.equal(created,1)
assert.equal(destroyed,1)

// An expired primary has a bounded fade even if the report reserves a
// longer recovery. A new action, a normal and a reset all replace it safely.
assert(sample(610,{...bell,hits:[{at:610}]}))
assert(sample(900,{...bell,hits:[{at:610}]}))
assert.equal(image.material,native)
assert(sample(610,bolt))
const ink=JSON.stringify(image.material.pigment)
for(const {id} of require('../scripts/load-modu.cjs').tables.units){
    for(const hero of [id,-id]){
        assert(sample(610,{...bell,hero}))
        assert.equal(JSON.stringify(image.material.pigment),ink)
    }
}
assert(sample(610,{...bell,hits:[{at:610,damage:0}]}))
assert.equal(image.material.keyLight.w,0)
assert(sample(610,{...bell,hits:[{at:610,absorbed:10}]}))
assert.equal(image.material.keyLight.w,1)
assert.equal(sample(620,{...bolt,kind:"normal"}),false)
assert.equal(image.material,native)
assert(sample(610))
assert.equal(sample(660,{...bell,hero:-1}),false)
assert.equal(sample(660,{...bell,hero:10005}),false)
assert.equal(image.material,native)
assert(sample(610))
assert.equal(battleAtmosphere(stage,undefined,0),false)
assert.equal(image.material,native)

// The hunt passes the handscroll directly. A different projection moves
// the same reflected light in the texture, without touching the seat.
stage.parent=null
image.node.width=1728
assert(battleAtmosphere(stage,bolt,610,target,root))
assert.equal(image.material.pigment.y,1.2)
assert(Math.abs(image.material.keyLight.x-2/3)<1e-6)
cc.game.renderType=0
assert.equal(battleAtmosphere(stage,bolt,620,target,root),false)
assert.equal(image.material,native)
cc.game.renderType=1
assert(battleAtmosphere(stage,bolt,610,target,root))
effect.disposed=true
assert.equal(battleAtmosphere(stage,bolt,620,target,root),false)
assert.equal(image.material,native)
effect=new cc.EffectAsset()
assert(battleAtmosphere(stage,bell,610,target,root))
image.disposed=true
assert.equal(battleAtmosphere(stage,bell,620,target,root),false)
assert.equal(created,destroyed)
assert.equal(before,JSON.stringify({bell,bolt,target}))
console.log("Battle atmosphere: synchronized light, scene projection, fallback and restoration passed.")
