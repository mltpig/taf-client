// Local Web Mobile only. Exercise the real native text input and service,
// including a second device and a different player on the same device.
const starters=require("./turn-starters.cjs")
const assert=require("node:assert/strict")
const fs=require("node:fs"),path=require("node:path"),os=require("node:os")
const {randomBytes}=require("node:crypto")
const {chromium}=require(require.resolve("playwright-core",{paths:[
    __dirname,path.join(os.homedir(),".cache/codex-runtimes/codex-primary-runtime/dependencies/node")
]}))
const base=Number(process.env.PVP_BASE_PORT)
assert(Number.isInteger(base)&&base>1023&&base<65534)
const api="http://127.0.0.1:"+base+"/api/v1"
const out=process.env.BRUSH_OUT||path.join(os.tmpdir(),"account-web")
fs.mkdirSync(out,{recursive:true})
const errors=[]
async function device(browser,i){
    const url="http://127.0.0.1:"+(base+1+i)
    const viewport=i?{width:667,height:375}:{width:844,height:390}
    const page=await browser.newPage({serviceWorkers:"block",viewport,isMobile:true,hasTouch:true})
    const history=[]
    page.setDefaultTimeout(12000)
    page.on("pageerror",e=>{errors.push(e.message);console.error(e.message)})
    page.on("request",r=>{
        if(r.method()==="POST"&&r.url()===api+"/login")history.push(r.postDataJSON())
    })
    await page.route("**/*",r=>[url,new URL(api).origin].includes(new URL(r.request().url()).origin)?r.continue():r.abort())
    await page.addInitScript(()=>{
        window.findNode=function find(key,n=window.cc?.find?.("Canvas")){
            if(!n?.activeInHierarchy)return
            if(n.name===key)return n
            for(const c of n.children){const found=find(key,c);if(found)return found}
        }
    })
    const wait=key=>page.waitForFunction(k=>!!findNode(k),key)
    async function tap(key){
        await wait(key)
        const [x,y]=await page.evaluate(k=>{
            const n=findNode(k),v=n.convertToWorldSpaceAR(cc.v2())
            return [innerWidth*v.x/cc.winSize.width,innerHeight*(1-v.y/cc.winSize.height)]
        },key)
        await page.touchscreen.tap(x,y)
        await page.waitForTimeout(130)
    }
    const shot=async name=>{
        await page.waitForTimeout(200)
        await page.screenshot({path:path.join(out,name+"-"+viewport.width+".png")})
    }
    const field=()=>page.evaluate(()=>findNode("accountInput").getComponent(cc.EditBox).string)
    const open=async(expected="")=>{
        const n=history.length
        await page.goto(url)
        await wait("accountInput")
        await wait("loginBtn")
        assert.equal(await page.evaluate(()=>__require("CloudCommand").apiBase),api)
        assert.equal(await field(),expected)
        assert.equal(history.length,n,"unexpected automatic login")
        assert.equal(await page.locator('input[type=password]').count(),0)
    }
    async function type(value){
        await tap("accountInput")
        const edit=page.locator("input:visible")
        await edit.fill(value)
        await page.waitForFunction(s=>findNode("accountInput")?.getComponent(cc.EditBox).string===s,value)
        return edit
    }
    const enter=async(value,keyboard=false)=>{
        const n=history.length
        if(keyboard)await page.locator("input:visible").press("Enter")
        else await tap("loginBtn")
        await wait("storyDeploy")
        assert.deepEqual(history.slice(n),[{account:value}])
        return page.evaluate(()=>({uid:__require("PlayerManager").default.uid,
            owned:__require("RosterService").rosterProfile().counted,
            tickets:__require("RosterService").rosterProfile().tickets,
            draws:__require("RosterService").rosterProfile().draws,
            signin:__require("RosterService").rosterProfile().signin}))
    }
    return {open,page,history,field,tap,shot,type,enter,wait}
}
async function run(browser){
    const a=await device(browser,0),b=await device(browser,1)
    // These are new accounts in the disposable API on the test machine.
    const name="Mo"+randomBytes(4).toString("hex")+"8",other="Du"+randomBytes(4).toString("hex")+"7"
    try {
        await a.open()
        await a.shot("login")
        await a.tap("loginBtn")
        await a.shot("empty")
        for(const value of ["abcdef","1234","hero 8","侠客1","a1_","x".repeat(24)+"2"]){
            await a.type(value)
            await a.tap("loginBtn")
            await a.wait("accountInput")
            assert.equal(a.history.length,0)
        }
        await a.shot("invalid")
        await a.tap("clearAccount")
        assert.equal(await a.field(),"")
        await a.type(name)
        await a.shot("editing")
        const first=await a.enter(name,true)
        await starters.checkFresh(a.page)
        assert.equal(first.owned,5)
        assert.equal(first.signin,0)
        await a.tap("rosterTasks")
        await a.tap("rosterSignin")
        await a.page.waitForFunction(()=>__require("RosterService").rosterProfile().counted===6)
        const signed=await a.page.evaluate(()=>__require("RosterService").rosterProfile().signin)
        assert(signed>0&&!starters.team.includes(signed))
        const spent=await a.page.evaluate(async()=>{
            const r=__require("RosterService")
            await r.rosterAction({op:"draw",count:1})
            return r.rosterProfile()
        })
        assert.equal(spent.tickets,49)
        assert.equal(spent.draws,1)
        assert([6,7].includes(spent.counted))
        await b.open()
        await b.shot("login")
        await b.type(name.toUpperCase())
        const again=await b.enter(name.toUpperCase())
        assert.deepEqual(again,{uid:first.uid,owned:spent.counted,signin:signed,tickets:49,draws:1})
        await a.open(name)
        await a.shot("return")
        await a.tap("clearAccount")
        await a.type(other)
        const second=await a.enter(other)
        assert.notEqual(second.uid,first.uid)
        await starters.checkFresh(a.page)
        assert.equal(second.owned,5)
        assert.equal(second.signin,0)
        await a.open(other)
        await a.type(name)
        assert.deepEqual(await a.enter(name),again)
        await b.open(name.toUpperCase())
        await b.page.route(api+"/login",r=>r.abort(),{times:1})
        await b.tap("loginBtn")
        await b.wait("loginBtn")
        await b.shot("retry")
        assert.equal(await b.field(),name.toUpperCase())
        assert.deepEqual(await b.enter(name.toUpperCase()),again)
        assert.deepEqual(errors,[])
        console.log("PASS account input, invalid names, keyboard, touch, prefill, network retry, cross-device and account isolation")
    }catch(e){
        await Promise.all([a.shot("failure"),b.shot("failure")])
        throw e
    }
}
;(async()=>{
    const browser=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]})
    try{await run(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
