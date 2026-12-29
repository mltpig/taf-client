// Compare the storyboard with the archived server roster and sample every
// possible knockout prefix, including the first-frame and last-frame cuts.
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript')
function load(unit,deps={}){
    const path=['ShanhaiStages','ShanhaiPvpConfig'].includes(unit)?'test/fixtures/shanhai/':'assets/scripts/app/module/pve/'
    const code=ts.transpileModule(fs.readFileSync(path+unit+'.ts','utf8'),
        {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText
    const out={}
    new Function('exports','require',code)(out,name=>deps[name]||assert.fail('Unexpected '+name))
    return out
}
const ink=load('HuntInk'),{moves,sample,path}=load('ShanhaiMoves',{'./HuntInk':ink})
const {beats,cels,portraits,responses,strikes}=load('ShanhaiCels'),{beasts,enemies}=load('ShanhaiStages')
const additions=require('./fixtures/shanhai/ShanhaiExpansion.json')
const {stageClock}=load('HuntMotion',{'./ModuTables':{onTables:()=>{}}})
const {strips,exposure}=load('HuntSheets')
const {config}=load('ShanhaiPvpConfig')
const legacy={1:-7,2:-5,5:-1,6:-6,8:-4}
const pages=new Set(),steps=new Set()
let contacts=0
for(let n=1;n<=beasts.length+additions.length;n++){
    const extra=additions[n-1-beasts.length]
    const foe=extra?{...extra,id:-extra.id-1}:enemies(n-1,config)[0],total=foe.beats
    assert.equal(-foe.id,n)
    contacts+=total
    const m=moves[n]
    if(!legacy[n]){
        assert(m&&m.force.length===total&&m.stops.length===(extra?total:Math.min(total,4)),foe.name)
        assert.equal(cels[n].length,16)
        const file='assets/resources/inkOriginals/shanhaiCast/'+n+'.png'
        const meta=JSON.parse(fs.readFileSync(file+'.meta'))
        pages.add(meta.uuid)
        for(const [x,y,w,h] of cels[n])assert(x>=0&&y>=0&&w>4&&h>4&&x+w<=meta.width&&y+h<=meta.height)
        steps.add(JSON.stringify(m.strokes))
        if(extra){
            assert.equal(responses[n].length,4)
            for(const frame of [portraits[n],strikes[n],...responses[n]])assert(frame.every(x=>x>0))
        }
    }
    for(let count=1;count<=total;count++){
        const hits=Array.from({length:count},(_,i)=>({at:510+Math.floor(290*i/(total-1)),kind:'ultimate'}))
        const action={at:0,hero:n,kind:'ultimate',end:1050,hits},scene=new ink.InkScene(),poses=new Set(),effects=new Set()
        if(extra){
            const clock=stageClock([action],1050,-1,1700,id=>moves[id].stops)
            const held=new Set()
            for(let ms=1;ms<1700;ms++){
                const t=clock(ms)
                if(t<1050&&clock(ms-1)===t)held.add(t)
            }
            assert.deepEqual([...held],hits.map(h=>h.at),foe.name+' impact holds')
            const active=hits.map(h=>{
                scene.time(n,foe.ultimate,action,h.at,200)
                const {pose,spell}=sample(scene)
                if(pose>=8){
                    assert.equal(pose,spell)
                    assert(beats[2*(pose-8)]&&beats[2*(pose-8)+1])
                }
                return pose+'/'+spell
            })
            assert.equal(new Set(active).size,count,foe.name+' repeated contact')
        }
        let hitPose=-1,hitSpell=-1
        for(let t=0;t<1050;t+=2){
            scene.time(legacy[n]||n,foe.ultimate,action,t,200)
            if(legacy[n]){
                const i=exposure(scene,total)
                assert(i>=0&&i<12&&strips[legacy[n]].feet[i])
                poses.add(i)
                continue
            }
            const {pose,spell,beat,fade}=sample(scene),motion=path(scene,beat)
            assert(Object.values(motion).every(x=>typeof x==='boolean'||Number.isFinite(x)),foe.name)
            assert(fade>=0&&fade<=1)
            if(t===510)assert.deepEqual([pose,spell,motion.trail],[3,2,1],foe.name)
            if(scene.end>=0&&hitPose<0){hitPose=pose;hitSpell=spell}
            if(count<total&&scene.end>0){
                assert(pose===hitPose||pose===7,foe.name+' phantom follow-up')
                assert.equal(spell,hitSpell)
            }
            if(t===1048){
                assert.equal(pose,7)
                assert.equal(fade,0)
                for(const k of ['step','lift','dx'])assert(Math.abs(motion[k])<.01,foe.name+' '+k+' failed to return')
            }
            poses.add(pose)
            if(spell>=0)effects.add(spell)
        }
        if(count===total){
            const size=8+Object.keys(m?.insert||{}).length
            assert.equal(poses.size,legacy[n]?12:size,foe.name)
            if(m)assert.equal(effects.size,size,foe.name)
        }
    }
}
assert.equal(pages.size,45)
assert.equal(steps.size,45)
assert.equal(contacts,181)
console.log('Shanhai cast coverage:',beasts.length+additions.length,'species,',contacts,'hit prefixes,',pages.size,'dedicated action pages')
