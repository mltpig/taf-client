// From project root: node docs/modu/lantern/pixel/pack.cjs (sharp 0.33.5)
// The scene graph and live controls are authored separately in Creator.
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp')
const root='assets/resources/', inventory='docs/modu/stage/inventory.json'
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
const manifest=read(inventory), changes={}
const additions={
    brushNib:['8af24301-0bbc-46f5-8430-361ca768485c','adfa407d-ad4d-45e8-a8bd-a2cc3fda4a42'],
    routeLamp:['0a1ecada-6b56-4607-bd3b-59ea1e8be702','aacc6a68-1d15-453e-94ce-fd80eb074ea4']
}
const write=(file,obj)=>fs.writeFileSync(file,JSON.stringify(obj,null,2))
const origin=(file,rect)=>{
    const image=sharp(path.join(__dirname,file+'.png'))
    if(!rect)return image
    const [left,top,right,bottom]=rect
    return image.extract({left,top,width:right-left,height:bottom-top})
}
async function save(name,src,image,inset=0){
    const rel=name.endsWith('.jpg')?name:name+'.png',file=root+rel
    const key=path.parse(file).name
    const isNew=!fs.existsSync(file+'.meta')
    if(isNew&&!additions[key])throw Error('missing .meta for '+file)
    const meta=read(isNew?root+'inkStage/lamp.png.meta':file+'.meta')
    const frame=Object.values(meta.subMetas)[0]
    if(isNew){
        meta.uuid=additions[key][0]
        frame.uuid=additions[key][1]
        frame.rawTextureUuid=meta.uuid
        meta.subMetas={[key]:frame}
        manifest[rel]={uuid:[meta.uuid,frame.uuid],referencedBy:['main']}
    }
    const {width,height}=await (rel.endsWith('.jpg')?
        image.jpeg({quality:96,chromaSubsampling:'4:4:4'}):
        image.png({palette:true,colours:96,dither:0,effort:8})).toFile(file)
    Object.assign(meta,{width,height,filterMode:'point',packable:false})
    Object.assign(frame,{width,height,rawWidth:width,rawHeight:height,
        borderTop:inset,borderBottom:inset,borderLeft:inset,borderRight:inset})
    write(file+'.meta',meta)
    manifest[rel].source=src.startsWith('pixelUi/')?src:'../lantern/pixel/'+src
    changes[rel]={source:src,width,height,uuid:frame.uuid}
}
async function crop(key,src,rect,w,h,threshold=96){
    const image=origin(src,rect).resize(w,h,{fit:'fill'}).ensureAlpha()
    const {data,info}=await image.raw().toBuffer({resolveWithObject:true})
    // Keep the original silhouettes but drop the diffuse matte between sprites.
    for(let i=3;i<data.length;i+=4){
        if(data[i]<threshold || (src==='stats'&&Math.min(data[i-3],data[i-2],data[i-1])>216&&data[i]<245))data[i]=0
    }
    await save(key,src+'.png#'+rect.join(','),sharp(data,{raw:info}))
}
async function main(){
    for(const [key,src,width,height] of [
        ['inkStage/loadScene.jpg','mist',640,320],['inkStage/login.jpg','intro',720,405],
        ['icon/big/bg.jpg','wings',640,320],['icon/big/healthy','wings',480,240]
    ])await save(key,src+'.png',origin(src).resize(width,height))
    for(const [key,rect,w,h] of [
        ['bill',[0,0,680,1024],174,262],
        ['homeFerry',[722,97,1531,392],224,82],
        ['boat',[722,97,1531,392],196,72],
        ['reflection',[617,450,1536,666],212,50],
        ['lamp',[678,705,874,1015],28,44],
        ['sealRed',[922,723,1180,978],56,56]
    ])await crop('inkStage/'+key,'props',rect,w,h,70)
    const sheets=[
        ['icons',['routeLamp','bestiary','tome','fan',null,'pay','soul','chat',
                  'ad','exchange','award','rank','book','gear','bell']],
        ['tools',[...Array.from({length:9},(_,i)=>'common/job'+(i+1)),
            'common/lockImage','common/machineImage','common/hasagei','common/add_image',
            'common/check_on','common/handle_image','common/tips']],
        ['stats',['fight/atk_image','fight/churt_image','fight/clock','fight/crit_image',
                  'fight/ga_image','fight/ma_image','fight/rage_image','fight/recovery_image',
                  'fight/q1','fight/q2','fight/q3','fight/q4','fight/speed_image','brushNib',null,'seal']]
    ]
    // Custom row boundaries keep brush tips, ribbons and tassels intact.
    for(const [src,names] of sheets)for(const [i,name] of names.entries()){
        if(!name)continue
        const col=i%4,row=Math.floor(i/4)
        const x=src==='icons'?[0,320,625,918,1254]:[0,315,630,941,1254]
        const y=src==='icons'?[0,col===2?328:347,646,940,1254]:
            src==='stats'?[0,316,616,912,1254]:[0,314,625,942,1254]
        const rect=[x[col],y[row],x[col+1],y[row+1]]
        const side=src==='icons'?48:name==='brushNib'?44:32
        const rel=(name.includes('/')?'icon/':'inkStage/')+name
        await crop(rel,src,rect,side,side,src==='stats'?200:111)
    }
    await crop('icon/common/coin','icons',[333,347,601,620],36,36)
    await crop('icon/common/tips_button_image','icons',[620,939,916,1229],36,36)
    await crop('icon/common/reddot','stats',[941,913,1254,1254],24,24,201)
    await crop('icon/common/special_coin_1','tools',[635,643,927,925],36,36)
    // Use the game's existing 9-slices while preserving legacy prefab and dynamic-load UUIDs.
    for(const [panel,keys] of Object.entries({
        jade:['inkStage/jade','inkStage/simple','common/biankuang','common/info','common/titleBg','common/check_on_bg'],
        lacquer:['inkStage/lacquer','common/heroBg','common/skill_bgimage','common/titleBg2','common/smallTitle'],
        confirm:['inkStage/confirm'],paper:['inkStage/paper','inkStage/parchment'],
        soot:['inkStage/soot'],pixelFrame:['inkStage/poster']
    }))for(const key of keys){
        const src='pixelUi/'+panel+'.png'
        await save(key.startsWith('common/')?'icon/'+key:key,src,sharp(root+src),18)
    }
    // The selection and cooldown sprites must remain hollow, including in FILLED mode.
    for(const [name,panel] of [['selectImage','pixelFrame'],['skillcanUse','pixelFrame'],['canUse','confirm'],['biankuang_no','lacquer']]){
        const src='pixelUi/'+panel+'.png'
        const {data,info}=await sharp(root+src).ensureAlpha().raw().toBuffer({resolveWithObject:true})
        for(let y=8;y<info.height-8;y++)for(let x=8;x<info.width-8;x++)data[(y*info.width+x)*4+3]=0
        await save('icon/common/'+name,src+'#border',sharp(data,{raw:info}),18)
    }
    // The six vignettes and the fine frame were drawn for the previous delivery.
    const rows=fs.readFileSync(path.join(__dirname,'../atlas.tsv'),'utf8').split('\n')
    for(const row of rows){
        const [source,l,t,w,h,rel]=row.split('\t')
        if(!/^inkStage\/(crossing\d\.jpg|(stageFrame|cinnabar|warFlag|mistHill|guard|onStage|dragonDisc|pendant|nocturne)\.png)$/.test(rel))continue
        const image=origin('../'+source.split('.')[0],[+l,+t,+l+(+w),+t+(+h)])
        const width={stageFrame:512,onStage:432,dragonDisc:48,pendant:18,nocturne:48}[path.parse(rel).name]||136
        await save(rel.replace(/\.png$/,''),'../'+source,image.resize(width))
    }
    manifest['inkStage/loadScene.jpg'].referencedBy=['load','update','main','tiledMap']
    manifest['inkStage/homeFerry.png'].referencedBy=['main','BrushSheets','BrushDiary','BrushPrize']
    manifest['inkStage/reflection.png'].referencedBy=['load','main']
    manifest['inkStage/bill.png'].referencedBy=[]
    manifest['inkStage/shore.jpg'].referencedBy=[]
    manifest['inkStage/dragonDisc.png'].referencedBy=['BrushSheets']
    manifest['inkStage/poster.png'].referencedBy=['BrushBook']
    write(inventory,manifest)
    write(path.join(__dirname,'sprites.json'),changes)
    console.log(Object.keys(changes).length+' packed')
}
main().catch(e=>{console.error(e);process.exitCode=1})
