// Run entirely in memory. Real Canvas 2D rasterisation, with a minimal
// Creator facade for checking the vertex/index buffers submitted to WebGL.
const assert=require("node:assert/strict")
const fs=require("node:fs"),path=require("node:path"),ts=require("typescript")
const {createCanvas,loadImage,Path2D}=require("../scripts/medium-roster/deps.cjs")("@napi-rs/canvas")
const base=path.resolve(__dirname,"../assets/scripts/app/module/pve")
const pictures={}
class Sprite {
    static Type={MESH:3}
    static SizeMode={CUSTOM:2}
    setVertsDirty(){this.uploaded=true}
}
class Node {
    constructor(name){this.name=name}
    setAnchorPoint(){}
    setPosition(x,y){this.x=x;this.y=y}
    setContentSize(){}
    addComponent(Type){return Object.assign(new Type(),{node:this})}
    destroy(){this.destroyed=true}
}
class Texture2D {
    initWithElement(){this.loaded=true}
    update(){}
    destroy(){}
}
class SpriteFrame {
    destroy(){this.destroyed=true}
}
const cc={Node,Sprite,Texture2D,SpriteFrame,game:{renderType:1,RENDER_TYPE_WEBGL:1,RENDER_TYPE_CANVAS:0},
    isValid:o=>!o.destroyed,warn:(_,err)=>{throw err}}
