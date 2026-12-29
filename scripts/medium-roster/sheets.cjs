// Registration for 4x4 hand-drawn animation sheets. Locate transparent
// gutters instead of assuming the artist centred every pose identically.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {PNG}=require('pngjs')
const {createCanvas}=require('./deps.cjs')('@napi-rs/canvas')
const dir='docs/modu/journey/10-art/',res='assets/resources/'
const file=(id,type)=>type==='storm'?res+'inkOriginals/'+id+'.png':dir+id+'-'+type+'.png'
const palette=[['#fff2a4','#f45126'],['#ffe0ff','#b374ff'],['#f6ffba','#2fce88'],['#fff8cd','#ffbc00'],['#fbffff','#71c6ef']]
const marks=require('./marks.json')
function scan(id,type){
    const page=PNG.sync.read(fs.readFileSync(file(id,type)))
    const {width:w,height:h,data}=page
    const key=id+'-'+type,m=marks[key]||{}
    const opaque=(x,y)=>data[(x+w*y)*4+3]
    assert.equal(w,1536,key)
    assert.equal(h,1024,key)
    assert(opaque(0,0)<45,key+' requires transparency')
    const trouble=[]
    for(let x=0;x<w;x++)assert(Math.max(opaque(x,0),opaque(x,h-1))<120,key+' vertical bleed')
    for(let y=0;y<h;y++)assert(Math.max(opaque(0,y),opaque(w-1,y))<120,key+' horizontal bleed')
    // Prefer a line with no ink, breaking ties by distance to nominal grid.
    function split(vertical,at,min,max,radius){
        let best=Infinity,cut
        for(let u=at-radius;u<=at+radius;u++){
            let cost=Math.abs(at-u)/radius
            for(let v=min;v<max;v++){
                const a=vertical?opaque(u,v):opaque(v,u)
                if(a>96)cost+=a
                else if(a>18)cost+=a*.002
            }
            if(cost<best){cut=u;best=cost}
        }
        // A cut is *between* two pixels. E.g. the tip of Chu's sword
        // can touch the next row without crossing the previous pose.
        for(let v=min;v<max;v++){
            const a=vertical?opaque(cut-1,v):opaque(v,cut-1)
            const b=vertical?opaque(cut,v):opaque(v,cut)
            if(Math.min(a,b)>96){trouble.push([vertical?'x':'y',cut,v]);break}
        }
        return cut
    }
    const rows=[0,...[256,512,768].map(y=>split(false,y,0,w,56)),h]
    const cells=[]
    for(let row=0;row<4;row++){
        const top=rows[row],bottom=rows[row+1]
        const cols=[0,...[384,768,1152].map(x=>split(true,x,top,bottom,110)),w]
        for(let col=0;col<4;col++){
            const i=row*4+col
            const [l,t,r,b]=m.crop?.[i]||[cols[col],top,cols[col+1],bottom]
            let x0=r,y0=b,x1=l,y1=t,footY=t,pixels=0
            for(let y=t;y<b;y++)for(let x=l;x<r;x++){
                const a=opaque(x,y)
                if(a>140){footY=y;pixels++}
                if(a<20)continue
                x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)
            }
            const width=x1-x0+1,height=y1-y0+1
            assert(pixels>2000 && width>56 && height>40,key+' missing pose '+i)
            let sum=0,amount=0,tx=x0,ty=footY
            // Use the lower hem/feet for registration, not the weapon or hair.
            for(let y=Math.max(y0,footY-14);y<=footY;y++)for(let x=x0;x<=x1;x++){
                if(opaque(x,y)<150)continue
                sum+=x;amount++
            }
            for(let y=y0+Math.floor(height*.11);y<y0+height*.86;y++)for(let x=x1;x>tx;x--){
                if(opaque(x,y)>125){tx=x;ty=y;break}
            }
            const foot=m.foot?.[i]??Math.round(sum/amount)-x0
            const py=footY+1-y0+(m.ground?.[i]||0)
            const lift=type==='awaken'?[0,0,0,0,0,3,11,20,28,33,35,32,23,11,3,0][i]:0
            const tip=m.tip?.[i]||[tx-x0,ty-y0]
            const grip=m.grip?.[i]||[Math.round(foot*.5+tip[0]*.5),Math.round(height*.29+tip[1]*.35)]
            const raw=createCanvas(width,height),c=raw.getContext('2d')
            const image=c.createImageData(width,height)
            for(let y=0;y<height;y++){
                const start=4*((y+y0)*w+x0)
                image.data.set(data.subarray(start,start+width*4),y*width*4)
            }
            c.putImageData(image,0,0)
            const scale=m.scale?.[i]||m.ratio||1
            const img=createCanvas(Math.round(scale*width),Math.round(scale*height))
            const ctx=img.getContext('2d');ctx.imageSmoothingQuality='high'
            ctx.drawImage(raw,0,0,img.width,img.height)
            const pins=[foot,py+lift,...grip,...tip].map(p=>Math.round(p*scale))
            cells.push({img,pins,crop:[x0,y0,width,height],pixels})
        }
    }
    return {cells,trouble,rows}
}
const types=['breath','strike','storm','awaken','brightStrike','brightStorm']
module.exports={file,dir,res,palette,scan,types}
if(require.main===module){
    for(let id=10035;id<=10039;id++)for(const type of types){
        if(!fs.existsSync(file(id,type)))continue
        const {cells,trouble,rows}=scan(id,type)
        console.log(id,type,rows.join('/'),trouble.length?JSON.stringify(trouble):'ok',
            cells.map(p=>p.crop[2]+'x'+p.crop[3]).join(' '))
    }
}
