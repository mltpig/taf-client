// Bake the brush arrival time into the stencil's alpha channel. Each knot
// is x, y, nib radius and time (on a 0–255 scale), in a 627-unit square.
// The unmodified calligraphy supplies all the actual ink and dry edges.
const {PNG}=require('pngjs')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const strokes=[
    [[58,200,10,0],[105,221,49,7],[290,138,41,22],[328,151,25,25]],
    [[206,54,27,26],[231,91,46,31],[192,184,39,41],[124,304,36,52],[268,245,34,63],[302,246,24,66]],
    [[224,202,26,68],[235,244,37,72],[204,425,41,89],[198,472,47,94]],
    [[54,387,19,96],[80,421,52,100],[214,348,38,112],[333,289,23,120]],
    [[466,68,18,123],[510,101,49,129],[446,123,49,135],[303,227,29,148]],
    [[341,207,24,150],[365,228,42,154],[343,312,37,162],[314,388,40,172],[236,471,24,181]],
    [[353,292,34,183],[411,263,36,189],[539,207,50,201],[590,223,28,205]],
    [[421,253,26,207],[459,288,47,214],[441,402,39,226],[418,500,35,238],[388,616,14,251]]
]
const size=256,mask=new PNG({width:size,height:size})
for(let i=0;i<size*size;i++){
    const x=(i%size+.5)*627/size,y=(Math.floor(i/size)+.5)*627/size
    let first=254
    for(const stroke of strokes)for(let k=1;k<stroke.length;k++){
        const [u,v,r,a]=stroke[k-1],[p,q,s,b]=stroke[k],dx=p-u,dy=q-v
        const t=Math.min(1,Math.max(0,((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy)))
        const edge=Math.hypot(x-u-dx*t,y-v-dy*t)/(r+(s-r)*t)
        if(edge<=1.12)first=Math.min(first,a+t*(b-a)+3*edge)
    }
    mask.data[i*4+3]=255-Math.round(first)
}
const file=path.resolve(__dirname,'../assets/resources/inkStage/cutWriting.png')
const png=PNG.sync.write(mask)
if(process.argv.includes('--check'))assert(png.equals(fs.readFileSync(file)),'Regenerate cutWriting.png')
else fs.writeFileSync(file,png)