const document={createElement:()=>createCanvas(1,1)}
const fixtures={
    "./HuntPaper":{mediumSheet:(id,key)=>pictures[key]},
    "./ModuTables":{tables:{channel:[{openMs:700}]}},
    "./CinemaFieldArt":{fieldData:{themes:{10034:{},10035:{},10036:{},10037:{},10038:{},10039:{}}},
        fieldArt:{background:fieldStamp,foreground:fieldStamp}}
}
function fieldStamp({c}){
    // Layer two opaque motifs; their final opacity must match the gain.
    c.fillStyle="#ffffff"
    for(let i=0;i<2;i++)c.fillRect(5,5,8,8)
}
function load(name){
    if(fixtures[name])return fixtures[name]
    const source=fs.readFileSync(path.join(base,name+".ts"),"utf8")
    const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2019}}).outputText
    const data=fixtures[name]={}
    new Function("exports","require","Path2D","document","cc",code)(data,load,Path2D,document,cc)
    return data
}
const {drawInkThunder}=load("./InkThunder")
const {cinemaCast}=load("./CinemaCast"),Field=load("./CinemaField").default
const {skillFx}=load("./SkillFx")
const {drawSpirit}=load("./SpiritBrush"),{spiritFrame,releaseAt}=load("./SpiritFx")
const seat=(id,x,y)=>({unit:{id},foot:{x:x-640,y:320-y},height:126,hp:1000,face:Math.sign(id)})
const maxAlpha=(plane,x,y,w=26,h=26)=>{
    const a=plane.ctx.getImageData(x-w/2,y-h/2,w,h).data
    let max=0
    for(let i=3;i<a.length;i+=4)max=Math.max(max,a[i])
    return max
}
const marks=(field,x,y,w,h)=>Math.max(maxAlpha(field.back,x,y,w,h),maxAlpha(field.front,x,y,w,h))
function fixture(id,dir,kind="ultimate"){
    const hero=id*dir,target=-10002*dir,aux=-10003*dir,miss=-10004*dir
    const x=n=>dir>0?n:1280-n
    const team=[seat(hero,x(180),296),seat(target,x(1090),300),seat(aux,x(860),481),seat(miss,x(1090),482)]
    const e={hero,target,kind,at:0,end:1000,hits:[
        {at:500,target,damage:100,hp:0},
        {at:500,target:aux,damage:0,absorbed:11,hp:750},
        {at:500,target:miss,damage:17,hp:850},
        {at:584,target:aux,damage:65,hp:685},
        {at:674,target:aux,damage:70,hp:615}
    ],frame:{active:[],previousValue:[0,0],value:[0,0],opened:[hero]}}
    e.frame.events=[{target:miss,dodge:true}]
    if(kind==="normal")e.hits.length=1
    const versions=[]
    const field=new Field(new Node("stage"),team,1,51,(v,front)=>{
        versions.push([v.ms,front])
        const a=v.party[hero]
        a.tip={x:x(227),y:207}
        a.frame=38
        const frame=spiritFrame(e,v.ms)
        if(kind==="normal")drawSpirit(v.c,frame,front,v.party,hero,target,1)
        if(kind==="ultimate"&&id===10038)drawInkThunder(v,front,frame,1)
        cinemaCast(v,front,frame)
    })
    field.begin(e)
    return {e,field,versions,x}
}
function checkMesh(river,dir){
    const [rear,front]=river.sheets
    const cells=new Set()
    assert(rear.sprite.node.zIndex<10&&front.sprite.node.zIndex>40)
    for(const {grid:g,sprite} of [rear,front]){
        assert.equal(g.x.length,130)
        assert(g.nu.every(x=>x>=0&&x<=1))
        assert(g.nv.every((x,i)=>x===i%2))
        assert(g.nu.every((u,i)=>i<2||u>g.nu[i-2]))
        for(let j=0;j<g.triangles.length;j+=3){
            const [a,b,c]=g.triangles.slice(j,j+3)
            const area=(g.x[b]-g.x[a])*(g.y[c]-g.y[a])-(g.x[c]-g.x[a])*(g.y[b]-g.y[a])
            assert(area*dir<0,"inverted ribbon triangle")
            assert(!cells.has([a,b,c].join(",")),"double-painted seam")
            cells.add([a,b,c].join(","))
        }
        if(g.triangles.length)assert(sprite.uploaded&&sprite.node.active)
    }
    assert.equal(cells.size,128)
    assert(rear.grid.y[1]-rear.grid.y[0]<rear.grid.y[129]-rear.grid.y[128])
}
function checkPalette(c,id=0){
    const data=c.getImageData(0,0,c.canvas.width,c.canvas.height).data
    let total=0,colour=0
    for(let i=0;i<data.length;i+=4)if(data[i+3]>100){
        const r=data[i],g=data[i+1],b=data[i+2]
        if(id===10034){
            if(b>r+35&&g>r+12)colour++
        }else if(id===10038){
            if(r>b+40&&g>b+20)colour++
        }else assert(Math.max(r,g,b)-Math.min(r,g,b)<20,"saturated pigment")
        total++
    }
    assert(total>200,"empty painting")
    if(id)assert(colour>140,"missing blue water or gold lightning "+id+" / "+colour)
}
async function run(){
    for(const key of ["dragon","current"]){
        const file=path.resolve(__dirname,"../assets/resources/inkOriginals/field/10034-"+key+".png")
        const image=await loadImage(file)
        const c=createCanvas(image.width,image.height).getContext("2d")
        c.drawImage(image,0,0)
        checkPalette(c,10034)
        const meta=JSON.parse(fs.readFileSync(file+".meta"))
        assert.deepEqual([meta.width,meta.height,meta.packable],[image.width,image.height,false])
        pictures[key]={...meta,loaded:true,getHtmlElementObj:()=>image}
    }
    for(const dir of [1,-1]){
        for(let id=10034;id<=10039;id++){
            const {field,versions,e,x}=fixture(id,dir,"normal")
            field.paint(216,true)
            assert.equal(versions.length,0)
            field.paint(225,true)
            assert.deepEqual(versions,[[225,false],[225,true]])
            for(const plane of [field.front,field.back]){
                // The lowest campaign position has a 221-unit drop from
                // centre. Reserve room for the trailing spray below it.
                assert(plane.sprite.node.y-plane.canvas.height<=-221-55,"clipped near-rank field")
            }
            field.paint(240,true)
            assert(marks(field,x(227),207)>0,"tip missing in anticipation "+id)
            field.paint(releaseAt(e),true)
            assert(marks(field,x(227),207)>0,"tip missing at release "+id)
            field.paint(442,true)
            assert.equal(marks(field,x(1090),300),0)
            field.paint(500,true)
            assert(marks(field,x(1090),234,96,84)>0,"normal contact missing "+id)
            field.dispose()
        }
        for(const id of [10034,10038]){
            const {field,versions,e,x}=fixture(id,dir)
            const before=JSON.stringify(e)
            field.paint(0,true)
            assert.equal(maxAlpha(field.front,9,9,4,4),255)
            field.paint(375,true)
            const count=versions.length
            field.paint(375,true)
            assert.equal(versions.length,count,"duplicate drawing at same time")
            if(id===10034){
                assert(marks(field,x(707),175,142,183)>0,"dragon missing")
                const river=field.river,uv=river.sheets[0].grid.nu.slice()
                assert.equal(river.head,pictures.dragon.getHtmlElementObj())
                assert.equal(river.texture,pictures.current.getHtmlElementObj())
                const snapshot=field.front.canvas.toBuffer("image/png")
                let split=false
                for(let ms=225;ms<=500;ms+=5){
                    field.paint(ms,true)
                    checkMesh(river,dir)
                    split||=river.sheets.every(s=>s.grid.triangles.length>0)
                }
                assert(split)
                assert.notDeepEqual(uv,river.sheets[0].grid.nu)
                field.paint(375,true)
                assert.deepEqual(uv,river.sheets[0].grid.nu)
                assert(snapshot.equals(field.front.canvas.toBuffer("image/png")),"pause/seek drift")
                cc.game.renderType=0
                field.paint(376,true)
                assert(river.sheets.every(s=>!s.sprite.node.active))
                assert(marks(field,x(460),212,110,216)>0,"Canvas body missing")
                cc.game.renderType=1
            }else{
                const pins=require("../assets/resources/inkFilms/10038.json").frames[38]
                const height=require("../assets/resources/inkFilms/10038.json").height
                for(const u of [10,250])assert(maxAlpha(field.front,
                    x(180+(u-pins[5])/height*126),296+(2-pins[6])/height*126)>180,"sword tip missing")
            }
            field.paint(499,true)
            assert.equal(marks(field,x(860),481),0,"unreported advance impact")
            field.paint(500,true)
            for(const plane of [field.back,field.front]){
                const alpha=maxAlpha(plane,9,9,4,4)
                // @napi-rs/canvas versions differ in destination-in's handling
                // of fill alpha. Check the exact gain and the raster response.
                assert(Math.abs(field.sample(500).fieldGain-skillFx(id).fieldGain)<.00001)
                assert(alpha>0&&alpha<128,"missing field attenuation")
            }
            checkPalette(field.back.ctx,id)
            checkPalette(field.front.ctx,id)
            assert(marks(field,x(1090),300)>140)
            assert(marks(field,x(860),481)>12,"shield-only splash missing")
            assert.equal(marks(field,x(1090),482),0,"dodge painted")
            field.paint(584,true)
            assert.equal(marks(field,x(1090),260,150,170),0,"defeated seat retained a strike")
            if(field.river)assert(field.river.sheets.every(s=>!s.sprite.node.active))
            assert(marks(field,x(860),481)>12)
            field.paint(675,true)
            assert(marks(field,x(860),481)>12)
            field.paint(980,true)
            assert.equal(marks(field,x(860),481),0)
            field.finish(e)
            field.paint(1200,true)
            assert.equal(maxAlpha(field.back,9,9,4,4),255)
            field.paint(1201,false)
            assert(!field.front.sprite.node.active&&!field.back.sprite.node.active)
            assert.equal(JSON.stringify(e),before,"report mutated")
            if(id===10034){
                field.reset()
                field.begin(e)
                field.paint(375,true)
                assert(field.river.sheets.some(s=>s.sprite.node.active))
                // A speed-up or reconnect can skip the entire recovery.
                field.finish(e)
                field.begin({...e,kind:"normal",at:1000,end:1800,hits:[{...e.hits[0],at:1450}]})
                field.paint(1001,true)
                assert(field.river.sheets.every(s=>!s.sprite.node.active),"mesh leaked to next action")
            }
            const sheets=field.river?.sheets||[]
            field.dispose()
            for(const s of sheets)assert(s.frame.destroyed&&s.sprite.node.destroyed)
        }
    }
    for(const id of [10034,10038]){
        const {e,field}=fixture(id,1)
        e.frame.events=[{target:e.target,immune:true}]
        const target=id===10034?e.hero:e.target
        e.frame.changes=[{source:e.hero,target,amount:27,reason:id===10034?"shield":"thunder",side:0}]
        field.begin(e)
        field.paint(500,true)
        assert.equal(marks(field,1090,300,90,60),0,"immune main was hit")
        field.paint(e.end-1,true)
        const x=target===e.hero?180:1090
        assert.equal(marks(field,x,234,160,160),0,"passive fired early")
        field.finish(e)
        field.paint(e.end+40,true)
        checkPalette(field.front.ctx)
        assert(marks(field,x,234,160,160)>120,"passive missing")
        field.paint(e.end+500,true)
        assert.equal(marks(field,x,234,160,160),0,"passive outlived its cue")
        field.dispose()
    }
    console.log("Cinema cast: 12 mirrored normals, four mirrored casts, field gain, vertex winding, UV drift, Canvas, KO and cleanup passed")
}
run().catch(error=>{console.error(error);process.exitCode=1})
