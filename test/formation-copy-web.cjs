// Run against an isolated PVP_BASE_PORT preview. Play two real story battles
// through the client service and edit all three parties with touch controls.
const {loginPage}=require('./account-login.cjs')
const starters=require("./turn-starters.cjs")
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
    await page.route('**/*',r=>{
        const request=r.request(),path=new URL(request.url()).pathname
        if(path.startsWith('/api/v1/pvp/')&&!['/api/v1/pvp/profile','/api/v1/pvp/save'].includes(path)){
            errors.push('Unexpected PvP request '+path)
            return r.abort()
        }
        return allowed.some(host=>request.url().startsWith(host))?r.continue():r.abort()
    })
    let observation=Promise.resolve()
    page.on('response',r=>{
        if(r.request().method()!=='POST')return
        const [mode,op]=new URL(r.url()).pathname.split('/').slice(3)
        if(mode==='formation'&&op==='preview'){
            if(!r.ok())errors.push([mode,op,r.status()])
            previews.push(r.request().postDataJSON().source)
            return
        }
        if(!['story','pvp','jade','roster'].includes(mode))return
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
        await loginPage(page)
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
    async function recruit(){
        at='fresh guest and first two story stages'
        await starters.checkFresh(page)
        await starters.signin(page)
        await starters.opening(page)
        await starters.drawFirst(page)
        const guest=await page.evaluate(async()=>{
            const rs=__require('RosterService'),rules=rs.rosterRules(),drawn=rs.rosterProfile()
            const mediums=__require('ModuTables').tables.medium.map(u=>u.id)
            // Recruit a second medium for the formation limit test.
            const candidates=rules.pool.filter(id=>!rs.ownsHero(id)&&drawn.heroes[id].shards<rules.compose)
            const id=candidates.find(id=>mediums.includes(id))??candidates[0]
            await rs.rosterAction({op:'choose',id})
            await __require('JadeService').refreshJade()
            return {owned:rules.pool.filter(rs.ownsHero),missing:rules.pool.filter(id=>!rs.ownsHero(id)),mediums,id}
        })
        assert(guest.owned.length>=7&&guest.owned.includes(guest.id))
        await observation
        return guest
    }
    async function blocked(mode,guests){
        const n=writes.length
        await tap('formationCopy')
        await tap('copyFromstory')
        await page.waitForFunction(ids=>{
            const {rules}=__require('ShanhaiService').currentStory().data
            const {formatCopy,uiCopy}=__require('ModuTables')
            const names=ids.map(id=>rules.heroes.find(h=>h.id===id).name)
            const missing=formatCopy(uiCopy.RosterCombat.missing,names.join('、'))
            return find('copyParty')?.getComponentsInChildren(cc.Label).some(l=>l.string===missing)
        },guests)
        assert(!await page.evaluate(()=>!!find('copyApply')),'invalid party can be applied')
        await shot(mode+'-blocked')
        await tap('copyCancel')
        await gone('copyParty')
        assert.equal(writes.length,n,'blocked preview saved a party')
    }
    try{
        await login()
        await tap('turnHome')
        await tap('turnTeam')
        await wait('formationCopy')
        assert(!await page.evaluate(()=>!!find('huntRecruit')))
        starters.checkParty(await page.evaluate(()=>__require('JadeService').savedHunt()))
        await shot('initial-team')
        await tap('formationBack')
        await tap('inkBack')
        await tap('storyMenu')
        const {owned,mediums,missing}=await recruit()
        await observation
        const original=profiles.story
        starters.checkParty(original)
        await tap('storyTeam')
        if(await page.evaluate(()=>!!find('storyRoster')))await tap('storyRoster')
        const ordinary=owned.filter(id=>!mediums.includes(id))
        const caster=mediums.find(id=>owned.includes(id))
        assert(caster&&ordinary.length>=4)
        const reserve=mediums.find(id=>!owned.includes(id))
        const borrowedId=reserve??missing[0]
        assert(borrowedId)
        const members=original.team.slice()
        const target=ordinary.slice(0,4).concat(borrowedId)
        for(const id of target.filter(id=>!members.includes(id))){
            const k=members.findIndex(v=>!target.includes(v))
            await tap('duelCell'+original.cells[k])
            await tap('duelHero'+id)
            members[k]=id
        }
        await tap('duelMediumGuide')
        for(const id of mediums)await wait('mediumField'+id)
        await shot('medium-guide')
        await tap('mediumGuideBack')
        if(reserve){
            const ordinarySlot=members.findIndex(v=>v!==reserve)
            await tap('duelCell'+original.cells[ordinarySlot])
            await tap('duelHero'+caster)
            await page.waitForFunction(()=>{
                const hint=__require('MediumGuide').limitHint()
                return find('duelFormation').getComponentsInChildren(cc.Label).some(l=>l.string===hint)
            })
        }
        // A second guest, even an ordinary hero, must be refused before
        // any save request. Restore the valid one-guest formation in place.
        const second=missing.find(id=>id!==borrowedId&&!mediums.includes(id))
        const slot=members.findIndex(v=>v!==borrowedId)
        assert(second&&slot>=0)
        await tap('duelCell'+original.cells[slot])
        await tap('duelHero'+second)
        await tap('duelSave')
        await page.waitForFunction(()=>{
            const msg=__require('ModuTables').uiCopy.RosterCombat.limit
            return find('duelFormation')?.getComponentsInChildren(cc.Label).some(l=>l.string===msg)
        })
        assert.deepEqual(writes,[])
        await tap('duelHero'+members[slot])
        await tap('duelCell'+original.cells[0])
        await tap('duelCell'+Array.from({length:9},(_,i)=>i).find(i=>!original.cells.includes(i)))
        await shot('story')
        await tap('duelSave')
        await gone('duelFormation')
        await saved('story',1)
        assert.deepEqual(profiles.story.team,members)
        assert.notDeepEqual(profiles.story.cells,original.cells)
        const borrowed=profiles.story
        const guests=borrowed.team.filter(id=>!owned.includes(id))
        assert.deepEqual(guests,[borrowedId])
        await tap('turnHome')
        await tap('turnTeam')
        await blocked('jade',guests)
        await tap('formationBack')
        await tap('inkBack')
        await tap('duelMenu')
        await tap('duelEdit')
        await blocked('pvp',guests)
        await tap('duelBack')
        await wait('duelLobby')
        await tap('duelBack')
        await tap('storyMenu')
        await tap('storyTeam')
        if(await page.evaluate(()=>!!find('storyRoster')))await tap('storyRoster')
        await tap('duelCell'+borrowed.cells[borrowed.team.indexOf(borrowedId)])
        await tap('duelHero'+caster)
        await tap('duelSave')
        await gone('duelFormation')
        await saved('story',2)
        const story=profiles.story
        assert(story.team.every(id=>owned.includes(id)))
        assert(story.team.includes(caster))
        assert.deepEqual(story.cells,borrowed.cells)
        await tap('turnHome')
        await tap('turnTeam')
        await shot('hunt')
        const jade=profiles.jade
        await copy('story',false)
        assert.deepEqual(profiles.jade,jade)
        await copy('story',true)
        await tap('formationSave')
        await gone('formationPanel')
        await saved('jade',3)
        assert.deepEqual(same(profiles.jade),same(story))
        assert.equal(profiles.jade.spirit,undefined)
        assert.equal(profiles.jade.rev,jade.rev+1)
        await tap('inkBack')
        await tap('duelMenu')
        await tap('duelEdit')
        await copy('story',true)
        await tap('duelSave')
        await gone('duelFormation')
        await saved('pvp',4)
        assert.deepEqual(same(profiles.pvp),same(story))
        await tap('duelEdit')
        await tap('duelMediumGuide')
        await wait('mediumField'+caster)
        await tap('mediumGuideBack')
        await copy('jade',true)
        await tap('duelSave')
        await gone('duelFormation')
        await saved('pvp',5)
        assert.deepEqual(same(profiles.pvp),same(story))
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
        assert.deepEqual(same(profiles.pvp),same(story))
        assert.deepEqual(same(profiles.jade),same(story))
        assert.deepEqual(previews,['story','story','story','story','story','jade','pvp'])
        assert.deepEqual(writes,['story','story','jade','pvp','pvp'])
        assert.deepEqual(errors,[])
        console.log(width+'x'+height,'blocked missing heroes, owned party copy, cancellation, saves, reload and mode isolation passed',{owned,guests})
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
