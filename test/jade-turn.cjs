// No Cocos or network required. Use the real installed Luban rows.
const assert=require('node:assert/strict'),fs=require('fs'),ts=require('typescript')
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
const b={mode:'turn',cells:board.defaultCells.slice(),id:'demo',team,region:0,tier:0,bossId:90001,
    hp:100,win:true,durationMs:2240,reason:'kill',roundLimit:2,rageMax:100}
function combatant(id,i){
    const row=id<0?data.tables.enemies.find(e=>e.id===-id):data.tables.units.find(u=>u.id===id)
    return {id,hp:100,rage:100,name:row.name,skin:row.skin||'hero',speed:row.speed,
        ranged:row.role==='ranged',cell:id<0?row.cell:b.cells[i],ultimate:row.ultimate}
}
assert.deepEqual(data.tables.enemies.map(e=>[e.id,e.name,e.skin,e.ultimate]),[[1,'刑天','lord','干戚裂岳']])
assert.deepEqual(data.tables.styles.filter(s=>s.id<0).map(s=>s.id),[-1])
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
reject(x=>x.events[0].rage=101)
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
    const total=owner?.folio?(owner.id>0?data.tables.units:data.tables.enemies).find(u=>u.id===Math.abs(owner.id)).beats:2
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
const motionSets=data.tables.styles.flatMap(s=>[...s.routine,s.finisher])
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
    const names=['breath','flinch','fall',...[...style.routine,style.finisher].flatMap(k=>[k+'0',k+'1',k+'2'])]
    for(const name of names){
        const seq=sheet.clips[name]
        assert(seq?.length&&seq.every(i=>Number.isInteger(i)&&sheet.frames[i]),path+'/'+name)
    }
    const seq=style.id>0?sheet.clips.ritual:sheet.clips.quell
    assert.equal(seq?.length,style.id>0?24:26,'missing casting poses '+style.id)
    // The boss settles back into the initial stance at frame 21.
    const unique=style.id<0&&seq[21]===seq[0]?seq.length-1:seq.length
    assert.equal(new Set(seq).size,unique,'repeated casting frames '+style.id)
    for(const n of seq)assert(sheet.frames[n]?.length===11&&sheet.frames[n].slice(7).every(Number.isFinite),
        'missing casting pins '+style.id)
    for(const [page,x,y,w,h,px,py,gx,gy,tx,ty] of sheet.frames){
        assert(pages[page]&&x>=0&&y>=0&&w>0&&h>0&&x+w<=pages[page].width&&y+h<=pages[page].height)
        assert(Number.isFinite(px)&&Number.isFinite(py))
        for(const [a,b] of [[gx,gy],[tx,ty]])assert(a===null&&b===null||Number.isFinite(a)&&Number.isFinite(b))
        frameCount++
    }
}

const castRows=data.tables.styles.filter(s=>s.id!==10001)
assert.equal(castRows.length,19)
const haloPath='inkPortrait/heroHalo'
const haloIds=data.tables.styles.map(s=>s.id).filter(id=>id>0).sort((a,b)=>a-b)
assert.equal(haloIds.length,19)
assert.deepEqual(Object.keys(score).map(Number).sort((a,b)=>a-b),castRows.map(s=>s.id).sort((a,b)=>a-b))
const motifs=castRows.map(({id})=>score[id].motif)
assert.equal(new Set(motifs).size,castRows.length,'each actor needs a separate skill motif')
assert(motifs.every(n=>Number.isInteger(n)&&n>=0&&n<21),'skill motif outside the atlas')

