// Run with --write after exporting character rigs. Use DRAGONBONES_RUNTIME
// to point at Creator's extensions/dragonbones/lib/dragonBones.js elsewhere.
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript')
const manifest=require('../docs/modu/cast/motion.json')
const roster=require('../assets/resources/json/modu_roster.json'),units=require('../assets/resources/json/modu_units.json')
const base='assets/scripts/app/model/',directory=base+'hero/'
const costumeId=id=>roster[id]?.costume??id
const source=group=>require('../assets/resources/inkCast/riverPlayers'+(group+1)+'_ske.json')
const rigs=new Map(),lines=[
    '// Generated from docs/modu/cast/motion.json and the 30 fps skeletons.',
    '// Regenerate with node test/jade-gesture.cjs --write after exporting.',
    'export const inkBeats:Record<number,{strike?:number,returnCut?:number,cast:number}> = {'
]
function handAt(clip,frame){
    for(const part of clip.slot.find(s=>s.name==='turnHand').displayFrame){
        if(frame<part.duration)return part.value
        frame-=part.duration
    }
}
// Match loom.py animate(), including Python's rounding on half frames.
for(const [id,m] of Object.entries(manifest)){
    const rig=source(m.group).armature.find(a=>a.name==='h'+id)
    const clips=Object.fromEntries(rig.animation.map(a=>[a.name,a]))
    rigs.set(+id,clips)
    assert.equal(rig.frameRate,30)
    assert(clips.recover&&clips.walk&&clips.cast)
    const beats=[]
    for(const name of ['strike','returnCut','cast']){
        const clip=clips[name]
        if(!clip)continue
        assert.equal(clip.duration,m.actions[name])
        const raw=clip.duration*(name==='cast'?m.accent:Math.max(.25,m.accent-.09))
        const frame=raw%1===.5?2*Math.floor((raw+1)/2):Math.round(raw)
        let t=0
        const keys=clip.bone.find(b=>b.name==='root').translateFrame
        assert(keys.some(row=>{const key=t;t+=row.duration;return key===frame}),rig.name+' '+name)
        assert(handAt(clip,frame)>=0,rig.name+' '+name+' grip')
        beats.push(name+':'+frame)
    }
    lines.push('    '+id+':{'+beats.join(',')+'},')
}
lines.push('}', 'export const inkLengths:Record<number,{strike?:number,returnCut?:number,cast:number}> = {')
for(const id of rigs.keys()){
    const {strike,returnCut,cast}=manifest[id].actions
    lines.push('    '+id+':'+JSON.stringify({strike,returnCut,cast})+',')
}
const path=directory+'InkBeats.ts',content=[...lines,'}',''].join('\n')
if(process.argv.includes('--write'))fs.writeFileSync(path,content)
assert.equal(fs.readFileSync(path,'utf8'),content,'Run node test/jade-gesture.cjs --write')
for(const u of units)assert(rigs.has(costumeId(u.id)))
console.log('Verified exported attack accents and grip slots for',rigs.size,'costumes and',units.length,'playable heroes.')

const engine=process.env.DRAGONBONES_RUNTIME||'/Applications/CocosCreator.app/Contents/Resources/engine/extensions/dragonbones/lib/dragonBones.js'
if(!fs.existsSync(engine)&&!process.env.DRAGONBONES_RUNTIME){
    console.log('Set DRAGONBONES_RUNTIME to exercise the motion and timing tests with Creator.')
    process.exit(0)
}
// The runtime parses the real meshes, samples bones and swaps hand slots.
// Suppress only display primitives so no Cocos scene, texture or GL is needed.
const db=require(engine)
const proxy={dbInit(){},dbClear(){},dbUpdate(){},hasDBEventListener(){return false}}
class TestSlot extends db.Slot { static toString(){return 'TestSlot'} }
class Factory extends db.BaseFactory {
    constructor(){super();this._dragonBones=new db.DragonBones(proxy)}
    _buildArmature(pkg){
        const arm=db.BaseObject.borrowObject(db.Armature)
        arm.init(pkg.armature,proxy,{},this._dragonBones)
        return arm
    }
    _buildSlot(pkg,data,arm){
        const slot=db.BaseObject.borrowObject(TestSlot),display={}
        for(const k of ['_initDisplay','_onUpdateDisplay','_addDisplay','_replaceDisplay','_disposeDisplay',
            '_removeDisplay','_updateZOrder','_updateVisible','_updateBlendMode','_updateColor','_updateFrame',
            '_updateMesh','_updateTransform','_identityTransform','_updateTransformAndMatrix'])slot[k]=()=>{}
        slot.init(data,arm,display,display)
        return slot
    }
    _getSlotDisplay(){return null}
    _buildTextureAtlasData(){return {returnToPool(){}}}
}
const factory=new Factory()
for(const group of new Set(Object.values(manifest).map(m=>m.group)))factory.parseDragonBonesData(source(group))
class Node{
    constructor(){this.activeInHierarchy=true}
    addChild(){}
    setPosition(){}
    setScale(){}
    addComponent(){return {node:this,armature(){return this.rig??=factory.buildArmature(this.armatureName)}}}
    convertToWorldSpaceAR(v,out){return Object.assign(out,v)}
    convertToNodeSpaceAR(v,out){return Object.assign(out,v)}
}
const cc={Node,Component:class {},isValid:()=>true,v2:()=>({x:0,y:0}),
    _decorator:{ccclass:c=>c,property:()=>()=>{}}}
