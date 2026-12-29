// Run against an isolated API on PVP_BASE_PORT and its Web Mobile build on
// the next port. --scenes-only captures the five views on the same action.
const assert=require("node:assert/strict")
const fs=require("node:fs"),path=require("node:path")
const {chromium}=require("../scripts/medium-roster/deps.cjs")("playwright-core")
const {loginPage}=require("./account-login.cjs")
const {checkFresh}=require("./turn-starters.cjs")
const port=Number(process.env.PVP_BASE_PORT)
assert(Number.isInteger(port)&&port>=1024&&port<65534&&![8106,18080,18081].includes(port))
const api="http://127.0.0.1:"+port,web="http://127.0.0.1:"+(port+1)
const [width,height]=(process.env.BRUSH_SIZE||"1280x720").split("x").map(Number)
const out=process.env.BRUSH_OUT||path.resolve("build/pvp-preview-"+port,"views-"+width)
const scenery=["mist","snow","bamboo","ochre","moon"]
fs.mkdirSync(out,{recursive:true})

async function play(browser){
    const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,serviceWorkers:"block"})
    const errors=[],frames={},orders=[]
    let step="loading"
    p.on("pageerror",e=>{errors.push(e.message);console.error(e.stack)})
    p.on("response",r=>{
        if(!r.url().startsWith(api+"/api/v1/")||r.request().method()!=="POST")return
        const route=new URL(r.url()).pathname
        if(!r.ok())errors.push(route+" "+r.status())
        if(route.endsWith("/order")||route.endsWith("/drillOrder"))orders.push(route)
    })
    await p.route("**/*",r=>[api,web].includes(new URL(r.request().url()).origin)?r.continue():r.abort())
    await p.addInitScript(()=>{
        window.nodeFor=function find(key,node=window.cc?.find?.("Canvas")){
            if(!node?.activeInHierarchy||!cc.isValid(node,true))return
            if(node.name===key)return node
            for(const c of node.children){
                const hit=find(key,c)
                if(hit)return hit
            }
        }
    })
    const wait=async(...names)=>{
        step="waiting for "+names.join(" ")
        await p.waitForFunction(names=>names.every(k=>!!nodeFor(k)),names)
    }
    const tap=async(name,delay=130)=>{
        await wait(name)
        step="tapping "+name
        const [x,y]=await p.evaluate(k=>{
            const pos=nodeFor(k).convertToWorldSpaceAR(cc.v2())
            return [innerWidth*pos.x/cc.winSize.width,innerHeight*(1-pos.y/cc.winSize.height)]
        },name)
        assert(x>0&&x<width&&y>0&&y<height,name+" offscreen "+x+","+y)
        await p.touchscreen.tap(x,y)
        if(delay)await p.waitForTimeout(delay)
    }
    const shot=name=>p.screenshot({path:path.join(out,name+".png")})
    async function forecast(){
        const cue=await p.evaluate(()=>{
            const head=nodeFor("duelHeader"),left=nodeFor("channel0"),right=nodeFor("channel1")
            const {round,forecast}=window.viewStage.playing
            return {round,forecast,shown:nodeFor("storyForecast")?.getComponent(cc.Label).string,
                fits:head.x-head.width/2>left.x+left.width/2&&head.x+head.width/2<right.x-right.width/2}
        })
        assert.equal(cue.round,1)
        assert(cue.forecast&&cue.fits)
        assert.equal(cue.shown,cue.forecast)
        return cue.shown
    }
    async function read(name,previous){
        step="reading timeline "+name
        const snapshot=await p.waitForFunction(prev=>{
            const f=readRail()
            return f&&f.hero!==prev&&f
        },previous)
        const f=frames[name]=await snapshot.jsonValue()
        await snapshot.dispose()
        assert.equal(f.current,f.hero,name+" marker does not identify the actual attacker")
        assert(f.inside,name+" timeline is outside the visible play area")
        assert.equal(f.ids[0],f.hero,name+" current portrait is not first")
        assert.deepEqual(f.ids,f.queue.slice(0,10),name+" wrong upcoming portraits")
        return f
    }
    const scene=async name=>{
        step="loading backdrop "+name
        const frame=await p.waitForFunction(keys=>keys.find(k=>{
            const art=nodeFor("scene_"+k,nodeFor("battleView"))
            return !!art?.getComponent(cc.Sprite)?.spriteFrame
        }),name?[name]:scenery)
        const id=await frame.jsonValue()
        await frame.dispose()
        const layout=await p.evaluate(id=>{
            const n=nodeFor("scene_"+id),lo=n.convertToWorldSpaceAR(cc.v2(-n.width/2,-n.height/2))
            const hi=n.convertToWorldSpaceAR(cc.v2(n.width/2,n.height/2))
            const labels=nodeFor("battleScenery")?.getComponentsInChildren(cc.Label)
            return {
                // The hunt applies a moving camera to the ground and actors.
                full:!!nodeFor("huntStatus")||lo.x<=1&&lo.y<=1&&hi.x>=cc.winSize.width-1&&hi.y>=cc.winSize.height-1,
                title:!labels||labels.some(l=>l.string===__require("ModuTables").uiCopy.BattleView[id])
            }
        },id)
        assert.deepEqual(layout,{full:true,title:true},id+" backdrop or selector")
        return id
    }
    async function change(){
        const id=await scene()
        await tap("battleScenery")
        await scene(scenery[(scenery.indexOf(id)+1)%scenery.length])
    }
    try{
        await p.goto(web)
        await wait("loginBtn")
        assert.equal(await p.evaluate(()=>__require("CloudCommand").apiBase),api+"/api/v1")
        await loginPage(p)
        await wait("storyDeploy")
        await checkFresh(p)
        await p.evaluate(()=>{
            // Inspect the original playback cursors. Never replace the report,
            // invoke a turn or set a unit's HP, speed, charge or animation state.
            const stage=__require("DuelStage").default.prototype,play=stage.play
            stage.play=function(...args){window.viewStage=this;return play.apply(this,args)}
            const hunt=__require("HuntPlayback").default.prototype,tick=hunt.tick
            hunt.tick=function(...args){window.huntLog=this;return tick.apply(this,args)}
            window.readRail=()=>{
                const rail=nodeFor("turnRail")
                if(!rail)return
                const hunt=nodeFor("huntStatus")&&window.huntLog
                const event=hunt?hunt.current:window.viewStage?.active
                if(!event)return
                const {hero,round}=event,t=window.viewStage?.playing
                const events=hunt?hunt.battle.events.filter(e=>e.round===round):t.events
                const i=events.indexOf(event)
                const queue=!hunt&&t.queue?.length?t.queue.slice(t.queue.indexOf(hero)):events.slice(i).map(e=>e.hero)
                // A preceding blow can remove a future seat mid-round.
                const prior=events[i-1]?.frame?.after
                const alive=id=>!prior?.some(u=>u.id===id&&u.hp<=0)
                const actors=[]
                function scan(n){
                    if(!n.activeInHierarchy||!cc.isValid(n,true))return
                    const match=/^turnActor(-?\d+)$/.exec(n.name)
                    if(match){
                        const {x,y}=n.convertToWorldSpaceAR(cc.v2())
                        const inside=x>0&&x<cc.winSize.width&&y>0&&y<cc.winSize.height
                        actors.push({id:Number(match[1]),y,inside,current:!!nodeFor("turnCurrent",n)})
                    }
                    n.children.forEach(scan)
                }
                scan(rail)
                const selected=actors.filter(a=>a.current)
                if(selected.length!==1)return
                actors.sort((a,b)=>b.y-a.y)
                return {round,hero,current:selected[0].id,ids:actors.map(a=>a.id),queue:queue.filter(alive),
                    inside:actors.every(a=>a.inside),elapsed:hunt?hunt.turn:window.viewStage.now}
            }
        })
        await tap("storyDeploy",0)
        await wait("duelReveal","battleView","turnCurrent","battlePause","battleScenery")
        await p.waitForFunction(()=>!!readRail())
        await tap("battlePause")
        const first=await read("first")
        const openingCue=await forecast()
        await tap("channel1")
        await wait("fieldState1")
        assert.equal(await forecast(),openingCue)
        await tap("channel1")
        assert(await p.evaluate(()=>!nodeFor("fieldState0")&&nodeFor("storySpeed").getComponentsInChildren(cc.Label)
            .some(l=>l.string===__require("ModuTables").uiCopy.BattleView.paused)),"pause or collapsed details")
        const start=scenery.indexOf(await scene()),pausedOrders=orders.length
        for(let i=0;i<scenery.length;i++){
            const id=scenery[(start+i)%scenery.length]
            if(i)await tap("battleScenery")
            await scene(id)
            await p.waitForTimeout(380)
            const name=(scenery.indexOf(id)+1)+"-"+id
            assert.deepEqual(await read(name),first,"pause must freeze the same turn across scene changes")
            assert.equal(orders.length,pausedOrders)
            assert(await p.evaluate(ids=>{
                const tokens=ids.map(i=>nodeFor("turnActor"+i))
                return tokens.slice(1).every(t=>t.scaleX<tokens[0].scaleX)
            },first.ids),name+" active portrait must stand out")
            await shot(name)
            console.log("Captured",name)
        }
        await tap("battleScenery")
        await scene(scenery[start])
        await tap("channel0")
        await wait("fieldState0")
        await tap("channel0")
        assert(!await p.evaluate(()=>!!nodeFor("fieldState0")),"details did not collapse")
        await tap("battlePause")
        const next=await read("next",first.hero)
        assert(!next.ids.includes(first.hero),"acted unit still in queue")
        await shot("next")
        if(process.argv.includes("--scenes-only")){
            assert.deepEqual(errors,[])
            return
        }
        await tap("storySpeed")
        await tap("storySpeed")
        await wait("duelDone")
        await tap("duelReview")
        await wait("duelReviewSheet")
        await shot("review")
        const rounds=await p.evaluate(()=>__require("ShanhaiService").currentStory().data.room.battle.rounds.length)
        for(let i=1;i<rounds;i++)await tap("duelPrevious")
        const settled=orders.length
        await tap("duelReplay",0)
        await wait("duelReveal","turnCurrent")
        await read("replay")
        assert.equal(await forecast(),openingCue)
        await shot("replay")
        await wait("duelReviewSheet")
        assert.equal(orders.length,settled,"replay submitted another order")
        await tap("duelReportBack")
        await tap("duelFinish")
        await p.waitForFunction(()=>!nodeFor("shanhaiBattle")&&!nodeFor("storySending"))
        await tap("moreBtn")
        await tap("homeNotebook")
        await tap("practiceHistory0")
        await wait("historyRound")
        await shot("history")
        await tap("practiceBack")
        for(const cadence of ["Daily","Weekly"]){
            const response=p.waitForResponse(r=>r.request().method()==="POST"&&r.url()===api+"/api/v1/story/puzzle")
            await tap("practice"+cadence)
            const {units,skills,mana}=(await (await response).json()).data.puzzle.battle
            await wait("practiceBoard","practicePass","battleScenery")
            await scene()
            const tiles=await p.evaluate(ids=>ids.map(id=>{
                const tile=nodeFor("practiceUnit"+id)
                return [!!nodeFor("practicePortrait",tile),nodeFor("practiceHealth",tile)?.width||0]
            }),units.map(u=>u.id))
            for(const [i,u] of units.entries()){
                assert(tiles[i][0],cadence+" missing portrait "+u.id)
                assert(Math.abs(tiles[i][1]/125-u.hp/u.maxHp)<.01,cadence+" wrong health "+u.id)
            }
            await shot("puzzle-"+cadence)
            const skill=skills.find(s=>s.cost<=mana[0])
            if(skill)await tap("practiceSkill"+skill.id)
            await change()
            await tap("practiceBack")
        }
        await tap("practiceBack")
        await tap("duelMenu")
        await tap("duelPractice")
        await wait("drillOrders","drillPass","drillSkill1","drillSkill2","drillSkill3","drillSkill4")
        await scene()
        await shot("drill-orders")
        let revealed
        for(const [button,name] of [["drillPass","drill"],["drillReplay","drill-replay"]]){
            await tap(button,0)
            await wait("drillReveal","drillSkipReplay","turnCurrent")
            const frame=await read(name)
            const report=await p.evaluate(()=>{
                const {orders,tactic,auto,queue}=viewStage.playing
                return {orders,tactic,auto,queue}
            })
            assert.deepEqual(report.orders,[{skill:0,target:0},{skill:0,target:0}])
            assert.deepEqual(report.auto,[false,false])
            assert.deepEqual(report.tactic.after,[5,5])
            if(revealed)assert.deepEqual(report,revealed,"replay changed the opening or spirit balance")
            revealed=report
            assert(await p.evaluate(ids=>{
                const rail=nodeFor("turnRail")
                const x=rail.convertToWorldSpaceAR(cc.v2(rail.width/2,0)).x
                return ids.every(id=>{
                    const plate=nodeFor("vitals"+id)
                    return !plate||plate.convertToWorldSpaceAR(cc.v2(-plate.width/2,0)).x>x
                })
            },frame.ids),"drill labels overlap the turn rail")
            await shot(name)
            await wait("drillResult")
        }
        assert.equal(orders.length,settled+1)
        await tap("drillHome")
        await tap("duelBack")
        for(const button of ["turnHome","inkMenuBtn","jadeJourney","jadeRematch","rematchStage0","rematchStart"])
            await tap(button)
        await wait("duelReveal","turnCurrent","battleScenery")
        await scene()
        await read("rematch")
        await forecast()
        await shot("rematch")
        await tap("storySpeed")
        await tap("storySpeed")
        await wait("rematchReward")
        for(const button of ["rematchSelect","rematchBack","journeyBack","inkBack","huntMenu","huntStart"])
            await tap(button)
        await wait("huntStatus","turnCurrent","battleScenery")
        await scene()
        const boss=await read("hunt")
        await shot("hunt")
        await read("hunt-next",boss.hero)
        await tap("huntReport")
        await wait("huntDetails")
        await shot("hunt-report")
        await tap("huntReport")
        await wait("battleScenery")
        await change()
        await tap("huntSpeed")
        await tap("brushPause")
        await wait("brushResume")
        await tap("brushResume")
        await wait("huntStatus","turnCurrent")
    }catch(e){
        console.error(step,errors)
        await shot("failed").catch(()=>{})
        throw e
    }finally{
        fs.writeFileSync(path.join(out,"timeline.json"),JSON.stringify(frames,null,2))
        await p.close()
    }
    assert.deepEqual(errors,[])
}
;(async()=>{
    const browser=await chromium.launch({channel:"chrome",headless:true,args:["--enable-unsafe-swiftshader"]})
    try{await play(browser)}finally{await browser.close()}
    console.log("Passed",width+"×"+height,out)
})().catch(e=>{console.error(e);process.exitCode=1})
