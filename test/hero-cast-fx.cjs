// Exercise the production cast renderer with an in-memory Creator surface.
// No account, resource writes or elapsed-time callbacks are required.
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript')
const units=require('../assets/resources/json/modu_units.json')
const modules={},finite=(...v)=>assert(v.every(Number.isFinite),'non-finite drawing')
const board=[]
function box(parent,name){
    const n={name,active:true,setPosition(x,y){finite(x,y);this.x=x;this.y=y},
        setContentSize(w,h){finite(w,h);assert(w>0&&h>0);this.w=w;this.h=h},
        setAnchorPoint:finite,setScale(x,y){finite(x,y);this.face=x},
        addComponent(type){
            if(type===cc.Sprite)return this.sprite={node:this}
            const verts=this.ink=[]
            return {node:this,clear(){verts.length=0},close(){},
                moveTo(x,y){finite(x,y);verts.push([x,y])},
                lineTo(x,y){finite(x,y);verts.push([x,y])},
                circle(x,y,r){finite(x,y,r);verts.push([x,y,r])},
                fill(){const {r,g,b,a}=this.fillColor;finite(r,g,b,a);verts.push([r,g,b,a])}}
        },destroy(){this.dead=true}}
    board.push(n)
    return n
}
const cc={Sprite:{SizeMode:{CUSTOM:0},Type:{SIMPLE:0}},Graphics:{},color:()=>({}),rect:(...v)=>v,
    SpriteFrame:class{constructor(texture,rect){this.rect=rect}destroy(){this.dead=true}},
    isValid:o=>!o.dead}
const atlas={},painted={}
let loaded=true
modules['./BrushUi']={box}
modules['./HuntPaper']={originalSheet:()=>painted,fieldSheet:()=>painted,guardSheet:()=>painted}
modules['../../model/PixelClips']={sheet:()=>loaded?atlas:null,pixelFrame:(t,key,p)=>{
    assert.equal(t,atlas)
    finite(p)
    return {key,p}
}}
function load(name){
    const code=fs.readFileSync('assets/scripts/app/module/pve/'+name+'.ts','utf8')
    const js=ts.transpileModule(code,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2019}}).outputText
    const exports=modules[name.startsWith('.')?name:'./'+name]={}
    new Function('exports','require','cc',js)(exports,key=>modules[key]||assert.fail(key),cc)
    return exports
}
for(const name of ['../../model/SmithFrames','SkillFxProfiles','SkillFx','HuntCastScore','HuntInk','HuntSheets',
    'PaperMesh','CastJoints','HuntCastFx','HuntField','HuntPigment'])load(name)
const {InkScene}=modules['./HuntInk'],{fields,strips}=modules['./HuntSheets']
const {skillFx}=modules['./SkillFx'],{releasePoint}=modules['./HuntCastFx']
const pigment=new modules['./HuntPigment'].default({},40,true),field=pigment.field
const scene=new InkScene(),n=name=>board.find(v=>v.name===name)
const ground=n('castGround'),edge=n('castEdge'),wake=n('castWake')
const active=()=>board.filter(b=>b.active&&b.name!=='paintedAction')
const marks=()=>active().filter(b=>b.name==='towerAccent')
const snapshot=dir=>active().map(b=>b.ink?[b.name,b.ink.map(a=>a.length===4?a:[dir*a[0]||0,...a.slice(1)])]:
    [b.name,b.sprite.spriteFrame.key||b.sprite.spriteFrame.rect,b.face*dir,b.zIndex,b.x*dir||0,b.y,b.w,b.h,b.angle*dir||0,b.opacity])
