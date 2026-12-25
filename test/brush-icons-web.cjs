// Touch the actual icon on each control with all Cocos labels hidden.
// This checks hit areas and scene transitions, not human comprehension.
const {chromium}=require('playwright-core')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18473/'
const out=process.env.BRUSH_OUT||'/tmp/modu-icons'
fs.mkdirSync(out,{recursive:true})

async function play(browser,width,height){
    const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    const shot=async name=>{
        await page.waitForTimeout(280)
        await page.screenshot({path:out+'/'+width+'-'+name+'.png'})
    }
    await page.goto(url)
    await page.waitForFunction(()=>window.cc&&cc.find?.('Canvas/lineBtn')?.activeInHierarchy&&
        window.__require&&__require('AssetManager').default.getPrefab('awardPanel'))
    await page.evaluate(()=>{
        window.scene=()=>__require('GameManager').default.getFM()?.brush
        window.find=(key,n=cc.find('Canvas'))=>{
            if(!n?.activeInHierarchy)return
            if(n.name===key)return n
            for(const c of n.children){const v=find(key,c);if(v)return v}
        }
    })
    const wait=key=>page.waitForFunction(key=>!!find(key),key)
    async function tap(key,icon){
        await wait(key)
        const [x,y]=await page.evaluate(({key,icon})=>{
            const button=find(key),node=icon?find('glyph-'+icon,button):button
            if(!node||!node.opacity||icon&&!node.getComponent(cc.Graphics)?.enabledInHierarchy)
                throw Error('Missing visible '+icon+' on '+key)
            const p=node.convertToWorldSpaceAR(cc.v2())
            return [innerWidth*p.x/cc.winSize.width,innerHeight*(1-p.y/cc.winSize.height)]
        },{key,icon})
        assert(x>0&&x<width&&y>0&&y<height,key+' outside viewport')
        await page.touchscreen.tap(x,y)
        await page.waitForTimeout(160)
    }
    try{
        await shot('welcome')
        await tap('lineBtn')
        await wait('okBtn')
        await page.waitForTimeout(380)
        await tap('okBtn')
        await wait('chapterBtn')
        await shot('home')
        const current=()=>page.evaluate(()=>Array.from({length:9},(_,i)=>i+1)
            .filter(i=>find('moonSeal',find('ferryPin'+i))))
        for(let i=1;i<=9;i++){
            await tap('ferryPin'+i)
            assert.deepEqual(await current(),[i])
            assert(await page.evaluate(i=>find('chapterBtn').getComponentsInChildren(cc.Label)
                .some(l=>l.string===__require('BrushTypes').books[i-1].name),i))
        }
        await tap('ferryTeam','swap')
        await tap('atlasHero10002')
        await tap('atlasTeamDone')
        await tap('ferryDeploy','play')
        await page.waitForFunction(()=>scene()?.workshop?.open)
        assert.deepEqual(await page.evaluate(()=>[scene().plan.chapter,scene().plan.team[0]]),[9,10002])
        await tap('brushWorkExit')
        await tap('brushWorkLeave')
        await wait('ferryPin9')
        assert.deepEqual(await current(),[9])
        await tap('ferryTeam','swap')
        await tap('atlasHero10001')
        await tap('atlasTeamDone')
        await tap('ferryPin1')
        await tap('atlasHelp')
        await tap('atlasGuideDone')
        await page.evaluate(()=>{
            const hide=()=>{
                const canvas=cc.find('Canvas')
                if(canvas)for(const l of canvas.getComponentsInChildren(cc.Label))l.enabled=false
            }
            cc.director.on(cc.Director.EVENT_AFTER_UPDATE,hide)
            hide()
        })
        await tap('huntMenu','swords')
        await wait('huntStart')
        await tap('inkBack','back')
        await tap('inkMenuBtn','drop')
        await tap('inkHero10010')
        await wait('jadeAuto')
        await shot('point-no-labels')
        await tap('inkBack','back')
        await page.waitForFunction(()=>!find('BrushBook'))
        await tap('chapterBtn','info')
        await tap('chapter2')
        await wait('inkScroll/river2')
        await tap('chapter1')
        await wait('inkScroll/river1')
        await shot('map-no-labels')
        if(width===667){
            const equipped=()=>page.evaluate(()=>__require('InkEvolution').ledger().bag.filter(x=>x.owner===10010).length)
            await tap('brushEvolution','drop')
            await tap('inkHero10010')
            assert.equal(await equipped(),0)
            await tap('jadeAuto')
            assert.equal(await equipped(),await page.evaluate(()=>__require('ModuTables').tables.jade.starter))
            await tap('socket0')
            await tap('jadeWear')
            assert.equal(await equipped(),await page.evaluate(()=>__require('ModuTables').tables.jade.starter-1))
            await shot('jade-no-labels')
            await tap('inkBack','back')
        }
        if(width===844){
            await tap('brushBack','back')
            await tap('ferryDeploy','play')
        }else await tap('brushStart','play')
        await page.waitForFunction(()=>scene()?.workshop?.open)
        assert.equal(await page.evaluate(()=>scene().heroes.length),0)
        await shot('deploy-no-labels')
        await tap('brushGo','play')
        await page.waitForFunction(()=>scene()?.started&&scene().heroes.length>0)
        await shot('battle-no-labels')
        await tap('brushPause','pause')
        await tap('brushResume','play')
        await tap('brushSpeed','speed')
        await tap('brushSpeed','speed')
        await page.waitForFunction(()=>scene().wave>=2||scene().fm.isPause||scene().ended,null,{timeout:90000})
        assert(await page.evaluate(()=>scene().wave>=2&&!scene().fm.isPause&&!scene().ended&&
            !scene().workshop.open&&!find('brushModal')&&!scene().hud.offer&&!scene().hud.choose))
        await shot('next-wave-no-labels')
        assert.deepEqual(errors,[])
        console.log(width+'×'+height+' passed: labels off, portraits, route, automatic setup, pause and continuous waves')
    }catch(e){
        await shot('error')
        if(errors.length)console.error(errors.slice(0,3))
        throw e
    }finally{await page.close()}
}
async function main(){
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{
        for(const [width,height] of [[844,390],[667,375]])await play(browser,width,height)
    }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
