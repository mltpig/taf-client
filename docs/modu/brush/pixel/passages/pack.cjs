// Export one opaque ink landscape per chapter and transparent, movable props.
// Keep the existing resource keys and both UUIDs so prefabs and saves stay valid.
const sharp=require('sharp')
const fs=require('node:fs'), path=require('node:path')
const {randomUUID}=require('node:crypto')
const root=path.resolve(__dirname,'../../../../../assets/resources/inkScroll')
const paintings=path.resolve(__dirname,'../../../scroll/paintings')
const fittings=path.join(__dirname,'fittings.png')

async function sprite(key,image,opaque=false){
    const file=path.join(root,key+(opaque?'.jpg':'.png'))
    const meta=file+'.meta'
    const existing=fs.existsSync(meta)
    const info=JSON.parse(fs.readFileSync(existing?meta:path.join(root,'river1.jpg.meta')))
    const frame=Object.values(info.subMetas)[0]
    if(!existing){
        info.uuid=frame.rawTextureUuid=randomUUID()
        frame.uuid=randomUUID()
        info.subMetas={[key]:frame}
    }
    const encoded=opaque?image.jpeg({quality:93,chromaSubsampling:'4:4:4',mozjpeg:true}):image.png({compressionLevel:9})
    const {width,height}=await encoded.toFile(file)
    Object.assign(info,{filterMode:'bilinear',genMipmaps:false,packable:false,width,height})
    Object.assign(frame,{width,height,rawWidth:width,rawHeight:height})
    fs.writeFileSync(meta,JSON.stringify(info,null,2)+'\n')
}

async function main(){
    // Select the waterline on each 1536 × 1024 painting. In I and VI the static
    // boats stay outside the frame. Only the live ferry can carry the lamp.
    const crops=[[6,688],[4,920],[30,884],[16,920],[24,896],[4,822],[4,864],[22,882],[20,904]]
    for(const [i,[top,height]] of crops.entries()){
        const art=sharp(path.join(paintings,'0'+(i+1)+'.png'))
        await sprite('passage'+(i+1),art.extract({left:0,top,width:1536,height}),true)
    }
    // Sample from the transparent masters at about twice the largest in-game
    // size. Preserve original crop margins for the hanging lamp and ink pool.
    for(const [name,left,top,width,height,w] of [
        ['pixelHull',5,185,736,300,600],
        ['pixelLamp',832,12,288,612,104],
        ['pixelPool',642,903,596,198,216]
    ])await sprite(name,sharp(fittings).extract({left,top,width,height}).resize(w))
}
main().catch(e=>{console.error(e);process.exitCode=1})
