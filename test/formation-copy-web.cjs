// Run against an isolated PVP_BASE_PORT preview. Use only the visible controls
// to change an account, and check the three confirmed formations after reload.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {chromium}=require(require.resolve('playwright-core',{paths:[
    __dirname,path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
]}))
const base=Number(process.env.PVP_BASE_PORT)
assert(Number.isInteger(base)&&base>=1024&&base<=65533)
const url='http://127.0.0.1:'+(base+1)+'/'
const output=path.join(__dirname,'..','build','pvp-preview-'+base,'copy')
fs.mkdirSync(output,{recursive:true})
const same=({team,cells})=>({team,cells})
async function play(browser,width,height){
    const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true})
    page.setDefaultTimeout(24000)
    const profiles={},errors=[],writes=[],previews=[]
    page.on('pageerror',e=>errors.push(e.message))
    const allowed=[url,'http://127.0.0.1:'+base+'/']
    await page.route('**/*',r=>allowed.some(host=>r.request().url().startsWith(host))?r.continue():r.abort())
    let observation=Promise.resolve()
    page.on('response',r=>{
        if(r.request().method()!=='POST')return
        const [mode,op]=new URL(r.url()).pathname.split('/').slice(3)
        if(mode==='formation'&&op==='preview'){
            if(!r.ok())errors.push([mode,op,r.status()])
            previews.push(r.request().postDataJSON().source)
            return
        }
        if(!['story','pvp','jade'].includes(mode))return
        if(!r.ok())return errors.push([mode,op,r.status()])
        if(op==='save'||op==='loadout')writes.push(mode)
        const body=r.json().catch(()=>null)
        observation=observation.then(async()=>{
            const v=await body
            const f=mode==='jade'?v?.data?.profile?.loadout:v?.data?.formation
            if(f)profiles[mode]=f
        })
    })
    const saved=async (mode,n)=>{
        const deadline=Date.now()+20000
        while(writes.length<n && Date.now()<deadline)await page.waitForTimeout(50)
        assert.equal(writes[n-1],mode)
        await page.waitForFunction(()=>!find('storySending')&&!find('saving')&&!find('duelSending'))
        await observation
    }
    const wait=key=>page.waitForFunction(k=>!!window.find?.(k),key)
    const gone=key=>page.waitForFunction(k=>!find(k),key)
    const shot=async key=>{
        await page.waitForTimeout(130)
        await page.screenshot({path:path.join(output,width+'-'+key+'.png')})
    }
    let at='login'
    async function tap(k){
        at=k
        await wait(k)
        const [x,y]=await page.evaluate(k=>{
            const v=find(k).convertToWorldSpaceAR(cc.v2())
            return [v.x*innerWidth/cc.winSize.width,(1-v.y/cc.winSize.height)*innerHeight]
        },k)
        assert(x>0&&x<width&&y>0&&y<height,k+' outside screen')
        await page.touchscreen.tap(x,y)
        await page.waitForTimeout(190)
    }
    async function login(){
        await page.goto(url)
        await page.waitForFunction(()=>window.cc&&cc.find?.('Canvas/lineBtn')?.activeInHierarchy&&window.__require&&
            __require('AssetManager').default.getPrefab('awardPanel'))
        await page.evaluate(()=>{
            window.find=function find(k,n=cc.find('Canvas')){
                if(!n?.activeInHierarchy)return
                if(n.name===k)return n
                for(const child of n.children){const x=find(k,child);if(x)return x}
            }
        })
        await page.waitForFunction(()=>find('loginBtn')&&__require('ShanhaiService').currentStory()?.data)
        await tap('loginBtn')
        await wait('storyTeam')
    }
    async function copy(from,confirm){
        await tap('formationCopy')
        await tap('copyFrom'+from)
        await wait('copyApply')
        await shot('from-'+from)
        const n=writes.length
        await tap(confirm?'copyApply':'copyCancel')
        await gone('copyParty')
        assert.equal(writes.length,n,'draft wrote to server')
    }
    try{
        await login()
        await observation
        const original=profiles.story
        assert(original)
        await tap('storyTeam')
        await tap('duelCell6')
        await tap('duelCell4')
        await tap('duelSpiritMenu')
        await tap('duelSpirit4')
        await shot('story')
        await tap('duelSave')
        await gone('duelFormation')
        await saved('story',1)
        assert.equal(profiles.story.spirit,4)
        assert.notDeepEqual(profiles.story.cells,original.cells)
        const story=profiles.story
        await tap('turnHome')
        await tap('turnTeam')
        await shot('hunt')
        const jade=profiles.jade
        await copy('story',false)
        assert.deepEqual(profiles.jade,jade)
        await copy('story',true)
        await tap('formationSave')
        await gone('formationPanel')
        await saved('jade',2)
        assert.deepEqual(same(profiles.jade),same(story))
        assert.equal(profiles.jade.spirit,undefined)
        assert.equal(profiles.jade.rev,jade.rev+1)
        await tap('inkBack')
        await tap('duelMenu')
        await tap('duelEdit')
        await copy('story',true)
        await tap('duelSave')
        await gone('duelFormation')
        await saved('pvp',3)
        assert.deepEqual(profiles.pvp,story)
        await tap('duelEdit')
        await tap('duelSpiritMenu')
        await tap('duelSpirit2')
        await copy('jade',true)
        await tap('duelSave')
        await gone('duelFormation')
        await saved('pvp',4)
        assert.equal(profiles.pvp.spirit,2,'source without guardian replaced target guardian')
        await tap('duelBack')
        await tap('storyMenu')
        await tap('storyTeam')
        await copy('pvp',true)
        await tap('duelBack')
        await login()
        await tap('duelMenu')
        await wait('duelEdit')
        await observation
        assert.deepEqual(profiles.story,story,'discarded copy changed story')
        assert.equal(profiles.pvp.spirit,2)
        assert.deepEqual(same(profiles.jade),same(story))
        assert.deepEqual(previews,['story','story','story','jade','pvp'])
        assert.deepEqual(writes,['story','jade','pvp','pvp'])
        assert.deepEqual(errors,[])
        console.log(width+'x'+height,'copy preview, cancellation, saves, reload and mode isolation passed')
    }catch(e){
        await shot('error').catch(()=>{})
        console.error('at',at,errors,writes,await page.evaluate(()=>find('Canvas')?.getComponentsInChildren(cc.Label)
          .filter(l=>l.node.activeInHierarchy).map(l=>l.string).join(' ').slice(-340)).catch(()=>null))
        throw e
    }finally{await page.close()}
}
async function run(){
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{await play(browser,667,375);await play(browser,844,390)}finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
