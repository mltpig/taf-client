// Run with no arguments for the fixed reference set. Additional paths can be
// in-progress 12-art PNGs (two rows for -extra, four rows otherwise).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {PNG}=require('pngjs')
const split=require('../scripts/cast12/cells.cjs')

function page(width,height){
    const png=new PNG({width,height})
    function rect(id,left,top,right,bottom,a=255){
        for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
            const i=4*(y*width+x)
            png.data.set([id+1,118,139,a],i)
        }
    }
    return {rect,bytes:()=>PNG.sync.write(png)}
}
function at({x,y,width,height,pixels},u,v){
    if(u<x||u>=x+width||v<y||v>=y+height)return 0
    return pixels[4*((v-y)*width+u-x)+3]
}
// Two adjacent poses interleave in BOTH axes. No straight cut can save the
// blade, the opposite sleeve and the upwards staff. Colours encode ownership.
{
    const {rect,bytes}=page(413,165)
    ;[40,165,252,370,45,94,226,347].forEach((x,k)=>{
        const y=k<4?15:105
        rect(k,x-20,y,x+20,y+45)
    })
    rect(0,60,24,127,26)
    rect(0,127,24,129,26,30)
    rect(0,129,24,135,26)
    rect(1,86,50,145,52)
    rect(0,54,60,56,94)
    rect(4,30,69,33,105)
    rect(0,18,32,19,33)
    rect(0,72,10,73,11)
    rect(0,100,44,101,45)
    const file=bytes()
    let info
    const cells=split(file,2,{report:v=>{info=v}})
    assert.equal(cells.length,8)
    assert.equal(info.discarded,2)
    assert(info.issues.some(v=>v.axis==='y'&&v.bleed>0))
    assert(info.issues.some(v=>v.axis==='x'&&v.bleed>0))
    assert.notDeepEqual(info.colCuts[0],info.colCuts[1])
    assert.equal(at(cells[0],128,25),30)
    assert.equal(at(cells[0],134,25),255)
    assert.equal(at(cells[0],18,32),255)
    assert.equal(at(cells[0],54,93),255)
    assert.equal(at(cells[1],86,50),255)
    assert.equal(at(cells[4],30,69),255)
    assert.equal(at(cells[0],72,10),0)
    assert.equal(at(cells[0],100,44),0)
    for(const [k,{pixels}] of cells.entries())for(let i=0;i<pixels.length;i+=4){
        if(pixels[i+3])assert.equal(pixels[i],k+1,'foreign ink in cell '+k)
    }
    const edited=split(file,2,{seed:{0:[30,22]},keep:{0:[[72,10]]}})
    assert.equal(at(edited[0],72,10),255)
    assert.equal(at(edited[0],100,44),0)
    assert.throws(()=>split(file,2,{seed:{0:[2,0]}}),/visible seed/)
    assert.throws(()=>split(file,2,{seed:{0:[30,22],1:[40,28]}}),/ambiguous cell/)
    assert.throws(()=>split(file,2,{crop:{8:[0,0,100,100]}}),/invalid cell/)
    assert.throws(()=>split(file,2,{crop:{0:[5,5,5,6]}}),/invalid crop/)
    assert.throws(()=>split(file,2,{crop:{0:[5,5,32,27],1:[15,15,40,40]}}),/overlapping/)
}
// Unequal spacing can move two centres into a single nominal column.
{
    const {rect,bytes}=page(400,100)
    const xs=[24,68,208,350]
    xs.forEach((x,k)=>rect(k,x-16,10,x+16,90))
    const cells=split(bytes(),1)
    assert.deepEqual(cells.map(c=>c.x),xs.map(x=>x-16))
}
// Soft contact separates at the next alpha level. Solid contact requires
// the artist to approve the exact hard boundary. A crop cannot leak.
{
    const {rect,bytes}=page(400,100)
    for(let k=0;k<4;k++)rect(k,k*100+20,20,k*100+80,80)
    rect(0,80,40,120,42,75)
    let info
    assert.equal(split(bytes(),1,{report:v=>{info=v}}).length,4)
    assert.equal(info.threshold,96)
    rect(0,80,40,120,42)
    rect(0,5,5,15,15)
    const file=bytes()
    assert.throws(()=>split(file,1),e=>/missing body/.test(e.message)&&e.diagnostics.bodies.length===4)
    const crop={0:[18,0,100,100],1:[100,0,200,100]}
    const cells=split(file,1,{crop})
    assert.equal(cells[0].x,20)
    assert.equal(cells[0].width,80)
    assert.equal(cells[1].x,100)
    assert.equal(cells[1].width,80)
    assert.throws(()=>split(file,1,{crop,seed:{0:[5,5]}}),/conflicts with crop/)
    rect(0,0,0,400,100,135)
    assert.throws(()=>split(bytes(),1),/no transparent background/)
    rect(0,0,0,1,1,0)
    assert.throws(()=>split(bytes(),1),/hazy background/)
}
function verify(file){
    const rows=/-extra\.png$/.test(file)?2:4
    const {data,width:w,height:h}=PNG.sync.read(fs.readFileSync(file))
    let info
    const cells=split(file,rows,{report:v=>{info=v}})
    assert.equal(cells.length,rows*4,file)
    const used=new Uint8Array(w*h)
    let solid=0,lost=0
    for(const [k,{x,y,width,height,pixels}] of cells.entries()){
        assert(Buffer.isBuffer(pixels))
        assert(width>0&&height>0&&x>=0&&x+width<=w&&y>=0&&y+height<=h,file)
        assert.equal(pixels.length,4*width*height)
        const [cx,cy,size]=info.bodies[k]
        assert(size>0&&cx>=x&&cx<x+width&&cy>=y&&cy<y+height,file)
        if(k%4)assert(cx>info.bodies[k-1][0],file)
        if(k>=4)assert(cy>info.bodies[k-4][1],file)
        for(let v=0;v<height;v++)for(let u=0;u<width;u++){
            const i=(v*width+u)*4
            if(!pixels[i+3])continue
            const src=(y+v)*w+x+u
            if(used[src]++)assert.fail(file+' duplicated ink at '+[x+u,y+v])
            if(pixels.readUInt32BE(i)!==data.readUInt32BE(src*4))assert.fail(file+' altered ink at '+[x+u,y+v])
        }
    }
    for(let i=0;i<used.length;i++)if(data[4*i+3]>=96){
        solid++
        if(!used[i])lost++
    }
    assert(lost<solid*.001,file+' lost '+lost+' of '+solid+' solid pixels')
    if(info.issues.length)console.log(file,info.issues)
    return cells.length
}
const dir=path.resolve(__dirname,'../docs/modu/journey/10-art')
const files=fs.readdirSync(dir).filter(f=>f.endsWith('.png')).map(f=>path.join(dir,f))
assert(files.length>=25)
if(process.argv.length>2)files.push(...process.argv.slice(2))
else{
    const {marks,file}=require('../scripts/cast12/film.cjs')
    for(const [id,settings] of Object.entries(marks)){
        for(const key of ['rest','strike','storm','extra'])if(settings[key])files.push(file(id,key))
    }
}
const count=files.reduce((n,file)=>n+verify(file),0)
console.log('cast12 cells passed, '+files.length+' sheets, '+count+' poses')
