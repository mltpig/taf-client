// No Cocos or network required. Use the real installed Luban rows.
const assert=require('node:assert/strict'),fs=require('fs'),ts=require('typescript')
const {gods,god,clipFor,posesFor}=require('./jade-gods.cjs')
const {PNG}=require('pngjs')
const data=require('../scripts/load-modu.cjs')
const load=(name,deps={},cc={v2:(x,y)=>({x,y})})=>{
    const code=fs.readFileSync('assets/scripts/app/module/pve/'+name+'.ts','utf8')
    const js=ts.transpileModule(code,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2018}}).outputText
    const api={}
    new Function('exports','require','cc',js)(api,id=>id==='./ModuTables'?data:deps[id]||{},cc)
    return api
}
const {checkBattle}=load('JadeService')
const {motion,homePoint,spawnPoint,approachRatio,timeline,releaseTime,beatTime,accents,stageClock}=load('HuntMotion')
const board=data.tables.board[0],team=data.tables.progression.starters
const b={mode:'turn',cells:board.defaultCells.slice(),id:'demo',team,region:3,tier:0,bossId:90001,
    hp:100,win:true,durationMs:2240,reason:'kill',roundLimit:2,rageMax:100}
function combatant(id,i){
    const row=id<0?data.tables.enemies.find(e=>e.id===-id):data.tables.units.find(u=>u.id===id)
    return {id:id<0?-1:id,hp:100,rage:100,name:row.name,skin:row.skin||'hero',speed:row.speed,
        ranged:row.role==='ranged',cell:id<0?row.cell:b.cells[i],ultimate:row.ultimate}
}
assert.equal(data.tables.abyss.regions.length,gods.length)
assert.equal(data.tables.enemies.length,gods.length)
assert.deepEqual(data.tables.styles.filter(s=>s.id<0).map(s=>s.id).sort(),gods.map(g=>g.id).sort())
const routines=new Set()
for(const {id,name,skin,ultimate,beats,fx,region,art} of gods){
    const e=data.bossForRegion(region),style=data.tables.styles.find(s=>s.id===id)
    assert.deepEqual([-e.id,e.name,e.skin,e.ultimate,e.beats,e.fx,e.region,style.art],
        [id,name,skin,ultimate,beats,fx,region,art])
    assert.equal(e.beats*e.damage,750,'regional power changed')
    for(const key of [...style.routine,style.finisher]){
        assert(!routines.has(key),'shared boss clip '+key)
        routines.add(key)
    }
}
for(const dir of ['inkFilms','inkPortrait','inkFoes']){
    const retired=fs.readdirSync('assets/resources/'+dir).filter(name=>/^(?:-[23]|blade|archer)[._]/.test(name))
    assert.deepEqual(retired,[],'retired combat assets in '+dir)
}
b.units=[...team,-1].map(combatant)
const hit=(at,target,hp=50)=>({at,target,damage:50,hp,rage:100,kind:'ultimate',fx:'cross'})
const attack={round:1,at:0,end:900,target:-1,hero:team[0],kind:'ultimate',rage:0,
    hits:[{...hit(500,-1,75),damage:25},{...hit(640,-1),damage:25}]}
// V2 could strike multiple targets. Two contacts also share a timestamp
// with the next actor, whose action must start after both are applied.
const other={...attack,hero:-1,target:team[1],at:900,end:1540,hits:[hit(1540,team[1]),hit(1540,team[0])]}
const closing={...attack,round:2,hero:team[2],at:1540,end:2240,hits:[hit(2040,-1,0)]}
b.events=[attack,other,closing]
assert.deepEqual(timeline(b.events).map(x=>[x.at,x.action.hero,x.hit?.target]),[
    [0,team[0],undefined],[500,team[0],-1],[640,team[0],-1],[900,-1,undefined],
    [1540,-1,team[1]],[1540,-1,team[0]],[1540,team[2],undefined],[2040,team[2],-1]
])
assert(releaseTime(attack,true)<releaseTime(attack,false))
assert.equal(checkBattle(b),b)
// Never use an art id as a server combatant. Each region must resolve
// exactly one enemy, even if another region has identical hit counts.
for(const {id,region} of gods){
    const battle={...b,region,units:[...b.units.slice(0,-1),combatant(id)]}
    assert.equal(checkBattle(battle),battle)
    for(const other of gods)if(other.region!==region)
        assert.throws(()=>checkBattle({...battle,region:other.region}),/invalid enemy/)
    for(const patch of [{id:-4},{skin:'blade'},{cell:3},{ultimate:'unknown'},{name:'unknown'},{ranged:!battle.units.at(-1).ranged}]){
        const invalid=structuredClone(battle)
        Object.assign(invalid.units.at(-1),patch)
        assert.throws(()=>checkBattle(invalid),/invalid enemy/)
    }
}
// A migrated single-boss report keeps the saved lineup and round limit,
// regardless of the current tuning or ordering of its units.
const old={...b,roundLimit:100000,units:b.units.slice().reverse(),
    events:[{...attack,hits:[hit(500,-1)]},{...closing,hero:team[0]}]}
assert.equal(checkBattle(old),old)
// Shadow strikes are stamped by the server and paired to the real attack.
// Replays do not consult the player's current inventory.
const doubled=structuredClone(b)
doubled.units[0].echo=true
const firstHit=doubled.events[0].hits[0]
doubled.events[0].hits=[firstHit,{...firstHit,kind:'jade',fx:'echo',hp:firstHit.hp-firstHit.damage}]
assert.equal(checkBattle(doubled),doubled)
for(const edit of [
    h=>h[1].at++,h=>h[1].damage--,h=>h[1].hp++,
    h=>h.pop(),h=>h.push(h[1]),h=>h[1].kind='combo'
]){
    const copy=structuredClone(doubled)
    edit(copy.events[0].hits)
    assert.throws(()=>checkBattle(copy),/echo/)
}
// A historical killing blow can leave HP on the combined boss bar.
// Test both a cancelled follow-up and a smaller same-tick finishing echo.
for(const damage of [0,12]){
    const migrated=structuredClone(doubled),hits=migrated.events[0].hits
    if(!damage)hits.pop()
    else Object.assign(hits[1],{damage,hp:hits[0].hp-damage})
    migrated.events[2].hits[0].damage=hits.at(-1).hp
    assert.throws(()=>checkBattle(migrated),/echo/)
    hits.at(-1).truncated=true
    assert.equal(checkBattle(migrated),migrated)
    for(const edit of damage?[
        h=>h.at++,h=>h.hp++,h=>h.kind='combo',h=>h.fx='cross',
        h=>Object.assign(h,{damage:26,hp:49}),h=>Object.assign(h,{damage:0,hp:75})
    ]:[h=>h.kind='jade',h=>h.damage=0,h=>h.truncated='true']){
        const invalid=structuredClone(migrated)
        edit(invalid.events[0].hits.at(-1))
        assert.throws(()=>checkBattle(invalid))
    }
}
for(const reason of ['limit','wipe']){
    const loss={...b,reason,win:false,events:[attack,other]}
    assert.equal(checkBattle(loss),loss)
}
const reject=edit=>{
    const copy=JSON.parse(JSON.stringify(b))
    edit(copy)
    assert.throws(()=>checkBattle(copy))
}
// Old saved battles have neither field. Current reports carry one
// validated tactical snapshot per action, independent of today's lineup.
{
    const live=structuredClone(b)
    live.spirit=data.tables.spirits[0].id
    for(const e of live.events)e.tactic={armor:42,resist:35,armorBreak:72,resistBreak:0,weaken:0,rally:0,open:true}
    assert.equal(checkBattle(live),live)
    for(const edit of [
        x=>x.spirit=0,x=>delete x.spirit,x=>delete x.events[1].tactic,
        x=>x.events[0].tactic.guard=true,x=>x.events[0].tactic.open='true',
        x=>x.events[0].tactic.armor=-1,x=>x.events[0].tactic.resistBreak=101
    ]){
        const copy=structuredClone(live)
        edit(copy)
        assert.throws(()=>checkBattle(copy),/invalid (spirit|tactic)/)
    }
    for(const edit of [
        a=>a.modu_wards[0].spirit=0,a=>a.modu_spirits[0].armorBreak=-1,
        a=>a.modu_disciplines.pop(),a=>a.modu_board[0].numbers[0]=1
    ]){
        const assets=data.readAssets()
        edit(assets)
        assert.throws(()=>data.createRuntime(assets),/modu_/)
    }
}
reject(x=>x.mode='auto')
reject(x=>x.roundLimit=0)
reject(x=>x.roundLimit=1)
reject(x=>x.reason='timeout')
reject(x=>x.win=false)
reject(x=>x.events=[])
reject(x=>x.units.push(x.units[0]))
reject(x=>x.units=x.units.filter(u=>u.id!==-1))
reject(x=>x.units=x.units.filter(u=>u.id!==team[3]))
reject(x=>x.cells[0]=x.cells[1])
reject(x=>x.cells[1]=-1)
reject(x=>x.units[0].cell=x.cells[1])
reject(x=>x.units[0].speed=0)
reject(x=>x.units[0].ranged=1)
reject(x=>x.units[0].echo=1)
reject(x=>x.units.find(u=>u.id===-1).echo=true)
reject(x=>x.units[0].echo=true)
reject(x=>x.units.push({...x.units.at(-1),id:-2,cell:0}))
reject(x=>x.units.at(-1).cell=0)
reject(x=>x.units.at(-1).skin='other')
reject(x=>x.units.find(u=>u.id===-1).cell=board.columns.length*board.lanes.length)
reject(x=>x.events[0].hits[0].truncated=true)
reject(x=>x.events[1].hits[0].truncated=true)
reject(x=>x.events[0].round=0)
reject(x=>x.events[0].round=2)
reject(x=>{x.roundLimit=3;x.events[2].round=3})
reject(x=>{x.events[1].round=2;x.events[2].round=1})
reject(x=>x.events[1].at=x.events[0].end-1)
reject(x=>x.events[0].hits=[])
reject(x=>x.events[2].end=x.durationMs+1)
reject(x=>x.events[0].hero=-1)
reject(x=>x.rageMax=0)
reject(x=>x.units[0].rage=-1)
reject(x=>x.events[0].rage=100.5)
reject(x=>x.events[0].hits[0].rage=Number.MAX_SAFE_INTEGER+1)
const charged=structuredClone(b)
charged.units[0].rage=215
charged.events[0].rage=115
for(const h of charged.events[0].hits)h.rage=105
charged.events[1].rage=5
charged.events[1].hits[1].rage=120
charged.events[2].hero=team[0]
charged.events[2].rage=20
assert.equal(checkBattle(charged),charged)
reject(x=>x.events[0].hits[1].target=-2)
reject(x=>x.events[0].hits[1].target=team[0])
reject(x=>x.events[0].hits[1].hp=-1)
reject(x=>x.events[0].hits[1].kind='unknown')
reject(x=>x.events[0].hits[1].at=499)
reject(x=>x.events[0].hits[1].at=901)
reject(x=>x.events.push(x.events[0]))

