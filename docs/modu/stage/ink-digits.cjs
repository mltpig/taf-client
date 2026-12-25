// Hand-drawn damage numerals. Run with Node and @napi-rs/canvas from the project.
const {createCanvas,Path2D} = require('@napi-rs/canvas')
const fs = require('node:fs')
const path = require('node:path')
const dir = path.resolve(__dirname,'../../../assets/resources/font')

// A 48 × 64 em box. The small triangular cuts leave a split brush at the lift.
const glyphs = [
    'M5 31L20 28L22 13L27 9L33 13L30 27L43 26L45 31L40 35L29 36L23 54L19 51L19 37L6 39L3 33Z',
    'M4 32L7 31L9 29L38 25L45 29L39 35L33 34L9 40L5 37Z',
    'M28 6C14 9 5 30 5 44Q5 59 17 58C32 58 43 35 43 20Q43 4 29 8L34 5ZM30 14C39 25 25 53 17 50C10 45 22 18 30 14Z',
    'M10 22L28 6L36 10L24 48L36 46L31 51L38 50L34 55L8 59L6 53L14 49L22 23L13 28Z',
    'M7 20Q27 -4 40 12C47 24 33 35 19 46L43 41L39 46L45 45L38 53L14 56L7 59L3 52Q36 22 31 16Q26 11 12 29L7 25Z',
    'M8 18Q20 7 33 6Q48 12 28 29Q43 29 39 42Q31 59 6 59L3 53Q29 48 28 38Q27 34 15 38L13 32Q28 21 30 15L13 25Z',
    'M30 6L39 10L30 36L44 34L40 42L29 44L23 59L17 56L19 45L6 48L3 41L25 12L20 22ZM25 24L13 38L22 37Z',
    'M14 13L36 6L45 9L38 17L21 19L17 28Q42 18 39 37Q37 54 7 59L4 54Q31 45 28 35Q25 30 9 40L6 33L14 17Z',
    'M41 8L37 15Q24 21 18 30Q41 21 41 37C41 52 16 67 7 52Q-1 27 33 6ZM29 35Q13 38 16 49Q23 54 30 40Z',
    'M4 13L36 6L45 12Q26 34 18 58L11 55Q11 41 29 17L9 24L5 21L10 19L5 19Z',
    'M26 6Q47 4 40 21L30 32Q46 44 31 54Q12 65 5 52Q1 42 17 32Q0 17 26 6ZM28 14Q15 17 24 27Q37 14 28 14ZM22 38C6 49 18 56 28 47Q30 43 22 38Z',
    'M8 55Q21 48 27 35Q3 45 8 23C12 9 31 -1 41 13Q48 30 15 59ZM29 14Q18 18 18 28Q29 29 32 15Z'
]
for(const crit of [false,true]){
    const name=crit?'baojinumber_0':'pugongnumber_0'
    const canvas=createCanvas(256,256), c=canvas.getContext('2d')
    const lines=[
        'info face="MoDuBrush" size=64 bold=0 italic=0 charset="" unicode=1 stretchH=100 smooth=1 aa=1 padding=0,0,0,0 spacing=1,1 outline=0',
        'common lineHeight=64 base=56 scaleW=256 scaleH=256 pages=1 packed=0 alphaChnl=0 redChnl=4 greenChnl=4 blueChnl=4',
        'page id=0 file="'+name+'.png"','chars count='+glyphs.length
    ]
    glyphs.forEach((d,i)=>{
        const glyph=new Path2D(d), x=(i%4)*64+6, y=Math.floor(i/4)*80+6
        const advance=i===3?32:39
        const shade=c.createLinearGradient(0,0,0,64)
        shade.addColorStop(0,crit?'#ff5921':'#305153')
        shade.addColorStop(.5,crit?'#cf2611':'#14242b')
        shade.addColorStop(1,crit?'#870f11':'#0f1016')
        c.save()
        c.translate(x+2,y+2)
        c.lineJoin='round'
        c.lineWidth=7
        c.strokeStyle=crit?'#4d2218':'#402a2059'
        c.stroke(glyph)
        c.lineWidth=5
        c.strokeStyle=crit?'#ffdc80':'#fff0cd'
        c.stroke(glyph)
        c.fillStyle=shade
        c.fill(glyph,'evenodd')
        c.clip(glyph,'evenodd')
        c.strokeStyle=crit?'#ffcf6990':'#fff4d34a'
        c.lineWidth=.9
        c.stroke(new Path2D('M17 1L4 36M19 2L12 22M32 40L20 61M35 38L26 55'))
        c.restore()
        lines.push('char id='+'+-0123456789'.charCodeAt(i)+' x='+x+' y='+y+' width=52 height=68 xoffset='+Math.round((advance-52)/2)+' yoffset=-2 xadvance='+advance+' page=0 chnl=15')
    })
    const file=path.join(dir,name)
    fs.writeFileSync(file+'.png',canvas.toBuffer('image/png'))
    fs.writeFileSync(file+'.fnt',lines.join('\n')+'\n')
}
