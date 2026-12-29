// Copy the reviewed whole-body drawings and the Luban exposure sheet into
// Creator's resources. No game stats or battle outcomes are baked here.
const fs=require('node:fs'), path=require('node:path'), {randomUUID}=require('node:crypto')
const sharp=require('../../medium-roster/deps.cjs')('sharp')
const root=path.resolve(__dirname,'../../..'), dest=root+'/assets/resources/inkFilms/motion'
function meta(asset,example,extra={}){
    if(fs.existsSync(asset+'.meta'))return
    const template=JSON.parse(fs.readFileSync(root+'/assets/resources/inkFilms'+example+'.meta'))
    fs.writeFileSync(asset+'.meta',JSON.stringify({...template,uuid:randomUUID(),...extra},null,2))
}
async function main(){
    const {data,assets}=await require('./pack.cjs')({serverRoot:process.env.SERVER_ROOT||path.resolve(root,'../due-server'),dir:__dirname})
    fs.mkdirSync(dest,{recursive:true})
    meta(dest,'')
    fs.writeFileSync(dest+'/paper.json',JSON.stringify(data))
    meta(dest+'/paper.json','/10034.json')
    for(const [i,url] of Object.entries(assets)){
        const target=dest+'/'+i+'.png'
        const {width,height}=await sharp(Buffer.from(url.split(',')[1],'base64')).png().toFile(target)
        meta(target,'/10034_0.png',{width,height})
    }
}
main().catch(e=>{console.error(e);process.exitCode=1})