const [hero]=b.units,enemy=b.units.find(u=>u.id===-1)
const cells=board.columns.length*board.lanes.length
const positions=new Set()
for(let cell=0;cell<cells;cell++){
    const heroCell={...hero,cell}
    const left=homePoint(heroCell),right=homePoint({...enemy,cell})
    assert(left.x<right.x)
    assert.equal(left.y,right.y)
    for(const p of [left,right]){
        assert(Number.isFinite(p.x)&&Number.isFinite(p.y))
        positions.add([p.x,p.y].join(','))
    }
    const spawn=spawnPoint(heroCell)
    assert.equal(spawn.x,left.x)
    assert.equal(spawn.y,left.y+data.tables.stage[0].heroHeight/2)
}
assert.equal(positions.size,cells*2)
for(const phase of [0,1,2]){
    let last=phase===0?0:1
    for(let i=0;i<=100;i++){
        const value=approachRatio({phase,progress:i/100})
        assert(value>=0&&value<=1)
        if(i===0||phase===1)assert.equal(value,last)
        else assert(phase===0?value>=last:value<=last)
        last=value
    }
    assert.equal(last,phase===2?0:1)
}
const clips=new Set(data.tables.poses.map(row=>row.clip))
for(const clip of clips){
    const kind=data.tables.styles.some(row=>row.finisher===clip)?'ultimate':'normal'
    const owner=data.tables.styles.find(s=>s.finisher===clip)
    const total=owner?(owner.id>0?data.tables.units:data.tables.enemies).find(u=>u.id===Math.abs(owner.id)).beats:2
    const action={...attack,kind,hits:Array.from({length:total},(_,n)=>({...attack.hits[0],kind,at:500+Math.floor(240*n/Math.max(1,total-1))}))}
    const start=motion(action,0,false,clip),contact=motion(action,500,false,clip),end=motion(action,900,false,clip)
    assert.equal(start.travel,0)
    assert.equal(contact.travel,1)
    const authored=data.tables.poses.find(p=>p.clip===clip&&p.phase==="hit")
    const featured=data.tables.styles.some(s=>s.folio&&s.routine.concat(s.finisher).includes(clip))
    assert.equal(contact.cel,authored.cel)
    if(featured)assert(contact.cel>=6&&contact.cel<=11)
    else assert.equal(contact.cel,4)
    assert.equal(end.travel,0)
    assert.equal(end.zoom,1)
    const shown=new Set()
    for(let at=0;at<=900;at++){
        const {interrupted,...frame}=motion(action,at,false,clip)
        assert.equal(interrupted,false)
        assert(frame.ratio>=0&&frame.ratio<=1)
        assert(frame.progress>=0&&frame.progress<=1)
        assert(Object.values(frame).every(Number.isFinite))
        shown.add(frame.cel)
    }
    assert(shown.has(0)&&shown.has(contact.cel))
    if(featured)assert(shown.size>=4,clip)
    else assert(shown.has(1))
    assert.equal(contact.pose,contact.impactPose)
    const ranged=motion(action,releaseTime(action,true),true,clip)
    assert.equal(ranged.cel,contact.cel)
    assert.equal(ranged.pose,ranged.impactPose)
}
// A jade proc after the three downward beats must not delay the slam.
const heavy={...attack,hero:-1,hits:[500,601,702,802].map((at,i)=>({...attack.hits[0],at,kind:i===3?'jade':'ultimate'}))}
assert.equal(motion(heavy,702,false,"lordTide").cel,10)
for(const size of [1,2]){
    const clipped={...heavy,hits:heavy.hits.slice(0,size)}
    for(let t=500;t<900;t++)assert.notEqual(motion(clipped,t,false,"lordTide").cel,10)
}
// Mediums sample their own plain and awakened sheets. Only the original
// brush actors use the three-part posing curves and the portrait atlas.
const mediums=new Set(data.tables.medium.map(m=>m.id))
const artists=data.tables.styles.filter(s=>!mediums.has(s.id))
const motionSets=artists.flatMap(s=>[...s.routine,s.finisher])
assert.equal(new Set(motionSets).size,motionSets.length)
assert.equal(new Set(data.tables.styles.map(s=>s.art)).size,data.tables.styles.length)
for(const n of [1,2,3,4,6,10,15]){
    const action={...attack,hits:Array.from({length:n},(_,i)=>({...attack.hits[0],at:510+Math.floor(290*i/Math.max(1,n-1))}))}
    action.hits.push({...attack.hits[0],kind:'jade',at:830})
    const beats=accents(action)
    assert(beats.length>=Math.min(3,n)&&beats.length<=4)
    assert(beats.every(h=>h.kind==="ultimate"))
    for(const hit of beats){
        assert.equal(beatTime(action,hit,false),hit.at)
        assert.equal(beatTime(action,hit,true),hit.at-data.tables.stage[0].shotMs)
    }
}
// A ten-beat flurry has four legible contacts. Holds affect the one replay
// clock shared by the performers, never the saved action or its hit records.
const flurry={...attack,end:1050,hits:Array.from({length:10},(_,i)=>hit(510+Math.floor(i*290/9),-1))}
const saved=structuredClone(flurry),time=stageClock([flurry],1050)
assert.deepEqual(accents(flurry).map(h=>flurry.hits.indexOf(h)),[0,3,6,9])
for(const [screen,at] of [[0,0],[510,510],[528,510],[700,606],[890,703],[1120,800],[1178,800],[1428,1050]]){
    assert.equal(time(screen),at)
}
const twin={...flurry,hits:flurry.hits.flatMap(h=>[h,{...h,kind:"jade",fx:"echo"}])}
const echoed=stageClock([twin],1050)
for(let t=1;t<1500;t++){
    assert(time(t)>=time(t-1))
    assert.equal(time(t),echoed(t))
}
assert.deepEqual(flurry,saved)
const standard=stageClock([{...attack,kind:"normal",end:750,hits:[{...hit(340,-1),kind:"normal"}]}],750)
assert.equal(standard(372),340)
assert(standard(749)<750)
assert.equal(standard(750),750)
// Check every exported crop against its actual texture, including the
// out-of-bounds foot pivots of poses in mid-air.
const castScore=load('HuntCastScore'),{score}=castScore
const sheets=new Map()
const book=require('../assets/resources/inkFilms/motion/paper.json')
sheets.set('inkFilms/motion/paper',book)
assert.deepEqual(book.blades.map(b=>b.id),['rain','sweep','rise','thrust'])
for(const key of ['sweepIn','riseIn','thrustIn','guard','lock','crack','recover','stand'])
    assert(book.film.clips[key].every(i=>book.film.frames[i].length===11),'missing '+key)
// Compare actual silhouettes in foot space. A plume finishing at a
// different angle produces a large final jump even with distinct indices.
function checkIdleLoop(source,sheet){
    const {width,data}=PNG.sync.read(fs.readFileSync(source+'_0.png'))
    const steps=sheet.clips.breath.filter((v,i,a)=>!i||v!==a[i-1])
    if(steps.at(-1)===steps[0])steps.pop()
    const clips=steps.map(i=>sheet.frames[i])
    const left=Math.max(...clips.map(f=>f[5])),top=Math.max(...clips.map(f=>f[6]))
    const stride=left+Math.max(...clips.map(f=>f[3]-f[5]))
    const height=top+Math.max(...clips.map(f=>f[4]-f[6]))
    const poses=clips.map(([,x,y,w,h,px,py])=>{
        const mask=new Uint8Array(stride*height)
        for(let j=0;j<h;j++)for(let i=0;i<w;i++)
            mask[(top-py+j)*stride+left-px+i]=data[4*((y+j)*width+x+i)+3]
        return mask
    })
    const jumps=poses.map((a,i)=>{
        const b=poses[(i+1)%poses.length]
        let delta=0
        for(let j=0;j<a.length;j++)delta+=Math.abs(a[j]-b[j])
        return delta
    })
    assert(Math.min(...jumps)>0,source+' frozen idle')
    const seam=jumps.pop()
    assert(seam<=Math.max(...jumps)*1.2,source+' discontinuous idle seam')
}
let frameCount=0
for(const style of data.tables.styles){
    const path='inkFilms/'+style.id,source='assets/resources/'+path
    const sheet=JSON.parse(fs.readFileSync(source+'.json','utf8'))
    sheets.set(path,sheet)
    const pages=Array.from({length:sheet.pages},(_,i)=>{
        const png=fs.readFileSync(source+'_'+i+'.png')
        assert.equal(png[25],6,'RGBA atlas')
        return {width:png.readUInt32BE(16),height:png.readUInt32BE(20)}
    })
    assert(pages.every(p=>p.width<=2048&&p.height<=2048),path+' oversized atlas')
    const {breath,flinch,fall}=sheet.clips
    const stage=data.tables.stage[0]
    if(mediums.has(style.id)){
        for(const key of ['breath','brightBreath','brightFlinch','brightFall','awaken']){
            const seq=sheet.clips[key]
            assert(seq.length>1&&seq.every(i=>sheet.frames[i]),path+'/'+key)
        }
        for(const [p,x,y,w,h] of sheet.frames){
            assert(x>=0&&y>=0&&w>0&&h>0&&x+w<=pages[p].width&&y+h<=pages[p].height)
            frameCount++
        }
        continue
    }
    assert.deepEqual([breath.length,flinch.length,fall.length],stage.restFrames)
    const ink=sheet.edition==='ink12'
    assert.equal(new Set(breath).size,ink?16:32,path+' wrong number of idle drawings')
    if(ink){
        assert.deepEqual(breath,Array.from({length:32},(_,j)=>Math.round(j/2)%16))
        assert.equal(new Set(flinch).size,4)
        assert.equal(new Set(fall).size,4)
    }
    assert(breath.every(i=>sheet.frames[i][0]===0),path+' idle spills across textures')
    assert.equal(sheet.frames.filter(row=>row[0]===0).length,new Set(breath).size,path+' preview loaded unrelated frames')
    checkIdleLoop(source,sheet)
    const names=['breath','flinch','fall',...[...style.routine,style.finisher].flatMap(k=>[k+'0',k+'1',k+'2'])]
    for(const name of names){
        const seq=sheet.clips[name]
        assert(seq?.length&&seq.every(i=>Number.isInteger(i)&&sheet.frames[i]),path+'/'+name)
    }
    const seq=sheet.clips[clipFor(style.id)]
    assert.equal(seq?.length,posesFor(style.id),'missing casting poses '+style.id)
    for(const name of [...style.routine,style.finisher]){
        assert.deepEqual([0,1,2].map(i=>sheet.clips[name+i].length),
            name===style.finisher?stage.ultimateFrames:stage.normalFrames,path+'/'+name)
    }
    if(ink){
        const cast=new Set([0,1,2].flatMap(j=>sheet.clips[style.finisher+j]))
        assert.equal(cast.size,17,'missing full-body special poses '+style.id)
        assert.equal(seq[0],breath[0])
        assert.equal(seq.at(-1),seq[0])
        assert.equal(seq[14],sheet.clips[style.finisher+'1'][0])
        assert(seq.every(i=>cast.has(i))&&new Set(seq).size>=16)
    }else if(style.id< -1){
        // Held exposures are intentional on the illustrated gods.
        assert(new Set(seq).size>=4,'frozen casting motion '+style.id)
        // Kui strikes the drum twice, lifting its hoof between contacts.
        assert(new Set(seq.slice(14,25)).size>2,'unchanged contact poses '+style.id)
    }else{
        // Xingtian settles back into the initial stance at frame 21.
        const unique=style.id===-1&&seq[21]===seq[0]?seq.length-1:seq.length
        assert.equal(new Set(seq).size,unique,'repeated casting frames '+style.id)
    }
    for(const n of seq)assert(sheet.frames[n]?.length===11&&sheet.frames[n].slice(7).every(Number.isFinite),
        'missing casting pins '+style.id)
    for(const [page,x,y,w,h,px,py,gx,gy,tx,ty] of sheet.frames){
        assert(pages[page]&&x>=0&&y>=0&&w>0&&h>0&&x+w<=pages[page].width&&y+h<=pages[page].height)
        assert(Number.isFinite(px)&&Number.isFinite(py))
        for(const [a,b] of [[gx,gy],[tx,ty]])assert(a===null&&b===null||Number.isFinite(a)&&Number.isFinite(b))
        frameCount++
    }
}