// Compare silhouettes of the actual halo crops. Tinting one drawing nineteen
// ways cannot pass. Leave the final utility cell out of the actor list.
function checkHalos(png){
    const {data,width,height}=PNG.sync.read(png),seen=new Set()
    assert.deepEqual([width,height],[1920,1536])
    for(const [i,id] of haloIds.entries()){
        const left=i%5*384,top=Math.floor(i/5)*384
        let shape=''
        for(let y=2;y<384;y+=4)for(let x=2;x<384;x+=4)
            shape+=data[4*((top+y)*width+left+x)+3]>=96?'x':' '
        assert(shape.includes('x')&&shape.includes(' '),'empty or opaque halo '+id)
        assert(!seen.has(shape),'duplicate halo '+id)
        seen.add(shape)
    }
}

async function replayResources(){
    const calls=[],refs=new Map()
    const spirit={tide:'inkPortrait/shenTide',tip:'inkPortrait/shenSpirit',axe:'inkPortrait/xingtian',refs}
    spirit.paths=[spirit.tide,spirit.tip]
    spirit.effects=[0,1,2].map(i=>'inkPortrait/castFx'+i)
    const atlases=new Map([...spirit.paths,spirit.axe,haloPath,...spirit.effects].map(path=>{
        const png=fs.readFileSync('assets/resources/'+path+'.png')
        assert.equal(png[25],6,'RGBA atlas '+path)
        if(path===haloPath)checkHalos(png)
        return [path,{width:png.readUInt32BE(16),height:png.readUInt32BE(20)}]
    }))
    let fail='inkFilms/'+team[0]+'_0',starts=0
    const finite=(...nums)=>assert(nums.every(Number.isFinite),'non-finite drawing coordinate')
    const cc={
        JsonAsset:class {},Texture2D:class {
            static PixelFormat={RGBA8888:1}
            initWithData(pixels,format,w,h){
                assert.equal(format,1)
                assert.equal(pixels.length,w*h*4)
                assert.equal(pixels[3],0)
                assert(pixels[4*((h>>1)*w+(w>>1))+3]>250)
            }
            destroy(){assert(!this.disposed);this.disposed=true}
        },Graphics:class {},Sprite:{SizeMode:{CUSTOM:0},Type:{SIMPLE:0}},
        winSize:{width:1440,height:720},Color:{BLACK:{}},color:()=>({}),
        v2:(x=0,y=0)=>({x,y,set(p){this.x=p.x;this.y=p.y}}),
        rect:(x,y,w,h)=>[x,y,w,h],isValid:value=>!!value&&!value.disposed,
        SpriteFrame:class{
            constructor(texture,rect){
                this.path=texture.path;this.rect=rect;this.getTexture=()=>texture
                if(atlases.has(this.path)||/^inkPortrait\/-?\d+$/.test(this.path)){
                    const [x,y,w,h]=rect
                    assert(rect.every(Number.isInteger)&&x>=0&&y>=0&&w>0&&h>0&&
                        x+w<=texture.width&&y+h<=texture.height,'out-of-bounds crop '+this.path+' '+rect)
                    spirit.frames.push(this)
                }
            }
            destroy(){assert(!this.disposed);this.disposed=true}
        },
        resources:{load(path,type,done){
            assert.doesNotMatch(path,/^inkPortrait\/(?:shenSweep|cast\d+)$/,'a removed giant was requested')
            calls.push(path)
            if(path===fail){fail=null;done(Error('missing page'));return}
            const asset={path,json:sheets.get(path),width:1280,height:1600,
                addRef(){refs.set(path,(refs.get(path)||0)+1)},
                decRef(){assert(refs.get(path)>0);refs.set(path,refs.get(path)-1)}}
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
    const paper=load('HuntPaper',{'./BrushUi':{box}},cc)
    const service=load('JadeService',{
        './HuntPaper':paper,'./InkEvolution':{onlineJade:()=>true},
        '../../net/CloudCommand':{request:async()=>{starts++;return {battle:b}}}
    })
    await Promise.all([paper.preparePaper(),paper.preparePaper()])
    assert.equal(calls.length,new Set(calls).size)
    const preview=new paper.PaperActor(null,-1,144,true)
    preview.node.sprite.tick(data.tables.stage[0].breathMs/4000)
    assert(preview.index>0&&preview.clip==='breath')
    const previewAssets=new Set(calls)
    for(const path of previewAssets)assert.match(path,/^inkFilms\/-1(?:_\d+)?$/)

    // A stale requested party must not override the saved report. If a page
    // fails, the second start retries loading the same server battle.
    const replacement=data.tables.units.find(row=>!team.includes(row.id)).id
    const changed=[replacement,...team.slice(1)]
    const start=()=>service.startHunt(changed,0,0,b.cells)
    await assert.rejects(start(),/missing page/)
    assert.equal(service.pendingBattle(),b)
    assert.equal(await start(),b)
    assert.equal(starts,1)
    assert(!calls.includes('inkFilms/'+replacement))
    const party=()=>b.units.map(u=>new paper.PaperActor(null,u.id,100))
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
    await paper.preparePaper(team)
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
    await replayUltimates(cc,box,paper,spirit)
    for(const [path,n] of refs)assert.equal(n,previewAssets.has(path)?1:0,path)
}

// Only the drawing surface and the local settings are stand-ins. Drive the
// same playback, paper actors, portrait and sword strokes as the battle HUD.
async function replayUltimates(cc,box,paper,spirit){
    const settings={}
    const deps={
        './HuntCastScore':castScore,'./HuntPaper':paper,'./BrushUi':{box,text:parent=>({node:box(parent,'label')})},
        '../../manager/PlayerManager':{default:settings},
        '../../model/InkTheatre':{default:{cue(ink,id,part){ink.cues.push(part)}}},
        '../../../framework/utils/Enumer':{UI_ZORDER:{heroZoder:2000,hitDownZoder:1000,hitUpZoder:3000,actorZoder:1200,flyZoder:4000}},
        '../../model/InkRepertoire':{toneOf:()=>'rouge'},'../../model/SmithFrames':{shades:{rouge:[0,1,2,3]}}
    }
    for(const key of ['HuntMotion','HuntFighter','HuntBrushwork','HuntSignatures','HuntBlade','HuntHalo','HuntRift','HuntCast'])
        deps['./'+key]=load(key,deps,cc)
    const Playback=load('HuntPlayback',deps,cc).default,Portrait=load('HuntPortrait',deps,cc).default
    const shen=10001,boss=-1
    let fullTrace
    // Verify the actual crop and foot pivot. A fixed node alone would miss
    // jitter caused by a wrong pivot or by playing the wrong source frame.
    function castPins(mini,id){
        const sheet=sheets.get('inkFilms/'+id),node=mini.node
        assert.equal(mini.clip,id>0?'ritual':'quell','missing casting animation '+id)
        const [page,x,y,w,h,px,py,gx,gy,tx,ty]=sheet.frames[sheet.clips[mini.clip][mini.index]]
        assert.deepEqual(node.anchor,[px/w,1-py/h])
        assert.deepEqual(node.size,[w,h])
        assert.deepEqual(node.sprite.spriteFrame.rect,[x,y,w,h])
        assert.equal(node.sprite.spriteFrame.path,'inkFilms/'+id+'_'+page)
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
    function verifyCast(cast,id,canvas,target){
        const {cel,x,y,tipX,tipY,index,age,flight}=cast.pose
        assert.equal(cast.pose.id,id,'wrong actor '+id)
        assert(!cast.root.getChildByName('caster'),'oversized caster on stage '+id)
        assert(cast.ready(id)&&cast.root.active,'inactive stage '+id)
        const mini=cast.miniatures.get(id),node=mini?.node,frame=node?.sprite.spriteFrame
        assert(node?.active&&node.opacity>0&&node.scale>0&&frame&&!frame.disposed&&
            frame.path.startsWith('inkFilms/'+id+'_'),'missing paper caster '+id)
        const [gx,gy,tx,ty]=castPins(mini,id)
        if(id===boss){
            const height=Math.min(cc.winSize.height/canvas.scaleY,cc.winSize.width/canvas.scaleX*.53)
            assert(node.scale*sheets.get('inkFilms/'+id).height>.33*height,'boss at hero scale')
        }
        const px=v=>node.x+v*node.scale,py=v=>node.y+v*node.scale
        assert(Math.hypot(x-px(gx),y-py(gy))<.5,'hand left the paper actor '+id)
        assert(Math.hypot(tipX-px(tx),tipY-py(ty))<.5,'light left the weapon '+id)
        const pose={cel,x,y,tipX,tipY,index,age,flight,frame:mini.index,angle:node.angle,
            seatX:(node.x-target.foot.x)*canvas.scaleX,seatY:(node.y-target.foot.y)*canvas.scaleY}
        assert(Object.values(pose).every(Number.isFinite),'invalid paper caster '+id)
        return pose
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
        const foot=id===shen?stage.blade.seated.node:stage.miniatures.get(id).node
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
    async function run(mode,n=4,hero=shen,unavailable=null){
        const missing=mode==='missing'?unavailable:null,late=mode==='late'?unavailable:null
        Object.assign(spirit,{requests:[],frames:[],pending:[],missing,late})
        const targetId=hero<0?shen:boss,otherTarget=team[1]
        const kind=mode==='normal'?'normal':'ultimate'
        const battle=structuredClone(b),victim=battle.units.find(u=>u.id===targetId)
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
        const times=Array.from({length:n},(_,i)=>510+Math.floor(290*i/Math.max(n-1,3)))
        const hits=times.flatMap((at,i)=>{
            const hp=victim.hp-10-i*(echo?20:10)
            const main={...hit(at,targetId,hp),kind,fx:row.fx,damage:10,rage:Math.min(100,10*(i+1))}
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
        const e={...attack,hero,kind,target:targetId,end:1200,hits}
        const win=targetId===boss&&hits.at(-1).hp===0
        Object.assign(battle,{events:[e],reason:win?'kill':'limit',win,roundLimit:1,durationMs:e.end})
        const before=structuredClone(checkBattle(battle))
        await paper.preparePaper(battle.team)
        const scene=stageFor(battle)
        settings.isForbidEffect=mode==='disabled'
        settings.isForbidNumber=mode==='hidden'
        const p=new Playback(scene,battle),overlay=new Portrait(scene.canvas,battle)
        if(mode==='short')p.toggle()
        const target=p.fighters[e.target],actor=p.fighters[e.hero],cels=new Set()
        const compact=mode==='short'||mode==='disabled'
        const solo=!compact&&kind==='ultimate'&&mode!=='legacy'
        const totalsAtHit=firstTarget.filter((h,i)=>firstTarget[i+1]?.at!==h.at)
            .map(({hp},i)=>(i?i+1+'击':'')+'-'+(victim.hp-hp))
        const trace=new Map(),plates=new Set(),closeups=new Set(),shots=new Map()
        const contacts=new Set(),angles=new Map()
        const missingOpening=unavailable==='inkPortrait/'+hero
        function step(ms){
            if(mode==='silence'&&p.hits)settings.isForbidEffect=true
            scene.time=p.advance(ms/1000)
            const done=p.tick()
            overlay.tick(p)
            const halo=(p.rift||p.cast)?.halo
            if(halo?.root.active){
                assert(hero>0&&halo.id===hero&&unavailable!==haloPath,'halo on wrong actor')
                if(p.cutIn<0){
                    const angle=halo.ring.node.angle
                    if(halo.root.opacity>=130)verifyHalo(p.rift||p.cast,hero,unavailable)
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
                    assert.equal(actor.paper.clip,actor.style.finisher+'0')
                    assert.equal(actor.paper.index,12,'one planted guard throughout the staged attack')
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
                const pose=verifyCast(p.cast,hero,scene.canvas,target)
                if(trace.has(scene.time))assert.deepEqual(trace.get(scene.time),pose,'cast advanced while paused')
                trace.set(scene.time,pose)
                if(!actual.length)assert(!p.cast.flash.active,'impact before the report '+hero)
                if(hero===boss){
                    for(const {node,spriteFrame:frame} of p.cast.marks){
                        if(!node.active)continue
                        if(node.parent===p.cast.front)assert(actual.length,'early boss hit spark')
                        if(frame.path!==spirit.axe)continue
                        const cut=p.cast.paints.indexOf(frame)
                        assert([27,28,29,30].includes(cut),'unknown boss effect')
                        if(cut===28)assert(n>=2&&actual.length,'axe fell before shield or after a lethal shield')
                        if(cut===30)assert.equal(actual.length,3,'early ground rupture')
                        plates.add(cut)
                    }
                }
                if(impact>=0){
                    assert.equal(pose.index,impact,'wrong accented beat '+hero)
                    assert(Math.abs(pose.age)<1e-5,'mistimed accented beat '+hero)
                }
            }
            if(contact&&solo&&hero!==shen&&!settings.isForbidEffect&&mode!=='skip'){
                assert(p.cast?.front.active&&p.blackout>=.98,'missing stage at contact '+hero)
                assert(p.cast.root.active&&p.cast.root.opacity>0,'caster missing at contact '+hero)
                verifyHalo(p.cast,hero,unavailable)
                assert.equal(actor.node.opacity,0,'caster visible twice '+hero)
                if(actor.echo)assert.equal(actor.echo.node.opacity,0)
                const flash=hero===boss?p.cast.marks.find(m=>m.node.active&&m.node.parent===p.cast.front&&
                    m.spriteFrame===p.cast.paints[23])?.node:p.cast.flash
                assert(flash?.active&&flash.opacity>0&&Math.hypot(flash.x-target.node.x,flash.y-target.node.y)<.5,
                    'flash missed target '+hero+' at '+landed.at)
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
            if(!compact&&kind==='ultimate'){
                const frozen=scene.time,pose=actor.paper.clip,index=actor.paper.index
                assert(frozen>0&&frozen*1000<e.hits[0].at)
                if(solo||hero===shen)assert(index>=8,'handoff must start past the drawn wind-up')
                const duration=solo&&hero===boss?1050:solo||hero===shen?680:1150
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
                    if(solo&&hero===boss&&frame&&u<.88){
                        const art=overlay.painting.node
                        assert([art.x,art.y,art.scale].every(Number.isFinite)&&art.scale>0,'invalid giant framing')
                        if(!shots.has(frame))shots.set(frame,new Set())
                        shots.get(frame).add(art.scale)
                    }
                    step(0)
                    assert.equal(p.cutIn,u)
                    assert.equal(overlay.painting.spriteFrame,frame)
                }
                assert.equal(cels.size,missingOpening?0:7,'six action cels and a key painting '+hero)
                if(!missingOpening&&(solo||hero===shen)){
                    const sequence=[...cels].map(frame=>overlay.frames.get(hero).indexOf(frame))
                    if(hero===boss){
                        assert.deepEqual(sequence,[0,1,2,3,6,4,5],'boss cut must precede the axe drop')
                        assert.equal(shots.size,7)
                        for(const scales of shots.values())assert(scales.size>=2,'frozen boss illustration')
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
        assert(!p.rift?.root.active,'the sword rain must leave the board after recovery')
        assert(!p.cast?.root.active,'the illustration must leave the board after recovery')
        if(solo&&mode==='full'&&hero>0)assert(new Set(angles.values()).size>1,'static aura '+hero)
        if(solo&&mode!=='skip'&&mode!=='silence'){
            assert([...trace.keys()].some(t=>t<hits[0].at/1000),'the attack must start before damage')
            assert(accents(e).every(h=>trace.has(h.at/1000)),'every hit stop must show the staged actor '+hero)
            const sequence=[...trace.values()].map(p=>p.cel).filter((v,i,a)=>!i||a[i-1]!==v)
            assert.deepEqual(sequence,[0,1,2,3],'no new wind-up for subsequent contacts '+hero)
            const first=trace.values().next().value,poses=new Set()
            let previous=-1
            for(const pose of trace.values()){
                assert.equal(pose.angle,first.angle)
                assert(Math.hypot(pose.seatX-first.seatX,pose.seatY-first.seatY)<.01,'paper actor drift '+hero)
                assert(pose.frame>=previous,'casting motion restarted '+hero)
                poses.add(pose.frame)
                previous=pose.frame
            }
            const contact=trace.get(hits[0].at/1000)
            assert(poses.size>=8,'not enough casting poses '+hero)
            assert(first.frame<contact.frame&&contact.frame<previous,'missing anticipation or recovery '+hero)
            if(hero===boss&&hits.length===3){
                // This clock stops on each exact contact. The browser
                // assertion allows a one-frame rounding difference.
                assert.deepEqual(hits.map(h=>trace.get(h.at/1000).frame),[10,15,20],'axe motion out of sync')
                assert.equal(previous,25,'missing axe recovery')
            }
            if(hero===boss){
                const parts=[27,29]
                if(n>=2)parts.push(28)
                if(n>=3)parts.push(30)
                assert.deepEqual(plates,new Set(unavailable===spirit.axe?[]:parts),'wrong shield / axe / mountain sequence')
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
        }
        if((p.rift||p.cast)&&hero>0){
            const halo=(p.rift||p.cast).halo
            assert.equal(spirit.refs.get(haloPath)||0,unavailable===haloPath?0:1,'halo lifetime')
            assert.equal(halo.ready,unavailable!==haloPath)
        }
        if(late)assert.equal(spirit.pending.length,1)
        if(mode==='normal'||mode==='disabled')assert.equal(spirit.requests.length,0)
        if(p.cast){
            const fx=new Set(['inkPortrait/castFx2','inkPortrait/castFx'+Math.floor(score[hero].motif/9)])
            if(hero===boss)fx.add(spirit.axe)
            const want=[...fx]
            if(hero>0)want.push(haloPath)
            assert.deepEqual(spirit.requests.slice().sort(),want.sort(),'load only required pages once '+hero)
            for(const path of fx){
                const frames=spirit.frames.filter(f=>f.path===path&&!f.disposed)
                assert.equal(spirit.refs.get(path)||0,path===unavailable?0:1,path)
                assert.equal(frames.length,path===unavailable?0:path===spirit.axe?4:9,path)
                if(path===spirit.axe&&frames.length){
                    assert.deepEqual(p.cast.paints.slice(27,31),frames)
                    assert.deepEqual(frames.map(f=>f.rect),[
                        [50,40,520,528],[618,160,626,330],[0,642,616,560],[624,679,620,534]
                    ],'wrong giant FX crops')
                }
            }
            assert(!p.cast.front.active&&!p.cast.flash.active,'stage survived recovery')
        }
        assert.deepEqual(battle,before)
        overlay.dispose()
        p.dispose()
        const halo=(p.rift||p.cast)?.halo
        if(halo)assert(halo.root.disposed&&!halo.ready&&!halo.ring?.spriteFrame,'aura survived its owner')
        if(p.rift){
            assert(p.rift.root.disposed&&p.rift.flare.disposed)
            assert(p.rift.soft.disposed&&p.rift.soft.getTexture().disposed)
            assert(!p.rift.blade.ready,'disposed sword rain remained ready')
            assert(p.rift.blade.root.getChildByName('hero10001').disposed,'miniature outlived its scene')
            assert(!p.rift.tip.spriteFrame&&p.rift.plates.every(s=>!s||!s.spriteFrame),'FX sprites kept the atlas')
        }
        if(p.cast){
            assert(p.cast.root.disposed&&p.cast.front.disposed,'the illustration outlived its scene')
            assert(p.cast.soft.disposed&&p.cast.soft.getTexture().disposed)
            assert(!p.cast.ready(hero)&&p.cast.marks.every(s=>!s.spriteFrame))
            for(const mini of p.cast.miniatures.values())assert(mini.node.disposed)
        }
        const beforeLate=spirit.frames.length
        for(const complete of spirit.pending)complete()
        assert.equal(spirit.frames.length,beforeLate,'a late texture cannot revive the disposed spirit')
        for(const path of spirit.requests)assert.equal(spirit.refs.get(path)||0,0,path)
        assert(spirit.frames.every(f=>f.disposed),'a sprite frame outlived its scene')
    }
    for(const mode of ['full','short','disabled','silence','hidden','skip','echo','cancelledEcho','partialEcho'])await run(mode)
    for(const path of spirit.paths){
        await run('missing',4,shen,path)
        await run('late',4,shen,path)
    }
    await run('normal',1)
    for(const count of [1,2,3])await run('lethal',count)
    // Drive the real hit counts of all 18 other heroes and the single boss.
    for(const {id} of castRows){
        const row=(id<0?data.tables.enemies:data.tables.units).find(r=>r.id===Math.abs(id))
        await run('full',row.beats,id)
    }
    for(const mode of ['short','disabled','silence','hidden','echo','skip'])await run(mode,4,10002)
    await run('legacy',3,boss)
    for(const count of [1,2])await run('lethal',count,boss)
    await run('normal',1,boss)
    for(const mode of ['short','disabled','silence','skip'])await run(mode,3,boss)
    for(const mode of ['missing','late']){
        await run(mode,3,boss,spirit.axe)
        await run(mode,3,boss,'inkPortrait/'+boss)
    }
    await run('normal',1,10002)
    await run('lethal',2,10002)
    for(const mode of ['missing','late'])for(const id of [shen,10002]){
        await run(mode,4,id,haloPath)
        await run(mode,4,id,'inkPortrait/'+id)
    }
    for(const path of spirit.effects){
        const hero=path.endsWith('1')?10004:10002
        for(const mode of ['missing','late'])await run(mode,4,hero,path)
    }

    // Change actors in one replay, sharing a sheet, crossing the aisle and
    // returning after Shen's separate stage. No stale miniature may survive.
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
    const scene=stageFor(battle),p=new Playback(scene,checkBattle(battle))
    let seen=0,done=false
    for(let i=0;i<400&&!done;i++){
        scene.time=p.advance(.04)
        done=p.tick()
        if(seen===p.hits)continue
        const id=battle.events[seen++].hero
        assert.equal(p.rift.root.active,id===shen)
        assert.equal(p.cast.root.active,id!==shen)
        verifyHalo(id===shen?p.rift:p.cast,id)
        if(id===shen)continue
        verifyCast(p.cast,id,scene.canvas,p.fighters[battle.events[seen-1].target])
        for(const [other,mini] of p.cast.miniatures)assert.equal(mini.node.active,id===other,'stale miniature')
    }
    assert(done&&seen===battle.events.length)
    const shared=spirit.requests.filter(path=>path!==haloPath)
    assert.equal(new Set(shared).size,shared.length,'reloaded a shared FX atlas')
    // Shen and the rest of the party own separate views of the cached halo texture.
    assert.equal(spirit.requests.length-shared.length,2)
    assert.equal(spirit.refs.get(haloPath),2)
    assert.equal(spirit.frames.filter(f=>f.path===haloPath).length,7,'repeated turn duplicated halo crops')
    p.dispose()
    assert(spirit.frames.every(f=>f.disposed),'multi-turn scene retained an illustration')
}
replayResources().then(()=>console.log('Jade turns passed: serial contacts, migration, 20 seven-frame openings, 19 planted casting gestures and halos, '+frameCount+' sprite frames, retry and release'))
    .catch(error=>{console.error(error);process.exitCode=1})
