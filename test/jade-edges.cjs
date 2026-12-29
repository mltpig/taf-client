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

// Hand-inked prop spans can change with foreshortening and the position
// of the guide hand. Check the actual paint and the held-to-empty handoff.
const spans={
    rain:[104,106],hammer:[87,89],fist:[6,14],lance:[51,80],
    halberd:[55,76],sheath:[16,73],arrow:[5,68],needle:[22,24],wheel:[20,22],seal:[13,16]
}
const launches=new Set(['arrow','needle','wheel','seal'])
// These two objects are cut rigidly from the neutral drawing. The others
// use the same painted hand / emitting triangles as the existing ritual.
const rods={spear:Math.hypot(3,56),brush:Math.hypot(55,64)}
const stages=require('../assets/resources/json/modu_stage.json')[0].normalFrames
let normals=0,ordinary=0
function checkNormal({art,id,routine},film){
    const images=[],drawn=new Set(),strikes=new Set()
    for(const name of routine){
        const phases=[0,1,2].map(i=>film.clips[name+i]),ids=phases.flat()
        assert.deepEqual(phases.map(a=>a.length),stages,name)
        assert.equal(ids[0],film.clips.breath[0],name+' changed costume on entry')
        assert.equal(ids.at(-1),film.clips.breath[0],name+' changed costume on exit')
        const before=film.frames[phases[0].at(-1)],hit=film.frames[phases[1][0]]
        assert(!strikes.has(phases[1][0]),name+' reused the previous contact')
        strikes.add(phases[1][0])
        assert(new Set(ids).size>=ids.length-3,name+' repetitive attack')
        assert.equal(phases[1].at(-1),phases[2][0],name+' broken follow-through')
        if(launches.has(art)){
            assert.notEqual(phases[0].at(-1),phases[1][0],name+' prop never leaves the hand')
            for(let j=7;j<11;j++){
                const k=j%2?5:6
                assert(Math.abs(before[j]-before[k]-hit[j]+hit[k])<.02,name+' jump on release')
            }
        }else assert.equal(phases[0].at(-1),phases[1][0],name+' gap before contact')
        if(spans[art]&&!launches.has(art)){
            assert(Math.abs((hit[6]-hit[10])/film.height-.55)<.01,name+' strike height')
            assert(hit[9]-hit[5]>.4*film.height,name+' short strike')
        }
        for(const [n,i] of ids.entries()){
            const [p,x,y,w,h,px,py,gx,gy,tx,ty]=film.frames[i]
            if(n===0||n===ids.length-1)continue
            assert(!film.clips.breath.includes(i),name+' placeholder idle at '+n)
            assert([px,py,gx,gy,tx,ty].every(Number.isFinite),name+' missing pin '+n)
            const span=Math.hypot(tx-gx,ty-gy)
            if(spans[art]){
                const [lo,hi]=spans[art]
                assert(span>=lo&&span<=hi,name+' painted span '+span)
            }else if(rods[art]){
                assert(Math.abs(span-rods[art])<.02,name+' bent shaft')
            }else{
                const [,,,,,,,u,v,a,b]=film.frames[film.clips.ritual[0]]
                const length=Math.hypot(a-u,b-v)
                // The plucking hand travels along the strings. The other
                // emitters only move by the flex of a hand or a short chain.
                if(art==='lute')assert(span>=length*.65&&span<length*1.6,name+' off strings')
                else assert(Math.abs(span-length)<2,name+' changed painted prop span '+span)
            }
            drawn.add(i)
            const page=images[p]??=PNG.sync.read(fs.readFileSync('assets/resources/inkFilms/'+id+'_'+p+'.png'))
            function near(u,v,r){
                for(let a=Math.max(0,Math.floor(u-r));a<Math.min(w,u+r);a++)
                    for(let b=Math.max(0,Math.floor(v-r));b<Math.min(h,v+r);b++)
                        if(page.data[4*((b+y)*page.width+a+x)+3]>30)return true
                return false
            }
            assert(near(gx,gy,2),name+' grip off drawing '+n)
            if(!launches.has(art))assert(near(tx,ty,3),name+' tip off drawing '+n)
            else if(n===stages[0]-1)assert(near(tx,ty,art==='wheel'?9:4),name+' missing loaded prop')
        }
        normals++
        ordinary+=ids.length
    }
    return drawn
}

// Keep the rigid prop test for all unmodified attacks and original costumes.
let checked=0,rituals=0
for(const style of styles){
    const {id,folio,routine,finisher}=style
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
    if(film.edition==='ink12'){
        // Whole poses use perspective and hand changes. The source of truth
        // for the painted grip and edge is the registered drawing itself.
        assert(id>0&&require('../scripts/cast12/marks.json')[id])
        const used=new Set(),paint=[]
        for(const index of film.frames.keys()){
            const [p,x,y,w,h,,,gx,gy,tx,ty]=film.frames[index]
            const img=paint[p]??=PNG.sync.read(fs.readFileSync('assets/resources/inkFilms/'+id+'_'+p+'.png'))
            for(const [u,v] of [[gx,gy],[tx,ty]]){
                assert(Number.isInteger(u)&&u>=0&&u<w&&Number.isInteger(v)&&v>=0&&v<h,id+' invalid point '+index)
                assert(img.data[4*((y+v)*img.width+x+u)+3]>60,id+' registration off paint '+index)
            }
        }
        for(const key of routine){
            const [a,b,c]=[0,1,2].map(i=>film.clips[key+i])
            assert.deepEqual([a.length,b.length,c.length],stages)
            assert.equal(a[0],film.clips.breath[0])
            assert.equal(c.at(-1),a[0])
            assert.equal(a.at(-1)!==b[0],launches.has(style.art),key+' release')
            assert.equal(b.at(-1),c[0])
            const frames=a.slice(1).concat(b,c.slice(0,-1))
            const drawings=new Set(frames)
            assert.equal(drawings.size,8,key+' requires eight attack drawings')
            for(const j of drawings){
                assert(!film.clips.breath.includes(j)&&!used.has(j),key+' reused idle or another attack')
                used.add(j)
            }
            const [,,,,,px,py,,,tx,ty]=film.frames[b[0]]
            assert(tx>px,key+' release behind actor')
            if(['rain','hammer','lance','halberd','sheath','fist'].includes(style.art)){
                assert((tx-px)/film.height>.35,key+' insufficient reach')
                assert(Math.abs((py-ty)/film.height-.56)<.24,key+' strike outside torso')
            }
            normals++
            ordinary+=a.length+b.length+c.length
        }
        continue
    }
    if(id< -1)continue
    const drawn=id>0?checkNormal(style,film):new Set()
    for(const i of drawn)newlyBaked.add(i)
    for(const [name,frames] of Object.entries(film.clips)){
        if(name==='ritual')continue
        const regular=routine.some(k=>[k+'0',k+'1',k+'2'].includes(name))
        for(const i of frames)if(!regular||!drawn.has(i))newlyBaked.delete(i)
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

console.log('Verified',normals,'hero attacks with',ordinary,'exposures.')
