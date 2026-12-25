// Run with Node and sharp 0.33.5 from project root. This only packs artwork.
// Names already used by Creator keep their texture and sprite-frame UUIDs.
const fs = require('node:fs'), path = require('node:path'), sharp = require('sharp')
const root = 'assets/resources/', inventory = 'docs/modu/stage/inventory.json'
const read = f => JSON.parse(fs.readFileSync(f, 'utf8'))
const write = (f,v) => fs.writeFileSync(f, JSON.stringify(v,null,2))
const records = read(inventory), outputs = {}
const source = (name,rect) => {
    const image = sharp(path.resolve(__dirname,name+'.png'))
    if(!rect) return image
    const [left,top,width,height]=rect
    return image.extract({left,top,width,height})
}
async function save(rel, data, image, radius=0) {
    if(!rel.includes('/'))rel='inkStage/'+rel
    if(!path.extname(rel))rel+='.png'
    if(outputs[rel])throw Error('duplicate '+rel)
    const dest=root+rel, key=path.parse(rel).name, meta=dest+'.meta'
    const existing=fs.existsSync(meta)
    const info=read(existing?meta:root+'inkStage/lamp.png.meta')
    const frame=Object.values(info.subMetas)[0]
    if(!existing){
        const ids=records[rel]?.uuid||[crypto.randomUUID(),crypto.randomUUID()]
        info.uuid=frame.rawTextureUuid=ids[0]
        frame.uuid=ids[1]
        info.subMetas={[key]:frame}
        records[rel]={uuid:ids,referencedBy:[key.startsWith('tool-')?'BrushHud':'BrushUi']}
    }
    const {width,height}=await (rel.endsWith('jpg')?
        image.jpeg({quality:93,chromaSubsampling:'4:4:4'}):
        image.png({palette:true,colours:256,dither:0.15,effort:7})).toFile(dest)
    const [x,y]=Array.isArray(radius)?radius:[radius,radius]
    Object.assign(info,{width,height,filterMode:'bilinear',packable:false})
    Object.assign(frame,{width,height,rawWidth:width,rawHeight:height,
        borderLeft:x,borderRight:x,borderTop:y,borderBottom:y})
    write(meta,info)
    records[rel].source='../lantern/silk/'+data
    outputs[rel]={source:data,width,height,frame:frame.uuid}
}
// Cropping by alpha keeps small hooks and tassels. Suppress only diffuse halos
// outside of the silhouettes, not the original antialiasing at the edges.
async function symbol(key,file,rect,w){
    const {data,info}=await source(file,rect).ensureAlpha().raw().toBuffer({resolveWithObject:true})
    for(let i=3;i<data.length;i+=4)if(data[i]<47)data[i]=0
    const image=sharp(data,{raw:info}).trim({threshold:18,background:'#00000000'})
    await save(key,file+'.png#'+rect.join(','),image.resize(w,w,{fit:'contain',background:'#00000000'}))
}
async function run(){
    await save('inkStage/loadScene.jpg','twilight.png',source('twilight'))
    await save('inkStage/login.jpg','prologue.png',source('prologue'))
    await save('icon/big/bg.jpg','curtain.png',source('curtain').resize(1560))
    await save('icon/big/healthy','curtain.png',source('curtain').resize(980))
    await save('bill','ticket.png',source('ticket').resize(836))
    for(let i=0;i<9;i++){
        const name='inkStage/leaf'+(i+1)+'.jpg'
        const rect=[i%3*458+3,Math.round(Math.floor(i/3)*1145/3)+3,452,375]
        await save(name,'chapters.png#'+rect.join(','),source('chapters',rect).resize(342))
        records[name].referencedBy=['BrushBook','BrushSheets']
    }
    await save('boat','skiff.png',source('skiff',[10,109,1760,736]).resize(940))
    // Separate the hanging lantern right below the black support bar.
    const lantern=[535,295,110,299]
    const hull=source('skiff',[10,109,1760,736]).ensureAlpha()
    const {data,info}=await hull.raw().toBuffer({resolveWithObject:true})
    for(let y=0;y<lantern[3];y++)for(let x=0;x<lantern[2];x++)
        data[4*((lantern[1]-109+y)*info.width+lantern[0]-10+x)+3]=0
    await save('homeFerry','skiff.png#10,109,1760,736 minus skiffLamp',sharp(data,{raw:info}).resize(1276))
    await save('skiffLamp','skiff.png#'+lantern.join(','),source('skiff',lantern).resize(90))
    const icons=['routeLamp','bestiary','tome','fan','pay','soul','chat','brushNib',
        'ad','exchange','award','rank','gear','book','bell']
    for(const [i,key] of icons.entries()){
        const x=[0,320,612,918,1254], y=[0,345,634,918,1254], c=i%4,r=i>>2
        await symbol(key,'signs',[x[c],y[r],x[c+1]-x[c],y[r+1]-y[r]],132)
    }
    const tools=['lamp','wall','prison','summon','river','erase','seal','reverse','shift']
    for(const [i,key] of tools.entries()){
        const x=[0,425,824,1254], y=[0,446,845,1254],c=i%3,r=Math.floor(i/3)
        await symbol('tool-'+key,'marks',[x[c],y[r],x[c+1]-x[c],y[r+1]-y[r]],112)
    }
    // Keep the tiny corners on buttons, reserve larger motifs for dialogue panels.
    const tiles=[[30,75,634,302],[689,75,635,302],[30,430,634,302],
        [689,430,635,302],[30,786,634,301],[689,786,635,301]]
    const groups=[
        ['jade','simple','icon/common/biankuang','icon/common/titleBg','icon/common/info','icon/common/check_on_bg'],
        ['confirm'],['paper','parchment'],['almond'],
        ['lacquer','icon/common/titleBg2','icon/common/heroBg','icon/common/skill_bgimage','icon/common/smallTitle'],
        ['night']
    ]
    for(const [i,keys] of groups.entries())for(const key of keys){
        const large=['paper','almond','icon/common/titleBg2','icon/common/titleBg','icon/common/skill_bgimage'].includes(key)
        const width=large?248:148
        await save(key,'buttons.png#'+tiles[i].join(','),source('buttons',tiles[i]).resize(width),large?[43,31]:[26,19])
    }
    // A continuous band with a quiet gold rule — no repeated frame around each counter.
    for(const [key,rect,border] of [['rail',[168,787,343,299],[2,13]],['soot',[170,831,337,214],5]]){
        await save(key,'buttons.png#'+rect.join(','),source('buttons',rect).resize(212),border)
    }
    const first=fs.readFileSync(path.resolve(__dirname,'../atlas.tsv'),'utf8').split('\n')
    for(const line of first){
        const [file,x,y,w,h,rel]=line.split('\t')
        if(outputs[rel]||!rel||!records[rel])continue
        const isIcon=/^icon\/(common|fight)\//.test(rel)
        const isPanel=/^inkStage\/(sealRed|seal|cinnabar|lamp|reflection|dragonDisc|nocturne|mistHill|poster|warFlag|guard|stageFrame|pendant|onStage|crossing[1-6])\./.test(rel)
        if(!isPanel&&!isIcon)continue
        const name=path.parse(rel).name
        const rect=[+x,+y,+w,+h]
        const image=source('../'+file.split('.')[0],rect)
        if(isIcon){
            if(!/^(skins\.png#[789]|tools\.png|crests\.png|icons\.png)/.test(file))continue
            const hollow=file.startsWith('skins.')
            // RAW and TRIMMED sprites take their on-screen size from the source file.
            const native={clock:[40,43],handle_image:[40,34],reddot:[40,40]}[name]
            const [width,height]=native||(hollow?[158,158]:[96,96])
            await save(rel,'../'+file,image.resize(width,height,{fit:'contain',background:'#00000000'}),hollow?32:0)
        }else{
            const size={stageFrame:960,onStage:800,cinnabar:700,reflection:921,lamp:120,pendant:58,seal:80,sealRed:200}
            await save(rel,'../'+file,image.resize(size[name]||Math.min(+w,456)))
        }
    }
    records['inkStage/bill.png'].referencedBy=['main']
    records['inkStage/skiffLamp.png'].referencedBy=['main']
    records['inkStage/rail.png'].referencedBy=['main','BrushHud']
    records['inkStage/homeFerry.png'].referencedBy=['main']
    records['inkStage/boat.png'].referencedBy=['load','WorldChat','BrushBook','BrushPrize','BrushSheets','BrushDiary']
    write(inventory,records)
    write(path.resolve(__dirname,'sprites.json'),outputs)
    console.log(Object.keys(outputs).length+' images')
}
run().catch(err=>{console.error(err);process.exitCode=1})
