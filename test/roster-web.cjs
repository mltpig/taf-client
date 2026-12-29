// Fresh account on a local Web Mobile preview. Use production story commands
// for the two real victories. Drive recruitment with touch, never edit saves.
const starters=require("./turn-starters.cjs")
const assert=require("node:assert/strict")
const fs=require("node:fs"),os=require("node:os"),path=require("node:path")
const {chromium}=require(require.resolve("playwright-core",{paths:[
    __dirname,path.join(os.homedir(),".cache/codex-runtimes/codex-primary-runtime/dependencies/node")
]}))
const base=Number(process.env.PVP_BASE_PORT||19521)
assert(Number.isInteger(base)&&base>1023&&base<65534)
const url=new URL(process.env.BRUSH_URL||"http://127.0.0.1:"+(base+1)+"/")
assert.equal(url.hostname,"127.0.0.1")
const [width,height]=(process.env.BRUSH_SIZE||"844x390").split("x").map(Number)
const out=process.env.BRUSH_OUT||path.join(os.tmpdir(),"roster-web",width+"x"+height)
fs.mkdirSync(out,{recursive:true})
async function run(browser){
    const reset=process.argv.includes("--reset")
    const guest="due.guestKey.http://127.0.0.1:"+base+"/api/v1"
    const old="0".repeat(64),save="modu.brush.1.9"
    const seed=[[guest,old],[save,"old progress"],["third-party-setting","keep"]]
    const storageState=reset?{cookies:[],origins:[{origin:url.origin,localStorage:seed.map(([name,value])=>({name,value}))}]}:undefined
    const p=await browser.newPage({serviceWorkers:"block",viewport:{width,height},hasTouch:true,isMobile:true,storageState})
    const logins=[]
    p.on("response",r=>{if(r.request().method()==="POST"&&r.url().endsWith("/api/v1/login"))logins.push(r.status())})
    const errors=[]
    let step="login"
    p.setDefaultTimeout(15000)
    p.on("pageerror",e=>{console.error(e.stack);errors.push(e.message)})
    p.on("console",m=>{if(m.type()==="error")console.error(m.text().slice(0,260))})
    await p.route("**/*",r=>[url.origin,"http://127.0.0.1:"+base].includes(new URL(r.request().url()).origin)?r.continue():r.abort())
    await p.addInitScript(()=>{
        window.control=function find(k,n=window.cc?.find?.("Canvas")){
            if(!n?.activeInHierarchy)return
            if(n.name===k)return n
            for(const c of n.children){const v=find(k,c);if(v)return v}
        }
    })
    const wait=(...keys)=>p.waitForFunction(ks=>ks.every(k=>!!control(k)),keys)
    const has=k=>p.evaluate(k=>!!control(k),k)
    const get=()=>p.evaluate(()=>__require("RosterService").rosterProfile())
    const waitForRev=rev=>p.waitForFunction(rev=>__require("RosterService").rosterProfile().rev>rev,rev)
    const tap=async k=>{
        step="tap "+k
        await wait(k)
        const [x,y]=await p.evaluate(k=>{
            const v=control(k).convertToWorldSpaceAR(cc.v2())
            return [innerWidth*v.x/cc.winSize.width,innerHeight*(1-v.y/cc.winSize.height)]
        },k)
        assert(x>0&&x<width&&y>0&&y<height,k+" outside screen")
        await p.touchscreen.tap(x,y)
        await p.waitForTimeout(160)
    }
    const shot=async name=>{
        await p.waitForTimeout(210)
        await p.screenshot({path:path.join(out,name+".png")})
    }
    const {loginPage}=require("./account-login.cjs")
    async function login(){
        await p.goto(url.href)
        await wait("loginBtn")
        assert.equal(await p.evaluate(()=>__require("CloudCommand").apiBase),"http://127.0.0.1:"+base+"/api/v1")
        await loginPage(p)
        await wait("storyDeploy","rosterHeroes","rosterDraw","rosterJade","rosterTasks")
    }
    try{
        await login()
        if(reset){
            assert.deepEqual(logins,[200])
            assert(await p.evaluate(({guest,old,save})=>{
                if(localStorage.getItem(guest)!==old||localStorage.getItem(save)!==null||
                    localStorage.getItem("third-party-setting")!=="keep")return false
                localStorage.setItem(save,JSON.stringify({wave:7,kills:8}))
                return true
            },{guest,old,save}))
        }
        const {r,p:initial}=await starters.checkFresh(p)
        assert(!await has("bookBtn")&&!await has("chatPanel"))
        await shot("home")
        const viaGates=process.argv.includes("--via-gates")
        if(viaGates){
            await tap("turnHome")
            await tap("huntMenu")
            await wait("huntStart","huntFormation")
            assert(!await has("huntRecruit"))
            starters.checkParty(await p.evaluate(()=>__require("JadeService").savedHunt()))
            await shot("hunt-ready")
            await tap("inkBack")
            await tap("storyMenu")
        }
        await tap("moreBtn")
        await wait("homeNotebook","chatPanel")
        await shot("more")
        await tap("homeNotebook")
        await wait("practiceBack")
        await shot("notebook")
        await tap("practiceBack")
        await tap("towerMenu")
        await wait("bookBtn","adBtn","rankBtn","exchangeBtn","awardBtn","ferryDeploy")
        assert(!await has("rosterDraw"))
        await shot("tower")
        await tap("bookBtn")
        await wait("bookLayer","heroBtn","monsterBtn")
        await shot("book")
        await tap("backBtn")
        await tap("storyMenu")
        await tap("rosterHeroes")
        await wait("rosterHero"+r.starters[0])
        await shot("heroes")
        await tap("rosterTalent")
        await wait("rosterTalentSheet")
        assert(!await has("rosterTalentUp"))
        await shot("talent-start")
        await tap("rosterTalentBack")
        await tap("rosterDetail")
        await wait("rosterDetailBack")
        await shot("growth")
        await tap("rosterDetailBack")
        if(await has("rosterFilter6")){
            await tap("rosterFilter6")
            await wait("rosterCondition0")
            await shot("conditions")
            await tap("rosterCondition0")
            await tap("rosterFilter0")
            await wait("rosterHero"+r.starters[0])
        }
        await tap("rosterTab2")
        await wait("rosterSignin")
        await shot("tasks")
        await tap("rosterSignin")
        await waitForRev(initial.rev)
        const signed=await get()
        assert.equal(signed.counted,6)
        assert.equal(signed.tickets,50)
        assert(signed.signin>0&&!initial.heroes[signed.signin].stars)
        await wait("rosterHero"+signed.signin)
        await shot("signed")
        await tap("rosterBack")
        step="winning first two stages"
        await starters.opening(p,!viaGates)
        if(viaGates){
            await tap("storyDeploy")
            await wait("storyRecruit")
            await shot("reward-tip")
            await tap("storyRecruit")
        }else if(process.argv.includes("--via-tasks")){
            await tap("rosterTasks")
            await wait("rosterToDraw")
            await shot("earned")
            await tap("rosterToDraw")
        }else await tap("rosterDraw")
        await wait("rosterTen")
        const earned=await get()
        starters.checkRewards(earned,r,2)
        await shot("recruit")
        await tap("rosterTen")
        await waitForRev(earned.rev)
        await wait("rosterDrawShow","rosterDrawSkip")
        await shot("draw-show")
        await tap("rosterDrawSkip")
        await p.waitForFunction(()=>!control("rosterDrawShow"))
        await wait("rosterChoice","rosterWish","rosterSingle","rosterTen")
        const drawn=await get()
        assert.equal(drawn.draws,r.batch)
        assert.equal(drawn.choices,1)
        assert.equal(drawn.wishes,1)
        assert.equal(drawn.tickets,earned.tickets-r.batch)
        assert.equal(drawn.firstChoice,true)
        await shot("draw")
        const id=r.pool.find(id=>!drawn.heroes[id].stars&&!drawn.heroes[id].shards)
        assert(id)
        await tap("rosterChoice")
        await tap("rosterHero"+id)
        await shot("choose")
        await tap("rosterConfirm")
        await waitForRev(drawn.rev)
        await wait("rosterFilter0")
        const recruited=await get()
        assert.equal(recruited.choices,0)
        assert.equal(recruited.counted,drawn.counted+1)
        assert.equal(recruited.heroes[id].stars,1)
        await tap("rosterTab1")
        await tap("rosterWish")
        await tap("rosterHero"+id)
        await shot("wish")
        await tap("rosterConfirm")
        await waitForRev(recruited.rev)
        await wait("rosterTrain")
        const gifted=await get()
        assert.equal(gifted.wishes,0)
        assert.equal(gifted.heroes[id].shards,r.wishShards)
        await shot("train")
        await tap("rosterTrain")
        await waitForRev(gifted.rev)
        assert.equal((await get()).heroes[id].bonusBP,r.stepBP)
        await tap("rosterTrainAll")
        await wait("rosterToDraw")
        const trained=await get()
        assert.equal(trained.heroes[id].stars,2)
        assert.equal(trained.heroes[id].bonusBP,r.stepBP*r.steps)
        await shot("trained")
        await tap("rosterBack")
        step="answering a drill for the weekly reward"
        await p.evaluate(async()=>{
            const service=new (__require("DuelService").DuelService)()
            await service.send("drill")
            const {id,rev,hint}=service.data.drill
            await service.send("drillOrder",{id,rev,...hint})
        })
        await tap("rosterTasks")
        await wait("rosterToDraw","rosterAssign")
        assert(!await has("rosterSignin"))
        const weekly=await get(),target=r.starters[0]
        assert.equal(trained.trainingShards,2)
        assert.equal(weekly.trainingShards,4)
        assert.equal(weekly.paid.filter(Boolean).length,2)
        const week=await p.evaluate(()=>__require("RosterService").rosterWeek())
        assert.equal(weekly.paid[week.findIndex(t=>t.id==="arena")],true)
        assert.equal(weekly.tickets,trained.tickets+3)
        await shot("weekly")
        await tap("rosterAssign")
        await tap("rosterHero"+target)
        const missing=r.pool.find(id=>!weekly.heroes[id].stars)
        assert(missing&&!await has("rosterHero"+missing))
        await shot("assign")
        let partial=weekly
        for(let used=1;used<weekly.trainingShards;used++){
            await tap("rosterAssignOne")
            await waitForRev(partial.rev)
            partial=await get()
            assert.equal(partial.trainingShards,weekly.trainingShards-used)
            assert.equal(partial.heroes[target].shards,weekly.heroes[target].shards+used)
            await tap("rosterTab2")
            await tap("rosterAssign")
            await tap("rosterHero"+target)
        }
        assert(!await has("rosterAssignOne"))
        await tap("rosterAssignAll")
        await waitForRev(partial.rev)
        const assigned=await get()
        assert.equal(assigned.trainingShards,0)
        assert.equal(assigned.heroes[target].shards,weekly.heroes[target].shards+weekly.trainingShards)
        await tap("rosterTrain")
        await waitForRev(assigned.rev)
        const cultivated=await get()
        assert.equal(cultivated.heroes[target].bonusBP,r.stepBP)
        assert.equal(cultivated.heroes[target].shards,assigned.heroes[target].shards-r.costs[0])
        const offer=r.shop[0],first=r.talents[0]
        assert.equal(cultivated.pills,0)
        const dust=await p.evaluate(async id=>{
            const j=__require("JadeService"),{ledger}=__require("InkEvolution")
            const uid=ledger().bag.find(x=>!x.owner).uid
            if(!await j.action({op:"recycle",id,uid}))throw Error("missing jade proceeds")
            return ledger().dust
        },target)
        await tap("rosterTalent")
        await tap("rosterToShop")
        await wait("rosterBuy"+offer.id)
        await shot("shop-ready")
        await tap("rosterBuy"+offer.id)
        await waitForRev(cultivated.rev)
        await wait("rosterShopBack")
        const bought=await get()
        assert.equal(bought.pills,offer.pills)
        assert.equal(await p.evaluate(()=>__require("InkEvolution").ledger().dust),dust-offer.dust)
        await shot("shop-bought")
        await tap("rosterShopBack")
        await wait("rosterTalentSheet")
        assert(!await has("rosterTalentUp"),"pills bypassed the star gate")
        await tap("rosterTalentBack")
        await tap("rosterHero"+id)
        await tap("rosterTalent")
        await wait("rosterTalentUp")
        await shot("talent-ready")
        await tap("rosterTalentUp")
        await waitForRev(bought.rev)
        await wait("rosterTalentBack")
        const talented=await get()
        assert.deepEqual(talented.heroes[id],{...cultivated.heroes[id],talent:first.level})
        assert.equal(talented.pills,bought.pills-first.cost)
        await shot("talent-learned")
        await tap("rosterTalentBack")
        await tap("rosterTab2")
        await wait("rosterToDraw")
        assert(!await has("rosterAssign"))
        await tap("rosterBack")
        await login()
        if(reset){
            assert.deepEqual(logins,[200,200])
            assert.equal(await p.evaluate(save=>JSON.parse(localStorage.getItem(save))?.wave,save),7)
        }
        const saved=await get()
        assert.deepEqual(saved.heroes,talented.heroes)
        assert.equal(saved.pills,talented.pills)
        const opening=await p.evaluate(async id=>{
            const s=__require("ShanhaiService").currentStory()
            const {team,cells}=s.data.formation
            const slot=__require("RosterService").rosterRules().mediums.includes(id)?2:0
            await s.send("save",{team:team.map((v,i)=>i===slot?id:v),cells})
            const base=s.data.rules.heroes.find(u=>u.id===id).rage
            await s.send("start",{stage:0})
            const {room}=s.data
            const bonus=room.battle.units.find(u=>u.id===id).rage-base
            await s.send("leave",{id:room.id})
            return bonus
        },id)
        assert.equal(opening,first.rage)
        assert.equal(saved.tickets,weekly.tickets)
        assert.equal(saved.draws,r.batch)
        assert.equal(saved.firstChoice,false)
        assert.equal(saved.signin,signed.signin)
        assert.equal(saved.trainingShards,0)
        await shot("saved")
        await p.goto(url.href)
        await wait("lineBtn")
        await tap("lineBtn")
        await wait("okBtn")
        // The confirmation sheet slides in before it accepts touches.
        await p.waitForTimeout(450)
        await tap("okBtn")
        await wait("ferryDeploy","bookBtn","adBtn")
        assert(!await has("rosterHeroes")&&!await has("rosterDraw"))
        assert(!await p.evaluate(()=>__require("RosterService").rosterReady()))
        await shot("offline")
        assert.deepEqual(errors,[])
        console.log(JSON.stringify({out,width,height,signin:signed.signin,choice:id,owned:saved.counted,stars:saved.heroes[id].stars,weekly:saved.weekly}))
    }catch(e){
        console.error("Failed at",step)
        await shot("failed")
        throw e
    }
}
async function main(){
    const browser=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]})
    try{await run(browser)}finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
