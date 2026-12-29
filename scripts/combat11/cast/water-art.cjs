// Offline, transparent originals for 江听澜. The portrait uses the same ink
// contours as the standalone preview. Whiskers, eye and spray stay animated.
const fs=require("node:fs"), path=require("node:path"), vm=require("node:vm")
const assert=require("node:assert/strict")
const {createCanvas,Path2D}=require("../../medium-roster/deps.cjs")("@napi-rs/canvas")
const target=path.resolve(__dirname,"../../../assets/resources/inkOriginals/field")
const source=fs.readFileSync(path.join(__dirname,"index.js"),"utf8")
const start=source.indexOf("    const paths=new Map()"),end=source.indexOf("    function dragon(c,")
assert(start>0&&end>start)
const portrait=vm.runInNewContext(source.slice(start,end)+"\ndragonPortrait",{Path2D})
function save(name,canvas,uuid){
    const file=path.join(target,"10034-"+name+".png")
    const meta={ver:"2.3.7",uuid,importer:"texture",type:"raw",wrapMode:"clamp",filterMode:"bilinear",
        premultiplyAlpha:false,genMipmaps:false,packable:false,width:canvas.width,height:canvas.height,
        platformSettings:{},subMetas:{}}
    const png=canvas.toBuffer("image/png")
    if(process.argv.includes("--check")){
        assert(fs.readFileSync(file).equals(png),"Rebake "+file)
        assert.deepEqual(JSON.parse(fs.readFileSync(file+".meta")),meta)
    }else{
        fs.writeFileSync(file,png)
        fs.writeFileSync(file+".meta",JSON.stringify(meta,null,2))
    }
}
const head=createCanvas(660,450)
const ink=head.getContext("2d")
ink.scale(3,3)
ink.translate(178,88)
portrait(ink)
save("dragon",head,"a4f74a8c-c6ca-4637-9d20-173aeb4507b4")

// Eight identical repeats, with a clear border above and below each crest.
// The renderer can scroll U continuously without sampler repeat/NPOT support.
const paper=createCanvas(2048,144),c=paper.getContext("2d")
const deep="#0746aa",ivory="#d5ffff"
function seed(i){
    const n=45823.57*Math.sin(i*73.41+52.971)
    return n-Math.floor(n)
}
// The edge of each strand is dry. Split the brush on the last third of
// a turn and carry the displaced hairs into the following 256 px repeat.
function strand(j,color,y,amp,w,opacity){
    c.strokeStyle=color
    for(let k=0;k<32;k++){
        const n=j*137+k
        c.globalAlpha=opacity*(.37+.63*seed(n+3))
        c.lineWidth=.64+w*(k<3?.67:.12*seed(n+5)**3)
        const d=k<3?0:seed(n+2)-.5
        c.beginPath()
        for(let i=-2;i<=66;i++){
            const u=i/64,a=u*2*Math.PI+j
            const t=(i+64)%64
            const x=256*u
            const h=y+amp*(.73*Math.sin(a)+.23*Math.sin(a*2)+.12*Math.cos(a*4))
            const edge=d*(w*(1+.48*Math.sin(2*a))+3*Math.cos(7*a))
            const Y=h+edge+seed(n+19*t)*1.7
            if(k>2&&seed(t+n*11)<.092)c.moveTo(x,Y)
            else c.lineTo(x,Y)
        }
        c.stroke()
    }
    c.globalAlpha=1
}
for(let i=-1;i<=8;i++){
    c.save()
    c.translate(i*256,0)
    strand(7,"#1478cd",73,13,81,.27)
    strand(5,"#44d5ff",46,9,33,.32)
    strand(4,"#018dff",93,11,24,.56)
    strand(11,deep,76,13,15,.23)
    strand(8,ivory,49,8,6,.62)
    strand(3,"#21cfff",106,12,13,.61)
    strand(7,ivory,115,9,4,.57)
    strand(1,ivory,28,8,5,.73)
    for(let j=0;j<3;j++)for(let k=0;k<7;k++){
        const x=(k+j%2*.5)*256/7,y=52+11*j+7*Math.sin(2*Math.PI*x/256)
        c.beginPath()
        c.moveTo(x-17,y-5);c.quadraticCurveTo(x-9,y+6,x,y+8)
        c.quadraticCurveTo(x+9,y+6,x+18,y-4)
        c.quadraticCurveTo(x+4,y+2,x,y+4)
        c.fillStyle=j===2?"#70eaff":ivory
        c.globalAlpha=.37+.58*seed(j*73+k)
        c.fill()
    }
    for(let j=0;j<213;j++){
        const x=256*seed(7*j),y=8+128*seed(7*j+2)
        const r=.42+2.57*seed(7*j+3)**4
        c.beginPath()
        c.ellipse(x,y,r*(1+3*seed(j+2)),r*.6,.16*Math.cos(x/46),0,2*Math.PI)
        c.fillStyle=j%3?"#71edff":ivory
        c.fill()
    }
    c.restore()
}
save("current",paper,"eac10538-297a-4a21-932d-3ded96481167")
