// Check every chapter and trial in both brush layouts in an offline Web Mobile build.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const url=process.env.BRUSH_URL || 'http://127.0.0.1:18263/'
const out=process.env.XUAN_OUT || '/tmp/modu-xuan'
fs.mkdirSync(out,{recursive:true})

async function check(browser, chapter, rivers, trial) {
    const key=[rivers?'rivers':'brush',trial?'trial':'book',chapter].join('-')
    const [width,height]=[[1280,720],[667,375],[1600,720]][(chapter-1)%3]
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    try {
        await page.goto(url)
        await page.waitForFunction(()=>window.__require && window.cc && cc.director.getScene()?.name==='login' &&
            __require('HeroManager').default.heroData.length===32 && __require('AssetManager').default.getPrefab('awardPanel'))
        await page.evaluate(({chapter,rivers,trial})=>{
            const mod=k=>__require(k).default
            mod('PlayerManager').initOutLine()
            window.scene=()=>mod('GameManager').getFM()?.brush
            const {books,trials}=__require('BrushTypes')
            const book=books[chapter-1]
            const brush={chapter,team:[10001,10010,10006,10007],pens:['prison','reverse'],pact:'none',rivers}
            if(trial)brush.trial=trials.find(t=>t.chapter===chapter).id
            mod('GameUtils').loadScene({name:'pve',type:1,mapId:String(book.mapId),waveId:String(book.waveId),customData:{brush}})
        },{chapter,rivers,trial})
        await page.waitForFunction(()=>scene()?.hud)
        const paper=()=>page.evaluate(()=>{
            const s=scene(), bg=cc.find('Canvas/gameBg')
            if(s.scroll.paper!==bg || !bg.activeInHierarchy || bg.opacity!==255)throw Error('missing paper')
            if(bg.width<cc.winSize.width-1 || bg.height<cc.winSize.height-1)throw Error('cropped paper')
            const old=cc.find('Canvas').getComponentsInChildren(cc.Sprite).filter(sp=>sp.node.activeInHierarchy &&
                /^(bank[1-9]|river[1-9]|pavilion|gallery)$/.test(sp.spriteFrame?.name))
            if(old.length)throw Error('legacy illustrations '+old.map(sp=>sp.spriteFrame.name))
            return bg.getComponent(cc.Sprite).spriteFrame.name
        })
        assert.equal(await paper(),'plainXuan')
        if(chapter<=3)await page.screenshot({path:out+'/'+key+'-ready.png'})
        await page.evaluate(rivers=>{
            const s=scene()
            if(!rivers)return s.startFight()
            s.workshop.recommend()
            const msg=s.workshop.go()
            if(msg)throw Error(msg)
        },rivers)
        await page.waitForFunction(()=>scene().started && scene().enemies.length>0 && scene().heroes.length>0)
        const background=await paper()
        assert.equal(background,'plainXuan')
        const cells=await page.evaluate(()=>{
            const s=scene(),grid=s.scroll.node.getChildByName('ScrollGrid')
            if(!grid?.activeInHierarchy || !grid.opacity || s.scroll.positions.activeInHierarchy)
                throw Error('battle must retain the grid and hide placement stamps')
            const pending=new Set([...s.mapView.roads,...s.mapView.towers].map(id=>{
                const p=s.fm.getCachPos(id)
                return p.x+','+p.y
            }))
            for(const cell of grid.children){
                if(!cell.activeInHierarchy || !cell.opacity || !cell.getComponent(cc.Sprite)?.spriteFrame ||
                    cell.width!==75 || cell.height!==75 || !pending.delete(cell.x+','+cell.y))
                    throw Error('invisible, duplicate or misplaced cell')
            }
            if(pending.size || !grid.childrenCount)throw Error('incomplete grid')
            return grid.childrenCount
        })
        if(chapter<=3){
            await page.waitForTimeout(900)
            await page.screenshot({path:out+'/'+key+'-battle.png'})
        }
        assert.deepEqual(errors,[])
        console.log(key,width,height,background,cells)
        return {key,width,height,background,cells}
    } catch(err) {
        await page.screenshot({path:out+'/'+key+'-failed.png'}).catch(()=>{})
        console.error(key,errors)
        throw err
    } finally { await page.close() }
}
;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    const rows=[]
    try {
        for(const rivers of [true,false])for(const trial of [false,true])for(let i=1;i<=9;i++)
            rows.push(await check(browser,i,rivers,trial))
        fs.writeFileSync(out+'/brush-paper.json',JSON.stringify(rows,null,2)+'\n')
    } finally { await browser.close() }
})().catch(err=>{console.error(err);process.exitCode=1})
