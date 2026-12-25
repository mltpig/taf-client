// BRUSH_OUT=build/cast CAST_IDS=10001,10003,-1 CAST_MODE=clean,full node test/jade-cast.cjs
// Omit CAST_IDS for the entire cast. Each directory contains consecutive
// 0.jpg ... N.jpg and samples.json. The shots are already trimmed.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {chromium}=require('./jade-roster.cjs')
const load=name=>require('../assets/resources/json/modu_'+name+'.json')
const heroes=load('units'),foes=load('enemies'),progress=load('progression')
const cast=new Map([...heroes.map(u=>[u.id,u]),...foes.map(u=>[-u.id,u])])
const url=process.env.BRUSH_URL||'http://127.0.0.1:18480/'
const output=path.resolve(process.env.BRUSH_OUT||'build/jade-cast')
const local=u=>['127.0.0.1','localhost','[::1]'].includes(new URL(u).hostname)
const ids=process.env.CAST_IDS?process.env.CAST_IDS.split(',').map(Number):[...cast.keys()]
const modes=(process.env.CAST_MODE||'clean,full').split(',').map(s=>s.trim())
const fps=60,tier=2,region=0
const table=(name,fallback)=>{
    const file=path.resolve(__dirname,'../../due-server/internal/jade/luban/tb'+name+'.json')
    return fs.existsSync(file)?require(file):fallback
}
// The server tables are available in a sibling checkout. The standalone
// client has only the roster, so keep the guest timing defaults here too.
const [rules]=table('battle',[{rageMax:100,rageHit:5,ultimateMs:1050,ultimateHitMs:510,recoverMs:250,attackScale:3.3}])
const enemyScale=table('tier',[])[tier]?.enemyScale??1.5

// One round per squad. Only the browser sees this report. The local
// jade/start and jade/finish endpoints never receive these rehearsal turns.
function report(actors,formation){
    assert.deepEqual(foes.map(u=>u.id),[1])
    const team=formation?.team??[...new Set([...actors.filter(id=>id>0),...cast.keys()])].slice(0,4)
    const cells=formation?.cells??[5,4,0,6],hp=load('abyss').tiers[tier].hp
    const units=[...team,-1].map((id,i)=>{
        const u=cast.get(id)
        return {id,name:u.name,skin:u.skin||'hero',hp:id===team[0]||id===-1?hp:u.hp,
            rage:rules.rageMax,speed:u.speed,cell:id>0?cells[i]:u.cell,ranged:u.role==='ranged',ultimate:u.ultimate}
    })
    const state=new Map(units.map(u=>[u.id,{...u}]))
    const base=Math.max(progress.attackFloor,progress.attackBase)*progress.ultimate*rules.attackScale
    const events=actors.map((hero,index)=>{
        const u=cast.get(hero),target=hero>0?-1:team[0],victim=state.get(target)
        const at=150+index*(rules.ultimateMs+200),end=at+rules.ultimateMs,kind='ultimate'
        const first=at+rules.ultimateHitMs,span=end-rules.recoverMs-first
        const damage=Math.max(1,Math.round((hero>0?base:enemyScale)*u.damage))
        state.get(hero).rage=0
        const hits=Array.from({length:u.beats},(_,i)=>{
            victim.hp-=damage
            assert(victim.hp>0,'Rehearsal HP exhausted')
            victim.rage=Math.min(rules.rageMax,victim.rage+rules.rageHit)
            return {at:first+Math.floor(i*span/Math.max(1,u.beats-1)),target,damage,hp:victim.hp,rage:victim.rage,kind,fx:u.fx}
        })
        return {round:1,at,end,hero,target,kind,rage:0,hits}
    })
    return {mode:'turn',id:'cast-'+actors.join('_'),team,cells,tier,region,bossId:progress.ship.id,
        hp,durationMs:events.at(-1).end+500,roundLimit:1,win:false,
        rageMax:rules.rageMax,reason:'limit',units,events}
}

