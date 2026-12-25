// Both density sheets are original transparent imagegen outputs. Preserve
// faint vapour but feather cell borders so filtering never sees a neighbour.
const sharp=require('sharp'), fs=require('fs'), {randomUUID}=require('crypto')
const out='assets/resources/inkFx/fog.png'
const size=192
async function main(){
    const cells=[]
    for (const name of ['a','b']){
        const atlas=sharp(__dirname+'/source/'+name+'.png')
        const {width,height}=await atlas.metadata()
        for(let j=0;j<4;j++)for(let i=0;i<4;i++){
            const left=Math.round(width*i/4),top=Math.round(height*j/4)
            const raw=await atlas.clone().extract({left,top,width:Math.round(width*(i+1)/4)-left,
                height:Math.round(height*(j+1)/4)-top}).resize(size,size,{fit:'fill'}).ensureAlpha().raw().toBuffer()
            let solid=0
            for(let y=0;y<size;y++)for(let x=0;x<size;x++){
                const d=Math.min(x,y,size-1-x,size-1-y)
                const t=Math.max(0,Math.min(1,(d-3)/14))
                const n=(x+size*y)*4+3
                raw[n]=Math.round(raw[n]*t*t*(3-2*t))
                if(raw[n]>70)solid++
            }
            if(solid<300)throw Error('empty cell '+cells.length)
            cells.push({input:raw,raw:{width:size,height:size,channels:4},
                left:(cells.length%8)*size,top:Math.floor(cells.length/8)*size})
        }
    }
    const width=8*size,height=4*size
    await sharp({create:{width,height,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).composite(cells).png().toFile(out)
    const meta=JSON.parse(fs.readFileSync('assets/resources/inkFx/current.png.meta'))
    meta.uuid=fs.existsSync(out+'.meta')?JSON.parse(fs.readFileSync(out+'.meta')).uuid:randomUUID()
    fs.writeFileSync(out+'.meta',JSON.stringify({...meta,width,height},null,2))
}
main().catch(e=>{console.error(e);process.exitCode=1})
