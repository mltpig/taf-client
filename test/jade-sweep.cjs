// BRUSH_URL=http://127.0.0.1:18480/ BRUSH_OUT=build/takes node test/jade-sweep.cjs clean
// Each take writes <BRUSH_OUT>/<mode>/{0.jpg,1.jpg,...,samples.json}.
// Run "compare" after "clean" and "boss" to check both takes frame by frame.
const {loginPage}=require('./account-login.cjs')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {chromium}=require('./jade-roster.cjs')
const mode=process.argv[2]||'boss',url=process.env.BRUSH_URL||'http://127.0.0.1:18480/'
const output=path.resolve(process.env.BRUSH_OUT||'build/jade-sweep',mode)
const local=u=>['127.0.0.1','localhost','[::1]'].includes(new URL(u).hostname)
const formation={team:[10001,10003,10017,10024],cells:[5,4,0,6]}
const fps=60

// In the lethal rehearsal, start on the boss's last 144 HP. The report
// stays within this browser, with no start request or reward submission.
function lethalReport(){
    const b=require('./jade-cast.cjs').report([10001],formation)
    const e=b.events[0],h=e.hits[0]
    b.id='first-hit-kill'
    b.hp=b.units.find(u=>u.id===-1).hp=Math.min(144,h.damage)
    b.reason='kill'
    b.win=true
    e.hits=[{...h,hp:0,damage:b.hp}]
    return b
}

// Runs only in an isolated browser context. Keep the stage,
// fighter reactions and gameplay clock identical between the two takes.
function record({mode,fps}){
    if(mode==='short')__require('PlayerManager').default.resetShowEffect(true)
    const proto=name=>__require(name).default.prototype
    const player=proto('HuntPlayback'),advance=player.advance
    if(mode==='clean'){
        const rift=proto('HuntRift')
        if(typeof rift.effects!=='function')throw Error('Build the sweep client before recording')
        rift.effects=player.light=player.dash=()=>{}
        proto('HuntBrushwork').paint=()=>false
        proto('HuntFighter').showTally=function(){this.tally.node.active=false}
    }
    const film=window.film={samples:[],frames:[],ready:false}
    player.advance=function(){
        if(film.ready)return advance.call(this,0)
        if(!film.e){
            film.e=this.battle.events.find(e=>e.hero===10001&&e.kind==='ultimate')
            if(!film.e)throw Error('No Shen ultimate in guest battle')
        }
        if(mode!=='short'&&(!this.rift?.halo.ready||!this.rift.tip.spriteFrame||this.rift.frames.length!==4))return advance.call(this,0)
        const fast=this.elapsed<film.e.at-850&&this.current.end<film.e.at
        return advance.call(this,fast?.103:1/fps)
    }
    cc.director.on(cc.Director.EVENT_AFTER_DRAW,()=>{
        const s=__require('GameManager').default.getFM()?.brush,p=s?.playback,e=film.e
        if(!p||!e||film.ready||s.time*1000<e.at-280)return
        const f=p.fighters[e.hero],victim=p.fighters[e.target],n=film.samples.length
        const blade=p.rift?.blade,cel=p.rift?.root.active&&blade.ready?blade.pose.cel:-1
        const ritual=cel>=0&&blade.seated.clip==='ritual'?blade.seated.index:-1
        const t=Math.round(s.time*1000-e.at)
        const edgeX=p.rift?.root.active&&p.rift.detail.active?p.rift.tip.node.x:null
        const portrait=!!s.screen.getChildByName('inkPortrait')
        const halo=p.rift?.halo.root.activeInHierarchy?p.rift.halo.id:0
        film.samples.push({n,t,cel,ritual,edgeX,portrait,halo,ci:+p.cutIn.toFixed(3),black:p.blackout,clip:f.paper.clip,
            pose:f.paper.index,x:f.node.x,y:f.node.y,z:s.canvas.scaleX,vX:victim.node.x,vY:victim.node.y,
            angle:victim.node.angle,hp:victim.hp,hits:p.hits,label:victim.tally.node.active?victim.tally.string:''})
        film.frames.push(cc.game.canvas.toDataURL('image/jpeg',.965).split(',')[1])
        if(t>=e.end-e.at+25||p.done)film.ready=true
    })
}

