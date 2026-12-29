// Run against scripts/pvp-preview.sh with BRUSH_URL and optional BRUSH_SIZE, BRUSH_OUT.
// A fresh guest visits the home panels using touch input. No rewards or messages.
const {loginPage}=require('./account-login.cjs')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const {chromium}=require(require.resolve('playwright-core',{paths:[
    __dirname,path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
]}))
const url=new URL(process.env.BRUSH_URL||'http://127.0.0.1:18652/')
const out=process.env.BRUSH_OUT||path.join(os.tmpdir(),'home-ui-web')
const [width,height]=(process.env.BRUSH_SIZE||'1280x720').split('x').map(Number)
assert.equal(url.hostname,'127.0.0.1','Use a local test preview')
assert(width>0&&height>0,'BRUSH_SIZE must be widthxheight')
fs.mkdirSync(out,{recursive:true})

async function run(browser){
    const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true})
    const errors=[]
    let step='online login'
    page.setDefaultTimeout(22000)
    page.on('pageerror',e=>errors.push(e.stack||e.message))
    page.on('console',m=>{
        if(m.type()==='error'&&!m.text().includes('ERR_FAILED'))errors.push(m.text().slice(0,250))
    })
    // Permit the isolated preview and its profile + chat connection requests only.
    await page.route('**/*',route=>{
        const req=route.request(),u=new URL(req.url())
        if(u.origin===url.origin&&req.method()==='GET')return route.continue()
        if(u.hostname==='127.0.0.1'&&/^\/api\/v1\/(login|getServerTime|story\/profile|jade\/profile|roster\/profile|chat\/ticket)$/.test(u.pathname))
            return route.continue()
        if(req.method()==='POST')errors.push('Unexpected POST '+u.pathname)
        return route.abort()
    })
    await page.addInitScript(()=>{
        window.control=function find(name,n=window.cc?.find?.('Canvas')){
            if(!n?.activeInHierarchy)return
            if(n.name===name)return n
            for(const child of n.children){
                const found=find(name,child)
                if(found)return found
            }
        }
    })
    const wait=(...keys)=>page.waitForFunction(keys=>keys.every(k=>!!control(k)),keys)
    async function checkScenery(icons=[]){
        step='loading ferry scenery and menu icons'
        await page.waitForFunction(keys=>{
            const ready=n=>n?.getComponent(cc.Sprite)?.spriteFrame?.textureLoaded()
            return ready(control('moonFerry'))&&keys.every(k=>{
                const button=control(k)
                return button&&ready(control('item',button))
            })
        },icons)
        const [w,h]=await page.evaluate(()=>{
            const sky=control('moonFerry')
            const corner=sky.convertToWorldSpaceAR(cc.v2(sky.width/2,sky.height/2))
            const center=sky.convertToWorldSpaceAR(cc.v2())
            return [2*(corner.x-center.x)/cc.winSize.width,2*(corner.y-center.y)/cc.winSize.height]
        })
        assert(w>=.999&&h>=.999,'Ferry scenery must cover the viewport')
        assert(Math.abs(w*width/(h*height)-2)<.01,'Ferry scenery stretched')
    }
    const shot=async name=>{
        await page.waitForTimeout(250)
        await page.screenshot({path:path.join(out,name+'.png')})
    }
    const tap=async name=>{
        step='tapping '+name
        await wait(name)
        const [x,y]=await page.evaluate(name=>{
            const p=control(name).convertToWorldSpaceAR(cc.v2())
            return [innerWidth*p.x/cc.winSize.width,innerHeight*(1-p.y/cc.winSize.height)]
        },name)
        assert(x>0&&x<width&&y>0&&y<height,name+' outside viewport at '+[x,y])
        await page.touchscreen.tap(x,y)
    }
    const panels=['playLayer','bookLayer','adLayer','awardLayer','WorldChat','moreMenu']
    const visiblePanels=()=>page.evaluate(keys=>keys.filter(k=>!!control(k)),panels)
    async function visit(entry,panel,close,content,shotName){
        await tap(entry)
        step='opening '+panel+' via '+entry
        await wait(panel,close,...content)
        // The settings layer slides into place before its close button can be tapped.
        if(panel==='playLayer')await page.waitForFunction(()=>control('playLayer').parent.y===0)
        assert.deepEqual(await visiblePanels(),[panel],step)
        await shot(shotName)
        await tap(close)
        step='closing '+panel
        await page.waitForFunction(name=>!control(name)&&!!(control('storyDeploy')||control('ferryDeploy')),panel)
        assert.deepEqual(await visiblePanels(),[],step)
    }
    const profile=()=>page.evaluate(()=>{
        const p=__require('PlayerManager').default,s=__require('ShanhaiService').currentStory().data
        return [p.playerData.name,p.playerData.gold,p.soulNumber,s.stage,s.best,s.formation,s.room?.id]
    })
    try{
        await page.goto(url.href)
        await page.waitForFunction(()=>control('lineBtn')&&control('loginBtn')&&
            control('accountInput')&&window.__require&&__require('AssetManager').default.getPrefab('awardPanel'))
        await checkScenery()
        await shot('login')
        await loginPage(page)
        assert(await page.evaluate(()=>{
            const p=__require('PlayerManager').default
            return !!p.uid&&!p.isOutLine&&new URL(__require('CloudCommand').apiBase).hostname==='127.0.0.1'
        }),'Expected a signed-in local test account')
        await wait('storyDeploy','profileSettings','rosterHeroes','rosterDraw','rosterJade','rosterTasks','moreBtn')
        await checkScenery(['storyMenu','turnHome','duelMenu','towerMenu','rosterHeroes','rosterDraw','rosterJade','rosterTasks','moreBtn'])
        const initial=await profile()
        await shot('home')
        await visit('profileSettings','playLayer','dismissSettings',['nameTxt','uidTxt'],'profile')
        await tap('towerMenu')
        await wait('bookBtn','adBtn','awardBtn','exchangeBtn','rankBtn','ferryDeploy')
        await checkScenery(['bookBtn','adBtn','awardBtn','exchangeBtn','rankBtn'])
        await shot('tower')
        await visit('bookBtn','bookLayer','backBtn',['heroBtn','monsterBtn','haveList1'],'book')
        await visit('adBtn','adLayer','backBtn',['adList','heroList','lookBtn'],'market')
        await visit('awardBtn','awardLayer','backBtn',['signBtn','dailyBtn','achieveBtn'],'tasks')
        await tap('storyMenu')
        const closeChat=await page.evaluate(()=>__require('ModuTables').uiCopy.WorldChat.createPanel2)
        await tap('moreBtn')
        await visit('chatPanel','WorldChat',closeChat,['viewport','editor'],'chat')
        await visit('moreBtn','moreMenu','closeMenu',['chatPanel','homeNotebook','ruleBtn','setBtn'],'more')
        await tap('moreBtn')
        await visit('setBtn','playLayer','dismissSettings',['nameTxt','uidTxt'],'settings')
        assert.deepEqual(await profile(),initial,'Home navigation changed the profile or story')
        assert.deepEqual(errors,[])
        console.log(width+'×'+height+' home navigation passed. Screenshots in '+out)
    }catch(e){
        console.error(step,errors.slice(0,4),await visiblePanels().catch(()=>[]))
        await shot('error').catch(()=>{})
        throw e
    }finally{await page.close()}
}
async function main(){
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{await run(browser)}finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
