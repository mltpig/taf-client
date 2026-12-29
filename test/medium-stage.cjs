// Cocos WebGL renderer against a standalone MR8 Go trial. Never contact the
// account API. Start due-server/test/journey/six.py and a Web Mobile build.
const assert=require("node:assert/strict"),path=require("node:path"),fs=require("node:fs")
const {chromium}=require("../scripts/medium-roster/deps.cjs")("playwright-core")
const {formations}=require("../scripts/six-fields/pair.js")
const trial=process.env.TRIAL_URL||"http://127.0.0.1:8106"
const web=process.env.BRUSH_URL||"http://127.0.0.1:19362/"
for(const url of [trial,web])assert.equal(new URL(url).hostname,"127.0.0.1")
const out=process.env.MEDIUM_OUT
async function inspect(games){
    const check=(ok,msg)=>{if(!ok)throw Error(msg)}
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
    const {tables}=__require("ModuTables")
    const {box}=__require("BrushUi")
    const {preparePaper,mediumSheet}=__require("HuntPaper")
    const {readActions,newTrack}=__require("MediumActions")
    const Stage=__require("DuelStage").default
    const Playback=__require("HuntPlayback").default
    const root=box(cc.find("Canvas"),"mediumTest",0,0,1280,720)
    root.zIndex=30000
    const {BattleView,prepareView}=__require("BattleView")
    await prepareView(2)
    const view=new BattleView(root,2)
    view.paused=true
    const landscape=view.image.getMaterial(0)
    function verify(canvas){
        check(canvas?.available&&canvas.back?.sprite.node.active&&canvas.front?.sprite.node.active,"cinema disabled")
        const {ctx,texture}=canvas.back,w=1280,h=632
        const bitmap=ctx.getImageData(0,0,w,h).data
        check(bitmap.some((a,i)=>i%4===3&&a>64),"empty back layer")
        // Dynamic HTML canvas updates must preserve initWithElement's Y axis.
        // Inspect the actual WebGL upload. A canvas-only test misses this.
        const gl=cc.game._renderContext,fb=gl.createFramebuffer()
        const old=gl.getParameter(gl.FRAMEBUFFER_BINDING)
        try{
            gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
            gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture.getImpl()._glID,0)
            check(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE,"texture unreadable")
            const pixels=new Uint8Array(bitmap.length)
            gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
            for(let i=3;i<pixels.length;i+=68)check(Math.abs(pixels[i]-bitmap[i])<2,"misaligned field texture")
        }finally{
            gl.bindFramebuffer(gl.FRAMEBUFFER,old)
            gl.deleteFramebuffer(fb)
        }
    }
    const openMs=tables.channel[0].openMs
    const numbers={casts:0,hits:0,opens:[],group:0,effects:0,normals:0,hunt:0,contacts:0,ribbons:0,early:0,bells:0,thunder:0}
    const projectiles=new Set()
    const captured=new Set()
    const shot=async key=>{
        if(captured.has(key))return
        captured.add(key)
        if(!window.shot)return
        await frame();await frame()
        await window.shot(key)
    }
    for(const [index,report] of games.entries()){
        const {units,actions}=report
        const side=index%2
        await preparePaper(Array.from(new Set(units.map(u=>Math.abs(u.id)))),[],root)
        const stage=new Stage(root,units,side,100,()=>{},{},{max:100,spirits:[]})
        stage.fx.unschedule(stage.tick)
        let veils=0
        const fill=stage.shade.fill.bind(stage.shade)
        stage.shade.fill=()=>{veils++;fill()}
        for(let i=0;i<120;i++){
            if(cc.resources.get("inkFx/atmosphere",cc.EffectAsset)&&
                cc.resources.get("inkFx/inscriptions",cc.Texture2D))break
            await frame()
        }
        // Compare actual drawing around each touched seat immediately before
        // and after both cast layers. Existing marks alone must not pass.
        const cinema=stage.fields.cinema,cast=cinema.drawCast,painted=new Set()
        check(typeof cast==="function","missing cast renderer")
        cinema.drawCast=(v,front)=>{
            const {e}=v.f
            if(!front)painted.clear()
            if(v.f.done||e?.kind!=="ultimate"||!v.battle.mediums.includes(e.hero))return cast(v,front)
            const targets=e.hits.filter(h=>v.ms>=h.at&&v.ms-h.at<100&&(h.damage||h.absorbed))
            const sample=h=>{
                const p=v.party[h.target]
                return v.c.getImageData(p.x-45,p.y-90,90,95).data
            }
            const before=targets.map(sample)
            cast(v,front)
            targets.forEach((h,j)=>{
                if(sample(h).some((val,i)=>val!==before[j][i]))painted.add(h.target*cinema.dir)
            })
        }
        const track=newTrack()
        let start=units
        try{
            for(const round of new Set(actions.map(a=>a.round))){
                const list=actions.filter(a=>a.round===round)
                let gap=0
                for(const a of list){
                    a.at+=gap;a.end+=gap
                    for(const e of a.events){
                        e.at+=gap;e.end+=gap
                        for(const h of e.hits)h.at+=gap
                    }
                    gap+=(a.opened?.length||0)*openMs
                }
                const duration=list.at(-1).end+(list.at(-1).opened?.length||0)*openMs
                const events=readActions(list,list.flatMap(a=>a.events),units,100,duration,track,round)
                let done=0,resolved=0
                stage.play({round,start,events,orders:[],durationMs:duration},()=>done++,(_,e,end)=>{
                    if(!end)return
                    resolved++
                    for(const u of e.frame.after){
                        const actual=stage.fighters[u.id].unit
                        for(const name of ["hp","rage","shield","meter"])if(u[name]!=null)
                            check(u[name]===actual[name],"snapshot "+name+" "+u.id)
                    }
                })
                stage.reportTime=t=>t
                const step=ms=>stage.tick(Math.max(0,ms-stage.elapsed+.00001)/1000)
                for(const e of events){
                    const f=stage.fighters[e.hero],h=e.hits[0]
                    const id=Math.abs(e.hero)
                    if(f.paper.medium&&e.kind==="normal"){
                        step(h.at-(h.at-e.at)*.174)
                        const spirit=stage.fields.spirit
                        check(spirit?.flight>0&&spirit.flight<1&&spirit.contacts.length===0,"early contact "+id)
                        check(cinema.available&&cinema.front?.sprite.node.active&&f.paper.grip(stage.root,"edge"),"missing launch "+id)
                        const data=f.paper.film.data
                        check(f.paper.clip.endsWith("1"),"wrong flight phase "+id)
                        const cel=data.frames[data.clips[f.paper.clip][0]]
                        const pin=cc.v2(cel[9]-cel[5],cel[6]-cel[10])
                        const origin=stage.root.convertToNodeSpaceAR(f.paper.node.convertToWorldSpaceAR(pin))
                        const seat=cinema.party[e.hero*cinema.dir]
                        check(Math.abs(seat.tip.x-(seat.x+origin.x-f.foot.x))<.01&&
                            Math.abs(seat.tip.y-(seat.y-origin.y+f.foot.y))<.01,"moving release "+id)
                        check(!stage.fields.pool.some(p=>p.node.active&&p.node.width===51&&p.node.height===51),"generic shot "+id)
                        projectiles.add(id)
                        await shot("normal-"+id)
                    }
                    if(!f.paper.medium&&e.kind==="ultimate"){
                        veils=0
                        step((e.at+h.at*3)/4)
                        check(!stage.inscription.sprite?.node.active,"unexpected ink title "+id)
                        check(view.image.getMaterial(0)!==landscape,"missing ink landscape "+id)
                        check(veils===0,"extra curtain "+id)
                    }
                    if(f.paper.medium&&e.kind==="ultimate"){
                        step((e.at+h.at*3)/4)
                        if(id===10034){
                            const strips=cinema.river?.sheets.filter(s=>s.sprite.node.active)||[]
                            check(strips.length>0&&strips.every(s=>s.sprite.type===cc.Sprite.Type.MESH&&
                                s.grid.triangles.length&&s.grid.nu.every(u=>u>=0&&u<=1)),"missing water mesh")
                            numbers.ribbons++
                        }
                        check(view.image.getMaterial(0)!==landscape,"unchanged landscape "+id)
                        const title=stage.inscription.sprite
                        check(title?.node.active&&title.fillRange<0&&!stage.title.node.active,"missing or duplicate title "+id)
                        if(id===10036){
                            check(mediumSheet(id,"bell")?.loaded,"missing bell texture")
                            numbers.bells++
                        }
                        if(id===10038)numbers.thunder++
                        await shot("windup-"+id)
                    }
                    step(h.at-30)
                    step(h.at)
                    if(Math.abs(e.hero)===10001&&e.kind==="normal"){
                        check(f.sword&&f.paper.sprite.spriteFrame.textureLoaded(),"missing blade")
                        const cut=["shenWheel","shenRise","shenPierce"][e.frame.normalIndex%3]
                        check(f.paper.frameIndex===f.paper.film.data.clips[cut+"1"][0],"wrong sword costume or strike")
                        numbers.normals++
                        await shot("sword")
                    }
                    numbers.casts++
                    numbers.hits+=e.hits.length
                    if(e.frame.events.length>1){
                        step(h.at+65)
                        check(f.paper.medium&&/storm|sea/i.test(f.paper.clip),"wrong splash pose "+f.paper.clip)
                        verify(cinema)
                        const checkBeat=at=>{
                            const batch=e.hits.filter(hit=>hit.at===at&&(hit.damage||hit.absorbed))
                            check(!stage.fields.pool.some(p=>p.node.active&&!p.ink),"unexpected sprite over target "+id)
                            for(const hit of batch){
                                check(painted.has(hit.target),"missing contact drawing "+id+" -> "+hit.target+" @ "+at)
                                numbers.contacts++
                            }
                            for(const target of e.frame.events){
                                const hit=target.hits.filter(h=>h.at<=stage.now).at(-1)
                                if(hit)check(stage.fighters[target.target].unit.hp===hit.hp,"splash missed "+target.target)
                            }
                        }
                        checkBeat(h.at)
                        numbers.group++
                        await shot("group-"+id)
                        for(const at of new Set(e.hits.filter(hit=>hit.kind==="ultimate"&&hit.at>h.at).map(hit=>hit.at))){
                            step(at+20)
                            checkBeat(at)
                        }
                        if(!h.hp&&e.hits.some(hit=>hit.at>h.at)){
                            check(!stage.fields.spirit.contacts.some(c=>c.target===h.target),"posthumous strike "+id)
                            numbers.early++
                        }
                        await shot("late-"+id)
                    }
                    for(const [i,id] of (e.frame.opened||[]).entries()){
                        step(e.end+(i+.56)*openMs)
                        const paper=stage.fighters[id].paper
                        check(paper.clip==="awaken","missing awaken "+paper.clip)
                        verify(stage.fields.cinema)
                        numbers.opens.push(id)
                        await shot("awaken-"+Math.abs(id))
                    }
                    numbers.effects+=(e.frame.changes||[]).filter(c=>c.reason==="shield"||c.reason==="thunder").length
                }
                step(duration+1)
                check(view.image.getMaterial(0)===landscape,"landscape material leaked")
                check(!stage.inscription.sprite.node.active,"lingering title")
                check(done===1&&resolved===events.length,"missed a cast")
                start=units.map(u=>({...u,...list.at(-1).after.find(s=>s.id===u.id),shield:0}))
            }
        }finally{stage.destroy();await frame()}
    }
    // Force the same state transitions in a boss encounter. This is a
    // renderer fixture only, not a reimplementation of damage or initiative.
    const id=10034,boss=tables.enemies.find(e=>e.id===1)
    const units=[{id,name:"江听澜",hp:1000,rage:20,ranged:true,cell:5},
        {id:-1,name:boss.name,hp:20000,skin:boss.skin,rage:10,ranged:false,cell:4}]
    await preparePaper([id],[-1],root)
    const canvas=box(root,"abyssFx",218,-24,1440,720)
    const scene={canvas,time:0,heroes:[],fm:{ink:{cast(){}}},fx(){}}
    const make=(at,kind,hp)=>({at,end:at+650,hero:id,target:-1,round:1,kind,rage:60,
        hits:[{at:at+340,kind,hp,damage:100,target:-1,rage:10,fx:"tide"}],
        frame:{value:[100,0],opened:at?[]:[id],active:at?[id]:[],events:[],after:[
            {id,hp:1000,rage:60,shield:0},{id:-1,hp,rage:10,shield:0}]}})
    const events=[make(0,"normal",19900),make(openMs+650,"ultimate",19800)]
    const b={events,units,team:[id],rageMax:100,durationMs:openMs+1300}
    const log=new Playback(scene,b)
    try{
        for(let ms=0;ms<b.durationMs;ms+=50){
            scene.time=ms/1000
            log.tick()
            if(ms>650&&ms<650+openMs){
                check(log.fighters[id].paper.clip==="awaken","abyss awakening")
                numbers.hunt++
                if(ms>650+openMs*.47){
                    if(!captured.has("hunt"))verify(log.fields.cinema)
                    await shot("hunt")
                }
            }
        }
        scene.time=b.durationMs/1000
        check(log.tick()&&log.hp===19800&&log.damage===200&&log.alive(true)===1,"abyss outcome")
    }finally{log.dispose();root.destroy();await frame()}
    return {...numbers,projectiles:[...projectiles].sort()}
}
async function main(){
    const cfg=await (await fetch(trial+"/api/config")).json()
    const games=[]
    for(const pair of [[10034,10038],[10035,10036],[10037,10039]]){
        const teams=formations(cfg,pair,1,0)
        const r=await fetch(trial+"/api/fight",{method:"POST",headers:{"Content-Type":"application/json"},
            body:JSON.stringify({version:cfg.channel[0].version,teams,priority:0})})
        assert.equal(r.status,200)
        games.push(await r.json())
    }
    const browser=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]})
    try{
        const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:"block"})
        const errors=[]
        page.on("console",m=>{if(/Using sprite field effects|GL_INVALID|WebGL: INVALID/.test(m.text()))errors.push(m.text())})
        page.on("pageerror",e=>{console.error(e.message);errors.push(e.message)})
        await page.route("**/*",r=>new URL(r.request().url()).origin===new URL(web).origin?r.continue():r.abort())
        if(out){
            fs.mkdirSync(out,{recursive:true})
            await page.exposeFunction("shot",async name=>{await page.screenshot({path:path.join(out,name+".png")})})
        }
        await page.goto(web)
        await page.waitForFunction(()=>window.__require&&window.cc&&cc.find?.("Canvas/lineBtn")?.activeInHierarchy&&__require("ModuTables").tables?.medium?.length)
        const api=await page.evaluate(()=>__require("CloudCommand").apiBase)
        console.log("Render-only. API blocked:",api)
        if(process.env.EXPECT_API)assert.equal(api,process.env.EXPECT_API)
        const results=await page.evaluate(inspect,games)
        console.log(results)
        assert.deepEqual(errors,[])
        assert(results.normals&&results.group&&results.effects&&results.hunt)
        assert(results.bells&&results.thunder)
        assert(results.ribbons&&results.early&&results.contacts)
        assert.deepEqual(results.projectiles,[10034,10035,10036,10037,10038,10039])
        assert.deepEqual(results.opens.map(Math.abs).sort(),[10034,10035,10036,10037,10038,10039])
    }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