// Runs inside an isolated guest client. Wait with the playback clock held
// before the first cue, preserving all stage motion and contact plateaus.
function record({mode,fps,actors}){
    const proto=name=>__require(name).default.prototype
    const player=proto('HuntPlayback'),advance=player.advance,portrait=proto('HuntPortrait')
    const draw=player.tick
    player.tick=function(){
        const done=draw.call(this)
        // Keep the portrait (a separate screen child) and the damage tally.
        // Remove the control strip and bars even during the two short fades.
        this.s.hud.root.opacity=0
        for(const actor of this.lineup)actor.gauge.node.active=actor.ready.active=false
        return done
    }
    const film=window.film={takes:[],started:false,done:false,pending:0,index:0,wait:'battle'}
    if(mode==='clean'){
        proto('HuntRift').effects=player.light=portrait.wipe=()=>{}
        player.dash=function(){this.trails.length=0}
        proto('HuntFighter').showTally=function(){this.tally.node.active=false}
        portrait.inscribe=function(){
            this.stamp.active=false
            for(const label of this.title)label.node.opacity=0
        }
        const tick=portrait.tick
        portrait.tick=function(p){tick.call(this,p);this.wash.clear()}
    }
    player.advance=function(){
        if(!film.started){
            const art=this.s.hud.portrait
            if(!actors.every(id=>art.frames.has(id)))film.wait='portraits'
            else if(actors.includes(10001)&&!(this.rift?.blade.ready&&this.rift.tip.spriteFrame&&this.rift.frames.length===4&&this.rift.halo.ready))film.wait='Shen effects'
            else if(actors.some(id=>id>0&&id!==10001)&&!this.cast?.halo.ready)film.wait='hero halos'
            else if(this.cast&&actors.some(id=>id!==10001&&(!this.cast.ready(id)||!this.cast.fxReady)))film.wait='cast sheets'
            else{
                if(mode==='clean'&&this.cast)this.cast.effects=()=>{}
                film.started=true
                film.wait=''
                film.size=[cc.game.canvas.width,cc.game.canvas.height]
                film.takes=this.battle.events.map(e=>({e,samples:[],illustrated:e.hero===10001||!!this.cast}))
            }
        }
        return advance.call(this,film.started&&!film.done&&!film.error?1/fps:0)
    }
    cc.director.on(cc.Director.EVENT_AFTER_DRAW,()=>{
        if(!film.started||film.error||film.done)return
        const s=__require('GameManager').default.getFM().brush,p=s.playback
        const {e,samples}=film.takes[film.index],now=s.time*1000,delta=now-e.at
        if(delta< -2000/fps+1e-6)return
        const f=p.fighters[e.hero],v=p.fighters[e.target],n=samples.length
        const rain=e.hero===10001,stage=rain?p.rift:p.cast
        const pose=stage?.root.active?(rain?stage.blade.pose:stage.pose.id===e.hero?stage.pose:null):null
        const body=rain?stage?.blade.seated:stage?.miniatures.get(e.hero)
        const ritual=pose&&body?.clip==='ritual'?body.index:-1
        const quell=pose&&body?.clip==='quell'?body.index:-1
        const art=s.hud.portrait
        const opening=p.cutIn>=0&&art.root.opacity?art.frames.get(e.hero).indexOf(art.painting.spriteFrame):-1
        const halo=stage?.halo.root.activeInHierarchy?stage.halo.id:0
        const t=Math.round(delta),cel=pose?.cel??-1
        samples.push({n,t,cel,ritual,quell,opening,halo,ci:+p.cutIn.toFixed(3),black:p.blackout,clip:f.paper.clip,
            pose:f.paper.index,x:f.node.x,y:f.node.y,z:s.canvas.scaleX,vX:v.node.x,vY:v.node.y,
            angle:v.node.angle,hp:v.hp,hits:p.hits,label:v.tally.node.active?v.tally.string:'',
            tipX:pose?.tipX,tipY:pose?.tipY,actorX:pose?.x,actorY:pose?.y})
        const jpeg=cc.game.canvas.toDataURL('image/jpeg',.965).split(',')[1]
        film.pending++
        saveFrame(e.hero,n,jpeg).catch(err=>film.error=String(err)).finally(()=>film.pending--)
        if(now>=e.end+30)film.done=++film.index===film.takes.length
    })
}

