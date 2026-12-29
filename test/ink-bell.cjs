// Exercise both CinemaField planes on report time without Cocos or an account.
const fs=require('node:fs'),assert=require('node:assert/strict'),ts=require('typescript')
const {createCanvas,loadImage}=require('../scripts/medium-roster/deps.cjs')('@napi-rs/canvas')
const modules={}
function load(name){
    const source=fs.readFileSync(__dirname+'/../assets/scripts/app/module/pve/'+name+'.ts','utf8')
    const {outputText}=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2019,module:ts.ModuleKind.CommonJS}})
    const out=modules['./'+name]={}
    new Function('exports','require','document',outputText)(out,k=>modules[k],{createElement:()=>createCanvas(1,1)})
    return out
}
load('SkillFxProfiles')
load('SkillFx')
const {spiritFrame}=load('SpiritFx')
const w=1280,h=632,cv=createCanvas(w,h),c=cv.getContext('2d')
const hero=-10036,main=10002,aux=10001
const make=(kill,dodge=false)=>{
    const hits=[]
    for(const at of [510,606,703,800]){
        if(!kill||at===510)hits.push({target:main,at,hp:kill?0:24,damage:dodge?0:14})
        hits.push({target:aux,at,hp:900,damage:0,absorbed:15})
    }
    const events=[{target:main,dodge},{target:aux}]
    return {hero,kind:'ultimate',target:main,at:0,end:1050,hits,frame:{events}}
}
async function run(){
    const image=await loadImage(__dirname+'/../assets/resources/inkOriginals/field/10036-bell.png')
    modules['./HuntPaper']={mediumSheet:(id,key)=>{
        assert.equal(id,10036)
        assert.equal(key,'bell')
        return {getHtmlElementObj:()=>image}
    }}
    const {drawInkBell}=load('InkBell')
    for(const dir of [-1,1]){
        const seat=(x,y)=>({x:dir===-1?x:w-x,y,height:140})
        const party={
            [dir*hero]:{...seat(260,311),tip:seat(315,242)},
            [dir*main]:seat(760,392),[dir*aux]:seat(1090,515)
        }
        const ink=(x,y,dx,dy)=>{
            const px=c.getImageData(dir<0?x:w-x-dx,y,dx,dy).data
            let sum=0
            for(let i=3;i<px.length;i+=4)sum+=px[i]
            return sum
        }
        // In either direction the dark enamel stays purple, with the
        // original folded highlights legible above the impact rings.
        function pigment(x,y,dx,dy){
            const pixels=c.getImageData(dir<0?x:w-x-dx,y,dx,dy).data
            let violet=0,silver=0
            for(let i=0;i<pixels.length;i+=4){
                if(pixels[i+3]<125)continue
                const r=pixels[i],g=pixels[i+1],b=pixels[i+2]
                if(b>r+29&&r>g+14&&b>g+60)violet++
                if(r>210&&b>230&&g>165)silver++
            }
            return {violet,silver}
        }
        function paint(e,ms,front){
            c.clearRect(0,0,w,h)
            const f=spiritFrame(e,ms)
            const event={...e,hero:dir*e.hero,target:dir*e.target,hits:e.hits.map(hit=>({...hit,target:dir*hit.target}))}
            drawInkBell({party,c,ms,f:{e:event}},front,f,dir)
            assert.equal(c.globalAlpha,1)
            const {a,b,c:y,d,e:x,f:z}=c.getTransform()
            assert.deepEqual([a,b,y,d,x,z],[1,0,0,1,0,0])
        }
        const early=make(true),full=make(false)
        const source=JSON.stringify(early)
        paint(full,330,false)
        assert(ink(538,42,201,218)>1e6,'bell must form during the windup')
        assert(pigment(530,94,231,278).violet>22000,'missing amethyst windup')
        const held=Buffer.from(c.getImageData(0,0,w,h).data)
        paint(early,560,false)
        paint(full,330,false)
        assert(held.equals(Buffer.from(c.getImageData(0,0,w,h).data)),'seek changed the drawing')
        for(const front of [false,true]){
            for(const at of [510,606,703,800]){
                paint(full,at+26,front)
                assert(ink(697,361,128,98)>0,'missing contact')
                assert(ink(1038,478,108,63)>0,'missing shield impact')
                if(front){
                    assert.equal(ink(720,249,80,71),0,'foreground hides the primary face')
                    assert.equal(ink(1054,376,72,70),0,'foreground hides a secondary face')
                    assert(pigment(682,362,156,95).violet>110,'missing lilac foreground ring')
                }else{
                    assert(ink(565,182,160,166)>1e6,'missing bell')
                    const {violet,silver}=pigment(530,94,231,250)
                    assert(violet>20000,'purple body disappeared on beat '+at)
                    assert(silver>850,'metal highlights lost on beat '+at)
                }
                paint(early,at+26,front)
                assert(ink(1038,478,108,63)>0)
                if(at>510)assert.equal(ink(483,34,355,391),0,'a later beat repainted a knockout')
                paint(make(false,true),at+26,front)
                assert.equal(ink(483,34,355,391),0,'a missed bell hit the seat')
            }
            paint(full,955,front)
            assert.equal(ink(0,0,w,h),0)
        }
        assert.equal(JSON.stringify(early),source)
        // Pin the main seat near the outer edge of each plane. The broad
        // leading wave must bend before the paper ends, even on beat four.
        party[dir*main]=seat(1100,538)
        party[dir*aux]=seat(745,352)
        for(const ms of [750,815,865,901,927]){
            paint(full,ms,false)
            assert(ink(965,490,188,80)>0)
            assert(ink(w-1,0,1,h)<510,'ink clipped at the outside bank')
            assert(ink(0,h-1,w,1)<510,'ink clipped below the near bank')
        }
        paint({...full,kind:'normal'},510,false)
        assert.equal(ink(0,0,w,h),0,'the ultimate leaked into a normal attack')
    }
}
run().then(()=>console.log('Ink bell passed: amethyst, engraved glints, mirrored planes, windup, hold, four beats, knockout, dodge, shield and release'))