// Keep exercising the DragonBones fallback independently of the shared film player.
const deps={'../SmithRoster':{costumeId,playable:()=>false}}
function load(key,file){
    const code=fs.readFileSync(base+file+'.ts','utf8')
    const js=ts.transpileModule(code,{compilerOptions:{experimentalDecorators:true,
        module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2018}}).outputText
    const exports=deps[key]={}
    new Function('exports','require','cc','dragonBones',js)(exports,id=>deps[id],cc,db)
    return exports
}
const {inkBeats}=load('./InkBeats','hero/InkBeats')
const {inkFoes}=load('./InkBones','hero/InkBones')
load('./InkGesture','hero/InkGesture')
const {gripPosition}=load('../InkRelease','InkRelease')
const Cast=load('./InkCast','hero/InkCast').default
function actor(id,boss=false){
    const cast=new Cast()
    cast.head=new Node()
    cast.dress(String(id),{width:55,height:55},{brush:true,isPause:false},boss)
    return cast
}
for(const {id} of units){
    const cast=actor(id),canvas=new Node(),costume=costumeId(id),clips=rigs.get(costume)
    const gesture=cast.gesture,arm=gesture.armature,current=()=>arm.animation.lastAnimationState
    assert.equal(arm.name,'h'+costume)
    assert.equal(current().name,'arrive')
    for(const attack of ['strike','returnCut','cast']){
        const name=clips[attack]?attack:'cast'
        cast.strike(0,attack==='cast')
        const state=current()
        assert.equal(state.name,name)
        const beat=inkBeats[costume][name]
        cast.update((beat+.001)/arm.armatureData.frameRate)
        assert(cast.attackProgress>0&&cast.attackProgress<1)
        assert.equal(arm.getSlot('turnHand').displayIndex,handAt(clips[name],beat))
        const point=gripPosition(gesture.display,canvas)
        assert(point&&Number.isFinite(point.x)&&Number.isFinite(point.y))
        const paused=state.currentTime
        cast.battle.isPause=true
        cast.update(1)
        assert.equal(state.currentTime,paused)
        cast.battle.isPause=false
        cast.update(state.totalTime)
        cast.update(.06)
        assert.equal(current().name,'recover')
        assert.equal(cast.attackProgress,0)
        assert.equal(gripPosition(gesture.display,canvas),undefined)
        cast.update(current().totalTime)
        cast.update(.01)
        assert.equal(current().name,'idle')
    }
    const resting=current()
    for(let i=0;i<48;i++)cast.update(resting.totalTime/16)
    assert.equal(current(),resting,'idle interrupted by another stance '+id)
    cast.hit()
    assert.equal(current().name,'hurt')
    factory._dragonBones.advanceTime(0)
}
console.log('Verified campaign attack alternation, release grips, pause and recovery on',units.length,'real armatures.')

// Campaign enemies accumulate movement until their actor update. Both the
// normal stride and the shorter boss stride must obey the speed clamps.
for(const group of new Set(Object.values(inkFoes))){
    factory.parseDragonBonesData(require('../assets/resources/inkCast/inkFoes'+(group+1)+'_ske.json'))
}
for(const id of Object.keys(inkFoes)){
    const boss=+id>=90000,cast=actor(id,boss)
    const current=()=>cast.gesture.armature.animation.lastAnimationState
    assert(cast.gesture.monster)
    cast.update(1)
    cast.walk(true,1)
    cast.update(.1)
    const walk=current()
    assert.equal(walk.name,'walk')
    cast.update(.15) // Let the walk fade-in finish before measuring distance.
    const dt=1/30
    for(const factor of [.2,1.3,4]){
        const distance=factor*dt*2*Math.PI*Math.max(16,cast.size)/((boss?4:7)*walk.totalTime)
        cast.walk(true,distance/2)
        cast.walk(true,distance/2)
        const before=walk.currentTime
        cast.update(dt)
        const elapsed=(walk.currentTime-before+walk.totalTime)%walk.totalTime
        assert(Math.abs(elapsed-dt*Math.min(2.5,Math.max(.55,factor)))<1e-5,id+' stride')
    }
    cast.walk(false)
    cast.update(.1)
    assert.equal(current().name,'idle')
    cast.hit()
    assert.equal(current().name,'hurt')
    factory._dragonBones.advanceTime(0)
}
console.log('Verified distance-based walk and stop on',Object.keys(inkFoes).length,'campaign monster armatures.')

