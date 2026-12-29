// Exercise Creator's sprite mesh channels using the shipped dimensions and
// report clock. Only count vertex motion where the drawing contains ink.
const fs=require('node:fs'),assert=require('node:assert/strict'),ts=require('typescript'),{PNG}=require('pngjs')
const cc={game:{renderType:1,RENDER_TYPE_WEBGL:1},Sprite:{Type:{SIMPLE:0,MESH:4}},isValid:()=>true}
const deps={'./ModuTables':require('../scripts/load-modu.cjs')}
function load(name){
    const src=fs.readFileSync('assets/scripts/app/module/pve/'+name+'.ts','utf8')
    const out=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText
    const api=deps['./'+name]={}
    new Function('exports','require','cc',out)(api,key=>deps[key]||assert.fail(key),cc)
    return api
}
const {InkScene}=load('HuntInk'),{stageClock}=load('HuntMotion'),{PaperMesh}=load('PaperMesh')
const {CastJoints}=load('CastJoints'),{strips,exposure,crop,cell}=load('HuntSheets')
const {cels,beats}=load('ShanhaiCels'),{moves,sample}=load('ShanhaiMoves')
const png=name=>PNG.sync.read(fs.readFileSync('assets/resources/inkOriginals/'+name+'.png'))
const inserts=png('shanhaiBeats')
function frame(page,[x,y,width,height]){
    return {getRect:()=>({x,y,width,height}),getTexture:()=>page,getOriginalSize:()=>page,
        getOffset:()=>({x:0,y:0}),isRotated:()=>false,textureLoaded:()=>true}
}
const sprite={type:0,dirty:0,setVertsDirty(){this.dirty++}}
const mesh=new PaperMesh(4)
const identity=(x,y,out)=>{out.x=x;out.y=y}
sprite.spriteFrame=frame(inserts,[24,100,300,240])
assert(mesh.apply(sprite,identity))
assert.equal(sprite.dirty,1)
let grid=sprite.spriteFrame.vertices
assert.equal(grid.x[0],(inserts.width-300)/2)
assert.equal(grid.y[24],(inserts.height+240)/2)
assert.deepEqual([grid.u[0],grid.v[0],grid.u[24],grid.v[24]],[24,100,324,340])
cc.game.renderType=0
assert(!mesh.apply(sprite,identity))
assert.equal(sprite.type,0)
assert(!sprite.spriteFrame.vertices)
cc.game.renderType=1

const bodies=Object.keys(strips).map(Number).concat(Object.keys(cels).map(Number))
assert.equal(bodies.length,68)
let least=Infinity,worst=Infinity
function checkGeometry({x,y,triangles},w,h,id,index,now){
    const res=Math.sqrt(x.length)-1
    for(let i=0;i<triangles.length;i+=3){
        const a=triangles[i],b=triangles[i+1],c=triangles[i+2]
        const area=((x[c]-x[a])*(y[b]-y[a])-(y[c]-y[a])*(x[b]-x[a]))*res*res/(w*h)
        assert(area>0,'folded mesh '+id+' '+index+' at '+now+' '+area)
        worst=Math.min(worst,area)
    }
}
for(const id of bodies){
    const strip=strips[id],move=moves[id]
    const page=png(strip?id:'shanhaiCast/'+id)
    const total=move?move.force.length:strip.beats.at(-1)
    const hits=Array.from({length:total},(_,i)=>({at:510+Math.floor(290*i/Math.max(total-1,1)),kind:'ultimate'}))
    const e={at:0,hero:id,kind:'ultimate',end:1050,hits}
    const clock=stageClock([e],1050,-1,1580,id=>moves[id]?.stops)
    const scene=new InkScene(),rig=new CastJoints(),poses=new Set(),frames=[]
    let previous,previousTime
    for(let k=0;clock(k*1000/60)<1050;k++){
        const now=clock(k*1000/60)
        scene.time(id,'',e,now,100)
        const index=strip?exposure(scene,total):sample(scene).pose
        const extra=move&&index>=8
        const rect=strip?crop(id,index):extra?beats[(index-8)*2]:cels[id][index]
        const sheet=extra?inserts:page
        const [u,v,w,h]=rect
        const [cx,cy]=strip?cell(id,index):[u,v]
        const [ex,ey]=strip?strip.feet[index]:[w/2,h]
        const fx=(cx+ex-u)/w,fy=(cy+ey-v)/h
        const mark=strip?.marks[index-5]
        const mx=mark?(cx+mark[0]-u)/w:undefined,my=mark?(cy+mark[1]-v)/h:undefined
        if(!frames[index])frames[index]=frame(sheet,rect)
        const prev=sprite.spriteFrame
        sprite.spriteFrame=frames[index]
        assert(rig.draw(sprite,scene,index,w/h,fx,fy,mx,my))
        assert.equal(sprite.type,4)
        if(prev!==sprite.spriteFrame)assert(!prev.vertices,'left vertices bound on previous frame')
        const {x,y,nu,nv}=sprite.spriteFrame.vertices
        const res=Math.sqrt(x.length)-1
        const ax=(sheet.width-w)/2,ay=(sheet.height-h)/2
        let sampleKey=index+':'
        for(let i=0;i<x.length;i++){
            const a=i%(res+1)/res,b=Math.floor(i/(res+1))/res
            if(Math.max(Math.abs(a-fx),Math.abs(b-fy))<=1/res||
                mark&&Math.max(Math.abs(a-mx),Math.abs(b-my))<=1/res){
                assert(Math.abs(x[i]-ax-a*w)<1e-6&&Math.abs(y[i]-ay-b*h)<1e-6,'pin drift '+id)
            }
            const pixel=Math.floor(nu[i]*sheet.width)+Math.floor(nv[i]*sheet.height)*sheet.width
            if(sheet.data[pixel*4+3]>130){
                sampleKey+=Math.round((x[i]-ax)*100/h)+','+Math.round((y[i]-ay)*100/h)+';'
            }
        }
        checkGeometry(sprite.spriteFrame.vertices,w,h,id,index,now)
        if(now===previousTime)assert.equal(sampleKey,previous,'moving through hit stop '+id)
        poses.add(sampleKey)
        previous=sampleKey
        previousTime=now
    }
    assert(poses.size>=24,'not enough visible body poses '+id+' '+poses.size)
    least=Math.min(least,poses.size)
    // A wide wing ends very close to the ground on Chapter 47's last cel.
    // Exercise every possible return, including older 410ms / 960ms reports.
    if(id===47)for(const [first,span,end] of [[410,370,960],[510,290,1050]]){
        for(let count=1;count<=total;count++){
            const hits=Array.from({length:count},(_,i)=>({at:first+Math.floor(span*i/(total-1)),kind:'ultimate'}))
            const action={...e,end,hits}
            for(let now=first;now<end;now+=3){
                scene.time(id,'',action,now,100)
                const pose=sample(scene).pose
                const rect=cels[id][pose]
                sprite.spriteFrame=frames[pose]||frame(page,rect)
                assert(rig.draw(sprite,scene,pose,rect[2]/rect[3]))
                checkGeometry(sprite.spriteFrame.vertices,rect[2],rect[3],id,pose,now)
            }
        }
    }
    rig.clear(sprite)
    assert.equal(sprite.type,0)
    assert(!sprite.spriteFrame.vertices)
}
console.log('Painted cast motion:',bodies.length,'performers, minimum',least,'poses at 60 Hz, min triangle ratio',worst.toFixed(3))