const castRows=artists.filter(s=>s.id!==10001)
assert.equal(castRows.length,23)
const haloPath='inkPortrait/heroHalo'
const haloIds=artists.map(s=>s.id).filter(id=>id>0).sort((a,b)=>a-b)
assert.equal(haloIds.length,19)
assert.deepEqual(Object.keys(score).map(Number).sort((a,b)=>a-b),castRows.map(s=>s.id).sort((a,b)=>a-b))
for(const {id} of castRows){
    const {flight,windup}=score[id]
    assert(flight>0&&windup>flight+39,'invalid release window '+id)
}

// Inspect all twelve real drawings per artist. Distinct file names and
// palettes alone must not pass this check if the motion is duplicated.
const originals=new Map(),silhouettes=new Set()
const huntSheets=load('HuntSheets'),{strips,crop,cell,fields,layout,guardIndex}=huntSheets
const fieldPath=id=>'inkOriginals/field/'+fields[id].page
assert.deepEqual(Object.keys(strips).sort(),Object.keys(score).sort())
assert.deepEqual(Object.keys(fields).sort(),Object.keys(score).sort())
const fieldPages=new Map()
for(const {id} of castRows){
    const path='inkOriginals/'+id,png=fs.readFileSync('assets/resources/'+path+'.png')
    assert.equal(png[25],6,'expected an RGBA sheet '+path)
    const {data:pixels,width,height}=PNG.sync.read(png)
    assert.deepEqual([width,height],[1536,1024],'unexpected canvas '+id)
    const {lead,beats,out,marks}=strips[id]
    const row=(id<0?data.tables.enemies:data.tables.units).find(r=>r.id===Math.abs(id))
    assert.equal(lead.length,4)
    assert.equal(beats[0],1)
    assert.equal(beats.at(-1),row.beats)
    assert.equal(1+lead.length+beats.length+out.length,12)
    assert(lead.at(-1)<0&&out[0]>0)
    for(const times of [lead,beats,out])assert(times.every((v,j)=>!j||v>times[j-1]),'out of order '+id)
    assert.equal(marks.length,5)
    const field=fields[id],page=fieldPath(id)
    assert.match(page,/^inkOriginals\/field\/[a-z]+$/)
    assert([0,8].includes(field.offset))
    assert.equal(field.lead.length+field.beats.length+field.out.length,8,'invalid field sequence '+id)
    assert(field.lead.at(-1)<0&&field.out[0]>0)
    assert.equal(field.beats[0],1)
    assert.equal(field.beats.at(-1),row.beats,'field misses final blow '+id)
    for(const times of [field.lead,field.beats,field.out])
        assert(times.every((v,j)=>!j||v>times[j-1]),'out of order field '+id)
    if(!fieldPages.has(page))fieldPages.set(page,new Array(16))
    const labels=fieldPages.get(page)
    for(let i=0;i<8;i++){
        assert(!labels[field.offset+i],'reused field sequence '+id)
        labels[field.offset+i]='field '+id+' #'+i
    }
    const drawings=[]
    for(let i=0;i<12;i++){
        const cols=id<0?3:4,cw=width/cols,left=i%cols*cw,top=Math.floor(i/cols)*256
        const [cx,cy,w,h]=crop(id,i)
        assert.deepEqual(cell(id,i),[left,top])
        assert(cx>=0&&cx+w<=width&&Math.abs(cx-left)<38&&Math.abs(cx+w-left-cw)<38&&
            cy>=0&&cy+h<=height&&Math.abs(cy-top)<13&&Math.abs(cy+h-top-256)<13&&w>=cw-42&&h>=244,
            'incorrect painted crop '+path+' #'+i)
        const {height:bodyHeight,feet}=strips[id]
        assert(bodyHeight>200&&bodyHeight<=256&&feet[i][0]>0&&feet[i][0]<cw)
        // Require clear gutters on all four sides of the actual cut.
        const clear=(x,y)=>pixels[4*(y*width+x)+3]<100
        for(let x=cx;x<cx+w;x++)assert(clear(x,cy)&&clear(x,cy+h-1),'clipped row '+id+' #'+i)
        for(let y=cy;y<cy+h;y++)assert(clear(cx,y)&&clear(cx+w-1,y),'clipped column '+id+' #'+i)
        let shape='',air=0,body=0
        for(let y=2;y<256;y+=4)for(let x=2;x<cw;x+=4){
            const alpha=pixels[4*((top+y)*width+left+x)+3]
            if(alpha<50)air++
            if(alpha>220)body++
            shape+=alpha>145?'x':' '
        }
        assert(air>256&&body>700,'blank or opaque cel '+path+' #'+i)
        assert(!silhouettes.has(shape),'duplicate drawing '+path+' #'+i)
        silhouettes.add(shape)
        drawings.push(shape)
        if(i>=5&&i<10){
            // Require actual pigment around the registered five contact poses.
            const [mx,my]=marks[i-5]
            assert(mx>0&&mx<cw&&(mx-feet[i][0])*Math.sign(id)>0&&my>0&&my<256,'invalid contact mark '+id)
            let ink=0
            for(let y=Math.max(0,my-35);y<Math.min(256,my+35);y++)
                for(let x=Math.max(0,mx-35);x<Math.min(cw,mx+35);x++)
                    if(pixels[4*((top+y)*width+left+x)+3]>145)ink++
            assert(ink>100,'empty strike '+path+' #'+i)
        }
    }
    originals.set(path,{width,height,drawings})
}
assert.equal(silhouettes.size,23*12)
for(const id of haloIds){
    const path='inkOriginals/'+id
    const {width,height,data:pixels}=PNG.sync.read(fs.readFileSync('assets/resources/'+path+'.png'))
    assert.deepEqual([width,height],[1536,1024])
    if(id===10001)originals.set(path,{width,height})
    for(let col=0;col<4;col++){
        const i=guardIndex(id,col)
        assert.equal(i,id===10001?col:12+col)
        const [x,y,w,h]=crop(id,i)
        assert(x>=0&&y>=0&&x+w<=width&&y+h<=height&&w>300&&h>235)
        let silhouette='',air=0,body=0
        for(let j=y;j<y+h;j+=4)for(let k=x;k<x+w;k+=4){
            const a=pixels[(j*width+k)*4+3]
            if(a>180)body++
            if(a<60)air++
            silhouette+=a>130?'x':' '
        }
        assert(air>250&&body>560,'invalid guard '+path+' '+col)
        assert(!silhouettes.has(silhouette),'repeated guard pose '+path)
        silhouettes.add(silhouette)
    }
}
assert.equal(silhouettes.size,23*12+19*4)
// Two eight-frame sequences share each 4 × 4 page. The guardian in
// the upper half of vow moves separately from the attack on the board.
const effects=new Set()
const vow=fieldPages.get(fieldPath(10002))
assert.equal(fields[10002].offset,8)
for(let i=0;i<8;i++){
    assert(!vow[i])
    vow[i]='guardian #'+i
}
for(const [path,labels] of fieldPages){
    const png=fs.readFileSync('assets/resources/'+path+'.png')
    const width=png.readUInt32BE(16),height=png.readUInt32BE(20)
    assert.equal(png[25],6,'expected transparent field '+path)
    assert(width===height&&width>=1024,'invalid field size '+path)
    checkDrawings(png,4,width/4,labels,effects)
    originals.set(path,{width,height})
}
assert.equal(effects.size,24*8)
// Sample the actual alpha silhouettes. Tinting a sheet or giving the same
// drawing a second resource name does not create a new effect.
function checkDrawings(png,columns,size,labels,seen=new Set()){
    const {data,width,height}=PNG.sync.read(png)
    assert.deepEqual([width,height],[columns*size,Math.ceil(labels.length/columns)*size])
    for(const [i,label] of labels.entries()){
        assert(label,'unregistered drawing')
        const left=Math.round(i%columns*size),top=Math.round(Math.floor(i/columns)*size)
        let shape=''
        for(let y=2;y<size;y+=4)for(let x=2;x<size;x+=4)
            shape+=data[4*((top+y)*width+left+x)+3]>=96?'x':' '
        assert(shape.includes('x')&&shape.includes(' '),'empty or opaque '+label)
        assert(!seen.has(shape),'duplicate '+label)
        seen.add(shape)
    }
}

