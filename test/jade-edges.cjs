// Portable source and baked geometry checks. No Creator runtime needed.
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript')
const {execFileSync}=require('node:child_process')
const {clipFor,posesFor}=require('./jade-gods.cjs')
const {PNG}=require('pngjs')
const manifest=require('../docs/modu/cast/motion.json')
const roster=require('../assets/resources/json/modu_roster.json')
const styles=require('../assets/resources/json/modu_styles.json'),enemies=require('../assets/resources/json/modu_enemies.json')
execFileSync(process.execPath,[require.resolve('../scripts/jade-edges.cjs'),'--check'])
const src=fs.readFileSync(require.resolve('../assets/scripts/app/model/hero/InkEdges.ts'),'utf8')
const edges={}
new Function('exports',ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(edges)
const lengths=new Map()
let props=0
for(const [key,entry] of Object.entries(manifest)){
    const sheet=require('../assets/resources/inkCast/riverPlayers'+(entry.group+1)+'_ske.json')
    const rig=sheet.armature.find(a=>a.name==='h'+key)
    const vectors=edges.inkEdges[rig.name]
    assert.equal(vectors.length,3)
    lengths.set(+key,vectors.map(([x,y],i)=>{
        const prop=rig.bone.find(b=>b.name==='v'+i+'_Prop')
        assert(Math.abs(Math.hypot(x,y)-prop.length)<.006,rig.name+' '+prop.name)
        props++
        return prop.length/rig.aabb.height
    }))
}

// Verify the actual paint beneath both hand and weapon tip in foot space.
function checkCast(id,film){
    const clip=clipFor(id),poses=film.clips[clip],images=[]
    assert.equal(poses?.length,posesFor(id),'missing '+clip+' '+id)
    function marks(index){
        const [p,x,y,w,h,px,py,gx,gy,tx,ty]=film.frames[index]
        const img=images[p]??=PNG.sync.read(fs.readFileSync('assets/resources/inkFilms/'+id+'_'+p+'.png'))
        for(const [label,u,v] of [['grip',gx,gy],['tip',tx,ty]]){
            assert(Number.isFinite(u)&&Number.isFinite(v)&&u>=0&&u<w&&v>=0&&v<h,id+' frame '+index+' invalid '+label)
            const alpha=img.data[4*((y+Math.floor(v))*img.width+x+Math.floor(u))+3]
            assert(alpha>0,id+' frame '+index+' misses '+label+' at '+u+','+v)
        }
        return [gx-px,py-gy,tx-px,py-ty]
    }
    const path=poses.map(marks)
    // Compare in foot space so changing the crop or sliding the whole
    // sprite cannot stand in for a wrist turn and a return to guard.
    const [x,y,u,v]=path[0]
    const reach=path.map(([gx,gy,tx,ty])=>Math.hypot(gx-x,gy-y,tx-u,ty-v))
    if(id< -1){
        // New gods use cel exposures and body landmarks. Neither a rigid
        // weapon length nor a unique drawing per frame is required.
        for(const i of film.frames.keys())marks(i)
        assert(Math.max(...reach)>.025*film.height,id+' missing gesture')
        assert(path.slice(15,25).some(p=>Math.hypot(...p.map((v,i)=>v-path[14][i]))>.05*film.height),
            id+' no motion between contacts')
        return new Set(poses)
    }
    if(id===-1){
        // The raised axe clears the shoulders before striking the ground.
        assert(path.slice(10,15).every(p=>p[3]>film.height),'axe never rose above the giant')
        assert(path.slice(15,21).every(p=>p[3]<film.height*.25),'axe did not land')
        assert(reach[21]<.02*film.height,'boss failed to return')
        return new Set() // retain the rigid weapon checks on all axe frames
    }
    assert(Math.max(...reach)>.025*film.height&&reach.at(-1)<.02*film.height,id+' missing gesture or return')
    assert(path.some(([gx,gy,tx,ty])=>Math.hypot(tx-gx-u+x,ty-gy-v+y)>1),id+' hand and edge move as one rigid offset')
    return new Set(poses)
}

// Preserve the original rigid prop lengths for every existing attack.
let checked=0,rituals=0
for(const {id,folio,routine,finisher} of styles){
    const film=require('../assets/resources/inkFilms/'+id+'.json')
    const sizes=id>0?lengths.get(roster[id].costume||id).slice():[]
    for(const kind of [folio,id===-1&&enemies.find(e=>-e.id===id)?.skin].filter(Boolean)){
        const rig=require('../assets/resources/inkFoes/'+kind+'_ske.json').armature[0]
        for(const bone of rig.bone)if(bone.name.endsWith('_weapon'))sizes.push(bone.length/400)
    }
    for(const clip of [...routine,finisher]){
        const strike=film.frames[film.clips[clip+1][0]]
        assert(strike.length===11&&strike.slice(7).every(Number.isFinite),clip+' contact marks')
    }
    const newlyBaked=checkCast(id,film)
    rituals+=film.clips[clipFor(id)].length
    if(id< -1)continue
    for(const [name,frames] of Object.entries(film.clips)){
        if(name!=='ritual')for(const i of frames)newlyBaked.delete(i)
    }
    for(const [index,frame] of film.frames.entries()){
        if(newlyBaked.has(index))continue
        const marks=frame.slice(7)
        if(marks.every(n=>n===null))continue
        assert.equal(marks.length,4)
        assert(marks.every(Number.isFinite),id+' incomplete weapon marks')
        const [x,y,tx,ty]=marks,span=Math.hypot(tx-x,ty-y)
        assert(sizes.some(n=>Math.abs(n*film.height-span)<.02),id+' weapon span '+span)
        checked++
    }
}
console.log('Verified',props,'source prop vectors,',checked,'rigid weapon spans and',rituals,'casting poses.')