function verify({samples,e,illustrated},mode){
    const id=e.hero
    const opening=samples.filter((s,i)=>s.opening>=0&&s.opening!==samples[i-1]?.opening).map(s=>s.opening)
    assert.equal(opening.length,7,id+' incomplete portrait')
    assert.deepEqual(opening.filter(i=>i!==6),[0,1,2,3,4,5],id+' portrait out of order')
    if(id===-1){
        assert.deepEqual(opening,[0,1,2,3,6,4,5],'missing axe closeup')
        const hold=samples.filter(s=>s.ci>=0)
        assert(Math.abs(hold.length-fps*1.05)<=1,'incorrect giant opening length')
        assert(hold.every(s=>s.t===hold[0].t&&s.hp===hold[0].hp),'report advanced during the giant opening')
    }
    const active=mode==='full'&&id>0
    assert(samples.every(s=>!s.halo||active&&s.halo===id),id+' stale halo')
    assert(samples.findIndex(s=>s.t>=0)<=2&&samples.filter(s=>s.t>=e.end-e.at).length<=6,id+' excess head or tail')
    if(mode==='clean')assert(samples.every(s=>!s.label),id+' damage overlay in clean take')
    const changed=samples.filter((s,i)=>i&&s.hp!==samples[i-1].hp)
    assert.equal(changed.length,e.hits.length,id+' missed a hit')
    if(illustrated){
        const clip=id>0?'ritual':'quell',count=id>0?24:26
        const steps=samples.filter(s=>s[clip]>=0).map(s=>s[clip])
        assert(samples.every(s=>s[id>0?'quell':'ritual']===-1),id+' wrong casting clip')
        assert(new Set(steps).size>=8&&steps.every((n,i)=>n<count&&(!i||n>=steps[i-1])),id+' stalled or reversed '+clip)
        assert(changed[0][clip]>steps[0]&&changed[0][clip]<steps.at(-1),id+' missing wind-up or recovery')
        if(id===-1){
            assert.equal(changed.length,3)
            assert(changed.every((s,i)=>Math.abs(s.quell-[10,15,20][i])<=1),'wrong axe phase on hit')
        }
        const keys=samples.filter((s,i)=>s.cel>=0&&samples[i-1]?.cel!==s.cel)
        assert.deepEqual(keys.map(s=>s.cel),[0,1,2,3],id+' missing or repeated charge phase')
        assert.equal(changed[0].cel,3,id+' effect still charging at contact')
    }
    let total=0
    return changed.map(({n,t,cel,hits,hp,label},i)=>{
        const hit=e.hits[i]
        assert.equal(samples[n].halo,active?id:0,id+' incorrect halo on contact')
        total+=hit.damage
        assert.equal(hp,hit.hp)
        assert.equal(hits,samples[n-1].hits+1)
        if(mode==='full')assert.equal(label.replace(/\s/g,''),(i?i+1+'击':'')+'-'+total,id+' delayed tally at frame '+n)
        assert(t>=hit.at-e.at&&t-hit.at+e.at<=Math.ceil(1000/fps),id+' late contact')
        return {n,frame:n,t,cel,hp,damage:hit.damage,label}
    })
}