async function replayResources(){
    const calls=[],refs=new Map()
    const spirit={tide:'inkPortrait/shenTide',tip:'inkPortrait/shenSpirit',refs,calls}
    spirit.paths=[spirit.tide,spirit.tip]
    const atlases=new Map([...spirit.paths,haloPath].map(path=>{
        const png=fs.readFileSync('assets/resources/'+path+'.png')
        assert.equal(png[25],6,'RGBA atlas '+path)
        if(path===haloPath)checkDrawings(png,5,384,haloIds.map(id=>'halo '+id))
        return [path,{width:png.readUInt32BE(16),height:png.readUInt32BE(20)}]
    }))
    let fail='inkFilms/'+team[0]+'_0',starts=0
    const finite=(...nums)=>assert(nums.every(Number.isFinite),'non-finite drawing coordinate')
    const cc={
        JsonAsset:class {},Texture2D:class {
            static PixelFormat={RGBA8888:1}
            static Filter={LINEAR:1}
            initWithData(pixels,format,w,h){
                assert.equal(format,1)
                assert.equal(pixels.length,w*h*4)
                assert.equal(pixels[3],0)
                assert(pixels[4*((h>>1)*w+(w>>1))+3]>250)
            }
            destroy(){assert(!this.disposed);this.disposed=true}
        },Graphics:class {},Sprite:{SizeMode:{CUSTOM:0},Type:{SIMPLE:0}},
        winSize:{width:1440,height:720},Color:class {static BLACK={};fromHEX(hex){assert.match(hex,/^#[\da-f]{6}$/i);return this}},color:()=>({}),
        v2:(x=0,y=0)=>({x,y,set(p){this.x=p.x;this.y=p.y}}),
        rect:(x,y,w,h)=>[x,y,w,h],size:(width,height)=>({width,height}),isValid:value=>!!value&&!value.disposed,
        SpriteFrame:class{
            constructor(texture,rect=[0,0,texture.width,texture.height],rotated,offset,original){
                this.path=texture.path;this.rect=rect;this.getTexture=()=>texture
                if(originals.has(this.path)||atlases.has(this.path)||/^inkPortrait\/-?\d+$/.test(this.path)){
                    const [x,y,w,h]=rect
                    assert(rect.every(Number.isInteger)&&x>=0&&y>=0&&w>0&&h>0&&
                        x+w<=texture.width&&y+h<=texture.height,'out-of-bounds crop '+this.path+' '+rect)
                    spirit.frames.push(this)
                }
            }
            destroy(){assert(!this.disposed);this.disposed=true}
        },
        resources:{get(path,type){
            if(type===cc.SpriteFrame&&calls.includes(path))return {path}
            return null
        },load(path,type,done){
            if(path.startsWith('inkPortrait/')&&!atlases.has(path))
                assert.match(path,/^inkPortrait\/-?\d+$/,'unexpected effect sheet '+path)
            assert(!path.startsWith('inkFx/'),'staged casts requested a tower sheet '+path)
            calls.push(path)
            if(path===fail){fail=null;done(Error('missing page'));return}
            const asset={path,json:sheets.get(path),width:1280,height:1600,
                addRef(){refs.set(path,(refs.get(path)||0)+1)},
                decRef(){assert(refs.get(path)>0);refs.set(path,refs.get(path)-1)}}
            if(path.startsWith('inkOriginals/')){
                const sheet=originals.get(path)
                assert(sheet,'unexpected hand-painted sheet '+path)
                assert.equal(type,cc.Texture2D)
                asset.width=sheet.width
                asset.height=sheet.height
            }
            if(atlases.has(path)){
                assert.equal(type,cc.Texture2D)
                spirit.requests.push(path)
                Object.assign(asset,atlases.get(path))
            }
            if(spirit.missing===path)return done(Error('missing '+path))
            if(spirit.late===path){spirit.pending.push(()=>done(null,asset));return}
            done(null,asset)
        }}
    }
    const box=(parent,name,x=0,y=0,width=1,height=1)=>{
        const node={x,y,name,width,height,scale:1,scaleX:1,scaleY:1,opacity:255,angle:0,active:true,children:[],
            getChildByName(key){return this.children.find(n=>n.name===key)},
            setPosition(a,b){finite(a,b);this.x=a;this.y=b},
            setScale(a,b=a){finite(a,b);this.scaleX=a;this.scaleY=b},
            setContentSize(w,h){this.width=w;this.height=h;this.size=[w,h]},setAnchorPoint(x,y){this.anchor=[x,y]},
            addComponent(type){
                if(type===cc.Sprite)return this.sprite={node:this,
                    schedule(fn){this.tick=fn},unschedule(fn){assert.equal(fn,this.tick);this.tick=null}}
                return {node:this,clear(){},close(){},fill(){},stroke(){},moveTo:finite,lineTo:finite,
                    roundRect:finite,rect:finite,circle:finite,ellipse:finite,arc(){},quadraticCurveTo:finite,bezierCurveTo:finite}
            },
            convertToNodeSpaceAR:p=>p,
            convertToWorldSpaceAR(p){return {x:this.x-p.x*this.scale,y:this.y+p.y*this.scale}},
            destroy(){this.disposed=true}
        }
        parent?.children.push(node)
        return node
    }
    const paper=load('HuntPaper',{'./TurnTexture':load('TurnTexture',{},cc),'./HuntMotion':load('HuntMotion'),'./BrushUi':{box},'./HuntSheets':huntSheets},cc)
    const replacement=data.tables.units.find(row=>!team.includes(row.id)).id
    const changed=[replacement,...team.slice(1)]
    const lineup={team:[...team,replacement],cells:[0,1,2,3,4],rev:1}
    let profile,remote=false
    const service=load('JadeService',{
        '../../manager/PlayerManager':{default:{isOutLine:false}},
        './BattleView':load('BattleView',{},cc),
        './HuntPaper':paper,'./InkEvolution':{onlineJade:()=>remote,setRemote:v=>{remote=!!v}},
        '../../net/CloudCommand':{request:async(path,incoming)=>{
            if(path==='jade/profile')return {jade:data.tables.jade,abyss:data.tables.abyss,profile,
                five:{...lineup,heroes:lineup.team.map(id=>({id,passive:{}})),regions:data.tables.abyss.regions}}
            if(path==='jade/loadout'){
                if(incoming.rev!==profile.loadout.rev)throw {status:409}
                const {team,cells,rev}=incoming
                profile={loadout:{team,cells,rev:rev+1}}
                return {profile}
            }
            assert.equal(path,'jade/start')
            assert.deepEqual(Object.keys(incoming).sort(),['loadoutRev','region','requestId','tier'])
            assert.equal(incoming.loadoutRev,profile.loadout.rev)
            starts++
            return {battle:b}
        }}
    })
    profile={loadout:lineup}
    await service.connectJade()
    const draft=service.savedHunt()
    draft.team.reverse()
    assert.deepEqual(service.savedHunt(),lineup)
    const updated=await service.saveHunt(draft)
    assert.deepEqual(updated,{...draft,rev:2})
    profile={loadout:{...lineup,rev:3}}
    await assert.rejects(service.saveHunt(updated),err=>err.status===409)
    assert.deepEqual(service.savedHunt(),profile.loadout)
    // Sweep all the region previews. Only the current idle page(s) can
    // remain resident. Full clips and hero sheets are loaded at launch.
    for(const {id,skin} of gods){
        await paper.preparePaper([],[id])
        assert.equal(paper.originalSheet(id),undefined,'idle preview loaded a full action '+id)
        assert.equal(paper.fieldSheet(id),undefined,'idle preview loaded an effect '+id)
        const preview=paper.paperActor(null,skin,144),path='inkFilms/'+id
        assert.equal(preview.node.name,skin)
        preview.node.sprite.tick(data.tables.stage[0].breathMs/4000)
        const film=sheets.get(path)
        const count=film.clips.breath.length
        assert.equal(preview.index,count/4)
        for(let i=0;i<count;i++){
            preview.sample('breath',(i+.01)/count)
            assert.equal(preview.index,i)
            preview.sample('breath',(i+.99)/count)
            assert.equal(preview.index,i)
        }
        preview.node.sprite.tick(3*data.tables.stage[0].breathMs/4000)
        assert.equal(preview.index,0,'idle loop did not wrap at the configured period')
        const pages=new Set([path,...film.clips.breath.map(i=>path+'_'+film.frames[i][0])])
        assert(pages.has(preview.node.sprite.spriteFrame.path))
        // The main campaign also uses the first attack, without loading
        // the raid's reactions and other attacks into a boss preview.
        const actor=await paper.idleActor(box(null,'battle'),id,112,true)
        const clip=data.tables.styles.find(s=>s.id===id).routine[0]
        const combat=new Set(pages)
        for(let phase=0;phase<3;phase++){
            const key=clip+phase
            for(const [n,k] of film.clips[key].entries()){
                actor.sample(key,n/(film.clips[key].length-1))
                const texture=path+'_'+film.frames[k][0]
                combat.add(texture)
                assert.equal(actor.node.sprite.spriteFrame.path,texture)
            }
        }
        for(const [p,n] of refs)if(p.startsWith('inkFilms/'))assert.equal(n,combat.has(p)?1:0,'unexpected combat page '+p)
        actor.dispose()
        preview.dispose()
        for(const [p,n] of refs)assert.equal(n,pages.has(p)?1:0,'stale or missing idle page '+p)
    }
    calls.length=0
    await Promise.all([paper.preparePaper(),paper.preparePaper()])
    assert.equal(calls.length,new Set(calls).size)
    const preview=new paper.PaperActor(null,-1,144,true)
    preview.node.sprite.tick(data.tables.stage[0].breathMs/4000)
    assert(preview.index>0&&preview.clip==='breath')
    const previewAssets=new Set(calls)
    for(const path of previewAssets)assert.match(path,/^inkFilms\/-1(?:_\d+)?$/)

    // A stale requested party must not override the saved report. If a page
    // fails, the second start retries loading the same server battle.
    const hit=(fx,damage,kind="jade")=>({kind,fx,damage})
    assert.deepEqual(service.turnImpact({events:[
        {hero:1,channel:{cast:{skill:12}},hits:[hit("storm",24,"normal"),hit("storm",7),hit("echo",24),hit("river",8,"combo")]},
        {hero:-1,hits:[hit("echo",99)]},
        {hero:2,hits:[hit("shatter",11)]}
    ]}),{casts:1,chase:18,echo:24})
    const start=()=>service.startHunt(0,0)
    await assert.rejects(start(),/missing page/)
    assert.equal(service.pendingBattle(),b)
    assert.equal(await start(),b)
    assert.equal(starts,1)
    assert.equal(calls.filter(path=>path.startsWith('inkStage/battle_')).length,1)
    assert(!calls.includes('inkFilms/'+replacement))
    const party=()=>b.units.map(u=>new paper.PaperActor(null,u.id,100))
    for(const id of [...team,-1]){
        const sheet=paper.originalSheet(id),field=paper.fieldSheet(id)
        if(id===10001)assert(!sheet&&!field,'Shen must keep her sword-rain choreography')
        else{
            assert.equal(sheet.path,'inkOriginals/'+id)
            assert.equal(field.path,fieldPath(id))
        }
    }
    const actors=party(),hero=actors[0],sheet=sheets.get('inkFilms/'+team[0])
    const titan=actors.at(-1),body=sheets.get('inkFilms/-1'),quell=body.clips.quell
    try{
        delete body.clips.quell
        assert.equal(titan.quake(510,80,510,655,800,1050),null)
        assert.equal(titan.clip,'breath')
    }finally{body.clips.quell=quell}
    for(const [time,index] of [[80,0],[510,10],[655,15],[800,20],[1000,25]]){
        const row=titan.quake(time,80,510,655,800,1050)
        assert.equal(titan.index,index,'mistimed axe phase @ '+time)
        assert.deepEqual(row,body.frames[quell[index]])
    }
    const at=Object.keys(sheet.clips).find(k=>sheet.clips[k].some(i=>sheet.frames[i][7]!=null))
    const seq=sheet.clips[at],i=seq.findIndex(n=>sheet.frames[n][7]!=null)
    const [page,x,y,w,h,px,py,gx,gy,tx,ty]=sheet.frames[seq[i]]
    hero.sample(at,i/Math.max(1,seq.length-1))
    assert.equal(hero.index,i)
    assert.equal(hero.zoom,100/sheet.height)
    assert.deepEqual(hero.node.anchor,[px/w,1-py/h])
    assert.deepEqual(hero.node.size,[w,h])
    const frame=hero.node.sprite.spriteFrame
    assert.equal(frame.path,'inkFilms/'+team[0]+'_'+page)
    assert.deepEqual(frame.rect,[x,y,w,h])
    const canvas={convertToNodeSpaceAR:p=>p}
    assert.deepEqual(hero.grip(canvas),{x:(px-gx)*hero.zoom,y:-50+(py-gy)*hero.zoom})
    assert.deepEqual(hero.grip(canvas,'edge'),tx==null?null:{x:(px-tx)*hero.zoom,y:-50+(py-ty)*hero.zoom})
    hero.sample(at,1);assert.equal(hero.index,seq.length-1)
    hero.sample(at,0);assert.equal(hero.index,0)
    hero.sample('breath',0)
    if(sheet.frames[sheet.clips.breath[0]][7]==null)assert.equal(hero.grip(canvas),null)
    // A stale web client may already have an idle page in memory. Missing
    // ritual data leaves it visible. Single hits and flurries both recover.
    const ritual=sheet.clips.ritual
    try{
        delete sheet.clips.ritual
        assert.equal(hero.ritual(500,80,430,510,800,1050),null)
        assert.equal(hero.clip,'breath')
    }finally{sheet.clips.ritual=ritual}
    for(const last of [510,800])for(const [time,index] of [[80,0],[430,14],[510,16],[last,last===510?16:19],[1050,23]]){
        const row=hero.ritual(time,80,430,510,last,1050)
        assert.equal(hero.index,index,'mistimed casting phase @ '+time)
        assert.deepEqual(row,sheet.frames[ritual[index]])
    }
    hero.sample(at,i/Math.max(1,seq.length-1));assert.equal(hero.node.sprite.spriteFrame,frame)
    const loaded=calls.length
    const progress=[]
    await paper.preparePaper(team,[-1],undefined,(done,total)=>progress.push([done,total]))
    const groups=progress.length-1
    assert(groups>=team.length)
    assert.deepEqual(progress,Array.from({length:groups+1},(_,i)=>[i,groups]))
    actors.forEach(a=>a.dispose())
    assert(!frame.disposed)
    const next=party()
    assert.equal(calls.length,loaded)
    await paper.preparePaper(changed)
    assert(!frame.disposed,'an outgoing party may still be visible')
    next.forEach(a=>{a.dispose();a.dispose()})
    assert(frame.disposed)
    assert.equal(refs.get('inkFilms/'+team[0]),0)
    for(const id of changed.concat(b.units.filter(u=>u.id<0).map(u=>u.id)))new paper.PaperActor(null,id,100).dispose()
    for(const [path,n] of refs)assert.equal(n,previewAssets.has(path)?1:0,path)
    preview.dispose()
    // A missing action sheet propagates like a missing paper page. Keep
    // only the idle preview, and ensure the next attempt reloads the cel.
    for(const missing of ['inkOriginals/-1',fieldPath(-1)]){
        fail=missing
        await assert.rejects(paper.preparePaper(team),/missing page/)
        assert.equal(paper.originalSheet(-1),undefined)
        assert.equal(paper.fieldSheet(-1),undefined)
        await paper.preparePaper(team)
        assert.equal(paper.originalSheet(-1).path,'inkOriginals/-1')
        assert.equal(paper.fieldSheet(-1).path,fieldPath(-1))
        for(const actor of party())actor.dispose()
        for(const [path,n] of refs)assert.equal(n,previewAssets.has(path)?1:0,path)
    }
    await replayUltimates(cc,box,paper,spirit)
    for(const [path,n] of refs)assert.equal(n,previewAssets.has(path)?1:0,path)
}

// Only the drawing surface and the local settings are stand-ins. Drive the
// same playback, paper actors, portrait and sword strokes as the battle HUD.
async function replayUltimates(cc,box,paper,spirit){
    const settings={}
    const deps={
        './HuntCastScore':castScore,'./HuntPaper':paper,'./HuntSheets':huntSheets,
        './BrushUi':{box,text:parent=>({node:box(parent,'label')})},
        '../../manager/PlayerManager':{default:settings},
        '../../model/InkTheatre':{default:{cue(ink,id,part){ink.cues.push(part)}}},
        '../../../framework/utils/Enumer':{UI_ZORDER:{heroZoder:2000,hitDownZoder:1000,hitUpZoder:3000,actorZoder:1200,flyZoder:4000}},
        '../../model/PixelClips':{sheet:()=>null},
        '../../model/InkRepertoire':{toneOf:()=>'rouge'},'../../model/SmithFrames':{clips:{},shades:{rouge:[0,1,2,3]}}
    }
    for(const key of ['SkillFxProfiles','SkillFx','BattleAtmosphere','InkTitle','SpiritFx','SpellScene','InkLotus','InkLeaves','InkFirefall','SpiritBrush','HuntMotion','HuntInk','PaperMesh','CastJoints',
                      'HuntPainting','HuntCastFx','HuntField','HuntPigment','SwordMotion','MediumStage','TurnMarks','HuntFighter','HuntBrushwork',
                      'HuntSignatures','HuntBlade','HuntHalo','HuntRift','HuntCast'])
        deps['./'+key]=load(key,deps,cc)
    const Playback=load('HuntPlayback',deps,cc).default,Portrait=load('HuntPortrait',deps,cc).default
    const shen=10001,boss=-1
    const firstDrawings=new Set()
    let fullTrace
    // Verify the actual crop and foot pivot. A fixed node alone would miss
    // jitter caused by a wrong pivot or by playing the wrong source frame.
    function castPins(mini,id){
        const sheet=sheets.get('inkFilms/'+id),node=mini.node
        assert.equal(id,shen)
        assert.equal(mini.clip,clipFor(id),'missing casting animation '+id)
        const [page,x,y,w,h,px,py,gx,gy,tx,ty]=sheet.frames[sheet.clips[mini.clip][mini.index]]
        assert.deepEqual(node.anchor,[px/w,1-py/h])
        assert.deepEqual(node.size,[w,h])
        assert.deepEqual(node.sprite.spriteFrame.rect,[x,y,w,h])
        assert.equal(node.sprite.spriteFrame.path,'inkFilms/'+id+'_'+page)
        assert(gx!=null,'missing sword pins')
        return [gx-px,py-gy,tx-px,py-ty]
    }
    function verifySweep(blade,canvas,target){
        assert(blade.ready&&blade.root.active&&blade.root.opacity>0)
        assert(!blade.root.getChildByName('shenSweep'),'oversized figure survived on stage')
        const {cel,x,y,tipX,tipY,index,age,release}=blade.pose
        assert(Number.isInteger(cel)&&cel>=0&&cel<4)
        assert(release>=0&&release<=1)
        const paper=blade.root.getChildByName('hero10001')
        const frame=paper?.sprite.spriteFrame
        assert(paper?.active&&paper.opacity>0&&paper.scale>0&&frame&&!frame.disposed&&
            frame.path.startsWith('inkFilms/10001_'),'missing paper caster')
        const [gx,gy,tx,ty]=castPins(blade.seated,shen)
        if(cel===0){
            assert(Math.hypot(x-paper.x-gx*paper.scale,y-paper.y-gy*paper.scale)<.5,'light missed the hilt')
            assert(Math.hypot(tipX-paper.x-tx*paper.scale,tipY-paper.y-ty*paper.scale)<.5,'light missed the blade')
        }
        const pose={cel,x,y,tipX,tipY,index,age,release,angle:paper.angle,frame:blade.seated.index,
            seatX:(paper.x-target.foot.x)*canvas.scaleX,seatY:(paper.y-target.foot.y)*canvas.scaleY}
        assert(Object.values(pose).every(Number.isFinite),'invalid sword trail')
        return pose
    }
    function verifyField(cast,id,target){
        const {field}=cast.pigment,s=cast.scene,fx=fields[id]
        const main=fx.back?field.back:field.front,other=fx.back?field.front:field.back
        assert(!other.node.active,'stale layer from the previous cast '+id)
        if(id!==10002)assert(!field.spirit.node.active,'guardian on the wrong actor '+id)
        if(s.dt<20){
            assert(main.node.active&&main.node.opacity>0,'missing field on impact '+id)
            if(id===10002)assert(field.spirit.node.active,'missing guardian')
            assert(Math.hypot(field.x-target.foot.x,field.y-target.foot.y)<.01,'field missed target '+id)
        }
        function sample({node,spriteFrame:image},offset){
            if(!node.active)return null
            const sheet=paper.fieldSheet(id)
            assert(image&&!image.disposed&&image.getTexture()===sheet,'wrong field texture '+id)
            assert.equal(image.path,fieldPath(id))
            const [x,y,w,h]=image.rect
            const col=Math.floor(4*(x+w/2)/sheet.width),row=Math.floor(4*(y+h/2)/sheet.height)
            const frame=4*row+col-offset
            const cw=sheet.width/4,ch=sheet.height/4
            assert(frame>=0&&frame<8&&Math.abs(w-cw)<6&&Math.abs(h-ch)<6&&
                Math.abs(x+w/2-(col+.5)*cw)<1&&Math.abs(y+h/2-(row+.5)*ch)<1,'wrong field crop '+id)
            assert(node.width>0&&node.height>0,'empty field '+id)
            assert.equal(node.scaleX,Math.sign(id),'reversed field '+id)
            const pose={frame,x:node.x,y:node.y,width:node.width,height:node.height,opacity:node.opacity,angle:node.angle}
            assert(Object.values(pose).every(Number.isFinite),'invalid field pose '+id)
            return pose
        }
        const spell=sample(main,fx.offset),guardian=sample(field.spirit,0)
        if(spell){
            assert.equal(spell.frame,field.frame,'wrong field drawing '+id)
            assert(Math.abs(spell.x-field.x)<.01,'field sprite missed its mark '+id)
            if(s.dt<20){
                const expected=fx.lead.length+fx.beats.filter(beat=>beat<=s.index+1).length-1
                assert.equal(spell.frame,expected,'mistimed field on hit '+id+' #'+(s.index+1))
            }
        }
        return {spell,guardian}
    }
    function verifyCast(cast,id,canvas,target,actor){
        const {pose,pigment,root}=cast,{frame,x,y,tipX,tipY}=pose
        assert.equal(pose.id,id,'wrong actor '+id)
        assert(cast.ready(id)&&root.active&&pigment.node===root,'inactive stage '+id)
        assert.equal(pigment.frame,frame)
        assert(Number.isInteger(frame)&&frame>=0&&frame<12,'bad painted frame '+id)
        const page=paper.originalSheet(id),image=root.sprite.spriteFrame
        assert(image&&!image.disposed&&image.getTexture()===page,'wrong painted action '+id)
        assert.equal(image.path,'inkOriginals/'+id)
        assert.deepEqual(image.rect,crop(id,frame),'wrong cell '+id)
        const [u,v,w,h]=image.rect,dir=Math.sign(id),k=root.width/w
        assert.deepEqual(root.anchor,[0,1])
        assert.equal(root.scaleX,1,'boss poses already face left')
        assert.equal(root.scaleY,1)
        assert(k>0&&Math.abs(k-root.height/h)<.001,'stretched drawing '+id)
        const [cx,cy]=cell(id,frame)
        const X=p=>root.x+(p-u+cx)*k,Y=q=>root.y-(q-v+cy)*k
        const strip=strips[id],[mx,my]=strip.marks[Math.max(0,Math.min(4,frame-5))]
        const [ex,base]=strip.feet[frame],ey=base-strip.height*.55
        assert.equal(root.opacity,255)
        assert.equal(actor.node.opacity,0)
        assert(Math.abs(k*strip.height-actor.height)<.01,'cast changed scale '+id)
        assert(Math.hypot(x-X(ex),y-Y(ey))<.01,'misaligned actor '+id)
        assert(Math.hypot(tipX-X(mx),tipY-Y(my))<.01,'misaligned strike '+id)
        assert(root.height*canvas.scaleY<cc.winSize.height,'cast covered the arena '+id)
        const dash=fields[id].dash,s=cast.scene,ground=Y(base)
        if(!dash||s.age<=-dash[0]||s.end>=dash[2]+135){
            assert(Math.hypot(x-actor.foot.x,ground-actor.foot.y)<.01,'caster left formation '+id)
        }else if(s.dt<20){
            const reach=(strip.marks[0][0]-strip.feet[5][0])*k
            assert(Math.hypot(x+reach-target.foot.x,ground-target.foot.y)<.01,'melee feet drifted '+id)
            assert(Math.abs(tipX-target.foot.x)<.45*target.height,'melee missed target '+id)
        }
        assert(Object.values(pose).every(Number.isFinite),'non-finite pose '+id)
        return {...pose,field:verifyField(cast,id,target),camera:[canvas.x,canvas.y,canvas.scaleX,canvas.scaleY]}
    }
    function assertOffstage({node,receiver,field}){
        assert(!node.active&&!receiver.active,'actor or defender survived recovery')
        assert(!field.back.node.active&&!field.front.node.active&&!field.spirit.node.active,'field survived recovery')
    }
    function verifyHalo(stage,id,unavailable){
        const {root,ring}=stage.halo
        assert.equal(root.name,'heroHalo')
        assert.equal(root.active,id>0&&unavailable!==haloPath,'incorrect aura visibility '+id)
        if(!root.active)return
        assert.equal(stage.halo.id,id,'wrong aura owner '+id)
        const frame=ring.spriteFrame
        assert(ring.node.active&&root.opacity>0&&ring.node.opacity>0&&frame&&!frame.disposed,'hidden aura '+id)
        assert.equal(frame.path,haloPath)
        const foot=stage.blade.seated.node
        const height=cc.winSize.height/stage.board.scaleY,r=ring.node.width*129/384
        assert(Math.abs(root.x-foot.x)<.01&&root.y-foot.y>.21*height,'caster not below halo centre '+id)
        assert(Math.abs(root.y-foot.y-r)<.09*height,'caster outside lower rim '+id)
        const [x,y,w,h]=frame.rect
        assert.equal(Math.floor((x+w/2)/384)+5*Math.floor((y+h/2)/384),haloIds.indexOf(id),'wrong halo cell '+id)
    }
    function stageFor(battle){
        return {canvas:box(null,'canvas'),fm:{ink:{cues:[],cast(){}}},fx(){},
            heroes:battle.team.map(pid=>({pid,node:box(null,'hero'),bloodItem:{}}))}
    }
    // Exercise the archived seven-frame artwork only in this fixture.
    // The real battle player below must ignore legacy portrait preferences.
    class GalleryPlayback extends Playback {get portraitsEnabled(){return true}}
    async function run(mode,n=4,hero=shen,unavailable=null,portraits=true,enemy=hero<0?hero:boss){
        const loads=spirit.calls.length
        const missing=mode==='missing'?unavailable:null,late=mode==='late'?unavailable:null
        Object.assign(spirit,{requests:[],frames:[],pending:[],missing,late})
        const targetId=hero<0?shen:boss,otherTarget=team[1]
        const kind=mode==='normal'?'normal':'ultimate'
        const battle=structuredClone(b)
        battle.region=god(enemy).region
        battle.units[battle.units.findIndex(u=>u.id===boss)]=combatant(enemy)
        const victim=battle.units.find(u=>u.id===targetId)
        if(hero>0&&!team.includes(hero)){
            battle.team[0]=hero
            battle.units[0]=combatant(hero,0)
        }
        const echo=mode==='echo'||mode==='cancelledEcho'||mode==='partialEcho'
        if(echo)battle.units.find(u=>u.id===hero).echo=true
        victim.hp=mode==='lethal'?10*n:Math.max(100,10*(n+1))
        if(targetId===boss)battle.hp=victim.hp
        victim.rage=0
        const row=(hero<0?data.tables.enemies:data.tables.units).find(r=>r.id===Math.abs(hero))
        const intervals=hero<0?Math.max(n-1,1):Math.max(n-1,3)
        const times=Array.from({length:n},(_,i)=>510+Math.floor(290*i/intervals))
        const hits=times.flatMap((at,i)=>{
            const hp=victim.hp-10-i*(echo?20:10)
            const main={...hit(at,targetId,hp),kind,fx:row.fx,damage:10,rage:10*(i+1)}
            return echo?[main,{...main,kind:'jade',fx:'echo',hp:hp-10}]:[main]
        })
        if(mode==='cancelledEcho'){
            hits.pop()
            hits.at(-1).truncated=true
        }
        if(mode==='partialEcho'){
            const closing=hits.at(-1)
            Object.assign(closing,{truncated:true,damage:4,hp:closing.hp+6})
        }
        if(mode==='legacy'){
            assert.equal(hero,boss,'only the boss can have multiple targets')
            Object.assign(hits[n-1],{target:otherTarget,hp:90})
        }
        const firstTarget=hits.filter(h=>h.target===targetId)
        const e={...attack,hero:hero<0?boss:hero,kind,target:targetId,end:hero<0?1050:1200,hits}
        const win=targetId===boss&&hits.at(-1).hp===0
        Object.assign(battle,{events:[e],reason:win?'kill':'limit',win,roundLimit:1,durationMs:e.end})
        const before=structuredClone(checkBattle(battle))
        await paper.preparePaper(battle.team,[enemy])
        assert.equal(paper.guardSheet(enemy),undefined)
        const scene=stageFor(battle)
        settings.isForbidEffect=mode==='disabled'
        settings.isForbidNumber=mode==='hidden'
        const Player=portraits?GalleryPlayback:Playback
        const p=new Player(scene,battle),overlay=new Portrait(scene.canvas,battle)
        assert.equal(p.portraitsEnabled,portraits,'unexpected portrait preference')
        const uninterrupted=portraits?null:stageClock(battle.events,battle.durationMs,enemy)
        let elapsed=0
        const target=p.fighters[e.target],actor=p.fighters[e.hero],cels=new Set()
        assert.equal(actor.artId,hero)
        assert.equal(p.fighters[boss].artId,enemy)
        assert.equal(p.fighters[boss].style.art,gods[battle.region].art)
        const compact=mode==='disabled'
        const solo=!compact&&kind==='ultimate'&&mode!=='legacy'
        const totalsAtHit=firstTarget.filter((h,i)=>firstTarget[i+1]?.at!==h.at)
            .map(({hp},i)=>(i?i+1+'击':'')+'-'+(victim.hp-hp))
        const trace=new Map(),plates=new Set(),closeups=new Set(),shots=new Map()
        const contacts=new Set(),angles=new Map()
        const missingOpening=unavailable==='inkPortrait/'+hero
        const drawings=new Map()
        let previousImage=null,uploads=0
        function verifyPigment(){
            const {scene:ink,pigment:paint}=p.cast
            const {node,frame,revision,contact}=paint
            const image=node.sprite.spriteFrame
            assert.equal(contact,ink.dt<104,'mistimed impact '+hero)
            if(target.artId<0){
                const {node,clip,index}=target.paper,sheet=sheets.get('inkFilms/'+enemy)
                const [page,x,y,w,h,px,py]=sheet.frames[sheet.clips[clip][index]]
                assert(!paint.receiver.active,'a second boss replaced the live body')
                assert.equal(node.opacity,255)
                assert.equal(node.sprite.spriteFrame.path,'inkFilms/'+enemy+'_'+page)
                assert.deepEqual(node.sprite.spriteFrame.rect,[x,y,w,h])
                assert.deepEqual(node.anchor,[px/w,1-py/h])
                assert(paint.field.back.node.zIndex<target.node.zIndex&&target.node.zIndex<paint.field.front.node.zIndex)
                if(ink.index<0)assert.equal(clip,'breath')
                if(!target.hp)assert.equal(clip,'fall')
            }else if(target.hp&&p.blackout>=.98){
                const guard=paint.receiver.sprite.spriteFrame
                assert(paint.receiver.active&&guard.getTexture()===paper.guardSheet(target.artId))
                assert.deepEqual(guard.rect,crop(target.artId,guardIndex(target.artId,paint.reaction)))
                assert.equal(target.paper.node.opacity,0,'doubled defender '+hero)
                assert.equal(paint.receiver.scaleX,1)
                assert(Math.abs(paint.receiver.height*layout(target.artId).height/guard.rect[3]-target.height)<.01)
                if(ink.index<0)assert.equal(paint.reaction,0)
                if(ink.dt<20)assert(paint.reaction>0,'no reaction on impact '+hero)
            }
            if(image!==previousImage)uploads++
            previousImage=image
            assert.equal(revision,uploads,'holding a cel must not reload it '+hero)
            if(drawings.has(frame))assert.equal(image,drawings.get(frame),'replaced cel '+hero)
            else drawings.set(frame,image)
            return originals.get(image.path).drawings[frame]
        }
        function step(ms){
            if(mode==='silence'&&p.hits)settings.isForbidEffect=true
            scene.time=p.advance(ms/1000)
            const done=p.tick()
            overlay.tick(p)
            if(uninterrupted){
                elapsed+=ms
                assert.equal(scene.time,uninterrupted(elapsed)/1000,'hidden opening delayed the cast '+hero)
                assert(!p.compact&&!p.planted&&p.cutIn===-1&&!overlay.root.active,'portrait switch hid the stage '+hero)
            }
            const halo=p.rift?.halo
            if(halo?.root.active){
                assert(hero>0&&halo.id===hero&&unavailable!==haloPath,'halo on wrong actor')
                if(p.cutIn<0){
                    const angle=halo.ring.node.angle
                    if(halo.root.opacity>=130)verifyHalo(p.rift,hero,unavailable)
                    assert(Number.isFinite(angle))
                    if(angles.has(scene.time))assert.equal(angle,angles.get(scene.time),'halo moved during a hold')
                    angles.set(scene.time,angle)
                }
            }
            const actual=hits.filter(h=>h.at<=scene.time*1000+1e-6)
            assert.equal(p.hits,actual.length)
            const landed=actual.filter(h=>h.target===targetId).at(-1)
            assert.equal(target.hp,landed?.hp??target.unit.hp)
            assert.equal(target.rage,landed?.rage??target.unit.rage)
            if(target.hp)assert.equal(target.rageLabel.string,data.uiCopy.Duel.rageMark+target.rage)
            if(!actual.length)assert(!target.tally.node.active,'early damage label')
            if(mode==='hidden')assert(!target.tally.node.active,'number switch must win')
            if(mode==='lethal')assert.notEqual(actor.paper.clip,'shenRain2','an interrupted rain cannot show the fourth cut')
            if(compact)assert(p.planted&&p.cutIn<0&&!p.blackout)
            if(actor.action){
                assert.equal(actor.illustrated,solo)
                assert.equal(actor.soloRain,solo&&hero===shen)
                if(solo){
                    assert.equal(actor.node.x,actor.foot.x,'the paper actor must not dash')
                    assert.equal(actor.node.y,actor.foot.y+actor.height*.5,'the paper actor must not jump')
                    assert.equal(Math.abs(actor.node.angle),0)
                    assert.equal(actor.paper.clip,hero===shen?actor.style.finisher+'0':'breath')
                    assert.equal(actor.paper.index,hero===shen?12:0,'one planted guard throughout the staged attack')
                    if(actor.echo){
                        assert.equal(actor.echo.clip,actor.paper.clip)
                        assert.equal(actor.echo.index,actor.paper.index)
                        assert.equal(actor.echo.node.x,actor.foot.x-actor.height*.46,'echo left its seat')
                        assert.equal(actor.echo.node.y,actor.foot.y+actor.height*.15)
                        assert.equal(actor.echo.node.angle,0)
                    }
                }
            }
            const impact=actor.beats.findIndex(h=>Math.abs(h.at-scene.time*1000)<1e-5)
            // A flurry can have fifteen contacts but only four held poses.
            // Check the first display sample after every hit, including those between holds.
            const contact=!!landed&&!contacts.has(landed.at)
            if(contact)contacts.add(landed.at)
            if(solo&&(contact||impact>=0)&&mode!=='hidden'&&mode!=='skip'){
                assert(target.tally.node.active&&target.tally.node.opacity>0,'damage must be visible on contact')
                assert.equal(target.tally.string.replace(/\s/g,''),totalsAtHit[contacts.size-1],'wrong total on contact')
            }
            if(p.cast?.root.active){
                assert(solo&&hero!==shen&&!settings.isForbidEffect&&p.blackout>0,'illustration outside a solo ultimate')
                assert.equal(p.shadeAlpha,0,'opaque veil covered the battle '+hero)
                assert(scene.canvas.scaleX<=1.04&&scene.canvas.scaleY<=1.04,'left the tower view '+hero)
                for(const f of p.lineup)if(f!==actor&&f!==target&&f.hp)assert(f.node.opacity>0,'vanishing bystander '+hero)
                const pose=verifyCast(p.cast,hero,scene.canvas,target,actor)
                if(trace.has(scene.time))assert.deepEqual(trace.get(scene.time),pose,'cast advanced while paused')
                trace.set(scene.time,pose)
                if(!actual.length)assert(!p.cast.pigment.contact,'impact before the report '+hero)
                const ink=p.cast.scene
                assert.equal(ink.id,hero)
                assert.deepEqual(ink.hits,hits.filter(h=>h.kind===kind).map(h=>h.at-hits[0].at))
                const primary=actual.filter(h=>h.kind===kind)
                assert.equal(ink.index,primary.length-1,'invented or missed contact '+hero)
                const geometry=verifyPigment()
                if(contact&&impact===0&&mode==='full'&&portraits){
                    assert(!firstDrawings.has(geometry),'repeated contact geometry '+hero)
                    firstDrawings.add(geometry)
                }
                if(impact>=0){
                    assert.equal(pose.index,impact,'wrong accented beat '+hero)
                    assert(Math.abs(pose.age)<1e-5,'mistimed accented beat '+hero)
                }
            }
            if(contact&&solo&&hero!==shen&&!settings.isForbidEffect&&mode!=='skip'){
                assert(p.cast?.root.active&&p.blackout>=.98,'missing stage at contact '+hero)
                assert(p.cast.root.active&&p.cast.root.opacity>0,'caster missing at contact '+hero)
                assert(p.cast.pigment.contact,'missing impact '+hero)
                assert.equal(actor.node.opacity,0,'caster visible twice '+hero)
                if(actor.echo)assert.equal(actor.echo.node.opacity,0)
                assert(p.cast.pose.frame>=5,'wind-up survived into the strike '+hero)
                assert.equal(target.paper.clip,target.hp?'flinch':'fall','missing reaction '+hero)
            }
            const root=p.rift?.root
            if(root)assert.equal(root.active,p.rift.flare.active)
            if(root?.active){
                assert(solo&&hero===shen&&!settings.isForbidEffect&&p.blackout>0,'sword rain outside Shen’s staged attack')
                const {detail,tip,plates:layers}=p.rift
                if(detail.active){
                    assert(!actual.length&&tip.node.active&&tip.node.opacity>0,'invalid edge close-up')
                    assert.equal(tip.spriteFrame?.path,spirit.tip,'empty close-up hid the battle')
                    closeups.add(tip.node.x)
                }
                for(const [id,layer] of layers.entries()){
                    if(!layer?.node.active)continue
                    const {node,spriteFrame:frame}=layer
                    assert.equal(frame.path,spirit.tide)
                    assert(node.width>0&&node.height>0&&node.opacity>0&&!frame.disposed)
                    if(id===2)assert(actual.length,'the tide hit before the report')
                    plates.add(frame)
                }
                if(impact>=0){
                    const aim=target.node.y+target.height*[.1,.035,-.04,-.21][impact]
                    assert.equal(target.paper.clip,target.hp?'flinch':'fall','missing target reaction')
                    assert(p.rift.lights.some(({node})=>node.active&&node.parent===p.rift.flare&&
                        node.opacity>=250&&Math.hypot(node.x-target.node.x,node.y-aim)<.5),'flash missed target on hit '+impact)
                    if(unavailable!==spirit.tide){
                        const spark=layers[3]?.node
                        assert(spark?.active&&Math.hypot(spark.x-target.node.x,spark.y-aim)<.5,'misplaced painted spark')
                    }
                }
                const pose={opacity:root.opacity,...verifySweep(p.rift.blade,scene.canvas,target)}
                if(trace.has(scene.time))assert.deepEqual(pose,trace.get(scene.time),'the sword trail must freeze with the actors')
                trace.set(scene.time,pose)
                if(!actual.length){
                    assert(!p.trails.some(t=>t.landed),'an impact fired before the swing')
                    assert(!p.rift.lights.some(({node})=>node.active&&node.parent===p.rift.flare&&node.opacity>0),
                        'impact flash before the first contact')
                }
                if(impact>=0){
                    verifyHalo(p.rift,hero,unavailable)
                    assert.equal(actor.node.opacity,0,'the seated caster must give way to the stage')
                    if(actor.echo)assert.equal(actor.echo.node.opacity,0)
                    assert.equal(pose.index,impact,'wrong impact in the sword rain')
                    assert(Math.abs(pose.age)<1e-5,'impact out of sync with report')
                }
            }
            return done
        }
        if(mode==='skip')assert(step(5000),'one dropped frame can cross the entire cut')
        else{
            step(100)
            if(portraits&&!compact&&kind==='ultimate'){
                const frozen=scene.time,pose=actor.paper.clip,index=actor.paper.index
                assert(frozen>0&&frozen*1000<e.hits[0].at)
                if(solo&&hero!==shen)assert.deepEqual([pose,index],['breath',0],'cast must open on the reference pose')
                else if(solo||hero===shen)assert(index>=8,'handoff must start past the drawn wind-up')
                const duration=solo&&hero<0?1050:solo||hero===shen?680:1150
                for(let ms=100;ms<80+duration;ms+=20){
                    if(ms>100)step(20)
                    assert(p.cutIn>=0&&overlay.root.active&&p.blackout===1)
                    assert(Math.abs(p.cutIn-(ms-80)/duration)<1e-6,'incorrect portrait duration')
                    assert.equal(scene.time,frozen)
                    assert.equal(actor.paper.clip,pose)
                    assert.equal(actor.paper.index,index)
                    const u=p.cutIn,frame=overlay.painting.spriteFrame
                    if(solo||hero===shen){
                        assert.equal(overlay.root.opacity>0,u<.88,'portrait did not yield to the stage')
                        assert.equal(overlay.root.getChildByName('night').active,!missingOpening&&u<.88,'black backing hid the stage')
                    }
                    if(missingOpening)assert(!overlay.painting.node.active&&!frame,'missing portrait hid the stage')
                    else if((!solo&&hero!==shen)||u<.88)cels.add(frame)
                    else assert.equal(frame,overlay.frames.get(hero)[5],'lost final pose on handoff')
                    if(solo&&hero<0&&frame&&u<.88){
                        const art=overlay.painting.node
                        assert([art.x,art.y,art.scale].every(Number.isFinite)&&art.scale>0,'invalid giant framing')
                        if(!shots.has(frame))shots.set(frame,new Set())
                        shots.get(frame).add([art.x,art.y,art.scale,art.angle].join(','))
                    }
                    step(0)
                    assert.equal(p.cutIn,u)
                    assert.equal(overlay.painting.spriteFrame,frame)
                }
                assert.equal(cels.size,missingOpening?0:7,'six action cels and a key painting '+hero)
                if(!missingOpening&&(solo||hero===shen)){
                    const sequence=[...cels].map(frame=>overlay.frames.get(hero).indexOf(frame))
                    if(hero<0){
                        assert.deepEqual(sequence,god(hero).order,'incorrect opening '+hero)
                        assert.equal(shots.size,7)
                        // Kui uses still wide shots between drum strikes.
                        const moving=[...shots.values()].flatMap((poses,i)=>poses.size>=2?[i]:[])
                        assert.deepEqual(moving,hero===-6?[2,3,5,6]:[0,1,2,3,4,5,6],'camera motion '+hero)
                    }
                    assert.deepEqual(sequence.filter(i=>i!==6),[0,1,2,3,4,5],'portrait played out of sequence '+hero)
                    assert.equal(sequence[0],0)
                    assert.equal(sequence.at(-1),5)
                }
                if(hero===shen||!solo){
                    const main=p.trails.filter(stroke=>!stroke.echo)
                    assert.deepEqual(main.map(stroke=>stroke.hit),actor.beats)
                    if(hero===shen||hero===-1)assert.equal(main.at(-1).finishing,mode!=='lethal','do not promote an interrupted cut')
                }else assert.equal(p.trails.length,0,'legacy attack trails doubled the illustrated attack')
                step(30)
                assert(p.cutIn<0&&!overlay.root.active&&scene.time>frozen&&!p.hits)
                if(hero===shen)assert(actor.paper.index>=index,'the sword should not reset after the portrait')
            }
            assert.deepEqual(actor.beats,accents(e),'wrong physical stops')
            const totals=new Set()
            for(let i=0;i<250&&!step(10);i++){
                if(mode==='full'&&(p.cast?.root.active||p.rift?.root.active))step(0)
                if(target.tally.node.active)totals.add(target.tally.string.replace(/\s/g,''))
            }
            assert.deepEqual([...totals],mode==='hidden'?[]:totalsAtHit,'one running tally per physical hit')
            if(solo)assert.deepEqual([...contacts],times,'a report contact was skipped '+hero)
            assert.equal(target.paper.clip,target.hp?'breath':'fall')
        }
        assert.equal(p.hits,e.hits.length)
        assert.equal(p.damage,e.hero>0?hits.reduce((sum,h)=>sum+h.damage,0):0)
        if(mode==='legacy')assert.equal(p.fighters[otherTarget].hp,90)
        if(hero===10002&&mode==='full')assert.deepEqual(scene.fm.ink.cues,[],'solo cast also played legacy effects')
        if(hero===10002&&mode==='normal')assert.deepEqual(scene.fm.ink.cues,['strike'])
        assert.equal(p.blackout,0)
        assert.deepEqual([scene.canvas.x,scene.canvas.y,scene.canvas.scaleX,scene.canvas.scaleY],[0,0,1,1],'camera did not return')
        assert(!p.rift?.root.active,'the sword rain must leave the board after recovery')
        assert(!p.cast?.root.active,'the illustration must leave the board after recovery')
        if(solo&&mode==='full'&&hero===shen)assert(new Set(angles.values()).size>1,'static aura '+hero)
        if(solo&&mode!=='skip'&&mode!=='silence'){
            assert([...trace.keys()].some(t=>t<hits[0].at/1000),'the attack must start before damage')
            assert(accents(e).every(h=>trace.has(h.at/1000)),'every hit stop must show the staged actor '+hero)
            const sequence=[...trace.values()].map(p=>p.cel).filter((v,i,a)=>!i||a[i-1]!==v)
            assert.deepEqual(sequence,[0,1,2,3],'no new wind-up for subsequent contacts '+hero)
            const first=trace.values().next().value,poses=new Set()
            let previous=-1
            for(const pose of trace.values()){
                if(hero===shen){
                    assert.equal(pose.angle,first.angle)
                    assert(Math.hypot(pose.seatX-first.seatX,pose.seatY-first.seatY)<.01,'paper actor drift '+hero)
                }
                assert(pose.frame>=previous,'casting motion restarted '+hero)
                poses.add(pose.frame)
                previous=pose.frame
            }
            const contact=trace.get(hits[0].at/1000)
            assert(first.frame<contact.frame,'missing anticipation '+hero)
            if(hero===shen){
                assert(poses.size>=8,'not enough casting poses '+hero)
                if(mode==='full')assert(contact.frame<previous,'missing follow through '+hero)
            }else{
                assert.equal(contact.frame,5,'first hit must show the sixth drawing '+hero)
                const last=trace.get(hits.at(-1).at/1000).frame
                const beats=strips[hero].beats
                for(const h of accents(e)){
                    const ordinal=times.indexOf(h.at)+1
                    const expected=4+beats.filter(t=>t<=ordinal).length
                    assert.equal(trace.get(h.at/1000).frame,expected,'mistimed painted contact '+hero+' #'+ordinal)
                }
                if(fields[hero].flight){
                    const launch=[...trace.values()].find(p=>p.field.spell).field.spell.x
                    assert(Math.abs(launch-actor.foot.x)<Math.abs(launch-target.foot.x),'projectile skipped launch '+hero)
                    assert(Math.abs(contact.field.spell.x-target.foot.x)<.01,'projectile missed target '+hero)
                }
                if(n<row.beats){
                    assert.equal(previous,last,'unreported closing blow '+hero)
                    const stop=hits.at(-1).at/1000,key=trace.get(stop).field.spell.frame
                    for(const [at,p] of trace)if(at>stop&&p.field.spell)
                        assert.equal(p.field.spell.frame,key,'field advanced after interrupted blow '+hero)
                }else{
                    assert.equal(previous,11,'missing final recovery '+hero)
                    assert(previous>last,'missing follow through '+hero)
                    assert.notEqual(drawings.get(previous),drawings.get(contact.frame),'frozen recovery '+hero)
                }
                if(hero<0)assert.deepEqual(accents(e),hits,'missing boss beat '+hero)
                if(hero===boss&&n===3)assert.deepEqual(hits.map(h=>trace.get(h.at/1000).frame),[5,7,9],'axe out of sync')
            }
            assert.equal(contact.cel,3,'first impact must complete the action '+hero)
        }
        if(hero===shen&&solo&&mode!=='skip'&&mode!=='silence'){
            const start=trace.values().next().value
            const rising=[...trace.values()].find(p=>p.cel===2)
            assert(rising.tipX>start.tipX&&rising.tipY>start.tipY,'missing rising cut')
            let released=0
            for(const [at,pose] of trace){
                assert(pose.release>=released,'sword trail ran backwards')
                released=pose.release
                if(at<hits[0].at/1000)continue
                assert.equal(released,1,'a later hit restarted the sweep')
            }
            if(mode==='full')fullTrace=trace
        }
        if(echo&&hero===shen)assert.deepEqual(trace,fullTrace,'simultaneous echo hits cannot restart the scene')
        if(hero===shen&&solo&&(mode==='full'||unavailable)){
            assert.equal(plates.size,unavailable===spirit.tide?0:4,'missing painted effect')
            if(unavailable===spirit.tip)assert.equal(closeups.size,0,'empty cut to a missing tip')
            else assert(closeups.size>1,'missing moving sword close-up')
            if(unavailable)assert.deepEqual(trace,fullTrace,'missing FX changed the timing of the attack')
        }
        if(p.rift){
            assert.deepEqual(spirit.requests.slice().sort(),[...spirit.paths,haloPath].sort(),'load each atlas once per replay')
            for(const path of spirit.paths){
                const frames=spirit.frames.filter(f=>f.path===path&&!f.disposed)
                assert.equal(spirit.refs.get(path)||0,path===unavailable?0:1,path)
                assert.equal(frames.length,path===unavailable?0:path===spirit.tip?1:4,path)
                if(!frames.length)continue
                if(path===spirit.tip)assert.deepEqual(frames[0].rect,[1024,155,512,355])
                if(path===spirit.tide)frames.forEach((frame,i)=>{
                    const [x,y,w,h]=frame.rect,tex=frame.getTexture()
                    assert.equal(Number(x+w/2>=tex.width/2)+2*Number(y+h/2>=tex.height/2),i,'wrong FX quadrant')
                })
            }
            const halo=p.rift.halo
            assert.equal(spirit.refs.get(haloPath)||0,unavailable===haloPath?0:1,'halo lifetime')
            assert.equal(halo.ready,unavailable!==haloPath)
        }
        if(late)assert.equal(spirit.pending.length,1)
        if(mode==='normal'||mode==='disabled')assert.equal(spirit.requests.length,0)
        if(p.cast){
            assert.deepEqual(spirit.requests,[],'unexpected stage textures '+hero)
            assertOffstage(p.cast.pigment)
            if(mode==='full'){
                assert.deepEqual([...drawings.keys()],Array.from({length:12},(_,i)=>i),'skipped drawing '+hero)
                for(const layer of hero===10002?['spell','guardian']:['spell']){
                    const frames=[...trace.values()].map(p=>p.field[layer]?.frame).filter(Number.isInteger)
                    assert.deepEqual(frames.filter((v,i)=>!i||v!==frames[i-1]),[0,1,2,3,4,5,6,7],'skipped '+layer+' frame '+hero)
                }
            }
        }
        if(!portraits){
            const portraitsLoaded=spirit.calls.slice(loads).filter(path=>/^inkPortrait\/-?\d+$/.test(path))
            assert.deepEqual(portraitsLoaded,[],'hidden portrait requested '+hero)
            assert.equal(overlay.frames.size,0)
        }
        assert.deepEqual(battle,before)
        overlay.dispose()
        p.dispose()
        const halo=p.rift?.halo
        if(halo)assert(halo.root.disposed&&!halo.ready&&!halo.ring?.spriteFrame,'aura survived its owner')
        if(p.rift){
            assert(p.rift.root.disposed&&p.rift.flare.disposed)
            assert(p.rift.soft.disposed&&p.rift.soft.getTexture().disposed)
            assert(!p.rift.blade.ready,'disposed sword rain remained ready')
            assert(p.rift.blade.root.getChildByName('hero10001').disposed,'miniature outlived its scene')
            assert(!p.rift.tip.spriteFrame&&p.rift.plates.every(s=>!s||!s.spriteFrame),'FX sprites kept the atlas')
        }
        if(p.cast){
            assert(!p.cast.ready(hero)&&!p.cast.pigment.ready)
            assert(p.cast.root.disposed&&!p.cast.root.sprite.spriteFrame,'painted action survived disposal')
            const {front,back,spirit:guardian}=p.cast.pigment.field
            for(const sprite of [front,back,guardian])
                assert(sprite.node.disposed&&!sprite.spriteFrame,'field survived disposal')
            assert([...drawings.values()].every(frame=>frame.disposed),'retained cels '+hero)
        }
        for(const id of [...battle.team,enemy]){
            assert.equal(paper.originalSheet(id),undefined,'retained original sheet '+id)
            assert.equal(spirit.refs.get('inkOriginals/'+id)||0,0,'retained original texture '+id)
            assert.equal(paper.fieldSheet(id),undefined,'retained field sheet '+id)
            if(id!==shen)assert.equal(spirit.refs.get(fieldPath(id))||0,0,'retained field texture '+id)
        }
        const beforeLate=spirit.frames.length
        for(const complete of spirit.pending)complete()
        assert.equal(spirit.frames.length,beforeLate,'a late texture cannot revive the disposed spirit')
        for(const path of spirit.requests)assert.equal(spirit.refs.get(path)||0,0,path)
        assert(spirit.frames.every(f=>f.disposed),'a sprite frame outlived its scene')
    }
    const prefs=new Map(),portraitKey='modu.hunt.portraits.1',modeKey='modu.hunt.theatre.1'
    cc.sys={localStorage:{getItem:k=>prefs.get(k)??null,setItem:(k,v)=>prefs.set(k,v)}}
    await run('full',4,shen,null,false)
    prefs.set(portraitKey,'on')
    for(const mode of ['full','disabled','silence','hidden','skip','echo','cancelledEcho','partialEcho'])await run(mode)
    for(const path of spirit.paths){
        await run('missing',4,shen,path)
        await run('late',4,shen,path)
    }
    await run('normal',1)
    for(const count of [1,2,3])await run('lethal',count)
    // Drive the real hit counts of all 18 other heroes and all five regional gods.
    for(const {id} of castRows){
        const row=(id<0?data.tables.enemies:data.tables.units).find(r=>r.id===Math.abs(id))
        await run('full',row.beats,id)
    }
    assert.equal(firstDrawings.size,castRows.length,'every cast must have its own contact drawing')
    for(const mode of ['disabled','silence','hidden','echo','skip'])await run(mode,4,10002)
    await run('legacy',3,boss)
    for(const count of [1,2])await run('lethal',count,boss)
    await run('normal',1,boss)
    for(const mode of ['disabled','silence','skip'])await run(mode,3,boss)
    for(const mode of ['missing','late'])await run(mode,3,boss,'inkPortrait/'+boss)
    for(const {id,beats} of gods)if(id!==boss){
        prefs.delete(portraitKey)
        await run('full',4,10002,null,false,id)
        prefs.set(portraitKey,'on')
        await run('lethal',2,10002,null,true,id)
        await run('normal',1,id)
        for(let n=1;n<beats;n++)await run('lethal',n,id)
        for(const mode of ['disabled','silence','skip'])await run(mode,beats,id)
        for(const mode of ['missing','late']){
            await run(mode,beats,id,'inkPortrait/'+id)
        }
    }
    await run('normal',1,10002)
    await run('lethal',2,10002)
    for(const mode of ['missing','late'])for(const id of [shen,10002]){
        if(id===shen)await run(mode,4,id,haloPath)
        await run(mode,4,id,'inkPortrait/'+id)
    }
    for(const {id} of castRows.filter(r=>r.id>0)){
        const row=data.tables.units.find(u=>u.id===id)
        if(row.beats>1)await run('lethal',1,id)
    }

    // Change actors in one replay, cross the aisle and return after Shen's
    // separate stage. A reused sprite must always show the current attack.
    Object.assign(spirit,{requests:[],frames:[],pending:[],missing:null,late:null})
    const battle=structuredClone(b)
    battle.team[2]=10002
    battle.units[2]=combatant(10002,2)
    const totals=new Map()
    battle.events=[10002,10007,boss,shen,10002].map((hero,i)=>{
        const at=i*1200,target=hero<0?shen:boss,hp=(totals.get(target)??100)-10
        totals.set(target,hp)
        return {...attack,hero,target,at,end:at+1200,hits:[{...hit(at+510,target,hp),damage:10}]}
    })
    Object.assign(battle,{reason:'limit',win:false,roundLimit:1,durationMs:battle.events.at(-1).end})
    await paper.preparePaper(battle.team)
    prefs.set(portraitKey,'on')
    prefs.set(modeKey,'short')
    const scene=stageFor(battle),p=new Playback(scene,checkBattle(battle)),overlay=new Portrait(scene.canvas,battle)
    assert(!p.portraitsEnabled&&!p.compact,'a retired stage preference must not affect playback')
    assert.equal(typeof p.togglePortraits,'undefined')
    const uninterrupted=stageClock(battle.events,battle.durationMs,boss)
    let seen=0,done=false
    for(let i=0;i<400&&!done;i++){
        scene.time=p.advance(.04)
        done=p.tick()
        overlay.tick(p)
        assert.equal(scene.time,uninterrupted((i+1)*40)/1000,'legacy portrait setting delayed a turn')
        assert(!p.portraitsEnabled&&p.cutIn===-1&&!overlay.root.active&&!overlay.frames.size&&!p.planted)
        if(seen===p.hits)continue
        const id=battle.events[seen++].hero
        assert.equal(p.rift.root.active,id===shen)
        assert.equal(p.cast.root.active,id!==shen)
        if(id===shen)verifyHalo(p.rift,id)
        if(id===shen){
            assertOffstage(p.cast.pigment)
            continue
        }
        verifyCast(p.cast,id,scene.canvas,p.fighters[battle.events[seen-1].target],p.fighters[id])
        assert.equal(p.cast.scene.id,id)
        assert.equal(p.cast.root.scaleX,1,'boss and hero drawings already face their opponents')
        assert(p.cast.pigment.contact)
    }
    assert(done&&seen===battle.events.length)
    assert.equal(prefs.get(portraitKey),'on')
    assert.equal(prefs.get(modeKey),'short')
    const shared=spirit.requests.filter(path=>path!==haloPath)
    assert.equal(new Set(shared).size,shared.length,'reloaded a shared FX atlas')
    assert.deepEqual(shared.sort(),[...spirit.paths].sort(),'wrong effect sheets in combined battle')
    assert.equal(spirit.requests.length-shared.length,1)
    assert.equal(spirit.refs.get(haloPath),1)
    const haloCrops=spirit.frames.filter(f=>f.path===haloPath).map(f=>f.rect[2]).sort((a,b)=>a-b)
    assert.deepEqual(haloCrops,[84,300,384],'expected only the glint, filament and Shen’s ring')
    overlay.dispose()
    p.dispose()
    assert(spirit.frames.every(f=>f.disposed),'multi-turn scene retained an illustration')

    // All heroes and gods keep their skill effects with an old opt-in present.
    for(const {id,beats} of gods)await run('full',beats,id,null,false)
    for(const {id,beats} of data.tables.units)if(!mediums.has(id))await run('full',beats,id,null,false)
}
replayResources().then(()=>console.log('Jade turns passed: serial contacts, migration, 24 archived openings, combat portraits locked, 5 gods, 23 painted casts (276 action and 192 field cels), sword rain and halo, '+frameCount+' sprite frames, retry and release'))
    .catch(error=>{console.error(error);process.exitCode=1})
