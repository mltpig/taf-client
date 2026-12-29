// PVP_BASE_PORT must point to a disposable preview with its own database.
// Earn every upgrade through the production account and battle services.
const assert=require("node:assert/strict")
const fs=require("node:fs"),path=require("node:path")
const {chromium}=require("../scripts/medium-roster/deps.cjs")("playwright-core")
const {loginPage}=require("./account-login.cjs")
const starters=require("./turn-starters.cjs")
const base=Number(process.env.PVP_BASE_PORT)
assert(Number.isInteger(base)&&base>1023&&base<65534&&![8106,18080,18081].includes(base),"Set PVP_BASE_PORT for an isolated preview")
const origin="http://127.0.0.1:"+(base+1),api="http://127.0.0.1:"+base
const out=process.env.BRUSH_OUT
if(out)fs.mkdirSync(out,{recursive:true})

async function run(browser){
    const p=await browser.newPage({viewport:{width:667,height:375},hasTouch:true,isMobile:true,serviceWorkers:"block"})
    const errors=[]
    p.on("pageerror",e=>errors.push(e.message))
    await p.route("**/*",r=>[origin,api].includes(new URL(r.request().url()).origin)?r.continue():r.abort())
    await p.addInitScript(()=>{
        window.findActive=function find(k,n=window.cc?.find?.("Canvas")){
            if(!n?.activeInHierarchy)return
            if(n.name===k)return n
            for(const child of n.children){const v=find(k,child);if(v)return v}
        }
    })
    const wait=(...keys)=>p.waitForFunction(keys=>keys.every(k=>findActive(k)),keys,{timeout:90000})
    const tap=async key=>{
        await wait(key)
        const [x,y]=await p.evaluate(k=>{
            const v=findActive(k).convertToWorldSpaceAR(cc.v2())
            return [innerWidth*v.x/cc.winSize.width,innerHeight*(1-v.y/cc.winSize.height)]
        },key)
        const {width,height}=p.viewportSize()
        assert(x>0&&x<width&&y>0&&y<height,key+" outside screen")
        await p.touchscreen.tap(x,y)
        await p.waitForTimeout(180)
    }
    const shot=name=>out&&p.screenshot({path:path.join(out,name+".png")})
    const home=async stage=>{
        await p.waitForFunction(()=>!findActive("rosterPanel")&&!findActive("jadeJourneyPanel")&&!findActive("duelResult"))
        await wait("storyDeploy")
        assert.deepEqual(await p.evaluate(()=>{
            const d=__require("ShanhaiService").currentStory().data
            return [d.stage,d.best.length,!!d.room]
        }),[stage,stage,false])
    }
    try{
        await p.goto(origin)
        await wait("loginBtn")
        assert.equal(await p.evaluate(()=>__require("CloudCommand").apiBase),api+"/api/v1")
        await loginPage(p)
        await starters.checkFresh(p)
        await starters.opening(p)
        const stage=await p.evaluate(async()=>{
            const s=__require("ShanhaiService").currentStory()
            while(s.data.best.length<7){
                await s.send("start",{stage:s.data.best.length})
                const {room}=s.data
                if(!room.equipped||room.battle.units.some(u=>u.id<0&&u.rage!==50))throw Error("unexpected opening")
                while(s.data.room.phase==="playing")
                    await s.send("order",{id:room.id,round:s.data.room.battle.round,skill:0,target:0})
                if(s.data.room.battle.winner!==0)return s.data.room.stage
                await s.send("leave",{id:room.id})
            }
            throw Error("untrained starting party swept seven stages")
        })
        await tap("storyDeploy")
        await wait("storyTrain","storyHunt","duelReview","storyRetry","storyArrange","storyOutcome")
        await shot("loss-667")
        await tap("storyTrain")
        await wait("rosterBack","rosterHero"+starters.team[0])
        await tap("rosterBack")
        await home(stage)
        await p.setViewportSize({width:844,height:390})
        await tap("storyDeploy")
        await tap("storySpeed")
        await tap("storySpeed")
        await shot("battle-4x")
        await wait("storyTrain","storyHunt")
        await shot("loss-844")
        await tap("storyHunt")
        await wait("journeyAction","journeyHunt")
        await p.waitForFunction(()=>!findActive("journeySync"))
        await tap("journeyAction")
        await p.waitForFunction(()=>!findActive("journeySync"))
        await shot("fit")
        await tap("journeyBack")
        await home(stage)
        const trained=await p.evaluate(async()=>{
            const r=__require("RosterService"),j=__require("JadeService"),s=__require("ShanhaiService").currentStory()
            const {hero:wearer,set,region,tier}=j.firstReward().rule
            const id=10002 // The guard needs the star, the frost set stays on the striker.
            const worn=()=>__require("InkEvolution").ledger().bag.filter(x=>x.owner===wearer&&x.set===set).length
            if(!worn())throw Error("starter equipment missing")
            await r.refreshRoster()
            await r.rosterAction({op:"draw",count:r.rosterRules().batch})
            await r.rosterAction({op:"wish",id})
            await r.rosterAction({op:"train",id,count:0})
            const hunt=await j.startHunt(region,tier)
            if(!hunt.win)throw Error("starter hunt failed")
            await new Promise(resolve=>setTimeout(resolve,hunt.durationMs+150))
            await j.finishHunt(hunt)
            if(!await j.action({op:"fit",id:wearer,set}))throw Error("could not equip first-clear reward")
            const {bonusBP}=r.rosterProfile().heroes[id]
            const base=s.data.rules.heroes.find(h=>h.id===id).maxHp
            return {id,wearer,bonusBP,pieces:worn(),hp:Math.round(base*(10000+bonusBP)/10000)}
        })
        assert(trained.bonusBP>0&&trained.pieces>=4)
        await tap("storyTeam")
        await tap("duelHero"+trained.id)
        assert(await p.evaluate(hp=>findActive("duelDraft").getComponentsInChildren(cc.Label).some(l=>l.string.includes(String(hp))),trained.hp))
        await shot("formation")
        await tap("duelBack")
        await tap("storyDeploy")
        await tap("storySpeed")
        await tap("storySpeed")
        await wait("duelResult")
        const result=await p.evaluate(({id,wearer})=>{
            const {battle}=__require("ShanhaiService").currentStory().data.room
            const hits=battle.rounds.flatMap(t=>t.events.filter(e=>e.hero===wearer).flatMap(e=>e.hits))
            return {hp:battle.units.find(u=>u.id===id).maxHp,winner:battle.winner,jade:hits.filter(h=>h.kind==="jade").length}
        },trained)
        await shot("retry")
        assert.equal(result.hp,trained.hp)
        assert(result.jade>0)
        assert.equal(result.winner,0)
        await tap("duelFinish")
        await home(stage+1)
        assert.deepEqual(errors,[])
        console.log("Ordinary campaign, first setback and upgraded retry",{stage:stage+1,trained,result})
    }catch(e){
        await shot("error")
        console.error(errors)
        throw e
    }
}
chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]}).then(async browser=>{
    try{await run(browser)}finally{await browser.close()}
}).catch(e=>{console.error(e);process.exitCode=1})
