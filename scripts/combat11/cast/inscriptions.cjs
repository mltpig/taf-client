// Hand-lettered vertical titles. Each knot records x, y and brush pressure.
// Use the bundled Kai face as an underdrawing for the rest of the roster.
// The ink, dry splits, tilt, seal and plate are baked before game startup.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {tables}=require('../../load-modu.cjs')
const {createCanvas,GlobalFonts}=require('../../medium-roster/deps.cjs')('@napi-rs/canvas')
const directory=path.resolve(__dirname,'../../../assets/resources/inkStage')
const glyphs={
    夜:[
        '37 0 2 53 8 13 56 18 2','8 29 2 18 32 9 56 21 8 81 15 10 94 18 1',
        '37 30 5 32 45 11 14 63 4 3 69 0','26 51 3 27 69 9 24 97 7 20 99 1',
        '60 24 5 53 43 11 35 63 0','51 47 3 60 46 7 78 38 9 80 42 11 65 66 9 46 86 5 28 96 0',
        '57 52 2 64 56 7 61 61 1','42 63 2 60 70 7 84 83 14 103 86 0'],
    幕:[
        '5 19 0 19 21 8 53 14 7 80 10 9 97 11 0','26 5 3 33 11 9 37 31 1',
        '69 0 5 65 12 10 55 27 1','28 32 6 32 54 7','30 32 3 64 24 8 69 27 9 66 47 5',
        '36 42 3 60 36 6','31 52 3 64 45 6','6 63 0 17 64 7 85 53 8 97 56 0',
        '49 49 5 38 66 11 16 81 5 0 85 0','60 58 4 80 68 9 102 71 0',
        '25 77 3 28 95 8','28 78 3 67 70 7 72 74 8 70 91 9 61 86 0',
        '47 66 2 50 75 9 50 106 4'],
    沉:[
        '12 8 3 24 15 12 19 24 0','2 37 2 15 41 12 20 46 1','5 74 1 15 76 10 19 92 11 20 74 6 34 42 0',
        '39 22 2 37 36 11 32 43 1','42 30 2 81 19 8 94 23 12 80 38 0',
        '47 47 6 45 68 12 35 88 5 25 98 1','49 48 2 67 40 8 72 43 10 65 79 9 71 86 10 94 82 14 95 65 0'],
    钟:[
        '25 6 4 22 21 11 2 46 0','20 27 4 39 21 9 43 25 1','10 47 4 36 39 7',
        '2 67 2 15 64 9 41 55 4','26 42 4 24 69 9 23 90 10 45 71 0',
        '47 34 6 51 64 8','49 36 3 88 25 9 92 29 11 87 52 6','51 61 6 91 53 8',
        '65 2 4 72 11 11 69 67 9 67 94 6 64 106 0'],
    九:[
        '49 1 4 52 11 12 43 51 11 32 75 9 15 92 4 0 99 0',
        '5 48 1 18 51 10 71 31 10 75 37 13 64 74 10 66 84 9 81 87 13 97 82 12 94 61 0'],
    霄:[
        '24 9 2 36 11 7 72 3 8','15 21 4 12 36 10 6 40 1','18 23 3 81 13 8 93 17 10 80 30 0',
        '46 11 6 50 18 10 49 43 5','21 29 4 35 28 5','21 40 6 36 36 3',
        '60 26 6 75 23 2','61 35 4 75 35 6','18 50 2 31 54 9 32 59 0',
        '45 41 3 50 49 9 49 59 4','80 38 6 73 48 9 61 53 1',
        '27 63 6 27 77 10 21 96 3','28 63 3 70 55 7 74 59 10 72 98 10 57 89 0',
        '29 75 4 62 68 5','30 86 3 61 79 6'],
    雷:[
        '22 10 4 36 12 8 73 3 9','15 23 4 13 37 11 7 46 1','18 25 2 81 15 9 94 19 12 80 33 0',
        '45 13 6 49 20 11 48 50 4','21 32 5 36 31 6','19 46 6 36 40 4',
        '59 31 5 74 26 2','60 40 5 76 40 6','19 60 4 24 77 9 25 98 8',
        '22 61 4 72 50 9 80 55 10 76 85 10 73 93 6','28 76 4 65 67 6',
        '46 57 5 49 66 10 48 91 6','24 95 5 43 90 8 76 86 8'],
    动:[
        '12 20 1 23 22 9 40 15 8','2 47 2 12 49 10 45 37 6',
        '28 44 5 23 59 11 8 79 8 35 69 4','34 56 1 45 68 10 45 77 1',
        '43 37 2 57 37 7 90 24 10 91 31 12 83 73 10 71 94 14 54 78 0',
        '66 0 4 71 9 11 62 45 11 49 77 7 24 101 0']
}
assert(GlobalFonts.registerFromPath(path.join(directory,'FerryKai.ttf'),'InkKai'))
function backing(){
    const page=createCanvas(288,936),c=page.getContext('2d')
    c.scale(2,2)
    let seed=777
    const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
    function brush(coords,color,roughness=.1){
        const a=coords.split(' ').map(Number)
        for(let j=0;j<a.length-3;j+=3){
            const [x,y,d,u,v,w]=a.slice(j,j+6),n=Math.ceil(Math.hypot(u-x,v-y)*2)
            for(let k=0;k<=n;k++){
                const t=k/n,r=(d+(w-d)*t)*(1+roughness*rnd())
                if(r<.12)continue
                c.fillStyle=color
                c.beginPath()
                c.ellipse(x+(u-x)*t,y+(v-y)*t,r*.61,r*.43,-.72,0,Math.PI*2)
                c.fill()
            }
        }
    }
    // Dry silk brush at the edge of the title, dense under the strokes.
    const ink='#ebe4d3'
    for(let j=0;j<770;j++){
        c.globalAlpha=.12+.49*rnd()
        const t=(rnd()+rnd()+rnd()-1.5)*41
        const start=16+Math.abs(t)*.5+rnd()*86,stop=437-rnd()*91-Math.abs(t)*.46
        brush([81+t,start,1,77+t,142,2.6,65+t,285,2.7,63+t,stop,1,41+t,stop+19*rnd(),0].join(' '),ink,.6)
    }
    c.globalAlpha=1
    for(let j=0;j<208;j++){
        const x=rnd()*143,y=20+rnd()*419
        c.fillStyle=ink
        c.globalAlpha=.1+.58*rnd()
        c.beginPath()
        c.arc(x,y,Math.pow(rnd(),4)*2.5+.26,0,Math.PI*2);c.fill()
    }
    c.globalAlpha=1
    function letter(words,i){
        c.save()
        const glyph=glyphs[words[i]]
        const n=words.length
        const size=(n===4?[.93,.787,.877,.94]:n===3?[1.05,.935,1.095]:[1.07,1.12])[i]
        const step=n===4?92:n===3?119:146
        const angle=[-.071,.035,-.051,-.096][i]
        c.translate([77,71,68,61][i],222+(i-(n-1)*.5)*step)
        c.rotate(angle)
        c.transform(size,0,-.078,size,0,0)
        const color='#16151b'
        if(glyph){
            c.translate(-50,-50)
            for(const line of glyph)brush(line,color)
            // Thin bristle gaps near the end of the long strokes.
            c.globalAlpha=.48
            for(const line of glyphs[words[i]]){
                const [x,y,,u,v]=line.split(' ').map(Number).slice(-6)
                if(Math.hypot(u-x,v-y)<20)continue
                brush([(u+x)*.5,(v+y)*.5,.18,u,v,1.35].join(' '),ink)
            }
        }else{
            c.font='103px InkKai'
            const g=c.measureText(words[i])
            assert(g.actualBoundingBoxAscent>0,words[i])
            const x=(g.actualBoundingBoxLeft-g.actualBoundingBoxRight)/2
            const y=(g.actualBoundingBoxAscent-g.actualBoundingBoxDescent)/2
            c.fillStyle=c.strokeStyle=color
            c.lineJoin='round'
            c.lineWidth=1.2
            c.strokeText(words[i],x,y)
            c.fillText(words[i],x,y)
            // Offset the hairs along the motion of the final downward stroke.
            for(let j=0;j<5;j++){
                c.globalAlpha=.27
                c.fillText(words[i],x+j*.52,y-j*.72)
            }
            c.globalCompositeOperation='source-atop'
            c.globalAlpha=.24
            for(let j=0;j<31;j++){
                const x0=rnd()*90-45,y0=rnd()*90-45
                brush([x0,y0,.13,x0+1+rnd()*3,y0-7-rnd()*15,rnd()*1.3].join(' '),ink)
            }
        }
        c.restore()
    }
    c.save()
    c.translate(88,410);c.rotate(.092)
    c.fillStyle='#b52b1f';c.fillRect(0,0,30,33)
    c.strokeStyle='#ffe4b5';c.lineWidth=1.1;c.strokeRect(2,2,26,29)
    for(const s of ['7 7 2 23 7 2 22 15 2 7 15 2 7 7 2','15 6 2 15 15 2','7 18 2 23 18 2',
        '9 22 2 21 22 2','15 18 2 15 27 2','6 27 2 24 27 2'])brush(s,'#fff1d6')
    c.restore()
    const ground=createCanvas(page.width,page.height)
    ground.getContext("2d").drawImage(page,0,0)
    return words=>{
        assert(words.length>=2&&words.length<=4,words)
        c.clearRect(0,0,144,468)
        c.drawImage(ground,0,0,144,468)
        for(let i=0;i<words.length;i++)letter(words,i)
        return page
    }
}
const make=backing()
const heroes=tables.medium.slice().sort((a,b)=>a.id-b.id)
// One row of medium titles, packed by ascending ID. A one-pixel transparent margin
// between neighbours keeps a bilinear sample inside its own paper strip.
const w=168,h=546,page=createCanvas(w*heroes.length,h)
const ctx=page.getContext('2d')
for(const [i,u] of heroes.entries())ctx.drawImage(make(u.ultimate),w*i+1,1,w-2,h-2)
const file=path.join(directory,'../inkFx/inscriptions.png')
const uuid='7931ab47-704f-4df2-bbfe-b69c309710cc'
const meta={ver:'2.3.7',uuid,importer:'texture',type:'raw',wrapMode:'clamp',filterMode:'bilinear',premultiplyAlpha:false,
    genMipmaps:false,packable:false,width:page.width,height:page.height,platformSettings:{},subMetas:{}}
const png=page.toBuffer('image/png')
if(process.argv.includes('--check')){
    assert.deepEqual(meta,JSON.parse(fs.readFileSync(file+'.meta')))
    assert(fs.readFileSync(file).equals(png),'Regenerate skill titles')
}else{
    fs.writeFileSync(file,png)
    fs.writeFileSync(file+'.meta',JSON.stringify(meta,null,2))
}
console.log('Ink inscriptions:',heroes.length,'titles,',png.length,'bytes')
