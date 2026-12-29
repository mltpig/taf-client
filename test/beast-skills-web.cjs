// Real first encounter and in-game replay. Use an isolated PVP_BASE_PORT.
const assert=require("node:assert/strict")
const fs=require("node:fs"),path=require("node:path")
const {chromium}=require("../scripts/medium-roster/deps.cjs")("playwright-core")
const {loginPage}=require("./account-login.cjs")
const {checkFresh}=require("./turn-starters.cjs")
const port=Number(process.env.PVP_BASE_PORT)
assert(Number.isInteger(port)&&port>1023&&port<65534&&![8106,18080,18081].includes(port),"Need a disposable preview")
const api="http://127.0.0.1:"+port,origin="http://127.0.0.1:"+(port+1),out=process.env.BRUSH_OUT
if(out)fs.mkdirSync(out,{recursive:true})

function observe(){
    const proto=__require("DuelStage").default.prototype
    const {play,begin,finish,paint}=proto
    const runs=window.runs=[]
    let cast,run
    proto.play=function(round,...args){
        if(!this.watched){
            this.watched=true
            for(const f of this.seats){
                const hit=f.hit
                f.hit=function(e,h,actor){
                    hit.call(this,e,h,actor)
                    if(run&&actor.unit.id===cast.hero)
                        run.hits.push([this.unit.id,h.at,this.unit.hp,this.unit.rage,e.hits.indexOf(h)])
                }
            }
            const spread=this.wash.spread
            this.wash.spread=function(g,s,e,...args){
                const result=spread.call(this,g,s,e,...args)
                if(run&&s.index>=0&&s.dt<144)run.ink[e.target]=true
                return result
            }
        }
        run=null
        cast=round.round===3&&round.events.find(e=>e.hero===-2&&e.frame?.beast)
        if(cast){
            const {rules}=__require("ShanhaiService").currentStory().data
            run={speed:this.speed,begins:0,finishes:0,hits:[],ink:{},tallies:{},name:cast.frame.beast.name,
                targets:cast.frame.events.map(e=>e.target),beats:Math.max(...cast.frame.events.map(e=>e.hits.length)),
                seats:cast.frame.events.map(e=>rules.numbers[round.start.find(u=>u.id===e.target).cell]).join("、"),
                expected:cast.hits.map(h=>[h.target,h.at,h.hp,h.rage,cast.frame.events.find(e=>e.target===h.target).hits.indexOf(h)])}
            runs.push(run)
        }
        return play.call(this,round,...args)
    }
    proto.begin=function(e){
        begin.call(this,e)
        if(e===cast){
            run.begins++
            run.warning=findActive("beastWarning")?.getComponent(cc.Label).string
        }
    }
    proto.paint=function(){
        paint.call(this)
        if(!run||this.active!==cast||this.ink.index<0)return
        run.clock=this.ink.hits.length
        for(const id of run.targets){
            const f=this.fighters[id]
            if(f.tally.node.activeInHierarchy&&f.lastContact>=cast.at)run.tallies[id]=f.tally.string
        }
        if(window.saveImpact&&!run.captured&&Object.keys(run.tallies).length===run.targets.length){
            const rate=this.speed
            this.speed=0
            run.captured=true
            requestAnimationFrame(()=>window.saveImpact("impact-"+runs.length).finally(()=>{this.speed=rate}))
        }
    }
    proto.finish=function(){
        const e=this.active
        finish.call(this)
        if(run&&e===cast){
            run.finishes++
            run.settled=cast.frame.after.every(row=>["hp","rage","shield","meter"].every(k=>row[k]===this.fighters[row.id].unit[k]))
        }
    }
}

