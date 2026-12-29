// Offline only. Use the same drawing functions as the live cast, with a
// one-seat stage in lieu of a battle. Neither actor films nor reports are
// rewritten here. The standalone previews still sample their original grids.
const fs = require('node:fs'), path = require('node:path')
const ts = require('typescript')
const {createCanvas,loadImage,Path2D} = require('./deps.cjs')('@napi-rs/canvas')
const root = path.resolve(__dirname,'../..')
const document = {createElement:()=>createCanvas(1,1)}
const black = '#090910', paper = '#fffdf3'
const {sin,cos,PI} = Math

const pages = {}, modules = {
    './HuntPaper':{mediumSheet:(id,key)=>({getHtmlElementObj:()=>pages[key]})}
}
function load(name){
    if(modules[name])return modules[name]
    const file = path.join(root,'assets/scripts/app/module/pve',name+'.ts')
    const source = fs.readFileSync(file,'utf8')+(name==='./CinemaCast'?'\nexport {surge, dragon}':'')
    const {outputText} = ts.transpileModule(source,{compilerOptions:{
        module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020
    }})
    const out = modules[name] = {}
    new Function('exports','require','document','Path2D',outputText)(out,load,document,Path2D)
    return out
}
const {fieldArt,fieldData} = load('./CinemaFieldArt')
const {press,rub,floor}=fieldArt
const {drawInkBell} = load('./InkBell'), {drawInkThunder} = load('./InkThunder')
const {drawSpirit} = load('./SpiritBrush'), {spiritFrame} = load('./SpiritFx')
const {inkStroke,dragon,surge,spray} = load('./CinemaCast')
const mediums = require('../../assets/resources/json/modu_medium.json')

// Keep the same eight directions and central motif as the stage. The
// preview already mirrors and tints this texture for the two sides.
function ground(c,id,t){
    const theme={motif:fieldData.themes[id].motif,ink:black,light:paper,base:'#49494e'}
    const cue={rx:216,ry:105,y:0,restAlpha:.88}
    floor(c,{cue,theme,owner:{x:0,y:0,id},size:1,pulse:0,age:0,bloom:0,
        color:'#afaead',team:'#c3bfb7',turn:t*PI*2,drift:t*PI*2},0)
}

// Two rising strokes carry the owner's impression on the outer edge.
// Leave the centre clear for the preview's torso and weapon.
function guard(c,id,t){
    const s={theme:fieldData.themes[id]},pulse=sin(t*PI)
    for(const d of [-1,1]){
        const x=58+4*sin(t*6+d)
        c.save()
        c.scale(d,1)
        const top=d>0?-54-15*pulse:-21-26*pulse
        c.beginPath();c.moveTo(21,72)
        c.quadraticCurveTo(86,36,x,top)
        c.quadraticCurveTo(100,40,21,72)
        c.fillStyle=black;c.fill()
        for(let j=0;j<4;j++){
            const y=58+j*6
            inkStroke(c,x+8,24,x+j*4,top+6*j,12-j,id+j,.75)
            inkStroke(c,x+11,26,8+j*5,y,11-j,id-j,.85)
        }
        rub(c,43,57,47,.74,black,id+d,-.51)
        c.restore()
    }
    const x=51+3*sin(t*5),y=8-35*t
    press(c,s,x,y,.72+.18*pulse,1,paper)
    press(c,s,x-2,y-2,.65+.18*pulse,1,black)
    spray(c,-48,48,34,t*.91,id)
}

function landing(c,id,t){
    if(id===10034){
        // A painted crest with an articulated mane. The 4x2 registration
        // puts the foot at y=430 in both old preview players.
        c.save()
        c.translate(74+39*t,-186-73*sin(t*PI))
        c.rotate(-.37+.58*t)
        c.scale(1.34,1.07)
        c.globalAlpha=Math.min(1,(1-t)*2.8)
        dragon(c,510*t,pages.dragon)
        c.restore()
        for(const front of [false,true])surge(c,161,t*.62,Math.floor(t*4),front,t>.44)
        return
    }
    const beats=mediums.find(m=>m.id===id).beats
    const target=-1,first=510,last=first+(beats-1)*86
    const e={hero:id,target,kind:'ultimate',at:0,end:1100,
        hits:Array.from({length:beats},(_,i)=>({at:first+(last-first)*i/(beats-1),target,hp:1,damage:1}))}
    const ms=t<.25?first*(.59+1.64*t):first+(t-.25)/.75*(last-first+103)
    const f=spiritFrame(e,ms)
    const party={[id]:{x:16,y:212,height:134},[target]:{x:286,y:476,height:134}}
    const v={c,party,ms,f:{e},W:552,H:532}
    // The leaf current fills the space behind the source. Leave extra
    // headroom above the light and the far edge of each fireball trail.
    if(id===10035||id===10037||id===10039){
        const [x,scale]=id===10039?[0,.425]:id===10035?[32,.36]:[41,.274]
        c.translate(x,0)
        c.scale(scale,scale)
        c.translate(-286,-476)
        for(const front of [false,true])drawSpirit(c,f,front,party,id,target,1,v.W,v.H)
        return
    }
    const [x,sx,sy]={
        10036:[36,.289,.45],10038:[0,.347,.441]
    }[id]
    c.scale(sx,sy)
    c.translate(x-286,-476)
    for(const front of [false,true]){
        if(id===10036)drawInkBell(v,front,f,1)
        else if(id===10038)drawInkThunder(v,front,f,1)
    }
}

module.exports = async function paint({id,kind,w,h,cols=4,rows=3}){
    if(kind==='wave'&&(id===10034||id===10036)){
        const key=id===10034?'dragon':'bell'
        pages[key]=await loadImage(path.join(root,'assets/resources/inkOriginals/field',id+'-'+key+'.png'))
    }
    const sheet=createCanvas(w*cols,h*rows),out=sheet.getContext('2d')
    const sample=id===10034?1:kind==='circle'?2:3
    const cell=createCanvas(w*sample,h*sample),c=cell.getContext('2d')
    out.imageSmoothingQuality='high'
    const count=cols*rows
    for(let i=0;i<count;i++){
        const t=(i+.5)/count
        c.clearRect(0,0,cell.width,cell.height)
        c.save()
        c.scale(sample,sample)
        c.lineJoin=c.lineCap='round'
        if(kind==='wave'){
            c.translate(w*.5,h*.84)
            if(id===10034)c.scale(.57,.92)
            landing(c,id,t)
        }else{
            c.translate(w*.5,h*.5)
            c.scale(w/(kind==='circle'?512:192),h/(kind==='circle'?256:192))
            if(kind==='circle')ground(c,id,t)
            else guard(c,id,t)
        }
        c.restore()
        out.globalAlpha=kind==='circle'?1:Math.min(1,t*6,(1-t)*4.5)
        out.drawImage(cell,i%cols*w,Math.floor(i/cols)*h,w,h)
    }
    return sheet.toBuffer('image/png')
}
