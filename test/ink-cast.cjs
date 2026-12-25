// Offline source audit. No Creator or browser needed.
const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const fs=require('node:fs')
const json=p=>JSON.parse(fs.readFileSync(p,'utf8'))
const staticRows=name=>Object.values(json('assets/resources/json/static_'+name+'.json'))
const original=json('docs/modu/cast/original.json')
const icons=json('docs/modu/cast/icons.json')
const cast=json('docs/modu/cast/cast.json')
const digest=bytes=>createHash('sha256').update(bytes).digest('base64')
// Per hero: name, original drawing, pose, SHA-256 of the original 2048 rig.
// Only Qin's pin and Shi's sleeve have a second digest for the exact seam
// repairs. The atlas crop dimensions are checked independently below.
const {heroes:sources,paper}=require('./fixtures/ink-cast-sources.json')
function checkHero(h,data,rig){
    const [name,drawing,pose,...allowed]=sources[h.id]
    const label=h.id+' '+name+' ('+drawing+')'
    assert.deepEqual([h.name,data.source,data.name],[name,drawing,pose],label)
    assert.equal(h.res,'hero'+h.id,label)
    assert.deepEqual(icons['assets/resources/icon/hero/'+h.res+'.png'],[drawing,'mounts#1',h.id],label)
    const geometry=JSON.stringify([rig.bone,rig.slot,rig.skin],(k,v)=>k==='width'||k==='height'?undefined:v)
    assert(allowed.includes(digest(geometry)),label+' bones, slots or meshes differ from the original')
}
const ids=new Set()
const meta=(p,m=json(p+'.meta'),png=fs.readFileSync(p))=>{
    const frame=Object.values(m.subMetas)[0]
    assert.equal(m.width,png.readUInt32BE(16),p)
    assert.equal(m.height,png.readUInt32BE(20),p)
    assert.equal(frame.rawTextureUuid,m.uuid,p)
    for(const id of [m.uuid,frame.uuid]){
        assert(!ids.has(id),id)
        ids.add(id)
    }
    return [m.uuid,frame.uuid]
}
assert.equal(Object.keys(original).length,147)
assert.deepEqual(Object.keys(icons).sort(),Object.keys(original).sort())
for(const [p,entry] of Object.entries(original)){
    assert.deepEqual(meta(p),[entry.raw,entry.frame])
    for(const src of icons[p].slice(0,2).filter(Boolean)){
        assert(fs.existsSync('docs/modu/cast/'+src.split('#')[0]+'.png'),src)
    }
}
const heroes=staticRows('hero'),monsters=staticRows('monster')
assert.equal(heroes.length,32)
assert.deepEqual(Object.keys(sources),heroes.map(h=>String(h.id)))
for(const [path,[drawing,,id]] of Object.entries(icons)){
    if(sources[id])assert.equal(drawing,sources[id][1],path)
}
assert.equal(monsters.length,41)
for(const [group,rows,field] of [['hero',heroes,'res'],['monster',monsters,'res'],
    ['monster',staticRows('map_data').concat(staticRows('special_map_data')),'img'],
    ['prop',staticRows('item').filter(i=>i.id!==15015),'img'],['prop',staticRows('ad'),'res']]){
    for(const row of rows) assert(icons['assets/resources/icon/'+group+'/'+row[field]+'.png'],row.name)
}
for(const r of staticRows('item').filter(i=>i.type===5 && i.id!==15015)){
    assert.equal(icons['assets/resources/icon/prop/'+r.img+'.png'][2],Number(JSON.parse(r.value)[0]))
}
const [sheet]=meta('assets/resources/inkCast/troupe.png')
meta('assets/resources/inkCast/15015.png')
for(const name of ['hero','monster','lord','shield']){
    const prefab=json('assets/resources/prefab/fight/'+name+'Item.prefab')
    assert(prefab[1]._components.some(ref=>prefab[ref.__id__].sheet?.__uuid__===sheet))
}
assert(!json('settings/project.json')['excluded-modules'].includes('DragonBones'))
const source=fs.readFileSync('assets/scripts/app/model/hero/InkBones.ts','utf8')
const bones=Object.fromEntries(source.split('export const inkFoes')[0].split('\n')
    .filter(l=>l.trim().startsWith('"')).map(l=>Object.entries(JSON.parse('{'+l.slice(0,-1)+'}'))[0]))
