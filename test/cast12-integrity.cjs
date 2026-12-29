// Verify the source set and the proportions of the installed, packed cels.
// Use jade-films.cjs --check separately to compare all atlas bytes.
const assert=require('node:assert/strict')
const fs=require('node:fs'),crypto=require('node:crypto')
const {PNG}=require('pngjs')
const {marks,file,height}=require('../scripts/cast12/film.cjs')
const {crown}=require('../scripts/cast12/stature.cjs')
const styles=require('../assets/resources/json/modu_styles.json').filter(s=>s.id>0)
const poses=new Set(),sources=new Set()
const seated=[10004],standing=[10010,10030]

// Compare the installed drawings in sole space, independent of the extra
// clearance for the tips of ribbons and the binding used by the exporter.
const planted=new Set([10002,10007,10017,10018,10019])
function checkBreath(id,{frames,clips,height}){
    const {width,data}=PNG.sync.read(fs.readFileSync('assets/resources/inkFilms/'+id+'_0.png'))
    const pixels=new Uint32Array(data.buffer,data.byteOffset,data.length/4)
    const first=frames[clips.breath[0]]
    const [,u,v,w,h,sx,sy,gx,gy,tx,ty]=first
    const extent=Math.hypot(tx-gx,ty-gy)
    let shift=0,outline=0
    for(const n of new Set(clips.breath)){
        const [page,left,top,W,H,px,py,ax,ay,bx,by]=frames[n]
        assert.equal(page,0)
        const dx=px-sx,dy=py-sy
        assert(dx>=0&&dy>=0&&w+dx<=W&&h+dy===H,id+' clipped idle')
        const hand=Math.hypot(ax-dx-gx,ay-dy-gy),tip=Math.hypot(bx-dx-tx,by-dy-ty)
        assert(hand<=5&&tip<=6&&Math.abs(Math.hypot(ax-bx,ay-by)-extent)<1.5,id+' large idle gesture')
        if(planted.has(id))assert.equal(hand+tip,0,id+' slipped prop')
        shift=Math.max(shift,hand)
        const pixel=(x,y)=>(top+y)*width+left+x
        for(const [x,y] of [[ax,ay],[bx,by]])assert(data[4*pixel(x,y)+3]>0,id+' off-prop pin')
        if(n===clips.breath[0])continue
        let change=0
        for(let y=0;y<H;y++)for(let x=0;x<W;x++){
            const p=pixel(x,y),a=data[4*p+3]
            if(!y||!x||x===W-1)assert(a<6,id+' clipped motion')
            const i=x-dx,j=y-dy
            if(j<0||i<0||i>=w)continue
            const rest=(v+j)*width+u+i
            // The brush and blade reach this low, beyond the stance.
            if(j>=h-12&&Math.abs(i-sx)<height*.30)
                assert.equal(pixels[p],pixels[rest],id+' slipping foot or seat')
            if(j<sy-height*.55)change+=Math.abs(a-data[4*rest+3])
        }
        outline=Math.max(outline,change/255)
    }
    assert(outline>100&&outline<height*18,id+' idle silhouette change '+outline)
    if(!planted.has(id))assert(shift>=2,id+' frozen hand')
}
const manifests={}
let replacements=0,images=0
for(const group of ['A','B']){
    const root='docs/modu/journey/12-art/'+group+'/'
    manifests[group]=JSON.parse(fs.readFileSync(root+'prompts.json')).images
    for(const name of fs.readdirSync(root).filter(f=>f.endsWith('.png')))sources.add(root+name)
}
assert.deepEqual(Object.keys(marks).map(Number),styles.map(s=>s.id).sort((a,b)=>a-b))
const mediums=require('../assets/resources/json/modu_medium.json')
const roster=[...styles,...mediums].map(s=>s.id).sort()
assert.deepEqual(Object.keys(crown).map(Number),roster)
for(const id of roster){
    const film=require('../assets/resources/inkFilms/'+id+'.json')
    const ground=film.frames[film.clips.breath[0]][6]
    if(seated.includes(id))assert.equal(film.height,height)
    else assert.equal(ground-crown[id],film.height,id+' headwear included in height')
    if(id===10036)assert.equal(ground-film.height,31,'moon crown must clear the head line')
}
for(const {id,routine,finisher} of styles){
    const settings=marks[id],film=require('../assets/resources/inkFilms/'+id+'.json')
    assert.equal(Boolean(settings.hover),seated.includes(id),id+' incorrect stance')
    const {frames,clips}=film
    assert.equal(film.edition,'ink12')
    checkBreath(id,film)
    assert.equal(frames.length,40+8*routine.length)
    function checkSource(key){
        const src=file(id,key),entry=manifests[settings.group][src]
        assert(sources.delete(src)&&entry?.prompt&&entry.transparent_background,src)
        assert.equal(crypto.createHash('sha256').update(fs.readFileSync(src)).digest('hex'),entry.sha256,src)
        images++
    }
    checkSource('stand')
    for(const key of ['rest','strike','storm',...(routine.length===3?['extra']:[])]){
        checkSource(key)
        if(settings.hover||standing.includes(id)){
            for(let n=0;n<16;n++){
                const pose=settings[key].poses[n]
                for(const name of ['foot','grip','tip']){
                    const point=pose?.[name]
                    assert(point?.length===2&&point.every(Number.isFinite),id+' '+key+' '+n+' missing '+name)
                }
            }
        }
        for(const n of settings[key]?.retakes||[]){
            checkSource(key+'-'+n)
            assert(settings[key].poses[n]?.grip&&settings[key].poses[n]?.tip)
            replacements++
        }
    }
    const home=clips.breath[0],base=frames[home][6]
    // Inspect only return poses. A crouch and an overhead swing must be
    // free to change the visible height without changing the actor scale.
    function upright(n){
        assert(Math.abs(frames[n][6]-base)<=.05*height,id+' changed size at frame '+n)
    }
    for(const name of ['breath','fall','flinch'])for(const n of clips[name])poses.add(id+'/'+n)
    for(const name of [...routine,finisher]){
        const strip=[0,1,2].flatMap(i=>clips[name+i])
        assert.equal(strip[0],home)
        assert.equal(strip.at(-1),home)
        for(const n of strip)poses.add(id+'/'+n)
        const unique=[...new Set(strip.slice(1,-1))]
        assert.equal(unique.length,name===finisher?16:8,name)
        upright(unique.at(-1))
        if(name===finisher)upright(unique[0])
    }
    if(standing.includes(id)){
        for(const n of new Set(clips.breath)){
            upright(n)
            assert(Math.abs(frames[n][6]-frames[n][4])<=5,id+' foot off ground at '+n)
        }
    }
    if(settings.hover){
        const gap=n=>frames[n][6]-frames[n][4]
        for(const n of new Set(clips.breath)){
            assert(Math.abs(gap(n)-height*settings.hover)<=5,id+' inconsistent hovering height at '+n)
        }
        const landing=[...new Set(clips.fall)].map(gap)
        assert.equal(landing.length,4)
        let previous=gap(home)
        for(const value of landing){
            assert(value<=previous+1&&value>=-2,id+' uneven landing '+landing)
            previous=value
        }
        assert(Math.abs(landing.at(-1))<=2,id+' still hovering after fall')
    }
}
assert.deepEqual([...sources],[])
assert.equal(poses.size,1072)
console.log(poses.size+' distinct poses, '+images+' verified originals, '+replacements+' individual corrections')
