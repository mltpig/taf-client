// Package the tested file with an offline illustrated index of its evidence.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const dep=require('./deps.cjs'),{chromium}=dep('playwright-core'),sharp=dep('sharp')
const root=path.resolve(__dirname,'../..'),build=root+'/build/medium-roster/'
const target=path.resolve(process.argv[2]||build+'验收包')
const src=root+'/docs/modu/journey/',proof=src+'10-evidence/'
const assets=root+'/assets/resources/'
const report=JSON.parse(fs.readFileSync(build+'战报.json'))
const audit=JSON.parse(fs.readFileSync(proof+'play/audit.json'))
const tones=['#ffa471','#dfafff','#8bebb9','#ffdb65','#addcff']
async function placed(file,width){
    const buf=await sharp(assets+file+'.png').resize(width).webp({quality:94}).toBuffer()
    return 'data:image/webp;base64,'+buf.toString('base64')
}
async function main(){
    fs.mkdirSync(target,{recursive:true})
    for(const file of ['五位通灵师试阵.html','战报.json','五位通灵师实录.mp4'])fs.copyFileSync(build+file,target+'/'+file)
    fs.cpSync(proof,target+'/验收图',{recursive:true})
    fs.copyFileSync(src+'10-art/prompts.json',target+'/原画提示词.json')
    // Evidence travels with the player. Links into the two repositories
    // still resolve to their working copies on the development machine.
    const notes=fs.readFileSync(src+'10-heroes.md','utf8').replace(/\]\(([^)]+)\)/g,(_,url)=>{
        if(url.startsWith('10-evidence/'))return '](验收图/'+url.slice('10-evidence/'.length)+')'
        if(url==='10-art/prompts.json')return '](原画提示词.json)'
        return ']('+path.resolve(src,url)+')'
    })
    fs.writeFileSync(target+'/制作与复跑.md',notes)
    if(fs.existsSync(build+'logs'))fs.cpSync(build+'logs',target+'/复跑记录',{recursive:true})
    const cards=[]
    for(const [i,h] of report.heroes.entries()){
        const a=audit.find(r=>r.id===h.id)
        assert.equal(a.gallery,96)
        assert.equal(a.version,report.version)
        const link=(key,label)=>'<a href="验收图/play/'+h.id+'-'+key+'.jpg">'+label+(a.seq[key]?' · '+a.seq[key]:'')+'</a>'
        const full=await placed('inkOriginals/'+h.id+'-stand',720)
        cards.push('<article style="--hue:'+tones[i]+';--pos:'+25*i+'%"><section>'+
            '<div class="plate"><img src="'+full+'" alt="'+h.name+'"></div>'+
            '<h2>'+h.name+'</h2><p>'+h.spirit+'<span>◆</span>'+h.ultimate+'</p></section>'+
            '<aside>'+link('book','图鉴')+'<a href="验收图/'+h.id+'-film.jpg">原画 · 96</a>'+
            [['gain','加速'],['awake','开阵'],['group','群攻'],['field','阵效'],['fall','退场'],['linger','留阵']].map(pair=>link(...pair)).join('')+'</aside></article>')
    }
    const html=fs.readFileSync(__dirname+'/review.html','utf8')
        .replaceAll('/*MOON*/',await placed('inkStage/moonFerry',1600))
        .replace('<!--VERSION-->',report.version)
        .replace('<!--HEROES-->',cards.join(''))
    const index=target+'/验收图册.html'
    fs.writeFileSync(index,html)
    const browser=await chromium.launch({channel:'chrome',headless:true})
    try{
        const page=await browser.newPage({viewport:{width:1800,height:1300},offline:true})
        await page.goto(pathToFileURL(index).href)
        await page.evaluate(async()=>{await document.fonts.ready;await Promise.all(Array.from(document.images,i=>i.decode()))})
        const files=await page.evaluate(()=>Array.from(document.links,a=>a.getAttribute('href')))
        for(const f of files)assert(fs.statSync(path.join(target,f)).size>0,f)
        const height=await page.evaluate(()=>Math.ceil(document.querySelector('section').getBoundingClientRect().bottom)+26)
        await page.screenshot({path:proof+'五侠图鉴.jpg',type:'jpeg',quality:95,clip:{x:0,y:0,width:1800,height}})
        fs.copyFileSync(proof+'五侠图鉴.jpg',target+'/验收图/五侠图鉴.jpg')
        for(const width of [390,768,1280]) {
            await page.setViewportSize({width,height:844})
            assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        }
        console.log(files.length,'evidence links verified',target)
    }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
