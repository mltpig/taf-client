// BRUSH_URL=http://127.0.0.1:18473/ node docs/modu/brush/pixel/passages/check.cjs
// Check real entrance, landing and scroll transforms in isolated browser sessions.
const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18473/'
const out=process.env.BRUSH_OUT
if(out)fs.mkdirSync(out,{recursive:true})
const root=path.resolve(__dirname,'../../../../../assets/resources/inkScroll')
const widths={pixelHull:600,pixelLamp:104,pixelPool:216}
for(let chapter=1;chapter<=9;chapter++)widths['passage'+chapter]=1774
for(const [key,width] of Object.entries(widths)){
    const ext=key.startsWith('passage')?'.jpg':'.png'
    const m=JSON.parse(fs.readFileSync(path.join(ext==='.jpg'?path.resolve(root,'../inkStage'):root,key+ext+'.meta')))
    const f=m.subMetas[key]
    assert.equal(m.filterMode,'bilinear',key)
    assert.equal(m.width,width,key)
    assert.deepEqual([f.rawTextureUuid,f.width,f.height,f.rawWidth,f.rawHeight],[m.uuid,width,m.height,width,m.height],key)
}
async function check(browser,chapter,rivers,trial){
    const key=[chapter,rivers?'river':'fixed',trial?'trial':'story'].join('-')
    const [width,height]=[[1280,720],[844,390],[667,375]][(chapter-1)%3]
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message.slice(0,300)))
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    async function shot(stage){
        if(out)await page.screenshot({path:out+'/'+key+'-'+stage+'.png'})
    }
    try{
        await page.goto(url)
        await page.waitForFunction(()=>window.__require&&window.cc&&cc.director.getScene()?.name==='login'&&__require('HeroManager').default.heroData.length===__require('SmithRoster').released?.length&&__require('AssetManager').default.getPrefab('awardPanel'))
        await page.evaluate(({chapter,rivers,trial})=>{
            const mod=k=>__require(k).default
            mod('PlayerManager').initOutLine()
            window.scene=()=>mod('GameManager').getFM()?.brush
            const {books,trials}=__require('BrushTypes')
            const book=books[chapter-1],brush={chapter,rivers,team:[10001,10010,10006,10007],pact:'none'}
            if(trial)brush.trial=trials.find(t=>t.chapter===chapter).id
            mod('GameUtils').loadScene({name:'pve',type:1,mapId:String(book.mapId),waveId:String(book.waveId),customData:{brush}})
        },{chapter,rivers,trial})
        await page.waitForFunction(()=>scene()?.hud&&scene().painting?.getComponent(cc.Sprite)?.spriteFrame)
        await page.waitForFunction(expected=>{
            const keys=new Map(scene().canvas.getComponentsInChildren(cc.Sprite).map(s=>[s.spriteFrame?.name,s.spriteFrame?.getTexture()?.width]))
            return ['pixelPool','pixelHull','pixelLamp','passage'+scene().plan.chapter].every(k=>keys.get(k)===expected[k])
        },widths,{timeout:13000})
        if(!trial&&out){
            await page.waitForTimeout(350)
            await shot('ready')
        }
        await page.waitForFunction(()=>{
            const s=scene(),g=s.scroll.node.getChildByName('ScrollGrid')
            return g?.activeInHierarchy&&g.childrenCount===new Set([...s.mapView.roads,...s.mapView.towers]).size
        })
        const entrances=await page.evaluate(()=>{
            const s=scene(),grid=()=>s.scroll.node.getChildByName('ScrollGrid')
            if(!s.painting.activeInHierarchy||!grid()?.activeInHierarchy)throw Error('painted state')
            if(s.painting.getComponent(cc.Sprite).spriteFrame.name!=='passage'+s.plan.chapter)throw Error('wrong scene')
            if(s.rivers){
                s.togglePaper()
                if(s.painting.activeInHierarchy||!grid()?.activeInHierarchy)throw Error('plain state')
                s.togglePaper()
                s.workshop.recommend()
                const err=s.workshop.go()
                if(err)throw Error(err)
            }else s.startFight()
            const at=(n,p)=>n.convertToWorldSpaceAR(cc.v2(p.x,p.y))
            if(at(s.canvas,s.boat).sub(at(s.harbor.lamp.ferry,cc.v2())).mag()>3)throw Error('ship alignment')
            const mouths=new Set()
            for(const p of s.paths){
                const id=JSON.parse(s.fm.getCacheMap(String(p)).data)[0],gate=s.scroll.entrances.get(id)
                if(!gate||at(gate.node,cc.v2()).sub(at(s.canvas,s.point(p,0))).mag()>1)throw Error('mouth '+p)
                const cargo=s.plan.chapter===7&&(p<910005||p>910008)
                const keys=gate.node.children.map(n=>n.name)
                const kind=cargo?'Origin':'inkScroll/pixelPool'
                if(keys.filter(k=>k===kind).length!==1||keys.length!==3)throw Error('Unexpected source art '+p+' '+keys)
                mouths.add(id)
            }
            const frame=s.painting.getBoundingBoxToWorld()
            if(Math.abs(frame.width-cc.winSize.width)>1)throw Error('width '+frame.width+' vs '+cc.winSize.width)
            return mouths.size
        })
        await page.waitForFunction(()=>scene().started&&scene().enemies.length>0&&scene().heroes.length>0)
        if(!trial&&out){
            await page.waitForTimeout(600)
            await shot('battle')
        }
        assert.deepEqual(errors,[])
        console.log(key,width+'x'+height,entrances,'sources OK')
    }catch(e){await shot('error');console.error(key,errors.slice(-2));throw e}
    finally{await page.close()}
}
async function main(){
    const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    const chapters=(process.env.BRUSH_RUNS||'1,2,3,4,5,6,7,8,9').split(',').map(Number)
    try{
        for(const trial of [false,true])
            for(const chapter of chapters)await check(b,chapter,!process.argv.includes('--fixed'),trial)
    }finally{await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
