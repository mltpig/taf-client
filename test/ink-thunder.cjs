// Replay the same signed report on both Canvas depth planes
// from both viewpoints, including a KO, a shield and two avoided hits.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict")
const ts=require("typescript")
const {createCanvas,Path2D}=require("../scripts/medium-roster/deps.cjs")("@napi-rs/canvas")
const modules={}
const root=path.resolve(__dirname,"../assets")
function load(name){
    if(modules[name])return modules[name]
    const file=path.join(root,"scripts/app/module/pve",name+".ts")
    const source=fs.readFileSync(file,"utf8")
    const {outputText}=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2019,module:ts.ModuleKind.CommonJS}})
    const out=modules[name]={}
    new Function("exports","require","document","Path2D",outputText)(out,load,{createElement:()=>createCanvas(1,1)},Path2D)
    return out
}
const {drawInkThunder}=load("./InkThunder"),{spiritFrame}=load("./SpiritFx")
const hero=-10038,target=10002,shield=10001,evade=10007,immune=10034
const beats=[510,582,655,727,800]
const events=[{target},{target:shield},{target:evade,dodge:true},{target:immune,immune:true}]
const hits=beats.flatMap((at,i)=>[
    ...i?[]:[{target,at,damage:127,hp:0}],
    {target:shield,at,damage:i?15:0,absorbed:i?0:19,hp:120-15*i},
    {target:evade,at,damage:17,hp:88},{target:immune,at,damage:17,hp:88}
])
const e={hero,target,hits,kind:"ultimate",at:0,end:1050,frame:{events}}
const W=1280,H=632,canvas=createCanvas(W,H),c=canvas.getContext("2d")
function alpha(x,y){
    const data=c.getImageData(x-6,y-6,12,12).data
    let a=0
    for(let i=3;i<data.length;i+=4)a=Math.max(a,data[i])
    return a
}
function render(dir,ms,front,boss=false){
    const f=spiritFrame(e,ms)
    const seat=(id,x,y,height)=>({id:id*dir,x:dir===1?x:W-x,y,height,frame:38})
    const foes=boss?[seat(target,1026,355,204)]:[seat(target,540,399,142),seat(shield,391,292,131),
        seat(evade,374,510,152),seat(immune,228,320,134),seat(10006,195,541,155)]
    const seats=[seat(hero,boss?390:1104,320,134),...foes]
    const party=Object.fromEntries(seats.map(p=>[p.id,p]))
    const action={...e,hero:hero*dir,target:target*dir,hits:hits.map(h=>({...h,target:h.target*dir}))}
    c.clearRect(0,0,W,H)
    drawInkThunder({c,W,H,ms,party,f:{e:action}},front,f,dir)
    assert.equal(c.globalAlpha,1)
    return {foes,tip:seats[0]}
}
function ink(){
    const a=c.getImageData(0,0,W,H).data
    let size=0,gold=0
    for(let i=0;i<a.length;i+=4)if(a[i+3]>120){
        const r=a[i],g=a[i+1],b=a[i+2]
        if(r>175&&g>90&&r>b+55&&g>b+32)gold++
        size++
    }
    if(size)assert(gold>size*.055,"missing golden lightning "+gold+"/"+size)
    return size
}
async function run(){
    const source=JSON.stringify(e)
    for(const dir of [1,-1]){
        // The photographed raised-swords pose needs both native pins.
        const {tip}=render(dir,392,true)
        const film=require("../assets/resources/inkFilms/10038.json"),row=film.frames[38]
        for(const u of [10,250])assert(alpha(tip.x-dir*(u-row[5])*tip.height/film.height,
            tip.y+(2-row[6])*tip.height/film.height)>170,"sword tip")
        const {foes}=render(dir,509,true)
        const legs=()=>foes.map(p=>alpha(p.x,p.y))
        assert(legs().every(a=>a===0),"early landing")
        render(dir,510,true)
        const [primary,weak,...missed]=legs()
        assert(primary>230&&weak>30&&weak<primary)
        assert(missed.every(a=>a===0),"immune, dodge or unreported contact")
        for(const at of beats.slice(1)){
            render(dir,at,true)
            const [dead,next,...other]=legs()
            assert(dead===0&&next>30&&other.every(a=>a===0),"contact after KO")
        }
        const strokes=new Set()
        for(const at of beats){
            render(dir,at,false)
            strokes.add(canvas.toBuffer("image/png").toString("base64"))
        }
        assert.equal(strokes.size,5,"identical strikes")
        for(const ms of [510,536,582,727,800,819,860,918]){
            render(dir,ms,false)
            for(const rect of [[0,0,W,1],[0,H-1,W,1],[0,0,1,H],[W-1,0,1,H]]){
                const pixels=c.getImageData(...rect).data
                assert(!pixels.some((a,i)=>i%4===3&&a>6),"clipped flare at "+ms+" "+rect)
            }
        }
        for(const boss of [false,true])for(const front of [false,true]){
            render(dir,461,front,boss)
            assert(ink()>120,"missing windup")
            const before=canvas.toBuffer("image/png")
            render(dir,637,front,boss)
            render(dir,461,front,boss)
            assert(canvas.toBuffer("image/png").equals(before),"pause/seek drift")
            const {foes}=render(dir,510,front,boss)
            const p=foes[0]
            if(front)assert.equal(alpha(p.x,p.y-p.height*.8),0,"face hidden")
            else assert(ink()>1300,"missing main lightning")
        }
        render(dir,1050,true)
        assert.equal(ink(),0)
    }
    assert.equal(JSON.stringify(e),source)
    console.log("Ink thunder passed: mirrored duel and abyss, two tips, five gold ink strokes, hold, immunity, shield and KO.")
}
run().catch(error=>{console.error(error);process.exitCode=1})
