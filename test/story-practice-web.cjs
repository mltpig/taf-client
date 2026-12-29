// Use the isolated pvp-build.sh tree and a disposable local account per viewport.
const {loginPage}=require('./account-login.cjs')
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),os=require("node:os")
const {chromium}=require(require.resolve("playwright-core",{paths:[__dirname,path.join(os.homedir(),".cache/codex-runtimes/codex-primary-runtime/dependencies/node")]}))
const url=process.env.BRUSH_URL||"http://127.0.0.1:19303/"
assert(/^http:\/\/127\.0\.0\.1:\d+\/$/.test(url))
const out=process.env.BRUSH_OUT||"/tmp/story-practice"
const variant=process.env.PRACTICE_VARIANT||"pass"
const routes=["loss","reverse"].includes(variant)?JSON.parse(fs.readFileSync(path.join(__dirname,"../../due-server/internal/pvp/testdata/story-routes.json"),"utf8")):null
fs.mkdirSync(out,{recursive:true})

async function check(browser,width,height){
    const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true})
    page.setDefaultTimeout(28000)
    const errors=[]
    page.on("pageerror",e=>errors.push(e.message))
    page.on("response",r=>{if(r.url().includes("/story/")&&!r.ok())errors.push(r.status()+" "+r.url())})
    await page.route("**/*",r=>/^http:\/\/127\.0\.0\.1:\d+\//.test(r.request().url())?r.continue():r.abort())
    let step="login"
    const wait=async k=>{
        step=k
        await page.waitForFunction(k=>!!window.findControl(k),k)
    }
    const labels=k=>page.evaluate(k=>findControl(k)?.getComponentsInChildren(cc.Label).filter(l=>l.node.activeInHierarchy).map(l=>l.string).join("|"),k)
    const shot=async name=>{
        await page.waitForTimeout(230)
        await page.screenshot({path:path.join(out,width+"-"+name+".png")})
    }
    const tap=async k=>{
        await wait(k)
        const [x,y]=await page.evaluate(k=>{
            const v=findControl(k).convertToWorldSpaceAR(cc.v2())
            return [v.x*innerWidth/cc.winSize.width,(1-v.y/cc.winSize.height)*innerHeight]
        },k)
        assert(x>0&&x<width&&y>0&&y<height,k+" off screen")
        await page.touchscreen.tap(x,y)
        await page.waitForTimeout(180)
        await page.waitForFunction(()=>!findControl("practiceBusy")||findControl("practiceDismiss"))
        if(await labels("practiceDismiss"))throw Error(await labels("practiceBusy"))
    }
    const read=()=>page.evaluate(()=>JSON.stringify(__require("ShanhaiService").currentStory().data))
    try{
        await page.goto(url)
        await loginPage(page)
        await page.evaluate(async({variant,routes})=>{
            window.findControl=function visit(key,n=cc.find("Canvas")){
                if(!n?.activeInHierarchy)return
                for(const child of [...n.children].reverse()){
                    const result=visit(key,child)
                    if(result)return result
                }
                if(n.name===key)return n
            }
            const s=__require("ShanhaiService").currentStory()
            if(!/^http:\/\/127\.0\.0\.1:\d+\//.test(__require("CloudCommand").apiBase)||s.data.room||s.data.best.length)throw Error("Use a fresh local profile")
            const final=variant==="reverse"?49:variant==="loss"?11:0
            for(let stage=0;stage<=final;stage++){
                await s.send("start",{stage})
                const commands=stage<final?routes[stage][0].orders||[]:variant==="ward"?[[2,2,10002]]:[]
                for(let i=0;i<20&&s.data.room.phase==="playing";i++){
                    const {id,battle}=s.data.room
                    const [,skill,target]=commands.find(o=>o[0]===battle.round)||[0,0,0]
                    await s.send("order",{id,round:battle.round,skill,target})
                }
            }
        },{variant,routes})
        await tap("storyDeploy")
        await wait("practiceReturn")
        const before=await read()
        if(variant!=="pass"){
            const {room}=JSON.parse(before),highlight=await labels("practiceHighlight")
            const event=room.battle.rounds[room.review.round-1].events[room.review.index]
            await shot(variant+"-result")
            await tap("practiceReturn")
            if(variant==="reverse"){
                assert.equal(room.review.rescueRound,4)
                assert.equal(room.battle.winner,1)
                await tap("practiceSkill2")
                await tap("practiceUnit10001")
                await tap("practiceSubmit")
                await wait("practiceCompare")
                assert.match(await labels("practiceCompare"),/推演 · 10轮胜 · 我方2人 1876血/)
                await shot("reverse-compare")
                await tap("practiceEnding")
                assert.doesNotMatch(await labels("practiceCompare"),/推演 · 10轮胜/)
                await tap("practiceEnding")
                assert.match(await labels("practiceCompare"),/原局 · 8轮负/)
                assert.equal(await read(),before)
                assert.deepEqual(errors,[])
                console.log(width,height,"stage 50 fourth order reversed a loss without changing official progression")
                return
            }
            if(variant==="loss"){
                assert.equal(room.battle.winner,1)
                assert.match(highlight,/被击退/)
                await tap("practiceSkill2")
                await tap("practiceUnit"+event.target)
                await tap("practiceSubmit")
            }else{
                assert.equal(room.battle.winner,0)
                assert.match(highlight,/替.+拦下.+358/)
                await tap("practicePass")
            }
            await wait("practiceCompare")
            await shot(variant+"-compare")
            assert.equal(await read(),before)
            assert.deepEqual(errors,[])
            console.log(width,height,variant,highlight)
            return
        }
        await shot("result")
        await tap("practiceReturn")
        await wait("practiceChoose")
        await tap("practiceSkill2")
        await tap("practiceUnit10002")
        await shot("choice")
        await tap("practiceSubmit")
        await wait("practiceCompare")
        await shot("compare")
        await tap("practiceEnding")
        assert.match(await labels("practiceCompare"),/吸收 358/)
        await tap("practiceToggle")
        await shot("status")
        await tap("trialLog")
        await shot("proof")
        assert.match(await labels("practiceLog"),/替.+拦截/)
        await tap("practiceBack")
        await tap("practicePlay")
        await wait("duelReveal")
        await shot("clip")
        await wait("practiceCompare")
        assert.equal(await read(),before)
        await tap("practiceAgain")
        await tap("practiceBack")
        await tap("duelReview")
        await tap("duelPrevious")
        await tap("practiceRound")
        await tap("practicePass")
        await wait("practiceCompare")
        assert.match(await labels("practiceCompare"),/沿用原令/)
        await tap("practiceBack")
        await tap("practiceBack")
        await tap("duelReportBack")
        await tap("duelFinish")
        await wait("storyStages")
        await page.waitForFunction(()=>!findControl("shanhaiBattle"))
        const left=await read()
        await tap("storyStages")
        await shot("map")
        await tap("storyNotebook")
        await wait("practicetrial0")
        await shot("book")
        await tap("practicetrial0")
        await wait("practiceLog")
        await tap("practiceBack")
        await tap("practiceHistory0")
        await tap("practiceNext")
        await tap("practiceBack")
        await tap("practiceDaily")
        await wait("practiceBoard")
        await shot("daily")
        await tap("practicePass")
        await tap("practiceBack")
        await tap("practiceDaily")
        await wait("puzzleRestart")
        await tap("practiceBack")
        await tap("practiceWeekly")
        await wait("practiceBoard")
        await shot("weekly")
        const lines={
            "雷鼓将鸣":[[[3,-6],[2,10007]],[[4,10001],[]]],
            "火中同行":[[[2,10001]],[[3,-2]]],
            "绕过前卫":[[[2,10007],[]],[[3,-3],[4,10007]]],
            "裂岳齐归":[[[2,10002],[3,-5],[3,-5]],[[3,-5],[2,10002],[3,-5]]],
            "火雨追击":[[[1,-5],[],[4,10001]],[[3,-2],[],[4,10010]]],
            "寸怒之争":[[[1,-5],[]],[[3,-5],[1,-5]]],
            "谷雨守阵":[[[2,10002]],[[3,-3]]]
        }
        const title=await labels("practiceBoard"),key=Object.keys(lines).find(k=>title.includes(k))
        for(const [i,orders] of lines[key].entries()){
            if(i)await tap("puzzleRestart")
            for(const [skill,target] of orders){
                if(!skill)await tap("practicePass")
                else{
                    await tap("practiceSkill"+skill)
                    await tap("practiceUnit"+target)
                    await tap("practiceSubmit")
                }
            }
            assert.match(await labels("practiceBoard"),/破局成功/)
        }
        await shot("solved")
        assert.match(await labels("practiceBoard"),/已解首令 2 种/)
        await tap("puzzleRound0")
        await wait("practiceLog")
        await tap("practiceBack")
        await tap("practiceBack")
        await tap("practiceBack")
        await tap("storyMapClose")
        assert.equal(await read(),left)
        assert.deepEqual(errors,[])
        console.log(width,height,"unchanged story, real trial, clip, proof, archive, daily restore and two weekly solutions passed")
    }catch(err){
        console.error(step,errors,await labels("practiceBusy").catch(()=>""),await labels("practiceBoard").catch(()=>""))
        await shot("failed")
        throw err
    }finally{await page.close()}
}
async function main(){
    const browser=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]})
    try{for(const size of (process.env.BRUSH_SIZE||"667x375,844x390").split(","))await check(browser,...size.split("x").map(Number))}
    finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