function report(id,count,flags={}){
    const total=units.find(u=>u.id===id).beats
    const times=Array.from({length:count||total},(_,j)=>510+Math.floor(j*347/Math.max(1,total-1))+(j%2)*4)
    const hits=times.flatMap(at=>[{at,kind:'ultimate',damage:0,absorbed:10},{at,kind:'jade',damage:1}])
    hits.push({at:times.at(-1)+71,kind:'combo'})
    return {id,total,times,action:{at:0,end:1160,hits,...flags}}
}
function draw(e,ms,dir=1){
    const {id,total,action}=e
    scene.time(id,'',action,ms,140)
    pigment.draw(scene,total,dir,1,{x:-dir*330,y:38},{x:dir*215,y:-106},128,166)
    return snapshot(dir)
}
assert(!pigment.available(10001),'Shen retains her dedicated sword rain')
assert(ground.zIndex<field.back.node.zIndex&&wake.zIndex<pigment.receiver.zIndex&&edge.zIndex>pigment.node.zIndex)
let heroes=0,contacts=0
for(const {id,beats} of units){
    if(!strips[id])continue
    heroes++
    const e=report(id),original=JSON.stringify(e)
    const first=e.times[0]
    for(const at of [first-83,...e.times]){
        const a=draw(e,at)
        assert.deepEqual(draw(e,at),a,'drift on hold '+id)
        assert.deepEqual(draw(e,at,-1),a,'mirror '+id)
        draw(e,at+121)
        assert.deepEqual(draw(e,at),a,'wrong after seek '+id)
        assert.equal(scene.hits.length,beats,'proc changed number of contacts')
        if(at<first)continue
        contacts++
        assert(pigment.contact&&ground.active,'missing contact '+id)
        assert(field.front.node.active||field.back.node.active)
        assert.equal(field.x,215);assert.equal(field.y,-106)
        assert.notDeepEqual(draw(report(id,beats,{block:true}),at),a,'block '+id)
        for(const flag of ['immune','dodge']){
            assert.deepEqual(draw(report(id,beats,{[flag]:true}),at),[],'avoided hit '+id)
            assert(!pigment.contact)
        }
    }
    assert.equal(JSON.stringify(e),original)
    for(let count=1;count<beats;count++){
        const cut=report(id,count),last=cut.times.at(-1)
        draw(cut,last)
        const key=field.frame,pose=pigment.frame
        assert(key<fields[id].lead.length+fields[id].beats.length-1)
        assert(pose<9)
        for(const at of [last+17,last+65,last+145]){
            draw(cut,at)
            assert.equal(field.frame,key,'unreported last strike '+id)
            assert.equal(pigment.frame,pose,'unreported body pose '+id)
        }
        assert.deepEqual(active(),[])
    }
    pigment.hide()
    assert.deepEqual(active(),[])
}
assert.equal(heroes,18)
// The first needle leaves the outstretched wrist of cel 3, even if we
// jump directly to mid-flight. Later needles use other cels and heights.
const qin=report(10003),{times}=qin
const travel=fields[qin.id].flight[0],k=128/strips[qin.id].height
draw(qin,times[0])
const hand=releasePoint(scene,10,-travel,{x:0,y:0},1,k)
// The new third drawing extends the wrist diagonally downward before
// the rising throw. These pins are measured in the 384 x 256 atlas cell.
assert.deepEqual(hand,{x:(293-193)*k,y:(248-194)*k})
assert(new Set(times.map(at=>releasePoint(scene,10,at-times[0]-travel,{x:0,y:0},1,k).y)).size>=4)
const strike=()=>marks().filter(b=>b.sprite.spriteFrame.key==='strike_blue'&&b.sprite.spriteFrame.p===0)
const jet=()=>marks().filter(b=>b.sprite.spriteFrame.key==='needleJet')
for(const [i,at] of times.entries()){
    draw(qin,at-1)
    assert.equal(jet().length,times.filter(hit=>hit>=at&&hit<at-1+travel).length)
    draw(qin,at)
    assert.equal(strike().length,1,'one impact per reported needle')
    assert.equal(jet().length,times.filter(hit=>hit>at&&hit<at+travel).length)
    assert.equal(strike()[0].w>70,i===times.length-1,'heavy accent only on the tenth')
    if(i<9){
        draw(report(10003,i+1),at)
        assert.equal(jet().length,0,'no orphan flight past KO')
        assert.equal(strike().length,1)
        assert(strike()[0].w<70)
    }
}
const start=times[0]-travel
draw(qin,start+13)
const [emerging]=jet(),angle=emerging.angle*Math.PI/180
assert(emerging.h/emerging.w<.2,'needle is too wide')
const tailX=emerging.x-Math.cos(angle)*emerging.w*.5,tailY=emerging.y-Math.sin(angle)*emerging.w*.5
assert(Math.hypot(tailX+330-hand.x,tailY-38-hand.y)<1,'needle crossed the wrist')
draw(qin,start+travel*.5)
const head=jet().find(b=>Math.abs(b.sprite.spriteFrame.p-.76*.5**skillFx(qin.id).flightPower)<1e-6)
assert(head&&head.y>0,'accelerating high arc')
assert(jet().some(b=>b.zIndex<40)&&jet().some(b=>b.zIndex>40),'near and far paths')
loaded=false
draw(qin,times[0]-36)
assert(edge.active&&wake.active&&!marks().length,'lost metal cores without optional atlas')
draw(qin,times.at(-1)+skillFx(qin.id).impactMs)
assert(!edge.active&&!ground.active&&!wake.active)
pigment.hide();pigment.dispose()
assert(board.every(b=>b.dead),'retained graphics or sprites')
console.log('Hero cast effects passed', {heroes,contacts,needles:times.length})
