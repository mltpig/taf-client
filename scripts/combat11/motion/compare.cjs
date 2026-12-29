// Build a self-contained close-up of the same MR8 actions on both sides.
// Usage: node compare.cjs http://127.0.0.1:PORT out.html
const fs=require('node:fs'),path=require('node:path')
const {root,serverRoot,dep,load,sample,runtime,read}=require('./trial.cjs')
const sharp=dep('sharp')
async function main(){
    const {cfg,report,pack}=await load(process.argv[2])
    const raw=await report(sample)
    const {data:direction}=await require('../director/pack.cjs')({root,serverRoot})
    const resources='assets/resources/'
    const json=name=>JSON.parse(read(resources+name+'.json'))
    const pictures={},films={}
    async function sheet(key,name){
        const img=sharp(path.join(root,resources,name+'.png'))
        const {width,height}=await img.metadata()
        pictures[key]='data:image/webp;base64,'+(await img.webp({quality:88,alphaQuality:99}).toBuffer()).toString('base64')
        return [width,height]
    }
    await sheet('back','inkStage/moonFerry')
    for(const id of [10001,10002]){
        const film=films[id]=json('inkFilms/'+id)
        film.sizes=[]
        for(let i=0;i<film.pages;i++)film.sizes.push(await sheet(id+'_'+i,'inkFilms/'+id+'_'+i))
    }
    const data={films,styles:Object.fromEntries(json('json/modu_styles').map(a=>[a.id,a])),
        report:{numbers:cfg.numbers,heroes:[]},stage:json('json/modu_stage')[0],pictures,
        seats:{1:[515,387,157],2:[348,286,142],3:[339,495,146],7:[120,286,142],9:[115,493,150]}}
    const bundle=JSON.stringify({data,cfg,raw,pack,direction}).replace(/</g,'\\u003c')
    const code=['const api={},images={};',runtime,'const {data,cfg,raw,pack,direction}='+bundle+';',
        read('scripts/medium-roster/player-stage.js'),read('scripts/combat11/motion/index.js'),
        read('scripts/combat11/director/timing.js'),read('scripts/combat11/motion/player.js')].join('\n')
    const dst=path.resolve(process.argv[3])
    fs.mkdirSync(path.dirname(dst),{recursive:true})
    fs.writeFileSync(dst,read('scripts/combat11/motion/compare.html').replace('/*PLAYER*/',()=>code))
    console.log('MR8',dst,fs.statSync(dst).size,'bytes')
}
main().catch(e=>{console.error(e);process.exitCode=1})
