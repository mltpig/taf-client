// Actual touch targets and labels on the running Cocos Web Mobile client.
const {chromium}=require('playwright-core')
const fs=require('node:fs'), assert=require('node:assert/strict')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18351/'
const out=process.env.ACTION_OUT||'/tmp/ferry-pixel'
fs.mkdirSync(out,{recursive:true})
async function check(browser,width,height){
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
    page.setDefaultTimeout(12500)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.stack.slice(0,580)))
    let connected=false
    await page.route('**/*',r=>{
        const request=r.request()
        if(request.url().startsWith(url))return r.continue()
        if(!connected||!request.url().includes('/api/v1/'))return r.abort()
        // Only test the local button state. Do not send credentials or contact a server.
        const headers={'access-control-allow-origin':'*','access-control-allow-headers':'content-type, authorization'}
        if(request.method()==='OPTIONS')return r.fulfill({headers,status:204})
        const time=Date.now()
        return r.fulfill({headers,json:{status:0,data:{
            uid:'demo',guestKey:'demo',token:'demo',time,expiresAt:time+100000,verNum:0,ver:'1'
        }}})
    })
    async function shot(title){
        await page.waitForTimeout(360)
        await page.screenshot({path:out+'/'+width+'-'+title+'.png'})
    }
    async function tap(name){
        await page.waitForFunction(name=>!!findNode(name),name)
        const [x,y]=await page.evaluate(name=>{
            const p=findNode(name).convertToWorldSpaceAR(cc.v2())
            return [innerWidth*p.x/cc.winSize.width,innerHeight*(1-p.y/cc.winSize.height)]
        },name)
        assert(x>1&&y>1&&x<width-1&&y<height-1,name)
        await page.touchscreen.tap(x,y)
        await page.waitForTimeout(440)
    }
    try{
        await page.goto(url)
        await page.waitForFunction(()=>window.__require&&window.cc&&cc.find('Canvas/lineBtn')?.activeInHierarchy&&__require('AssetManager').default.getPrefab('awardPanel'))
        await page.evaluate(()=>{
            window.findNode=(name,n=cc.find('Canvas'))=>{
                if(!n?.activeInHierarchy)return
                if(n.name===name)return n
                for(const c of n.children){const r=findNode(name,c);if(r)return r}
            }
        })
        await page.waitForFunction(()=>findNode('connectionHint')?.getComponent(cc.Label).string)
        await shot('login')
        if(width===844){
            const entry=()=>page.evaluate(()=>['enterPlate','lineBtn'].map(k=>{
                const n=findNode(k),p=n.convertToWorldSpaceAR(cc.v2())
                const sprite=n.getComponent(cc.Sprite)||n.getComponentInChildren(cc.Sprite)
                return [sprite.spriteFrame.name,p.x,p.y]
            }))
            const offline=await entry()
            await tap('loginBtn')
            await page.waitForFunction(()=>findNode('connectionHint').getComponent(cc.Label).string)
            assert.deepEqual(await entry(),offline)
            connected=true
            await tap('loginBtn')
            await page.waitForFunction(()=>findNode('txtLoad').getComponent(cc.Label).string==='进入游戏')
            assert.deepEqual(await entry(),offline.map(([,x,y],i)=>[offline[1-i][0],x,y]))
            await shot('online-mock')
            connected=false
        }
        await tap('lineBtn')
        await tap('okBtn')
        await page.waitForFunction(()=>findNode('全服聊天'))
        await shot('home')
        const stats=await page.evaluate(()=>{
            const root=cc.find('Canvas')
            const controls=['chapterBtn','brushBtn','mapBtn','worldBtn','bookBtn','moreBtn','chatPanel']
            const visible=root.getComponentsInChildren(cc.Label).filter(l=>l.node.activeInHierarchy)
            const labels=visible.map(l=>l.string)
            if(!labels.includes('布阵守船，抵御 '+__require('BrushTypes').WAVES+' 波'))throw Error(labels.join(' '))
            const rects=controls.map(name=>findNode(name).getBoundingBoxToWorld())
            for(const [i,r] of rects.entries()){
                if(r.xMin<0||r.yMin<0||r.xMax>cc.winSize.width||r.yMax>cc.winSize.height)throw Error(controls[i]+' cropped')
                for(let j=0;j<i;j++)if(rects[j].intersects(r))throw Error(controls[j]+' overlaps '+controls[i])
            }
            if(!findNode('bestWave').getComponent(cc.Label).font)throw Error('missing UI font')
            if(findNode('chatPanel').getSiblingIndex()<=findNode('tray').getSiblingIndex())throw Error('chat obscured')
            if(!labels.includes('开始守渡'))throw Error('missing start button')
            return {width:innerWidth,height:innerHeight,controls,labels}
        })
        await tap('全服聊天')
        await shot('chat')
        await tap('关闭')
        await tap('bookBtn')
        await page.waitForFunction(()=>findNode('bookLayer')?.getComponent(__require('BookLayer').default)?.haveList1?.numItems)
        await shot('collection')
        assert(await page.evaluate(()=>{
            const bg=findNode('bookLayer').getChildByName('gameBg')
            const r=bg.getBoundingBoxToWorld()
            return r.width>=cc.winSize.width-1&&r.height>=cc.winSize.height-1
        }),'book background should cover view')
        await tap('backBtn')
        await tap('brushBtn')
        await page.waitForFunction(()=>findNode('brushStart'))
        await tap('brushBack')
        await tap('startPlate')
        await shot('plan')
        await tap('brushStart')
        await tap('brushSuggest')
        await tap('brushGo')
        await page.waitForFunction(()=>findNode('brushLine'))
        await shot('battle')
        await page.evaluate(()=>__require('GameManager').default.getFM().brush.togglePaper())
        await page.waitForFunction(()=>findNode('ScrollGrid')?.childrenCount>0)
        await shot('grid')
        assert.deepEqual(errors,[])
        console.log(JSON.stringify(stats))
    }catch(e){
        console.error(errors)
        await shot('failed')
        throw e
    }finally{await page.close()}
}
;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{for(const pair of [[667,375],[1440,720],[844,390]])await check(browser,...pair)}
    finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