const albums=JSON.parse(source.split('number} = ')[1])
const expected=[...monsters,...staticRows('shield')].map(r=>String(r.id)).concat('lord').sort()
assert.deepEqual(Object.keys(bones).sort(),expected)
assert.deepEqual(Object.keys(cast).sort(),expected.concat(heroes.flatMap(h=>[String(h.id),String(+h.id+100000)])).sort())
const parts=[]
for(const [k,[w,h,...pieces]] of Object.entries(bones)){
    if (k in albums) { assert.equal(pieces.length,0);continue }
    assert.equal(pieces[0][0],'body')
    for(const [name,u,v,a,b,x,y] of pieces){
        assert(u>=2 && v>=2 && u+a<=510 && v+b<=510 && x+a<=w && y+b<=h,k+'/'+name)
        for (const [l,t,r,d] of parts) assert(u+a<=l || v+b<=t || u>=r || v>=d,k+'/'+name)
        parts.push([u,v,u+a,v+b])
    }
}
const gallery={}
new Function('window',fs.readFileSync('docs/modu/cast/steps.js','utf8'))(gallery)
const gunzip=require('node:zlib').gunzipSync
// Check continuous enemy mask coverage, including fine bristles and foil.
function checkEnemyInk(bytes,areas){
    const blocks=[],colors=new Set()
    const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20)
    assert.equal(bytes[25],6)
    for(let i=8;i<bytes.length;){
        const n=bytes.readUInt32BE(i)
        if(bytes.toString('ascii',i+4,i+8)==='IDAT')blocks.push(bytes.subarray(i+8,i+8+n))
        i+=n+12
    }
    const rows=require('node:zlib').inflateSync(Buffer.concat(blocks))
    const alpha=Buffer.alloc(width*height)
    for(let y=0,j=0;y<height;y++){
        assert.equal(rows[j++],0)
        for(let x=0;x<width;x++,j+=4){
            const a=rows[j+3]
            alpha[y*width+x]=a
            if(a)colors.add(rows.readUInt32BE(j)>>>8)
        }
    }
    assert(colors.has(0x171419)&&colors.has(0xe62517))
    assert.equal(digest(alpha),'sYOOEvo00s8av8ahSxh5bmpIQdMIId1/tWGdBt1qdVA=')
    const bodies=areas.filter(a=>/_paper\d\d$/.test(a.name))
    assert.equal(bodies.length,26*12)
    for(const a of bodies){
        let dark=0,red=0
        for(let y=a.y;y<a.y+a.height;y++)for(let x=a.x;x<a.x+a.width;x++){
            const i=y*(width*4+1)+1+x*4
            if(rows[i+3]<100)continue
            if(rows[i]>144&&rows[i+1]<95)red++
            if(rows[i]<70&&rows[i+1]<55)dark++
        }
        assert(red>=6&&dark>red,a.name+' missing black or cinnabar strokes')
    }
}

const folder='assets/resources/inkCast/'
assert.deepEqual(fs.readdirSync(folder).filter(name=>/^riverPlayers[B-D]?_tex\./.test(name)),[],
    'obsolete hero atlas or metadata still in the resources bundle')
