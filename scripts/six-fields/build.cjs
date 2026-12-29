// Pack the production paper sheets and TS samplers. No art-preview combat
// stats are copied. Serve this directory only, never the project root.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict')
const dep=require('../medium-roster/deps.cjs'), sharp=dep('sharp'), ts=dep('typescript')
const [out,origin]=process.argv.slice(2)
const root=path.resolve(__dirname,'../..'),res=root+'/assets/resources/'
const read=name=>fs.readFileSync(name,'utf8')
const json=name=>JSON.parse(read(res+name+'.json'))
const embed=name=>{
    const src=read(root+'/assets/scripts/app/module/pve/'+name+'.ts')
    const js=ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS}}).outputText
    return '((exports)=>{'+js+'})(api);\n'
}
const api={},runtime=embed('MediumRosterTrial')+embed('SixFieldsTrial')
new Function('api',runtime)(api)
const films={},pictures={},grids={}
async function pack(key,file){
    const source=res+file+'.png'
    const buf=fs.readFileSync(source)
    pictures[key]=key+'.webp'
    await sharp(buf).webp({quality:88,alphaQuality:99}).toFile(path.join(out,pictures[key]))
    return [buf.readUInt32BE(16),buf.readUInt32BE(20)]
}
async function loadActor(id,medium){
    const paths=api.mediumArt(id)
    const film=films[id]=json(paths.film)
    const pages=film.sizes=[]
    for(let i=0;i<film.pages;i++) pages.push(await pack(id+'_'+i,paths.film+'_'+i))
    for(const [p,x,y,w,h,px,py] of film.frames){
        assert(Number.isFinite(px+py)&&x>=0&&y>=0&&w>0&&h>0&&x+w<=pages[p][0]&&y+h<=pages[p][1],'frame '+id)
    }
    if(!medium)return
    // Link the first trial's original clip names without resampling its frames.
    const c=film.clips
    if(c.tidePalm0)for(const [to,from] of Object.entries({
        strike:'tidePalm',storm:'tideSea',brightStrike:'brightPalm',brightStorm:'brightSea'
    }))for(let i=0;i<3;i++)c[to+i]=c[from+i]
    for(const awake of [false,true]){
        const m=api.mediumClips(awake)
        const keys=[m.idle,m.hurt,m.fall,m.awaken,...[0,1,2].flatMap(i=>[m.normal+i,m.ultimate+i])]
        for(const k of keys)assert(c[k]?.length>1&&c[k].every(i=>film.frames[i]),id+' '+k)
    }
    await pack(id+'icon',paths.icon)
    for(const kind of ['circle','ward','wave']){
        const size=await pack(id+kind,paths[kind])
        const old=!!c.tidePalm0
        grids[id+kind]=old?(kind==='wave'?[4,2]:[1,1]):[4,3]
        assert(size.every((n,i)=>n%grids[id+kind][i]===0),id+' '+kind)
    }
}
async function main(){
    const cfg=await (await fetch(origin+'/api/config')).json()
    const ids=cfg.medium.map(h=>h.id)
    assert.equal(new Set(ids).size,6)
    for(const id of cfg.default.team)await loadActor(id,false)
    for(const id of ids)await loadActor(id,true)
    await pack('back','inkStage/moonFerry')
    const styles=Object.fromEntries(json('json/modu_styles').map(h=>[h.id,h]))
    const data=JSON.stringify({films,styles,report:{heroes:[]},seats:{
        1:[515,387,157],2:[348,286,142],3:[339,495,146],7:[120,286,142],9:[115,493,150]
    },stage:json('json/modu_stage')[0],pictures,grids}).replace(/</g,'\\u003c')
    const cinema=process.argv.includes('--cinema')?
        await require('../combat11/director/assemble.cjs')({root,serverRoot:process.env.SERVER_ROOT||path.resolve(root,'../due-server')}):
        'const cinema=null;\n'
    const content='const api={};'+runtime+'\nconst data='+data+';\n'+read(__dirname+'/../medium-roster/player-stage.js')+'\n'+read(__dirname+'/pair.js')+'\n'+cinema+read(__dirname+'/player.js')
    const html=read(__dirname+'/index.html').replace('/*SIX*/',()=>content)
        .replace('/*FONT*/',()=>fs.readFileSync(res+'inkStage/FerryKai.ttf').toString('base64'))
    fs.writeFileSync(path.join(out,'index.html'),html)
    console.log('Six fields',cfg.channel[0].version,'films',Object.keys(films).length,'sheets',Object.keys(pictures).length)
}
main().catch(e=>{console.error(e);process.exitCode=1})
