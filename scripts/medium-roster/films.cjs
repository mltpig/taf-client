// Atlas packer for the isolated five-medium experiment. From ta, run
// node scripts/medium-roster/films.cjs [--check] [--proof] [10035 ...]
const fs=require('node:fs'),assert=require('node:assert/strict')
const {randomUUID}=require('node:crypto')
const {createCanvas,loadImage}=require('./deps.cjs')('@napi-rs/canvas')
const {res,scan,palette,types}=require('./sheets.cjs')
const [stage]=require('../../assets/resources/json/modu_stage.json')
const read=file=>JSON.parse(fs.readFileSync(file))
const check=process.argv.includes('--check'),proof=process.argv.includes('--proof')
const faces=[[469,22,388],[319,60,345],[355,0,342],[395,0,392],[281,0,347]]
function meta(name,template,width,height){
    const dest=res+name+'.meta', prior=fs.existsSync(dest)?read(dest):null
    const m=read(res+template+'.meta')
    m.uuid=prior?.uuid||randomUUID()
    if(width)Object.assign(m,{width,height})
    if(m.type==='sprite'){
        const key=name.split('/').pop().split('.')[0],sub=m.subMetas.hero10003
        sub.rawTextureUuid=m.uuid
        sub.uuid=prior?.subMetas[key]?.uuid||randomUUID()
        m.subMetas={[key]:sub}
    }
    if(check)assert.deepEqual(prior,m,dest)
    else fs.writeFileSync(dest,JSON.stringify(m,null,2))
}
function exportFile(name,data,template,width,height){
    if(check)assert(fs.readFileSync(res+name).equals(data),'stale '+name)
    else fs.writeFileSync(res+name,data)
    meta(name,template,width,height)
}
async function portrait(id){
    const path='inkOriginals/'+id+'-stand.png'
    const stand=await loadImage(res+path)
    meta(path,'inkOriginals/10003.png',stand.width,stand.height)
    const [x,y,size]=faces[id-10035]
    const icon=createCanvas(100,100),c=icon.getContext('2d')
    const [light,hue]=palette[id-10035],g=c.createLinearGradient(14,0,68,100)
    g.addColorStop(0,'#16222b');g.addColorStop(.55,hue);g.addColorStop(1,light)
    c.fillStyle=g;c.fillRect(0,0,100,100)
    c.imageSmoothingQuality='high';c.drawImage(stand,x,y,size,size,0,0,100,100)
    exportFile('icon/hero/hero'+id+'.png',icon.toBuffer('image/png'),'icon/hero/hero10003.png',100,100)
}
function pack(id,film,groups){
    // Keep the preview poses on one small page. The two combat pages each
    // contain 16 basic/defence poses and 16 ultimate poses in drawing order.
    const cells=groups.flatMap(g=>g),pad=3
    let width=0,height=0
    const layout=[]
    for(let k=0;k<cells.length;k+=5){
        const row=cells.slice(k,k+5)
        let x=pad
        for(const {img,pins} of row){
            assert(pins.every(Number.isFinite))
            layout.push({img,x,y:height+pad})
            film.frames.push([film.pages,x,height+pad,img.width,img.height,...pins])
            x+=img.width+2*pad
        }
        height+=Math.max(...row.map(p=>p.img.height))+2*pad
        width=Math.max(width,x)
    }
    assert(width<=2048&&height<=2048,id+' page '+film.pages+' '+width+'x'+height)
    const atlas=createCanvas(width,height),c=atlas.getContext('2d')
    for(const {img,x,y} of layout)c.drawImage(img,x,y)
    exportFile('inkFilms/'+id+'_'+film.pages+'.png',atlas.toBuffer('image/png'),'inkFilms/10003_0.png',width,height)
    film.pages++
}
function clips(){
    const seq={}
    const [idle,hurt,down]=stage.restFrames
    const select=(values,n)=>Array.from({length:n},(_,i)=>values[Math.round(i*(values.length-1)/(n-1))])
    function move(name,start,parts,steps){
        parts.forEach((part,i)=>seq[name+i]=select(part,steps[i]).map(k=>start+k))
    }
    // Hold drawn extremes and overlap wind-up, release and follow-through.
    // No frame interpolation. Breathing reverses the inhale poses to exhale.
    for(const bright of [false,true]){
        const base=bright?48:16
        seq[bright?'brightBreath':'breath']=Array.from({length:idle},(_,i)=>
            (bright?8:0)+Math.round(3.5-3.5*Math.cos(2*Math.PI*i/idle)))
        move(bright?'brightStrike':'strike',base,[[0,1,2,3],[3,4,5],[5,6,7]],stage.normalFrames)
        move(bright?'brightStorm':'storm',base+16,[[0,1,2,3,4,5,6,7],[8,9,10,11],[12,13,14,15]],stage.ultimateFrames)
        seq[bright?'brightFlinch':'flinch']=select([8,9,10,10,11,8],hurt).map(k=>base+k)
        seq[bright?'brightFall':'fall']=select([8,9,10,11,12,13,14,15],down).map(k=>base+k)
    }
    seq.awaken=Array.from({length:16},(_,i)=>80+i)
    return seq
}
function proofSheet(id,source){
    const out=createCanvas(8*204,12*166),c=out.getContext('2d')
    for(const [n,key] of ['breath','strike','storm','awaken','brightStrike','brightStorm'].entries()){
        for(const [index,{img,pins}] of source[key].entries()){
            const x=index%8*204, y=(2*n+Math.floor(index/8))*166
            c.fillStyle=(index+n)%2?'#1c303a':'#172833';c.fillRect(x,y,204,166)
            c.fillStyle='#6b7e84';c.fillRect(x,y+149,204,1)
            c.fillStyle='#e3ce97';c.font='11px sans-serif';c.fillText(key+' '+index,x+5,y+12)
            c.save();c.translate(x+102,y+150)
            const size=Math.min(.482,99/Math.max(pins[0],img.width-pins[0]))
            c.scale(size,size);c.drawImage(img,-pins[0],-pins[1])
            c.fillStyle='#efb045';c.fillRect(-3,-2,6,6);c.restore()
        }
    }
    fs.writeFileSync('docs/modu/journey/10-evidence/'+id+'-film.jpg',out.toBuffer('image/jpeg',91))
}
async function compile(id){
    await portrait(id)
    const source={}
    for(const type of types){
        const {cells,trouble}=scan(id,type)
        assert.deepEqual(trouble,[],id+' '+type+' gutter crosses a drawing')
        source[type]=cells
    }
    meta('inkOriginals/'+id+'.png','inkOriginals/10003.png',1536,1024)
    const film={height:0,pages:0,clips:clips(),frames:[]}
    for(const names of [['breath'],['strike','storm'],['brightStrike','brightStorm'],['awaken']])
        pack(id,film,names.map(k=>source[k]))
    const used=new Set(Object.values(film.clips).flat())
    assert.equal(used.size,96);assert.equal(film.frames.length,used.size)
    require('../cast12/stature.cjs').registerHeight(id,film)
    exportFile('inkFilms/'+id+'.json',Buffer.from(JSON.stringify(film)+'\n'),'inkFilms/10003.json')
    if(proof)proofSheet(id,source)
    console.log(id,film.pages,'pages',film.frames.length,'cels',Object.keys(film.clips).length,'clips')
}
async function main(){
    const chosen=process.argv.slice(2).filter(k=>/^1003[5-9]$/.test(k)).map(Number)
    for(const id of chosen.length?chosen:[10035,10036,10037,10038,10039]){
        if(process.argv.includes('--icons'))await portrait(id)
        else await compile(id)
    }
}
main().catch(error=>{console.error(error);process.exitCode=1})