// Switch across all six paper meshes, including cuts sharing one mesh.
// Seeking backwards and revisiting a clip must reproduce the same grip.
const stances={breath:0,stride:1,ready:1,coil:2,drive:3,cut:4,recover:1,settle:0,reverse:4,flinch:5,fall:5}
// The regional gods use original painted frames, covered in jade-edges.
for(const {skin:kind} of require('../assets/resources/json/modu_enemies.json').filter(e=>e.id===1)){
    const rig=require('../assets/resources/inkFoes/'+kind+'_ske.json')
    const atlas=require('../assets/resources/inkFoes/'+kind+'_tex.json')
    factory.parseDragonBonesData(rig)
    const arm=factory.buildArmature('abyss_'+kind,rig.name),paper=arm.getSlot('paper')
    arm.clock=null
    assert.equal(paper.rawDisplayDatas.length,6)
    assert.deepEqual(arm.animation.animationNames.slice().sort(),Object.keys(stances).sort())
    const poses={}
    for(const name of [...Object.keys(stances),...Object.keys(stances).reverse()]){
        const i=stances[name],mesh=paper.rawDisplayDatas[i],key='p'+i+'_weapon'
        assert.equal(mesh.name,atlas.SubTexture[i].name)
        assert(mesh.vertices.weight.bones.some(b=>b.name===key),mesh.name+' missing weapon weights')
        const weapon=arm.getBone(key),state=arm.animation.gotoAndStopByTime(name,0)
        const sample=ratio=>{
            const time=state.totalTime*ratio
            state.currentTime=time
            arm.advanceTime(0)
            assert.equal(arm.animation.lastAnimationState,state)
            assert.equal(paper.displayIndex,i,kind+' '+name+' mesh')
            assert(Math.abs(state.currentTime-time)<1e-5)
            const {a,b,c,d,tx,ty}=weapon.globalTransformMatrix
            const point=[a,b,c,d,tx,ty]
            assert(point.every(Number.isFinite),kind+' '+name)
            return point
        }
        const a=sample(0),b=sample(.25),c=sample(.5),d=sample(.99999)
        assert(Math.hypot(c[4]-a[4],c[5]-a[5])>1,kind+' '+name+' stationary grip')
        assert(Math.max(Math.abs(b[1]-a[1]),Math.abs(c[1]-a[1]),Math.abs(d[1]-a[1]))>.001,
            kind+' '+name+' stationary angle')
        assert.deepEqual(sample(.25),b)
        assert.deepEqual(sample(0),a)
        if(poses[name])assert.deepEqual([a,b,c,d],poses[name],kind+' '+name+' replay')
        poses[name]=[a,b,c,d]
    }
    assert.notDeepEqual(poses.cut,poses.reverse)
    factory._dragonBones.advanceTime(0)
}
console.log('Verified six weighted stances and eleven replayable clips on the abyss boss.')

// Featured blades are rigid, with a separate distal marker. Test every
// stance in both time directions and check that the silk follows the body.
for(const [kind,art] of Object.entries(require('../docs/modu/brush/jade/leads.json'))){
    const rig=require('../assets/resources/inkFoes/'+kind+'_ske.json')
    factory.parseDragonBonesData(rig)
    const arm=factory.buildArmature('abyss_'+kind,rig.name)
    arm.clock=null
    for(const [i,pins] of art.pins.entries()){
        const key='p'+i+'_'
        const length=Math.hypot(pins[10]-pins[8],pins[11]-pins[9])*400*art.frames[i][6]
        const state=arm.animation.gotoAndStopByTime('pose'+i,0)
        const get=(name)=>arm.getBone(key+name).globalTransformMatrix
        const tails=[]
        for(const time of [0,.25,.5,.75,.999,.5,0]){
            state.currentTime=time
            arm.advanceTime(0)
            assert.equal(arm.getSlot('paper').displayIndex,i)
            const h=get('weapon'),tip=get('edge')
            assert(Math.abs(Math.hypot(h.tx-tip.tx,h.ty-tip.ty)-length)<.02,kind+' '+i)
            tails.push(get('tail').a)
        }
        assert.equal(tails[0],tails.at(-1))
        assert(new Set(tails).size>2)
    }
    factory._dragonBones.advanceTime(0)
}
console.log('Verified 12 extra weighted poses, rigid blades and follow-through.')
