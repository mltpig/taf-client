// Offline export. Regenerate after changing either server configuration or art.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process'),ts=require('typescript')
const {loadImage,createCanvas}=require(require.resolve('@napi-rs/canvas',{paths:[
    __dirname,require('node:os').homedir()+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node'
]}))
const root=path.resolve(__dirname,'../..'),res=root+'/assets/resources/'
const read=name=>fs.readFileSync(__dirname+'/'+name,'utf8')
const json=name=>JSON.parse(fs.readFileSync(res+name+'.json'))
const source=read('../../assets/scripts/app/module/pve/TinglanTrial.ts')
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText
const api={}
new Function('exports',code)(api)
const art=api.tinglanArt
const report=JSON.parse(execFileSync('go',['run','./cmd/tinglan'],{cwd:root+'/../due-server'}))
assert.deepEqual(json(art.table),[report.hero],'Luban outputs differ')
assert.equal(art.id,report.hero.id)
const styles=Object.fromEntries(json('json/modu_styles').map(s=>[s.id,s]))
const films={},pics={}
async function picture(key,name,ext='png'){
    const bytes=fs.readFileSync(res+name+'.'+ext)
    if(ext!=='png'||key==='icon'){
        pics[key]='data:image/'+(ext==='jpg'?'jpeg':ext)+';base64,'+bytes.toString('base64')
        return
    }
    // Lossy RGB, real alpha and unchanged pixel coordinates in the offline copy.
    const img=await loadImage(res+name+'.'+ext),sheet=createCanvas(img.width,img.height)
    sheet.getContext('2d').drawImage(img,0,0)
    pics[key]='data:image/webp;base64,'+sheet.toBuffer('image/webp',91).toString('base64')
}
async function build(){
    const ids=new Set(report.battles.flatMap(b=>b.units.map(u=>Math.abs(u.id))))
    for(const id of ids){
        const key=id===art.id?art.film:'inkFilms/'+id
        const film=films[id]=json(key)
        for(let i=0;i<film.pages;i++)await picture(id+'_'+i,key+'_'+i)
        if(id!==art.id)for(const name of [...styles[id].routine,styles[id].finisher]){
            for(let i=0;i<3;i++)assert(film.clips[name+i],id+' '+name+i)
        }
    }
    await picture('back','inkStage/moonFerry')
    for(const key of ['circle','wave','ward','stand','icon','portrait']){
        await picture(key,art[key],key==='portrait'?'jpg':'png')
    }
    const stage=json('json/modu_stage')[0]
    const payload=JSON.stringify({report,styles,stage,films,pics}).replace(/</g,'\\u003c')
    const html=read('trial.html').replace('/*TRIAL*/',()=>
        'const api={};((exports)=>{'+code+'})(api);\nconst data='+payload+';\n'+read('stage.js')+'\n'+read('controls.js'))
    const dest=path.resolve(process.argv[2]||root+'/build/tinglan/江听澜试阵.html')
    fs.mkdirSync(path.dirname(dest),{recursive:true})
    fs.writeFileSync(dest,html)
    console.log(dest,(fs.statSync(dest).size/1048576).toFixed(2),'MiB')
}
build().catch(e=>{console.error(e);process.exitCode=1})
