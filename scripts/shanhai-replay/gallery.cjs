// Keep the review page self-contained for file://. Only its data block is generated.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const root=path.resolve(__dirname,'../..')
const dir=path.join(root,'build/shanhai-replay')
const docs=path.join(root,'docs/modu/shanhai')
const src=path.join(root,'assets/scripts/app/module/pve')
const assets=path.join(root,'assets/resources/inkOriginals')
const sample=process.argv.includes('--preview')
const page=path.join(docs,'kings.html')
const read=name=>fs.readFileSync(name,'utf8')
const cast=JSON.parse(read(path.join(dir,'kings.json')))
const hurt=cast.length>30?JSON.parse(read(path.join(dir,'kings-hurt.json'))):[]
const films={1:-7,2:-5,5:-1,6:-6,8:-4}

function coords(file,name){
    const text=read(path.join(src,file+'.ts'))
    const table=text.match(new RegExp('const '+name+'[^=]+=\\s*\\{([^}]*)\\}'))?.[1]||''
    return Object.fromEntries([...table.matchAll(/(\d+)\s*:\s*\[([\d,\s]+)\]/g)].map(a=>[Number(a[1]),a[2].split(',').map(Number)]))
}
const legacy=coords('ShanhaiArt','crops'),portraits=coords('ShanhaiCels','portraits')
const data=cast.map((r,i)=>{
    const {id}=r,film=films[id],page=id<10?'':id<16?2:id<22?3:id<=30?4:5+Math.floor((id-31)/4)
    assert.equal(id,i+1)
    const idle=film?'idle'+film:'shanhai'+page
    const art=film||'shanhaiCast/'+id
    const buffer=fs.readFileSync(path.join(assets,idle+'.png'))
    const width=buffer.readUInt32BE(16),height=buffer.readUInt32BE(20)
    const [x,y,w,h]=film?[0,0,width,height]:id<=30?legacy[id-1]:portraits[id]
    assert(x>=0&&y>=0&&w>0&&h>0&&x+w<=width&&y+h<=height,'invalid sprite crop '+id)
    const receive=hurt.find(v=>v.id===id)
    const reaction=receive?'shanhaiHit'+page:undefined
    assert.equal(!!receive,id>30)
    if(receive)assert.equal(receive.name,r.name)
    const beats=id>30&&r.hits.length>4?'shanhaiBeats':undefined
    for(const png of [art,reaction,beats])if(png)assert(fs.existsSync(path.join(assets,png+'.png')),'missing '+png)
    return {...r,art,beats,idle,rect:[x,y,w,h,width,height],reaction,receive}
})
const pattern=/(<script type="application\/json" id="catalog">\n)[\s\S]*?(\n<\/script>)/
const source=read(page)
assert(pattern.test(source))
const body=source.replace(pattern,'$1[\n'+data.map(x=>JSON.stringify(x)).join(',\n')+'\n]$2')
if(sample)fs.writeFileSync(path.join(dir,'kings.html'),body.replace('../../../assets','../../assets'))
else{
    assert.equal(cast.length,50)
    assert.equal(hurt.length,20)
    for(const name of ['kings.mp4','kings-hurt.mp4'])fs.copyFileSync(path.join(dir,name),path.join(docs,name))
    fs.writeFileSync(page,body)
}
console.log(cast.length+' casts, '+hurt.length+' reactions, '+(sample?'build preview':page))
