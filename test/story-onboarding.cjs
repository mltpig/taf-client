// Real Web Mobile builds only. Touch the visible controls, observe public
// data and actual frames. No fabricated turns, animation or clock changes.
const {loginPage}=require('./account-login.cjs')
const assert=require("node:assert/strict")
const fs=require("node:fs"),path=require("node:path"),os=require("node:os")
const {chromium}=require(require.resolve("playwright-core",{paths:[
    __dirname,path.join(os.homedir(),".cache/codex-runtimes/codex-primary-runtime/dependencies/node")
]}))
const recruitArenaParty=require("./arena-recruit.cjs")
const base=Number(process.env.PVP_BASE_PORT||19111)
assert(Number.isInteger(base)&&base>=1024&&base<=65533)
const small=process.argv.includes("--restore")
const width=small?667:844,height=small?375:390
const out=path.resolve("build","pvp-preview-"+base,"lessons",width+"x"+height)
fs.mkdirSync(out,{recursive:true})
const metrics={width,height}
async function run(browser,clockWidth=0){
    const width=clockWidth||metrics.width,height=width===667?375:390
    const url="http://127.0.0.1:"+(base+(clockWidth===844?2:1))+"/"
    const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true})
    const errors=[]
    p.on("pageerror",e=>{errors.push(e.message);console.error(e.stack.slice(0,450))})
    p.on("console",m=>{if(m.type()==="error"&&!m.text().includes("ERR_FAILED"))console.error(m.text().slice(0,200))})
    p.setDefaultTimeout(90000)
    await p.route("**/*",r=>[url,"http://127.0.0.1:"+base+"/"].some(prefix=>r.request().url().startsWith(prefix))?r.continue():r.abort())
    let doing="login"
    const wait=async k=>{
        doing="waiting "+k
        await p.waitForFunction(k=>!!control(k),k)
    }
    const tap=async k=>{
        await wait(k)
        doing="tapping "+k
        const [x,y]=await p.evaluate(k=>{
            const v=control(k).convertToWorldSpaceAR(cc.v2())
            return [innerWidth*v.x/cc.winSize.width,innerHeight*(1-v.y/cc.winSize.height)]
        },k)
        assert(x>0&&y>0&&x<width&&y<height,k+" off screen")
        await p.touchscreen.tap(x,y)
        await p.waitForTimeout(160)
        await p.waitForFunction(()=>!control("storySending"))
    }
    const shot=async name=>{
        if(["hold","reconnected","skipped"].includes(name)){
            await p.waitForFunction(()=>!!control("abyssTerrace")?.getComponent(cc.Sprite)?.spriteFrame)
        }
        await p.waitForTimeout(100)
        await p.screenshot({path:path.join(out,name+".png")})
    }
    const word=k=>p.evaluate(k=>words(k),k)
    const has=k=>p.evaluate(k=>!!control(k),k)
    const data=()=>p.evaluate(()=>{
        const {stage,room,best,skipped}=__require("ShanhaiService").currentStory().data
        return {stage,id:room?.id,best,skipped,step:room?.lesson,round:room?.battle.round,remaining:room?.deadline}
    })
    async function login(){
        await p.goto(url)
        await p.waitForFunction(()=>window.cc&&cc.find?.("Canvas/lineBtn")?.activeInHierarchy&&window.__require&&
            __require("AssetManager").default.getPrefab("awardPanel"))
        await p.evaluate(()=>{
            window.control=function find(k,n=cc.find("Canvas")){
                if(!n?.activeInHierarchy)return
                if(n.name===k)return n
                for(const c of n.children){const v=find(k,c);if(v)return v}
            }
            window.words=k=>control(k)?.getComponentsInChildren(cc.Label).filter(l=>l.node.activeInHierarchy).map(l=>l.string).join("|")
        })
        await loginPage(p)
        await wait("storyDeploy")
    }
    async function order(k,fast=false){
        const before=await data()
        await tap(k)
        // A failed transport is reconciled through the actual sync button.
        // Send again only if the official revision still shows this turn.
        for(let n=0;n<4&&await has("storyReconnect");n++){
            metrics.reconnections=(metrics.reconnections||0)+1
            await tap("storyReconnect")
            if(await has("storyReconnect"))continue
            const restored=await data()
            assert.equal(restored.id,before.id)
            if(restored.round===before.round&&!await has("duelResult"))await tap(k)
        }
        if(await has("duelReveal")&&fast)await tap("storySpeed")
        await p.waitForFunction(()=>control("duelResult")||control("duelOrders"))
        assert(await has("duelResult")||(await data()).round===before.round+1,"unresolved or skipped turn")
    }
    try{
        await login()
        if(clockWidth){
            assert((await data()).skipped&&!await has("storySkip"),"automatic story still shows the old tutorial")
            await recruitArenaParty(p,base)
            await tap("duelMenu")
            await wait("duelMatch")
            return {tap,wait,has,word,errors,shot,uid:await p.evaluate(()=>__require("PlayerManager").default.uid)}
        }
        assert.match(await word("storyDeploy"),/护住陆横舟/)
        if(process.argv.includes("--jade")){
            // Build a real, settled third battle and reload its report. No
            // local save editing or shortcut to an unearned stage.
            await p.evaluate(async()=>{
                const s=__require("ShanhaiService").currentStory()
                if(s.data.best.length||s.data.room)throw Error("expected a fresh guest")
                for(let stage=0;stage<3;stage++){
                    await s.send("start",{stage})
                    while(s.data.room.phase==="playing"){
                        const {id,battle}=s.data.room
                        await s.send("order",{id,round:battle.round,skill:0,target:0})
                    }
                    if(stage<2)await s.send("leave",{id:s.data.room.id})
                }
            })
            await login()
            await tap("storyDeploy")
            await tap("storyDetour")
            await p.waitForFunction(()=>!!control("journeyAction")&&!control("journeySync"))
            await tap("journeyAction")
            await p.waitForFunction(()=>{
                const rule=__require("JadeService").firstReward().rule
                return !control("journeySync")&&__require("InkEvolution").setProgress(rule.hero,rule.set,rule.grade).worn===3
            })
            await shot("equipped")
            await tap("journeyBack")
            await login()
            assert.equal((await data()).stage,3)
            assert.equal((await data()).best.length,3)
            assert.match(await word("storyDeploy"),/破甲/)
            assert.deepEqual(errors,[])
            console.log("Third report restored, three pieces equipped, fourth stage retained")
            return
        }
        await shot("home")
        if(small){
            await tap("storyTeam")
            assert(!await has("duelHero10003"))
            await shot("formation")
            await tap("storyRoster")
            await wait("duelHero10003")
            await tap("duelBack")
        }
        await tap("storyDeploy")
        await wait("duelOrders")
        const start=Date.now()
        assert.equal((await data()).remaining,0)
        assert.match(await word("duelClock"),/停表/)
        await shot("hold")
        if(small){
            await tap("storyAck")
            assert((await data()).remaining>0)
            await shot("resumed")
        }
        await tap("duelPass")
        await wait("storyIntercept")
        await shot("intercept")
        await wait("storyProtect")
        metrics.choiceReadyMs=Date.now()-start
        await shot("choice")
        assert.match(await word("storyPreview"),/传功.*九尾狐/)
        if(small){
            const before=await data()
            await login()
            await wait("storyProtect")
            assert.deepEqual(await data(),before)
            await shot("reconnected")
            await tap("storySkip")
            assert((await data()).skipped)
            assert(!await has("storyProtect")&&!await has("storyPreview"))
            await tap("duelResign")
            await tap("duelSurrender")
            await login()
            assert(!await has("storySkip"))
            await tap("storyDeploy")
            await wait("duelOrders")
            assert(!await has("storyAck")&&(await data()).remaining>0)
            await shot("skipped")
        }else{
            metrics.choiceMs=Date.now()-start
            await order("storyProtect",true)
            const feedback=await word("storyHint")
            metrics.feedback=feedback
            assert.match(feedback,/陆横舟.*吸收.*剩余气血/)
            await shot("absorbed")
            for(let stage=0;stage<6;stage++){
                if(stage>0){
                    await wait("duelOrders")
                    if(stage===1){
                        await shot("rain")
                        assert.match(await word("storyHint"),/火雨/)
                    }
                }
                const captured=new Set()
                for(let i=0;i<20&&!await has("duelResult");i++){
                    const d=await data(),l=d.step
                    if(l&&!captured.has(l.id)){
                        captured.add(l.id)
                        await shot(l.id)
                        console.log(stage+1,l.id,await word("storyHint"))
                    }
                    if(stage===5){
                        assert.equal(l.level,"clock")
                        assert(!l.target&&!l.skill&&!await has("storyProtect"))
                        assert.match(await word("storyHint"),/雷鼓/)
                    }
                    if(l?.skill&&["bypass","armor","threat"].includes(l.id)){
                        await tap("duelSkill"+l.skill)
                        await tap("duelUnit"+l.target)
                        await order("duelLock",i===0)
                        await shot(l.id+"-report")
                    }else await order("duelPass",i===0&&stage!==0)
                }
                if(!stage)metrics.finishedMs=Date.now()-start
                const result=await data()
                console.log("won",stage+1,result.best,metrics)
                assert.equal(result.best.length,stage+1)
                await shot("win"+(stage+1))
                if(stage===2||stage===5){
                    await tap("storyDetour")
                    if(stage===2){
                        await wait("journeyGap")
                        await p.waitForFunction(()=>!control("journeySync"))
                        await shot("jade")
                        await tap("journeyBack")
                    }else{
                        await wait("drillOrders")
                        await shot("practice")
                        await tap("drillSkip")
                        await tap("duelBack")
                    }
                    assert.equal((await data()).stage,stage+1)
                    await shot("return"+(stage+1))
                    if(stage<5)await tap("storyDeploy")
                }else await tap("storyNext")
                if(!stage){
                    await wait("storyCoverage")
                    await shot("before")
                    assert.match(await word("storyCoverage"),/2 人/)
                    await tap("duelCell6")
                    await tap("duelCell4")
                    await shot("after")
                    assert.match(await word("storyCoverage"),/2 人 → 1 人/)
                    await tap("duelSave")
                }
            }
        }
        assert.deepEqual(errors,[])
        console.log("OK",metrics,out)
        fs.writeFileSync(path.join(out,"metrics.json"),JSON.stringify(metrics,null,2))
    }catch(e){
        console.error(doing,await p.evaluate(()=>window.words?.("Canvas")?.slice(-550)).catch(()=>null))
        await shot("error").catch(()=>{})
        throw e
    }
}
async function clock(browser){
    const [a,b]=await Promise.all([run(browser,667),run(browser,844)])
    assert.notEqual(a.uid,b.uid)
    await a.tap("duelCreate")
    await a.wait("duelCode")
    const code=await a.word("duelCode")
    assert.match(code,/^\d{6}$/)
    await b.tap("duelJoin")
    for(const digit of code)await b.tap("duelDigit"+digit)
    await b.tap("duelEnter")
    await Promise.all([a,b].map(client=>client.wait("duelOrders")))
    const time=async client=>Number((await client.word("duelClock")).match(/\d+/)?.[0])
    const before=await time(a)
    assert(before>0&&before<=30)
    await a.tap("duelPass")
    await a.wait("duelLocked")
    await new Promise(resolve=>setTimeout(resolve,2300))
    for(const [i,u] of [a,b].entries()){
        assert(!await u.has("storyHint")&&!await u.has("storyAck")&&!await u.has("storyPreview"))
        const after=await time(u)
        assert(after>0&&after<before)
        await u.shot(i?"clock-844":"clock-667")
        console.log("PvP",before,"→",after)
        assert.deepEqual(u.errors,[])
    }
    await b.tap("duelResign")
    await b.tap("duelSurrender")
    await Promise.all([a,b].map(client=>client.tap("duelFinish")))
}
async function main(){
    const browser=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]})
    try{if(process.argv.includes("--clock"))await clock(browser);else await run(browser)}finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