async function shoot(browser,actors,mode){
    const battle=report(actors),formation={team:battle.team,cells:battle.cells}
    const page=await browser.newPage({viewport:{width:1440,height:720},isMobile:true,hasTouch:true,serviceWorkers:'block'})
    const dirs=new Map(actors.map(id=>[id,path.join(output,String(id)+(mode==='clean'?'-clean':''))]))
    const errors=[]
    for(const dir of dirs.values())fs.mkdirSync(dir,{recursive:true})
    try{
        page.setDefaultTimeout(90000)
        page.on('pageerror',e=>errors.push(String(e.stack||e).slice(0,500)))
        await page.exposeFunction('saveFrame',(id,n,jpeg)=>{
            fs.writeFileSync(path.join(dirs.get(id),n+'.jpg'),Buffer.from(jpeg,'base64'))
        })
        await page.route('**/*',route=>{
            const req=route.request(),u=req.url(),name=new URL(u).pathname
            if(!local(u)||/\/jade\/finish\/?$/.test(name))return route.abort()
            if(req.method()==='POST'&&/\/jade\/start\/?$/.test(name))
                return route.fulfill({headers:{'access-control-allow-origin':'*'},json:{status:0,data:{battle,time:Date.now()}}})
            return route.continue()
        })
        await page.addInitScript(formation=>{
            if(window!==top||!/^https?:$/.test(location.protocol))return
            localStorage.setItem('modu.hunt.formation.1',JSON.stringify(formation))
            localStorage.setItem('modu.hunt.theatre.1','full')
        },formation)
        await page.goto(url)
        await page.waitForFunction(()=>window.__require&&window.cc&&cc.find&&cc.find('Canvas/lineBtn')?.activeInHierarchy&&__require('AssetManager').default.getPrefab('awardPanel'))
        await page.evaluate(()=>{
            window.castButton=function find(name,n=cc.find('Canvas')){
                if(!n?.activeInHierarchy)return
                if(n.name===name)return n
                for(const child of n.children){const v=find(name,child);if(v)return v}
            }
        })
        await page.waitForFunction(()=>castButton('loginBtn')&&__require('InkEvolution').onlineJade())
        for(const name of ['loginBtn','huntMenu','tier2','huntStart']){
            await page.waitForFunction(k=>!!castButton(k),name)
            if(name==='huntStart')await page.evaluate(record,{mode,fps,actors})
            const [x,y]=await page.evaluate(k=>{
                const p=castButton(k).convertToWorldSpaceAR(cc.v2())
                return [innerWidth*p.x/cc.winSize.width,innerHeight*(1-p.y/cc.winSize.height)]
            },name)
            await page.touchscreen.tap(x,y)
            await page.waitForTimeout(120)
        }
        await page.waitForFunction(()=>film.error||film.started,null,{timeout:20000})
        await page.waitForFunction(()=>film.error||film.done&&!film.pending)
        assert.deepEqual(errors,[])
        const {error,takes,size}=await page.evaluate(()=>film)
        assert(!error,error)
        for(const take of takes){
            const contacts=verify(take,mode),id=take.e.hero,dir=dirs.get(id)
            const actor=battle.units.find(u=>u.id===id)
            fs.writeFileSync(path.join(dir,'samples.json'),JSON.stringify({...take,actor,size,mode,fps,trim:0,contacts}))
            console.log(mode,id,actor.name,take.samples.length,'frames, contacts',contacts.map(h=>h.frame).join(','))
        }
        return takes
    }catch(e){
        console.error(mode,actors,errors,await page.evaluate(()=>window.film?.wait))
        throw e
    }finally{await page.close()}
}

async function main(){
    assert(local(url)&&/^https?:/.test(url),'Use a loopback BRUSH_URL')
    assert(ids.every(id=>cast.has(id))&&new Set(ids).size===ids.length,'Unknown or duplicate CAST_IDS')
    assert(modes.every(m=>m==='clean'||m==='full')&&new Set(modes).size===modes.length,'Use CAST_MODE=clean,full')
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    const start=Date.now()
    try{
        const people=ids.filter(i=>i>0),enemies=ids.filter(i=>i<0)
        for(let i=0;i<Math.max(1,people.length);i+=4){
            const actors=people.slice(i,i+4)
            if(!i)actors.push(...enemies)
            const shots=await Promise.all(modes.map(mode=>shoot(browser,actors,mode)))
            if(shots.length===2){
                const motion=takes=>takes.map(t=>t.samples.map(({label,halo,...pose})=>pose))
                assert.deepEqual(motion(shots[0]),motion(shots[1]),'Clean and full timings differ')
            }
        }
        console.log(ids.length*modes.length,'takes in',((Date.now()-start)/1000).toFixed(1),'s',output)
    }finally{await browser.close()}
}
module.exports={report}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1})
