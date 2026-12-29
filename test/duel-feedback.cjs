// Check the vector pass independently of the WebGL sprite renderer.
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript')
const modules={}
function read(name){
    const source=fs.readFileSync('assets/scripts/app/module/pve/'+name+'.ts','utf8')
    const {outputText}=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2019,module:ts.ModuleKind.CommonJS}})
    const out=modules['./'+name]={}
    new Function('exports','require','cc',outputText)(out,k=>modules[k],{color:()=>({})})
    return out
}
const {InkScene}=read('HuntInk')
read('HuntCastScore')
const {DuelWash,recoilWeight}=read('DuelFeedback')
const pen=new DuelWash(),path=[]
const point=(x,y)=>{
    assert(Number.isFinite(x)&&Number.isFinite(y))
    path.push([x,y])
}
const g={moveTo:point,lineTo:point,close(){},fill(){}}
assert.equal(recoilWeight(0),.62)
assert.equal(recoilWeight(.16),1)
assert(recoilWeight(.74)<0)
assert.equal(recoilWeight(1),0)
for(const [id,fx,n] of [[10023,'cross',1],[10017,'echo',6],[-5,'wildfire',4],[37,'shatter',6],[46,'river',4]]){
    const ink=new InkScene()
    const hits=Array.from({length:n},(_,i)=>({kind:'ultimate',fx,at:510+Math.floor(i*290/Math.max(1,n-1))}))
    const action={at:0,end:1050,hits}
    function draw(t,face=1,flags={}){
        path.length=0
        ink.time(id,fx,action,t,190)
        pen.draw(g,ink,{...action,...flags},face,{x:0,y:0},100,1,ink.index>=0?[12,16,3]:undefined)
        return path.slice()
    }
    const keys=new Set()
    for(let i=0;i<63;i++){
        const points=draw(i*1000/60)
        if(points.length)keys.add(JSON.stringify(points))
    }
    assert(keys.size>=16,'insufficient distinct samples '+id)
    for(const h of hits){
        const first=draw(h.at)
        assert(first.length)
        assert.deepEqual(draw(h.at),first,'drift on hit stop')
        assert.deepEqual(draw(h.at,-1),first.map(([x,y])=>[-x,y]),'wrong mirror')
        assert.notDeepEqual(draw(h.at,1,{block:true}),first)
        for(const flag of ['immune','dodge'])assert.deepEqual(draw(h.at,1,{[flag]:true}),[])
    }
    assert.deepEqual(draw(hits.at(-1).at+175),[])
    assert.deepEqual(draw(0),[])
}
console.log('Duel ink and recoil: 16+ samples, held, mirrored, blocked and avoided strokes passed')
