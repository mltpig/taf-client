// Run from the project root. To check a live Creator build, pass BRUSH_URL.
const fs=require('node:fs'), assert=require('node:assert/strict')
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
const root='assets/resources/'
const sprites=require('./sprites.json')
const manifest=read('docs/modu/stage/inventory.json')
const allFrames=new Set()
for(const [key,item] of Object.entries(sprites)){
    const m=read(root+key+'.meta')
    assert.equal(m.filterMode,'bilinear',key)
    assert.equal(m.packable,false,key)
    assert.deepEqual([m.width,m.height],[item.width,item.height],key)
    const frame=Object.values(m.subMetas)[0]
    assert.equal(frame.rawTextureUuid,m.uuid,key)
    assert.equal(frame.uuid,item.frame,key)
    assert.deepEqual(manifest[key].uuid,[m.uuid,item.frame])
    assert(!allFrames.has(frame.uuid),key)
    allFrames.add(frame.uuid)
    assert(fs.existsSync(__dirname+'/'+item.source.split('#')[0]),item.source)
}
const font=read(root+'inkStage/FerryKai.ttf.meta').uuid
const pixel=read(root+'inkStage/FerryPixel.ttf.meta').uuid
const stale=[pixel]
for(const item of fs.readdirSync(root+'pixelUi').filter(n=>n.endsWith('.png.meta')&&!n.startsWith('hero'))){
    const meta=read(root+'pixelUi/'+item)
    stale.push(meta.uuid,Object.values(meta.subMetas)[0].uuid)
}
for(const folder of ['assets/res/scene',root+'prefab']){
    for(const name of fs.readdirSync(folder,{recursive:true}).filter(f=>/\.(fire|prefab)$/.test(f))){
        const body=fs.readFileSync(folder+'/'+name,'utf8')
        for(const key of stale)assert(!body.includes(key),'old UI texture in '+name)
    }
}
console.log('Smooth UI sprites and source mappings:',allFrames.size,'No serialized pixel controls or font.')
async function web(url){
    const {chromium}=require('playwright-core')
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    const page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true,isMobile:true})
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    try{
        await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
        await page.goto(url)
        await page.waitForFunction(()=>window.__require&&window.cc&&cc.find('Canvas/lineBtn')?.activeInHierarchy&&__require('AssetManager').default.getPrefab('awardPanel'))
        await page.evaluate(()=>{
            const mod=s=>__require(s).default
            mod('PlayerManager').initOutLine()
            mod('GameUtils').loadScene({name:'main',type:0})
            window.lookup=(key,n=cc.find('Canvas'))=>{
                if(!n?.activeInHierarchy)return
                if(n.name===key)return n
                for(const child of n.children){const v=lookup(key,child);if(v)return v}
            }
        })
        const tap=async key=>{
            await page.waitForFunction(k=>!!lookup(k),key)
            const xy=await page.evaluate(k=>{
                const p=lookup(k).convertToWorldSpaceAR(cc.v2())
                return [innerWidth*p.x/cc.winSize.width,innerHeight*(1-p.y/cc.winSize.height)]
            },key)
            await page.touchscreen.tap(...xy)
            await page.waitForTimeout(380)
        }
        const inspect=async(key,required)=>{
            await page.waitForFunction(([key,required])=>{
                const n=lookup(key)
                if(!n)return false
                const used=n.getComponentsInChildren(cc.Sprite).map(c=>c.spriteFrame?._uuid)
                return required.every(uuid=>used.includes(uuid))
            },[key,required.map(i=>i.startsWith('hero')
                ?read(root+'icon/hero/'+i+'.png.meta').subMetas[i].uuid
                :(manifest['inkStage/'+i+'.png']||manifest['inkStage/'+i+'.jpg']).uuid[1])],{timeout:9000})
            const counts=await page.evaluate(([key,font])=>{
                const labels=lookup(key).getComponentsInChildren(cc.Label).filter(l=>l.node.activeInHierarchy)
                return [labels.filter(l=>l.font?._uuid===font).length,labels.length]
            },[key,font])
            console.log(key,counts[0]+'/'+counts[1],'labels with Ferry Kai',required.join(' '))
            assert(counts[0]>0,'no loaded WenKai face in '+key)
        }
        await page.waitForFunction(()=>lookup('全服聊天'))
        await inspect('Canvas',['theatreHome','moonAction','moonAtlas','moonMask','moonChat','moonKnight','moonBrush','moonFlower','moonCoin','moonSoul'])
        await tap('mapBtn')
        await inspect('BrushBook',Array.from({length:9},(_,i)=>'leaf'+(i+1)))
        await tap('chapter1')
        const portraits=['hero10001','hero10010','hero10006','hero10007']
        await inspect('BrushBook',['theatreRiver','moonTab','moonAction','moonRing',...portraits])
        await tap('brushStart')
        await inspect('BrushAtelier',['moonPanel','moonTab','moonSeal',...portraits])
        await tap('brushSuggest')
        await tap('brushGo')
        await inspect('BrushHud',['moonWing','moonPlate','moonRing','moonAction','moonSword','moonMove','moonDrum','moonScroll','routeLamp',...portraits])
        assert.deepEqual(errors,[])
    }finally{await browser.close()}
}
if(process.env.BRUSH_URL)web(process.env.BRUSH_URL).catch(e=>{console.error(e);process.exitCode=1})