function verify({samples,e}){
    assert.equal(e.target,-1)
    assert(samples.every(s=>!s.portrait&&s.ci<0),'unexpected portrait')
    if(mode==='clean')assert(samples.every(r=>!r.label),'damage overlay in clean take')
    if(mode==='clean'||mode==='short')assert(samples.every(r=>!r.halo),'halo in a clean or short take')
    if(mode==='boss'||mode==='lethal'){
        const reveal=samples.filter(s=>Number.isFinite(s.edgeX)&&s.t>e.hits[0].at-e.at-512)
        assert(reveal.length>=2&&reveal.every((s,i)=>!i||s.edgeX>reveal[i-1].edgeX),'sword tip stalled during the cut')
    }else assert(samples.every(s=>s.edgeX===null),'unexpected close-up')
    const trim=Math.max(0,samples.findIndex(r=>r.t>=0)-2)
    const exposures=samples.filter((s,i)=>s.cel>=0&&s.cel!==samples[i-1]?.cel)
    assert.deepEqual(exposures.map(s=>s.cel),mode==='short'?[]:[0,1,2,3],'missing or repeated swing')
    // Locate actual HP transitions, not all the repeated samples during hit stop.
    const changed=samples.filter((s,i)=>i&&s.t>=0&&s.t<=e.end-e.at&&s.hp!==samples[i-1].hp)
    assert.equal(changed.length,e.hits.length)
    const ritual=samples.filter(s=>s.ritual>=0).map(s=>s.ritual)
    if(mode==='short')assert.equal(ritual.length,0)
    else{
        assert(new Set(ritual).size>=8&&ritual.every((n,i)=>n<24&&(!i||n>=ritual[i-1])),'stalled or reversed ritual')
        assert(changed[0].ritual>ritual[0]&&changed[0].ritual<ritual.at(-1),'missing sword lift or recovery')
    }
    const contacts=changed.map(({n,t,cel,hits,hp,label},i)=>{
        const hit=e.hits[i]
        assert.equal(hp,hit.hp)
        assert.equal(t,hit.at-e.at)
        assert.equal(hits,samples[n-1].hits+1)
        assert.equal(cel,mode==='short'?-1:3)
        assert.equal(samples[n].halo,mode==='clean'||mode==='short'?0:10001,'wrong halo at contact')
        return {n,frame:n-trim,t,cel,hp,damage:hit.damage,label}
    })
    if(mode==='lethal')assert(contacts.length===1&&contacts[0].hp===0,'expected a first-hit kill')
    else assert.equal(contacts.length,4,'expected the complete four-hit sword rain')
    return {trim,contacts}
}

async function main(){
    if(mode==='compare'){
        const read=name=>JSON.parse(fs.readFileSync(path.join(output,'..',name,'samples.json'),'utf8'))
        const clean=read('clean'),boss=read('boss')
        assert.equal(clean.mode,'clean')
        assert.equal(boss.mode,'boss')
        assert.deepEqual(boss.e,clean.e,'the reports differ')
        const motion=take=>take.samples.map(({label,edgeX,halo,...pose})=>pose)
        assert.deepEqual(motion(boss),motion(clean),'effects changed the action or timing')
        console.log('Matched',boss.samples.length,'samples, contacts',boss.contacts.map(h=>h.frame))
        return
    }
    assert(['clean','boss','short','lethal'].includes(mode),'Use clean, boss, short or lethal')
    assert(local(url)&&/^https?:/.test(url),'Use a loopback BRUSH_URL')
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{
        const page=await browser.newPage({viewport:{width:1440,height:720},isMobile:true,hasTouch:true,serviceWorkers:'block'})
        const errors=[]
        page.setDefaultTimeout(90000)
        page.on('pageerror',e=>errors.push(String(e.stack||e).slice(0,500)))
        await page.route('**/*',route=>{
            const req=route.request(),u=req.url(),name=new URL(u).pathname
            if(!local(u)||/\/jade\/finish\/?$/.test(name))return route.abort()
            if(mode==='lethal'&&req.method()==='POST'&&/\/jade\/start\/?$/.test(name))
                return route.fulfill({headers:{'access-control-allow-origin':'*'},json:{status:0,data:{battle:lethalReport(),time:Date.now()}}})
            return route.continue()
        })
        await page.addInitScript(formation=>{
            if(window!==top||!/^https?:$/.test(location.protocol))return
            localStorage.setItem('modu.hunt.formation.1',JSON.stringify(formation))
            localStorage.setItem('modu.hunt.portraits.1','on')
        },formation)
        await page.goto(url)
        await page.waitForFunction(()=>window.__require&&window.cc&&cc.find&&cc.find('Canvas/lineBtn')?.activeInHierarchy&&__require('AssetManager').default.getPrefab('awardPanel'))
        await page.evaluate(()=>{
            window.sweepButton=function find(name,n=cc.find('Canvas')){
                if(!n?.activeInHierarchy)return
                if(n.name===name)return n
                for(const child of n.children){const v=find(name,child);if(v)return v}
            }
        })
        const tap=async name=>{
            await page.waitForFunction(k=>!!sweepButton(k),name)
            const [x,y]=await page.evaluate(k=>{
                const p=sweepButton(k).convertToWorldSpaceAR(cc.v2())
                return [innerWidth*p.x/cc.winSize.width,innerHeight*(1-p.y/cc.winSize.height)]
            },name)
            await page.touchscreen.tap(x,y)
            await page.waitForTimeout(120)
        }
        await loginPage(page)
        for(const name of ['turnHome','huntMenu','region3','tier2'])await tap(name)
        await page.evaluate(record,{mode,fps})
        await tap('huntStart')
        await page.waitForFunction(()=>film.ready)
        assert.deepEqual(errors,[])
        const info=await page.evaluate(()=>({e:film.e,samples:film.samples,size:[cc.game.canvas.width,cc.game.canvas.height]}))
        const {trim,contacts}=verify(info)
        fs.mkdirSync(output,{recursive:true})
        for(let n=0;n<info.samples.length;n+=10){
            const batch=await page.evaluate(i=>film.frames.slice(i,i+10),n)
            batch.forEach((s,i)=>fs.writeFileSync(path.join(output,(n+i)+'.jpg'),Buffer.from(s,'base64')))
        }
        fs.writeFileSync(path.join(output,'samples.json'),JSON.stringify({...info,mode,fps,trim,contacts}))
        console.log(mode,output,info.size,info.samples.length,'frames, trim',trim,'contacts',contacts)
    }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
