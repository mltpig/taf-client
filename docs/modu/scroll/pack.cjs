// Pack the combat paper, menu illustrations and transparent sheets with Node and sharp.
const fs = require('node:fs')
const sharp = require('sharp')
const {randomUUID} = require('node:crypto')
const root = 'assets/resources/'
const dir = root+'inkScroll/'
const read = file => JSON.parse(fs.readFileSync(file))
const write = (file,data) => fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n')
fs.mkdirSync(dir,{recursive:true})
if (!fs.existsSync(root+'inkScroll.meta')) write(root+'inkScroll.meta',{...read(root+'inkStage.meta'),uuid:randomUUID()})
const manifest = read('docs/modu/stage/inventory.json')
function frame(key, file, width, height, raw=false) {
    const meta = file+'.meta'
    const old = fs.existsSync(meta)
    const data = read(old ? meta : raw ? root+'inkFx/stroke.png.meta' : root+'inkStage/bank1.jpg.meta')
    if (!old) data.uuid = randomUUID()
    Object.assign(data,{width,height,packable:false,platformSettings:{}})
    if (!raw) {
        const f=Object.values(data.subMetas)[0]
        if (!old) f.uuid = randomUUID()
        Object.assign(f,{rawTextureUuid:data.uuid,width,height,rawWidth:width,rawHeight:height})
        data.subMetas={[key]:f}
    }
    write(meta,data)
    return data
}
async function main() {
    // The battlefield owns one plain sheet. Reserve the illustrated banks for the book.
    const key='plainXuan'
    const file=root+'inkStage/'+key+'.jpg'
    const source='../lantern/'+key+'.png'
    const sheet=await sharp(__dirname+'/'+source).jpeg({quality:94,mozjpeg:true}).toFile(file)
    const data=frame(key,file,sheet.width,sheet.height)
    const next=data.subMetas[key].uuid
    manifest['inkStage/'+key+'.jpg']={source,uuid:[data.uuid,next],referencedBy:['pve','BrushDiary']}
    for(let i=1;i<=6;i++) manifest['inkStage/bank'+i+'.jpg'].referencedBy=['BrushBook']
    const scenePath='assets/res/scene/pve.fire'
    const scene=read(scenePath)
    const node=scene.find(x=>x._name==='gameBg')
    const prev=scene[node._components[0].__id__]._spriteFrame.__uuid__
    if(prev!==next) fs.writeFileSync(scenePath,fs.readFileSync(scenePath,'utf8').replace(prev,next))
    if(process.argv.includes('--paper-only')) {
        write('docs/modu/stage/inventory.json',manifest)
        return
    }
    for(let i=1;i<=9;i++){
        const key='bank'+i
        const file=(i<=6 ? root+'inkStage/' : dir)+key+'.jpg'
        const src='../lantern/silk'+'ABC'[Math.floor((i-1)/3)]+'.png'
        const rowIndex=(i-1)%3
        await sharp(__dirname+'/'+src).extract({left:0,top:rowIndex*512+2,width:1024,height:508})
            .jpeg({quality:94,mozjpeg:true}).toFile(file)
        frame(key,file,1024,508)
        if (i<=6) {
            const row = manifest['inkStage/'+key+'.jpg']
            row.source=src+'#'+(rowIndex+1)
        }
    }
    write('docs/modu/stage/inventory.json',manifest)
    const bg=await sharp(__dirname+'/../lantern/wings.png').jpeg({quality:90,mozjpeg:true}).toFile(dir+'pavilion.jpg')
    frame('pavilion',dir+'pavilion.jpg',bg.width,bg.height)
    const roll=await sharp(__dirname+'/roller.png').extract({left:6,top:293,width:2160,height:132}).resize(1536).png().toFile(dir+'roller.png')
    frame('roller',dir+'roller.png',roll.width,roll.height)
    const pieces=[]
    const side=192
    for(const [file,rows] of [['sources',3],['brush',4]]){
        const input=sharp(__dirname+'/'+file+'.png')
        const {width,height}=await input.metadata()
        for(let i=0;i<rows*4;i++){
            const left=Math.round(i%4*width/4), top=Math.round(Math.floor(i/4)*height/rows)
            const region={left:left+4,top:top+4,width:Math.floor(width/4)-8,height:Math.floor(height/rows)-8}
            const part=await input.clone().extract(region).resize(side-4,side-4).png().toBuffer()
            pieces.push({input:part,left:(i%4)*side+2,top:Math.floor(pieces.length/4)*side+2})
        }
    }
    await sharp({create:{width:side*4,height:side*7,channels:4,background:'#00000000'}})
        .composite(pieces).png({palette:true,colours:256,dither:.5}).toFile(dir+'marks.png')
    frame('marks',dir+'marks.png',side*4,side*7,true)
}
main().catch(e=>{console.error(e);process.exitCode=1})