async function run(browser){
    const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,serviceWorkers:"block"})
    const errors=[]
    page.on("pageerror",e=>errors.push(e.message))
    await page.route("**/*",r=>[api,origin].includes(new URL(r.request().url()).origin)?r.continue():r.abort())
    await page.addInitScript(()=>{
        window.findActive=function find(key,n=window.cc?.find?.("Canvas")){
            if(!n?.activeInHierarchy)return
            if(n.name===key)return n
            for(const child of n.children){const hit=find(key,child);if(hit)return hit}
        }
    })
    const wait=key=>page.waitForFunction(k=>!!findActive(k),key,{timeout:75000})
    const tap=async key=>{
        await wait(key)
        const [x,y]=await page.evaluate(k=>{
            const p=findActive(k).convertToWorldSpaceAR(cc.v2())
            return [innerWidth*p.x/cc.winSize.width,innerHeight*(1-p.y/cc.winSize.height)]
        },key)
        await page.touchscreen.tap(x,y)
        await page.waitForTimeout(130)
    }
    const shot=name=>out&&page.screenshot({path:path.join(out,name+".png")})
    if(out)await page.exposeFunction("saveImpact",shot)
    try{
        await page.goto(origin)
        await wait("loginBtn")
        assert.equal(await page.evaluate(()=>__require("CloudCommand").apiBase),api+"/api/v1")
        await loginPage(page)
        await checkFresh(page)
        await tap("storyBeastSkills")
        await wait("beastSkillBack")
        assert(await page.evaluate(()=>{
            const {stages,beasts}=__require("ShanhaiService").currentStory().data
            const s=stages[0]
            return s.beastSkills.length===5&&s.beastSkills.every((v,i)=>{
                const words=findActive("beastSkill"+i).getComponentsInChildren(cc.Label).map(l=>l.string)
                return [v.name,v.hint,beasts[s.foes[i]]].every(word=>words.includes(word))
            })
        }))
        await shot("sheet")
        await tap("beastSkillBack")
        await page.evaluate(observe)
        await tap("storyDeploy")
        await tap("storySpeed")
        await tap("storySpeed")
        await wait("duelReview")
        const count=await page.evaluate(()=>__require("ShanhaiService").currentStory().data.room.battle.rounds.length)
        await tap("duelReview")
        for(let i=count;i>3;i--)await tap("duelPrevious")
        await wait("duelReplay")
        await shot("report")
        const detail=await page.evaluate(()=>{
            const round=__require("ShanhaiService").currentStory().data.room.battle.rounds[2]
            const group=round.events.findIndex(e=>e.hero===-2)
            const heal=round.events.findIndex(e=>e.frame.changes?.some(c=>c.reason==="beastHeal"))
            const change=round.events[heal].frame.changes.find(c=>c.reason==="beastHeal")
            return {group,heal,name:round.start.find(u=>u.id===change.target).name,amount:change.amount}
        })
        await tap("duelEvent"+detail.group)
        await wait("duelDetailBack")
        await shot("targets")
        await tap("duelDetailBack")
        await tap("duelEvent"+detail.heal)
        await wait("beastEffects")
        const label=await page.evaluate(()=>findActive("beastEffects").getComponent(cc.Label).string)
        assert(label.includes(detail.name)&&label.includes("+"+detail.amount))
        await shot("healing")
        await tap("duelDetailBack")
        await tap("duelReplay")
        await wait("duelReportBack")
        const runs=await page.evaluate(()=>window.runs)
        assert.equal(runs.length,2)
        for(const r of runs){
            assert.equal(r.speed,4)
            assert.equal(r.begins,1)
            assert.equal(r.finishes,1)
            assert(r.warning?.includes(r.name)&&r.warning.includes(r.seats))
            assert.equal(r.settled,true)
            assert.equal(new Set(r.targets).size,2)
            assert.equal(r.clock,r.beats)
            assert(r.expected.every(h=>h[4]>=0))
            assert.deepEqual(r.hits,r.expected)
            for(const id of r.targets){
                assert(r.ink[id],"missing impact on "+id)
                assert(r.tallies[id],"missing damage number on "+id)
            }
        }
        assert.deepEqual(runs[0].hits,runs[1].hits)
        assert.deepEqual(errors,[])
        console.log("First encounter and replay, 4x",runs[0].name,runs[0].targets,runs[0].hits.length,"hits")
    }catch(e){
        await shot("error")
        console.error(errors,await page.evaluate(()=>window.runs))
        throw e
    }
}
chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]}).then(async browser=>{
    try{await run(browser)}finally{await browser.close()}
}).catch(e=>{console.error(e);process.exitCode=1})
