// Use a disposable local API and its Web Mobile build. The local development
// server is never a target for account tests.
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const {chromium} = require("../scripts/medium-roster/deps.cjs")("playwright-core")
const {loginPage} = require("./account-login.cjs")
const {checkFresh} = require("./turn-starters.cjs")
const port = Number(process.env.PVP_BASE_PORT)
assert(Number.isInteger(port) && port >= 1024 && port < 65534 && port !== 18080)
const api = "http://127.0.0.1:" + port, web = "http://127.0.0.1:" + (port + 1)
const action = api + "/api/v1/roster/action"
const out = process.env.BRUSH_OUT || path.resolve("build/pvp-preview-" + port, "draw")
fs.mkdirSync(out,{recursive:true})

async function play(browser, single){
    const viewport = single ? {width:667,height:375} : {width:1120,height:630}
    const page = await browser.newPage({viewport, isMobile:true,hasTouch:true})
    const errors = [], requests = []
    let lost, loseNext = false
    page.on("pageerror", e => errors.push(e.message))
    await page.route("**/*", async route => {
        const req = route.request()
        if(![api,web].includes(new URL(req.url()).origin))return route.abort()
        if(req.url() === action && req.method() === "POST"){
            requests.push(req.postDataJSON())
            if(loseNext){
                loseNext = false
                const response = await route.fetch()
                lost = (await response.json()).data
                return route.abort("failed")
            }
        }
        return route.continue()
    })
    await page.addInitScript(()=>{
        window.activeNode = function find(key, node=window.cc?.find?.("Canvas")){
            if(!node?.activeInHierarchy)return
            if(node.name === key)return node
            for(const child of node.children){
                const match = find(key,child)
                if(match)return match
            }
        }
    })
    const wait = k => page.waitForFunction(k => !!activeNode(k), k)
    const tap = async k => {
        await wait(k)
        const xy = await page.evaluate(k=>{
            const p = activeNode(k).convertToWorldSpaceAR(cc.v2())
            return [innerWidth*p.x/cc.winSize.width,innerHeight*(1-p.y/cc.winSize.height)]
        }, k)
        await page.touchscreen.tap(...xy)
        return xy
    }
    const shot = name => page.screenshot({path:path.join(out,name+".png")})
    const profile = () => page.evaluate(()=>__require("RosterService").rosterProfile())
    try{
        await page.goto(web)
        await wait("loginBtn")
        assert.equal(await page.evaluate(()=>__require("CloudCommand").apiBase),api+"/api/v1")
        await loginPage(page)
        await wait("startingGift")
        await checkFresh(page)
        await shot(single?"mobile":"home")
        await tap("rosterTickets")
        await wait("rosterTen")
        if(!single)await shot("recruit")
        const count = single ? 1 : 10
        for(let i=0;i<(single?1:5);i++){
            const fast = i===3
            await page.evaluate(fast=>__require("PlayerManager").default.resetShowEffect(fast),fast)
            loseNext = i===1
            const response = page.waitForResponse(r=>r.url()===action && r.request().method()==="POST" && r.status()===200)
            const xy = await tap(single?"rosterSingle":"rosterTen")
            const {data} = await (await response).json()
            const list = data.results.filter(e=>e.kind!=="wish")
            assert.equal(list.length,count)
            if(i===1){
                assert.deepEqual(data.results,lost.results)
                assert.deepEqual(requests[1],requests[2])
            }
            if(fast){
                const first = await page.waitForFunction(()=>activeNode("rosterDrawShow") ? "show" :
                    activeNode("rosterDrawResult0") ? "receipt" : "")
                assert.equal(await first.jsonValue(),"receipt")
            }else{
                await wait("rosterDrawSkip")
                assert.equal(await page.evaluate(()=>!!activeNode("rosterTen")),false)
                if(i===0){
                    await page.touchscreen.tap(...xy)
                    if(!single){
                        await page.waitForFunction(()=>Math.abs(activeNode("rosterDrawCard0")?.angle)>40)
                        await shot("fan")
                    }
                    await page.waitForFunction(k=>activeNode(k)?.getChildByName("revealed").active, "rosterDrawCard"+(single?0:4))
                    await page.waitForTimeout(170)
                    await shot(single?"single":"turn")
                    if(!single){
                        await wait("rosterDrawWish")
                        await page.waitForTimeout(170)
                        await shot("opened")
                    }
                }else if(i===1 && list.some(e=>e.kind==="card")){
                    await wait("rosterDrawSpotlight")
                    await page.waitForTimeout(430)
                    await shot("arrival")
                }else await tap("rosterDrawSkip")
            }
            await wait("rosterDrawResult0")
            const receipt = await page.evaluate(items=>{
                const heroes = __require("JadeService").huntRules().heroes
                const c = __require("ModuTables").uiCopy.Roster
                return items.map(({id},index)=>{
                    const title = id ? heroes.find(h=>h.id===id).name : c.choiceReward
                    const labels = activeNode("rosterDrawResult"+index).getComponentsInChildren(cc.Label).map(l=>l.string)
                    return {title,labels}
                })
            },list)
            for(const [n,item] of receipt.entries()){
                assert(item.labels.includes(item.title), JSON.stringify(item))
                if(["shard","duplicate"].includes(list[n].kind))
                    assert(item.labels.some(s=>s.includes(String(list[n].amount))))
            }
            assert.equal(await page.evaluate(()=>!!activeNode("rosterDrawShow")||!!activeNode("startingGift")),false)
            const p = await profile()
            assert.deepEqual(p,data.profile)
            assert.equal(p.draws,(i+1)*count)
            assert.equal(p.tickets,50-p.draws)
            assert.equal(requests.length,i+1+Number(i>=1))
            if(!i)await shot(single?"one-result":"ten-result")
        }
        const end = await profile()
        if(!single){
            assert.deepEqual([end.tickets,end.choices,end.wishes],[0,2,5])
            await tap("rosterTen")
            await wait("rosterSignin")
            assert.equal(requests.length,6)
        }
        await page.reload()
        await loginPage(page)
        await wait("storyDeploy")
        assert.deepEqual(await profile(),end)
        assert.deepEqual(errors,[])
        console.log("Draw OK",viewport.width,end.draws,end.tickets,end.choices,end.wishes)
    }catch(e){
        console.error(errors)
        await shot("draw-error")
        throw e
    }finally{await page.close()}
}

;(async()=>{
    const browser = await chromium.launch({channel:"chrome",headless:true,args:["--enable-unsafe-swiftshader"]})
    try{await play(browser,false);await play(browser,true)}
    finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