const units={}
for (const [index,rows] of [heroes,monsters].entries()){
    const enemy=!!index,prefix=enemy?'inkFoes':'riverPlayers'
    const manifest=json('docs/modu/cast/'+(enemy?'monsters':'motion')+'.json')
    const galleryRows=enemy?gallery.enemies:gallery.roster
    const names=new Set(),moves=new Set()
    const checkMeta=(file,importer)=>{
        const m=json(folder+file+'.json.meta')
        assert.equal(m.importer,importer)
        assert(!ids.has(m.uuid)); ids.add(m.uuid)
        return {__uuid__:m.uuid}
    }
    const readAtlas=name=>{
        const base=name+'_tex',png=folder+base+'.png'
        const ref=checkMeta(base,'dragonbones-atlas'),art=json(folder+base+'.json')
        const settings=json(png+'.meta'),bytes=fs.readFileSync(png)
        meta(png,settings,bytes)
        assert.equal(art.name,name)
        assert.equal(art.imagePath,base+'.png')
        assert.deepEqual([art.width,art.height],[settings.width,settings.height])
        return {ref,settings,bytes,areas:art.SubTexture}
    }
    const book=gallery.books[index],atlas=[],regions=new Map()
    const pages=enemy?['inkFoes']:['paperPlayers','paperPlayersB','paperPlayersC','paperPlayersD']
    assert.equal(book.pages.length,pages.length)
    for(const [i,name] of pages.entries()){
        const {ref,settings,bytes,areas}=readAtlas(name)
        atlas.push(ref)
        assert.equal(settings.genMipmaps,true)
        assert.equal(settings.filterMode,'bilinear')
        assert.deepEqual([settings.width,settings.height],[2048,2048])
        if(enemy)checkEnemyInk(bytes,areas)
        else assert.deepEqual([digest(bytes),digest(JSON.stringify(areas))],paper[name],name)
        assert.deepEqual(book.pages[i].areas,areas)
        assert.deepEqual(Buffer.from(book.pages[i].image.split(',')[1],'base64'),bytes)
        for(const a of areas){
            assert(!regions.has(a.name))
            assert(a.x>0 && a.y>0 && a.x+a.width<settings.width && a.y+a.height<settings.height)
            for(const b of regions.values())if(b.page===i){
                assert(a.x+a.width<=b.x || a.y+a.height<=b.y || a.x>=b.x+b.width || a.y>=b.y+b.height)
            }
            regions.set(a.name,{...a,page:i})
        }
    }
    if(!enemy)assert.equal(regions.size,647)
    const refs=[],armatures=[]
    for(let i=1;i<=(enemy?11:16);i++){
        const file=prefix+i+'_ske'
        refs.push(checkMeta(file,'dragonbones'))
        const batch=json(folder+file+'.json').armature
        let floats=0
        for(const rig of batch)for(const slot of rig.skin[0].slot)for(const m of slot.display)
            floats+=2*m.vertices.length+3*(m.weights.length-m.vertices.length/2)/2
        assert(floats<32768,file)
        armatures.push(...batch)
    }
    assert(gunzip(Buffer.from(book.armatures,'base64')).equals(Buffer.from(JSON.stringify(armatures))))
    for(const unit of enemy?['monster']:['hero','monster']){
        const p=json('assets/resources/prefab/fight/'+unit+'Item.prefab').find(r=>r.sheet)
        assert.deepEqual(p[enemy?'foes':'players'],refs)
        assert.deepEqual(p[enemy?'shadows':'costumes'],enemy?atlas[0]:atlas)
    }
    assert.equal(armatures.length,rows.length)
    assert.equal(galleryRows.length,rows.length)
    const stats={count:0,bones:0,slots:0,vertices:0,actions:0}
    for(const [i,h] of rows.entries()){
        const r=armatures[i],g=galleryRows[i],data=manifest[h.id]
        assert.equal(r.name,(enemy?'m':'h')+h.id)
        assert.equal(data.source,cast[h.id])
        assert.equal(g.name,h.name)
        assert.equal(g.pose,data.name)
        names.add(g.pose)
        assert.equal(data.group,Math.floor(i/(enemy?4:2)))
        if(enemy){
            assert.equal(data.group,albums[h.id])
            assert.equal(!!data.cels,h.type===1||h.type>=5)
            if(data.cels){
                assert.equal(data.source,'night/shadow'+h.id+'#2')
                assert.equal(data.cels,12)
                const paper=r.slot.findIndex(s=>s.name==='inkPaper')
                assert.equal(r.skin[0].slot[paper].display.length,12)
                assert.deepEqual([...data.walk].sort((a,b)=>a-b),[4,5,6,7,8,9,10,11])
                assert(fs.existsSync('docs/modu/cast/'+data.sheet))
                const color=slot=>['rM','gM','bM'].map(channel=>Math.round(slot.color[channel]*2.55))
                assert.deepEqual(color(r.slot[paper]),[255,255,255]) // body ink is baked, veins must not be darkened
                assert.deepEqual(color(r.slot[paper+1]),[224,14,18])
                assert.equal(paper,h.id===50031?9:0)
                if(h.id===50031){
                    assert.equal(g.form,'九尾狐')
                    for(let j=1;j<=9;j++){
                        const name='plume'+j
                        assert.equal(r.slot[j-1].name,name)
                        assert.deepEqual(color(r.slot[j-1]),[26,22,20])
                        assert.equal(r.bone.find(b=>b.name===name).parent,'hip')
                        assert.equal(r.bone.find(b=>b.name===name+'Tip').parent,name)
                        assert.equal(r.skin[0].slot[j-1].display.length,1)
                    }
                }
                if(h.id===50022){
                    assert.equal(g.form,'恶灵')
                    assert.equal(r.bone.find(b=>b.name==='claw').parent,'arm')
                    assert.equal(r.bone.find(b=>b.name==='mane').parent,'head')
                }
                const seq={arrive:[0,1],idle:[1],walk:data.walk,hurt:[3,1],depart:[2]}
                for(const clip of r.animation){
                    assert.equal(clip.slot.length,r.slot.length)
                    assert.deepEqual(clip.slot[paper].displayFrame.map(f=>f.value),seq[clip.name])
                    for(const [ix,t] of clip.slot.entries()){
                        assert.equal(t.displayFrame.reduce((n,k)=>n+k.duration,0),clip.duration)
                        if(ix<paper){
                            assert.deepEqual(t.displayFrame,[{value:0,duration:clip.duration}])
                            if(clip.name==='walk'||clip.name==='idle')for(const key of [t.name,t.name+'Tip']){
                                const turns=clip.bone.find(b=>b.name===key).rotateFrame.map(k=>k.rotate)
                                assert(Math.max(...turns)-Math.min(...turns)>2,key)
                            }
                            continue
                        }
                        for(const [f,k] of t.displayFrame.entries()){
                            if(k.value===-1){
                                assert(ix>paper && clip.name==='depart')
                            }else{
                                const draw=r.skin[0].slot[ix].display[k.value]
                                assert(draw.name.endsWith(String(seq[clip.name][f]).padStart(2,'0')),h.id+'/'+t.name)
                            }
                        }
                    }
                }
            }
            assert.deepEqual([r.aabb.width,r.aabb.height],bones[h.id])
            assert.equal(h.type===3,/^(ivory[12]|shade-river)#/.test(data.source))
        }else{
            checkHero(h,data,r)
            assert.equal(g.id,h.id)
            assert.equal(g.normal,h.normalSkill)
            assert.equal(data.views,'views/turn'+h.id+'.png')
            assert.equal(data.page,Math.floor(i/8))
            assert(fs.existsSync('docs/modu/cast/'+data.views))
            assert(fs.existsSync('docs/modu/cast/'+data.views.replace('.png','.txt')))
            assert.equal(r.slot.filter(s=>s.displayIndex===-1).length,6)
            assert.equal(g.handwork,data.handwork)
            assert.equal(g.accent,data.accent)
            moves.add(data.handwork)
            assert.equal(g.major,h.initiativeSkill)
            assert.equal(cast[h.id+100000],cast[h.id])
        }
        for(const ext of ['txt','png'])assert(fs.existsSync('docs/modu/cast/'+data.source.split('#')[0]+'.'+ext))
        const seen=new Set()
        for(const b of r.bone){
            if(b.parent)assert(seen.has(b.parent))
            assert(!seen.has(b.name));seen.add(b.name)
        }
        assert.equal(data.bones,r.bone.length)
        assert.equal(data.slots,r.slot.length)
        assert(data.slots>=2 && data.bones>=(enemy?8:18))
        const skinWeight=new Map()
        let total=0
        for(const s of r.skin[0].slot)for(const [view,mesh] of s.display.entries()){
            const n=mesh.vertices.length/2,area=regions.get(mesh.name)
            const turned=s.name.startsWith('turn')
            assert.equal(area.page,enemy?0:data.page)
            if(data.cels){
                assert(s.display.length<=12)
                assert.equal(r.slot.find(k=>k.name===s.name).parent,'root')
            }else assert.equal(s.display.length,turned?3:1)
            if(turned)assert.equal(mesh.name,r.name+'_v'+view+'_'+s.name.slice(4))
            assert.equal(mesh.type,'mesh')
            assert.equal(mesh.width,area.width)
            assert.equal(mesh.height,area.height)
            assert.equal(mesh.uvs.length,n*2)
            assert(mesh.uvs.every(v=>v>=0 && v<=1))
            assert(mesh.triangles.length%3===0 && mesh.triangles.every(v=>v>=0 && v<n))
            const bind=new Set(mesh.bonePose.filter((_,i)=>i%7===0))
            let k=0
            for(let v=0;v<n;v++){
                const count=mesh.weights[k++]
                assert(count>=1 && count<=(enemy?3:5))
                let sum=0
                for(let j=0;j<count;j++){
                    const bone=mesh.weights[k++]
                    assert(r.bone[bone] && bind.has(bone))
                    const name=r.bone[bone].name
                    skinWeight.set(name,(skinWeight.get(name)||0)+mesh.weights[k])
                    sum+=mesh.weights[k++]
                }
                assert(Math.abs(sum-1)<.00003)
            }
            assert.equal(k,mesh.weights.length)
            total+=n
        }
        assert.equal(total,data.vertices)
        if(!enemy){
            const move=r.animation.find(a=>a.name==='cast')
            const cuts=move.slot.find(s=>s.name==='turnHand').displayFrame
            assert.deepEqual([...new Set(cuts.map(k=>k.value))].sort(),[-1,0,1,2])
            let frame=0
            assert.deepEqual(cuts.map(f=>{frame+=f.duration;return [frame-f.duration,f.value]}),data.cuts)
            for(const view of [0,1,2])for(const joint of ['Shoulder','Elbow','Wrist','Index','Thumb','Sleeve','Prop']){
                const name='v'+view+'_'+joint
                assert(skinWeight.get(name)>0,h.id+'/'+name)
                const keys=move.bone.find(t=>t.name===name).rotateFrame
                assert(keys.some(f=>Math.abs(f.rotate)>.01),h.id+'/'+name)
            }
            for(const side of ['lead','support'])for(const [j,parent] of Object.entries({
                Shoulder:'ribs',Elbow:side+'Shoulder',Wrist:side+'Elbow',Index:side+'Wrist',Thumb:side+'Wrist'
            })){
                const name=side+j
                assert.equal(r.bone.find(b=>b.name===name).parent,parent,h.id+'/'+name)
                assert(skinWeight.get(name)>.5,h.id+'/'+name)
                const keys=move.bone.find(t=>t.name===name).rotateFrame
                assert.equal(keys.length,move.duration+1)
                assert(keys.some(f=>Math.abs(f.rotate)>.1),h.id+'/'+name)
                assert(keys[0].rotate===0 && keys.at(-1).rotate===0)
            }
        }
        const required=['idle','walk','arrive','hurt','depart']
        if(!enemy)required.push('cast','poise','recover',...(h.normalSkill?['strike','returnCut']:[]))
        assert.deepEqual(r.animation.map(a=>a.name).sort(),required.sort())
        for(const a of r.animation){
            assert.equal(a.duration,data.actions[a.name])
            if(!enemy){
                assert.equal(a.slot.length,r.slot.length)
                for(const s of a.slot){
                    assert.equal(s.displayFrame.reduce((sum,f)=>sum+f.duration,0),a.duration)
                    if(!['cast','strike','returnCut'].includes(a.name))
                        assert(s.displayFrame.every(f=>f.value===(s.name.startsWith('turn')?-1:0)))
                }
            }
            for(const t of a.bone){
                assert(seen.has(t.name))
                for(const frames of [t.rotateFrame,t.translateFrame].filter(Boolean)){
                    assert.equal(frames.reduce((s,f)=>s+f.duration,0),a.duration)
                }
            }
        }
        stats.count++;stats.bones+=data.bones;stats.slots+=data.slots;stats.vertices+=total;stats.actions+=r.animation.length
    }
    assert.equal(names.size,rows.length)
    if(!enemy)assert.equal(moves.size,rows.length)
    units[prefix]=stats
}
console.log('Ink cast passed',{icons:Object.keys(icons).length,units,avatars:Object.keys(cast).length})
