// Exercise the visible action captions through real taps in an offline Creator Web Mobile build.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18263/'
const out=process.env.ACTION_OUT||'/tmp/modu-actions-check'
fs.mkdirSync(out,{recursive:true})

async function check(browser,width,height){
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
    const errors=[]
    page.setDefaultTimeout(10000)
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    const wait=n=>page.waitForFunction(k=>!!window.find(k),n)
    const shot=async name=>{
        await page.waitForTimeout(210)
        await page.screenshot({path:out+'/'+width+'-'+name+'.png'})
    }
    async function tap(name,caption){
        await wait(name)
        if(name==='lineBtn'||name==='okBtn')await page.waitForTimeout(430)
        const {x,y,label}=await page.evaluate(k=>{
            const n=find(k),p=n.convertToWorldSpaceAR(cc.v2())
            const label=n.getComponentsInChildren(cc.Label).filter(l=>l.node.activeInHierarchy).map(l=>l.string).join(' ')
            return {x:p.x*innerWidth/cc.winSize.width,y:(1-p.y/cc.winSize.height)*innerHeight,label}
        },name)
        if(caption)assert(label.includes(caption),name+' '+label)
        assert(x>0&&y>0&&x<width&&y<height,name)
        await page.touchscreen.tap(x,y)
        await page.waitForTimeout(352)
    }
    try{
        await page.goto(url)
        await page.waitForFunction(()=>window.__require&&window.cc&&cc.find('Canvas/lineBtn')?.activeInHierarchy&&__require('AssetManager').default.getPrefab('awardPanel'))
        await page.evaluate(()=>{
            window.find=(name,n=cc.find('Canvas'))=>{
                if(!n?.activeInHierarchy)return
                if(n.name===name)return n
                for(const child of n.children){const r=find(name,child);if(r)return r}
            }
        })
        await tap('lineBtn','离线进入')
        await tap('okBtn')
        await wait('全服聊天')
        await shot('home')
        await tap('moreBtn','领奖·设置')
        await shot('more')
        await tap('ruleBtn','新手帮助')
        await wait('tipsLayer')
        await shot('guide')
        assert(await page.evaluate(()=>{
            const body=find('tipsLayer').getComponentInChildren(cc.RichText)
            const bg=body.node.parent
            return body.string.includes('自动布阵')&&body.node.y-body.node.height>=-bg.height/2+12
        }),'guide fits inside its panel')
        await page.touchscreen.tap(25,25)
        await page.waitForTimeout(500)
        if(width===667) {
            for(const [button,caption,panel] of [['adBtn','领取奖励','adLayer'],['exchangeBtn','兑换残影','exchangeLayer'],['setBtn','游戏设置','playLayer']]){
                await tap('moreBtn')
                await tap(button,caption)
                await wait(panel)
                await shot(panel)
                if(panel==='adLayer')await tap('backBtn')
                else{
                    await page.touchscreen.tap(15,height/2)
                    await page.waitForTimeout(520)
                }
            }
            await tap('bookBtn','升级侠客')
            await wait('bookLayer')
            await shot('atlas')
            await tap('runeBtn','秘籍一')
            await tap('rune2Btn','秘籍二')
            await tap('monsterBtn')
            await tap('backBtn')
            for(const [entry,name] of [['mapBtn','经典普通关'],['worldBtn','经典特殊关']]){
                await tap(entry)
                await tap('brushClassic',name)
                await wait('mapLayer')
                if(entry==='mapBtn')await tap('normal2Btn','普通·秘籍二')
                else await tap('special2Btn','特殊·秘籍二')
                assert.equal(await page.evaluate(()=>__require('GameManager').default.runeType),2)
                await shot(entry)
                await tap('backBtn')
            }
        }
        await tap('mapBtn','选择关卡')
        await tap('chapter1')
        await tap('brushBack','回主页')
        await tap('worldBtn','特殊挑战')
        await tap('trial10008')
        await tap('brushBack')
        await tap('brushBtn','固定阵位')
        await tap('brushBack')
        await tap('chapterBtn','开始')
        await shot('plan')
        await tap('brushPens','换技能')
        await shot('skills')
        await tap('brushDone')
        await tap('brushStart','自由布阵')
        await wait('brushSuggest')
        await shot('setup')
        await tap('brushSuggest','自动布阵')
        await tap('brushGo','开战')
        await wait('brushLine')
        await shot('battle')
        await tap('brushRules','帮助')
        await shot('help')
        const guide=await page.evaluate(()=>find('brushModal').getComponentsInChildren(cc.Label).map(l=>l.string))
        for(const s of ['移动','拉线拦敌','收线','提前出怪','画墙拦敌','范围定身'])assert(guide.includes(s),s)
        await tap('brushResume','继续战斗')
        await tap('brushLine','拉线拦敌')
        await shot('line')
        await tap('brushLine','收线')
        assert.deepEqual(errors,[])
        console.log('Passed',width,height)
    }catch(err){
        await shot('failed')
        console.error(errors)
        throw err
    }finally{await page.close()}
}
;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{for(const [w,h] of [[667,375],[1440,720]])await check(browser,w,h)}
    finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
