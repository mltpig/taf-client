// Offline report fixture. Compare each canvas plane before any Cocos upload,
// including mirrored primary knockouts and skipped secondary contacts.
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript')
const {createCanvas,Path2D}=require('../scripts/medium-roster/deps.cjs')('@napi-rs/canvas')
class Graphics{
    clear(){this.paths=0}
    moveTo(){}
    quadraticCurveTo(...args){assert(args.every(Number.isFinite))}
    fill(){this.paths++}
}
const cc={Graphics,color:(...v)=>v,isValid:o=>!!o&&!o.destroyed}
const modules={'./BrushUi':{box:()=>({
    addComponent:Type=>new Type(),setPosition(){},setContentSize(){},destroy(){this.destroyed=true}
})}}
function load(name){
    const src=fs.readFileSync(__dirname+'/../assets/scripts/app/module/pve/'+name+'.ts','utf8')
    const {outputText}=ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES2019,module:ts.ModuleKind.CommonJS}})
    const out=modules['./'+name]={}
    new Function('exports','require','document','Path2D','cc',outputText)(out,k=>modules[k],{createElement:()=>createCanvas(1,1)},Path2D,cc)
    return out
}
load('SkillFxProfiles')
const {skillFx,skillFocus}=load('SkillFx')
const profiles=modules['./SkillFxProfiles'].profiles
const roster=require('../scripts/load-modu.cjs').tables.units
assert.deepEqual(Object.keys(profiles).map(Number),[0,...roster.map(u=>u.id)].sort((a,b)=>a-b))
for(const {id} of roster){
    const fx=skillFx(id)
    assert.equal(skillFx(-id),fx)
    assert(fx.auxAlpha>=.25&&fx.auxAlpha<=.35)
}
const clock={at:100,end:1150,kind:'ultimate',hits:[{at:500}]}
assert.deepEqual([50,100,200,300,500,650,750,1150].map(ms=>skillFocus(clock,ms)),[0,0,.15625,.5,1,.5,0,0])
assert.equal(skillFocus({...clock,kind:'normal'},500),0)
assert.equal(skillFocus({...clock,hits:[{at:500},{at:800}]},750),1)
load('CinemaCast')
const {releaseAt,spiritFrame,trajectory}=load('SpiritFx')
const {spellView}=load('SpellScene')
for(const key of ['InkFirefall','InkLeaves','InkLotus'])load(key)
const {drawSpirit}=load('SpiritBrush')
const settings={isForbidEffect:false}
modules['../../manager/PlayerManager']={default:settings}
modules['./CinemaField']={default:class{
    available=true
    begin(){}
    reset(){}
    dispose(){}
    paint(now,on){this.enabled=on;return this.available}
}}
const {mediumPose,default:MediumStage}=load('MediumStage')
const w=860,h=360,cv=createCanvas(w,h),c=cv.getContext('2d')
const main=10002,aux=10001
function action(hero,kind,events){
    const hits=events.flatMap(e=>e.hits.map(hit=>({...hit,target:e.target}))).sort((a,b)=>a.at-b.at)
    return {hero,kind,at:0,target:events[0].target,end:kind==='ultimate'?1050:620,hits,frame:{events}}
}
function draw(e,ms,front,dir=1,tip={x:182,y:151}){
    const seat=(x,y)=>({x:dir===-1?x:w-x,y,height:140})
    const party={
        [dir*e.hero]:{...seat(100,223),tip:seat(tip.x,tip.y)},
        [dir*main]:seat(478,192),[dir*aux]:seat(732,278)
    }
    const frame=spiritFrame(e,ms)
    if(frame?.volleys){
        const scene=spellView(c,front,frame,party,dir)
        if(scene){
            assert.equal(scene.sign,-dir)
            assert.equal(scene.source,party[dir*e.hero])
            for(const p of scene.targets){
                const id=p.id*dir
                const expected=frame.contacts.find(h=>h.target===id)
                assert.equal(p.hit,expected)
                assert.equal(p.active,!!expected||p.beats.some(at=>at>ms))
                if(id===main&&ms>=606)assert(!p.active,"shot at a fallen target")
            }
        }
    }
    c.clearRect(0,0,w,h)
    drawSpirit(c,frame,front,party,e.hero*dir,main*dir,dir)
    assert.equal(c.globalAlpha,1)
    return frame
}
function ink(x,y,dx,dy){
    const px=c.getImageData(x,y,dx,dy).data
    let sum=0
    for(let i=3;i<px.length;i+=4)sum+=px[i]
    return sum
}
function checkPalette(){
    const px=c.getImageData(0,0,w,h).data
    for(let i=0;i<px.length;i+=4)if(px[i+3]>100){
        const r=px[i],g=px[i+1],b=px[i+2]
        assert(Math.max(r,g,b)-Math.min(r,g,b)<20,"saturated pigment")
    }
}
const hit=(at,hp=940)=>({at,hp,damage:23})
for(const id of [10035,10037,10039]){
    const e=action(-id,'ultimate',[
        {target:main,hits:[hit(510,0)]},
        {target:aux,hits:[hit(510),hit(606),hit(703),hit(800)]},
        {target:10007,dodge:true,hits:[hit(510)]},
        {target:10008,immune:true,hits:[hit(510)]}
    ])
    const source=JSON.stringify(e)
    assert.deepEqual(spiritFrame(e,509).contacts,[])
    assert.deepEqual(spiritFrame(e,509).volleys,[
        {target:main,beats:[510]},{target:aux,beats:[510,606,703,800]}
    ])
    const mixed=action(-id,'ultimate',[
        {target:aux,hits:[{at:510,hp:100,damage:0,absorbed:45},hit(510),hit(650)]},
        {target:main,immune:true,hits:[hit(510)]}
    ])
    assert.deepEqual(spiritFrame(mixed,275).volleys,[{target:aux,beats:[510,650]}])
    assert.equal(spiritFrame(mixed,510).contacts.length,1)
    for(const dir of [1,-1])for(const front of [false,true]){
        const mirror=(x,y,dx,dy)=>ink(dir<0?x:w-x-dx,y,dx,dy)
        if(!front){
            draw(e,420,front,dir)
            assert(mirror(235,0,580,198)>8e4,"missing overhead attack")
            const held=cv.toBuffer('image/png')
            draw(e,612,front,dir)
            draw(e,420,front,dir)
            assert(cv.toBuffer('image/png').equals(held),"windup drift after seek")
        }
        const first=draw(e,575,front,dir)
        if(!front){
            const px=c.getImageData(0,0,w,h).data
            let colour=0
            for(let i=0;i<px.length;i+=4){
                if(px[i+3]<75)continue
                const r=px[i],g=px[i+1],b=px[i+2]
                if(id===10037?g>r+28&&g>b:r>g+25&&r>b+22)colour++
            }
            assert(colour>120,"missing spell pigment "+id)
        }
        assert.deepEqual(first.contacts.map(h=>h.target),[main,aux])
        const [subject,other]=first.contacts
        assert.equal(other.alpha,skillFx(id).auxAlpha)
        assert(subject.alpha>other.alpha)
        if(front)assert.equal(mirror(451,67,54,60),0,'foreground over main face')
        else assert(mirror(235,0,580,198)>8e4,'missing descending attack')
        assert(mirror(405,148,156,83)>0)
        assert(mirror(678,246,112,55)>0)
        if(front)assert.equal(mirror(705,153,54,60),0,'secondary covers the face')
        for(const at of [606,703,800]){
            const frame=draw(e,at+23,front,dir)
            assert.deepEqual(frame.contacts.map(h=>h.at),[at])
            if(front)assert.equal(mirror(391,68,174,158),0,'an empty seat retained the primary')
            assert(mirror(676,241,114,71)>0,'skipped secondary')
        }
        const end=800+skillFx(id).impactMs
        assert.deepEqual(draw(e,end,front,dir).contacts,[])
        assert.equal(ink(0,0,w,h),0)
    }
    assert.equal(JSON.stringify(e),source)
    assert.equal(spiritFrame(e,1050),null)

    const miss=action(-id,'ultimate',[{target:main,dodge:true,hits:[hit(510)]}])
    draw(miss,420,false)
    assert(ink(0,0,w,h)>2000,'missing windup on a dodge')
    for(const front of [false,true]){
        assert.deepEqual(draw(miss,510,front).contacts,[])
        assert.equal(ink(0,0,w,h),0,'false contact on a dodge')
    }
    const seat=(id,x)=>({unit:{id},foot:{x,y:0},face:Math.sign(id),height:140})
    const stage=new MediumStage({},[seat(-id,330),seat(main,-110),seat(aux,-390)],1,51)
    const stamps=[]
    stage.stamp=(...args)=>stamps.push(args)
    stage.begin(e)
    function render(ms){
        stamps.length=0
        stage.paint(ms)
        return stamps.map(s=>s[1])
    }
    assert.deepEqual(render(575),[],'all subjects are drawn on the two ink planes')
    assert.deepEqual(render(827),[])
    settings.isForbidEffect=true
    assert.deepEqual(render(575),[])
    assert.equal(stage.cinema.enabled,false)
    settings.isForbidEffect=false
    stage.cinema.available=false
    assert.deepEqual(render(575),['hit','hit'])
    assert(stamps.every(s=>s[8]),'fallback subject covers target')
    assert(stamps[0][5]>2*stamps[1][5],'secondary promoted to principal')
    assert.deepEqual(render(827),['hit'])
    stage.reset()
    assert.deepEqual(render(575),[])
}
const shapes=new Set()
for(const id of [10034,10035,10036,10037,10038,10039]){
    const film=require('../assets/resources/inkFilms/'+id+'.json')
    const e=action(-id,'normal',[{target:main,hits:[{at:280,hp:520,damage:0,absorbed:17}]}])
    const release=releaseAt(e)
    for(const bright of [false,true])for(const dir of [1,-1]){
        let tip
        mediumPose({sampleMedium(clip,t,on){
            assert.equal(clip,'strike1')
            assert.equal(t,0)
            assert.equal(on,bright)
            const name=id===10034?(bright?'brightPalm1':'tidePalm1'):(bright?'brightStrike1':'strike1')
            const row=film.frames[film.clips[name][0]]
            tip={x:100+(row[9]-row[5])*140/film.height,y:223-(row[6]-row[10])*140/film.height}
        }},{bright},e,release,false,0,0,0)
        draw(e,release,true,dir,tip)
        assert(ink(Math.round(dir===-1?tip.x:w-tip.x)-7,Math.round(tip.y)-7,14,14)>0)
        const t=.63,ms=release+(280-release)*t
        const f=draw(e,ms,true,dir,tip)
        assert.deepEqual(f.contacts,[])
        const dx=478-tip.x,dy=192-tip.y-140*.52
        const p=trajectory(f,dx,dy,t)
        assert(p.x>0&&p.x<dx*t)
        const start=trajectory(f,dx,dy,0)
        assert.equal(Math.hypot(start.x,start.y),0)
        assert(Math.abs(trajectory(f,dx,dy,1).y-dy)<.01)
        if(!bright&&dir===1){
            checkPalette()
            shapes.add(ink(0,0,w,h))
        }
        const delta=dir<0?tip.x+p.x:w-tip.x-p.x
        assert(ink(Math.round(delta-25),Math.round(tip.y+p.y-20),50,40)>0)
        const hold=Buffer.from(c.getImageData(0,0,w,h).data)
        draw(e,ms,true,dir,tip)
        assert(hold.equals(Buffer.from(c.getImageData(0,0,w,h).data)),'clock drift')
        assert.equal(draw(e,280,true,dir,tip).contacts.length,1)
        assert.equal(draw(e,280+skillFx(id).impactMs,true,dir,tip).contacts.length,0)
    }
    const strike=action(-id,'ultimate',[{target:main,hits:[hit(510)]},{target:aux,hits:[hit(510)]}])
    const seat=(n,x)=>({unit:{id:n},foot:{x,y:0},face:Math.sign(n),height:140,
        paper:{grip:()=>({x:142,y:63})}})
    const stage=new MediumStage({},[seat(-id,330),seat(main,-110),seat(aux,-390)],1,51)
    stage.cinema.available=false
    stage.begin(e)
    stage.paint(223)
    assert.equal(stage.pool.length,1)
    assert(stage.pool[0].ink.paths>0)
    stage.begin(strike)
    stage.paint(525)
    assert.equal(stage.pool.length,2)
    assert(stage.pool.every(({ink,node})=>ink.paths>0&&node.zIndex<10))
    stage.reset()
    assert(stage.pool.every(({node})=>!node.active))
    stage.dispose()
    assert(stage.pool.every(({node})=>node.destroyed))
}
assert.equal(shapes.size,6)
console.log('Spirit FX passed: three layered casts, interrupted primary, per-seat clocks, mirror, six film tips, holds and shields')
