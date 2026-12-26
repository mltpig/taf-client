// All commands go through the canvas, including an interrupted shift and a drag.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18473/'
const out=process.env.BRUSH_OUT||'/tmp/modu-hud-shift'
fs.mkdirSync(out,{recursive:true})

async function check(browser,width,height){
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
    const cdp=await page.context().newCDPSession(page)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.stack.slice(0,500)))
    page.setDefaultTimeout(18000)
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    const shot=label=>page.screenshot({path:path.join(out,'hud-'+width+'-'+label+'.png')})
    const loc=k=>page.evaluate(k=>window.loc(k),k)
    const tap=async k=>{
        if(typeof k==='string')await page.waitForFunction(k=>!!find(k),k)
        await page.touchscreen.tap(...await loc(k))
        await page.waitForTimeout(100)
    }
    const touch=(type,[x,y]=[])=>cdp.send('Input.dispatchTouchEvent',{
        type,touchPoints:type==='touchEnd'?[]:[{x,y}]
    })
    const labels=()=>page.evaluate(()=>find('BrushHud').getComponentsInChildren(cc.Label)
        .filter(l=>l.node.activeInHierarchy).map(l=>l.string).join(' '))
    const state=()=>page.evaluate(()=>{
        const s=scene(),h=s.heroes[0]
        return {paused:s.fm.isPause,ready:s.shiftReady,auto:s.automatic,
            pos:[h.node.x,h.node.y],boat:[s.boat.x,s.boat.y],
            skill:'brushSkill'+s.plan.team.indexOf(+h.pid)}
    })
    try{
        await page.goto(url)
        await page.waitForFunction(()=>window.__require&&window.cc&&cc.find('Canvas/lineBtn')?.activeInHierarchy&&
            __require('AssetManager').default.getPrefab('awardPanel'))
        await page.evaluate(()=>{
            window.find=(key,n=cc.find('Canvas'))=>{
                if(!n?.activeInHierarchy)return
                if(n.name===key)return n
                for(const child of n.children){const hit=find(key,child);if(hit)return hit}
            }
            window.loc=k=>{
                const n=Array.isArray(k)?scene().canvas:find(k)
                const p=n.convertToWorldSpaceAR(Array.isArray(k)?cc.v2(...k):cc.v2())
                const x=innerWidth*p.x/cc.winSize.width,y=innerHeight*(1-p.y/cc.winSize.height)
                if(x<0||x>=innerWidth||y<0||y>=innerHeight)throw Error('off screen '+k)
                return [x,y]
            }
            window.scene=()=>__require('GameManager').default.getFM()?.brush
        })
        for(const k of ['lineBtn','okBtn','towerMenu','chapterBtn','brushStart','brushSuggest','brushGo']){
            await page.waitForFunction(k=>!!find(k),k)
            await page.waitForTimeout(310)
            await tap(k)
        }
        await page.waitForFunction(()=>scene()?.started&&!!find('brushShift'))
        const a=await state()
        assert(a.auto&&a.ready)
        // A combat-only world transform must not move the touch targets.
        const layout=await page.evaluate(()=>{
            const items=[]
            function add(side,keys){
                for(const key of keys){
                    // Measure the active instruction text rather than transparent brush tips.
                    const n=key==='caption'?scene().hud.caption.node:find(key)
                    if(!n?.activeInHierarchy||!n.opacity||n.width<=0||n.height<=0)throw Error('missing HUD element '+key)
                    // Measure the touch rectangle, excluding any decorative children.
                    const lo=n.convertToWorldSpaceAR(cc.v2(-n.anchorX*n.width,-n.anchorY*n.height))
                    const hi=n.convertToWorldSpaceAR(cc.v2((1-n.anchorX)*n.width,(1-n.anchorY)*n.height))
                    items.push({key,side,left:lo.x,right:hi.x,bottom:lo.y,top:hi.y})
                }
            }
            add('top',['brushLamp','roundStatus','chapterStatus','brushRules','brushInfo','brushSpeed','brushPause'])
            if(find('heroStyle'))throw Error('retired hero art control')
            add('bottom',scene().plan.team.map((_,i)=>'brushSkill'+i))
            add('bottom',['brushGo','brushShift'])
            if(find('brushRush'))add('bottom',['brushRush'])
            if(find('waveNotice'))add('bottom',['waveNotice'])
            if(scene().hud.caption.node.activeInHierarchy)add('bottom',['caption'])
            return {items,w:cc.winSize.width,h:cc.winSize.height}
        })
        const {items,w,h}=layout
        for(const [i,a] of items.entries()){
            assert(a.left>=-.1&&a.right<=w+.1&&a.bottom>=-.1&&a.top<=h+.1,'offscreen '+a.key)
            assert(a.left<a.right&&a.bottom<a.top,'empty button '+a.key)
            const edge={top:h-a.bottom,bottom:a.top,left:a.right,right:w-a.left}
            assert(edge[a.side]<=({top:100,bottom:105,left:172,right:172})[a.side],'blocking play area '+a.key)
            for(const b of items.slice(0,i)){
                const dx=Math.min(a.right,b.right)-Math.max(a.left,b.left)
                const dy=Math.min(a.top,b.top)-Math.max(a.bottom,b.bottom)
                assert(dx<=.1||dy<=.1,'overlap '+a.key+' / '+b.key)
            }
        }
        assert.equal(await page.evaluate(()=>!!find('glyph-move',find('brushShift'))),true)
        assert.match(await page.evaluate(()=>find('movesLeft').getComponentInChildren(cc.Label).string),/^1$/)
        assert.doesNotMatch(await labels(),/分身|落影|笔力|格挡|精防|拉线/)
        assert(await page.evaluate(()=>!find('brushParry')&&!find('brushLine')&&!find('brushAssist')))
        await shot('open')
        await tap(a.skill)
        assert((await state()).paused)
        await page.keyboard.press('Space')
        assert((await state()).paused,'space should not cancel move selection')
        await tap(a.boat)
        assert.match(await labels(),/重选落点/)
        await tap(a.skill)
        assert.deepEqual(await state(),a)
        await tap('brushGo')
        assert(!(await state()).auto)
        await tap('brushShift')
        assert.match(await labels(),/点选画中侠客/)
        await tap(a.skill)
        assert.match(await labels(),/按住预览/)
        await tap('brushShift')
        assert(!(await state()).paused)
        await tap('brushShift')
        await tap(a.skill)
        const target=await page.evaluate(()=>[[-253,5],[-404,-65],[-525,116],[-115,160]]
            .find(x=>!scene().shiftError(scene().heroes[0],cc.v2(...x))))
        assert(target)
        const landing=await loc(target)
        await touch('touchStart',[landing[0]+8,landing[1]])
        await touch('touchMove',landing)
        await page.waitForTimeout(160)
        const stun=await page.evaluate(()=>__require('MartialKit').rankOf(+scene().heroes[0].pid)>=2)
        assert.match(await labels(),stun?/松手震晕圈内敌人/:/松手打击圈内敌人/)
        await shot('aim')
        await touch('touchEnd')
        await page.waitForFunction(()=>!scene().shiftReady&&!scene().fm.isPause)
        await page.waitForFunction(()=>find('movesLeft')?.getComponentInChildren(cc.Label)?.string==='0')
        await shot('landed')
        const b=await state()
        assert(Math.hypot(target[0]-b.pos[0],target[1]-b.pos[1])<5)
        assert(await page.evaluate(()=>scene().heroes.every(h=>scene().heroes.every(other=>
            Math.round(h.node.y)>=Math.round(other.node.y)||h.node.zIndex>other.node.zIndex))),
            'a shifted hero in the foreground was drawn behind a higher row')
        await tap('brushShift')
        assert(!(await state()).paused)
        await touch('touchStart',await loc(b.pos))
        await touch('touchMove',await loc([-295,-175]))
        await touch('touchEnd')
        await page.waitForTimeout(150)
        assert.deepEqual(await state(),b,'dragging a deployed hero bypassed the shared move limit')
        assert.deepEqual(errors,[])
        console.log('Shift passed',width,'auto, invalid landing, cancel, manual, preview and shared move charge')
    }catch(e){
        console.error(errors.slice(0,3))
        await shot('failure')
        throw e
    }finally{await page.close()}
}

async function main(){
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
    try{for(const [w,h] of [[667,375],[844,390],[1280,720]])await check(browser,w,h)}
    finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
