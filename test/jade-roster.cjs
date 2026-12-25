// BRUSH_URL points to a local build with a local guest API. BRUSH_OUT enables
// one combat screenshot per squad and summary.json.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict')
const {chromium}=require(require.resolve('playwright-core',{paths:[
    __dirname,path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
]}))
const url=process.env.BRUSH_URL||'http://127.0.0.1:18483/',out=process.env.BRUSH_OUT
const key='modu.hunt.formation.1'
const local=u=>['127.0.0.1','localhost','[::1]'].includes(new URL(u).hostname)
const squads=[
    {team:[10019,10002,10030,10011],cells:[2,5,3,6]},
    {team:[10001,10010,10003,10024],cells:[5,3,0,6]},
    {team:[10018,10004,10006,10007],cells:[4,3,1,8]},
    {team:[10023,10009,10021,10017],cells:[5,4,0,7]},
    {team:[10029,10025,10027,10030],cells:[5,3,2,6]}
]

// Sample only frames that reached the screen. Walk the report independently
// so a long frame crossing an action boundary still accounts for every hit.
function observe(capture){
    const ui=window.rosterUI,{homePoint}=__require('HuntMotion')
    const {units,enemies,stage,board}=__require('ModuTables').tables
    const haloIds=units.map(u=>u.id).sort((a,b)=>a-b)
    const hurtMs=Math.max(stage[0].hurtMs,stage[0].shakeMs)
    const armature=window.dragonBones?.ArmatureDisplay||cc.js.getClassByName('dragonBones.ArmatureDisplay')
    const check=(value,message)=>{if(!value)throw Error(message)}
    const finite=v=>v&&Number.isFinite(v.x)&&Number.isFinite(v.y)
    const close=(a,b)=>finite(a)&&finite(b)&&Math.hypot(a.x-b.x,a.y-b.y)<.01
    const stats=ui.stats={frames:0,contacts:0,damage:0,actors:{},seen:[],time:0,round:0,awayFrames:0,
        columns:board[0].columns.length,lanes:board[0].lanes.length}
    const expected={},clips=new Map(),objects=new Map()
    function key(obj){
        if(!objects.has(obj))objects.set(obj,objects.size+1)
        return objects.get(obj)
    }
    function init(b,p){
        check(Object.keys(p.fighters).length===5&&p.lineup.length===5,'expected a four-on-one duel')
        for(const u of b.units){
            const style=p.fighters[u.id].style
            const row=(u.id>0?units:enemies).find(r=>r.id===Math.abs(u.id))
            check(row?.ultimate===u.ultimate&&row.speed===u.speed&&(row.role==='ranged')===u.ranged&&
                (u.id>0||row.cell===u.cell),'server / client mismatch '+u.id)
            expected[u.id]={hp:u.hp,rage:u.rage,home:homePoint(u),contact:-Infinity}
            stats.actors[u.id]={id:u.id,name:u.name,ultimate:u.ultimate,art:style.art,
                animations:[],clips:[],normal:0,major:0,portraits:0,grips:0,tips:0,majorGrip:0}
            let count=0
            for(const e of b.events)if(e.hero===u.id){
                clips.set(e,e.kind==='ultimate'?style.finisher:style.routine[count++%style.routine.length])
            }
        }
    }
    let cursor=0,hit=0,active,rendered
    function sample(s,p,b,ms){
        if(!stats.frames)init(b,p)
        check(ms>=stats.time,'clock reversed')
        stats.time=ms
        stats.frames++
        const now=ms+1e-6
        while(cursor<b.events.length&&b.events[cursor].at<=now){
            if(!active){
                active=b.events[cursor]
                stats.round=active.round
                expected[active.hero].rage=active.rage
                hit=0
                rendered=null
            }
            while(active.hits[hit]?.at<=now){
                const h=active.hits[hit++]
                Object.assign(expected[h.target],{hp:h.hp,rage:h.rage,contact:h.at})
                stats.contacts++
                if(active.hero>0)stats.damage+=h.damage
            }
            if(now<active.end)break
            cursor++
            active=null
        }
        check(!stats.round||p.round===stats.round,'round @ '+ms)
        check(p.hits===stats.contacts&&p.damage===stats.damage,'contact count or damage @ '+ms)
        const solo=active?.kind==='ultimate'&&!p.planted
        if(!solo)check(p.cutIn===-1&&p.blackout===0&&!p.rift?.root.active&&!p.cast?.root.active,
            'solo leaked into ordinary play @ '+ms)
        for(const {id} of b.units){
            const f=p.fighters[id],a=f.action,r=stats.actors[id],tag=id+' @ '+ms
            const state=expected[id],home=state.home
            check(f.hp===state.hp&&f.rage===state.rage,'HP / rage '+tag)
            check(active?.hero===id?a===active:!a,'missing or overlapping turn '+tag)
            check(finite(f.node)&&close(home,f.foot),'formation '+tag)
            if(armature)check(!f.node.getComponentsInChildren(armature).some(c=>c.enabledInHierarchy),'active armature '+tag)
            if(!f.hp)continue
            const away=Math.hypot(f.node.x-home.x,f.node.y-home.y-f.height/2)
            if(!a&&now-state.contact>=hurtMs)check(away<.5,'failed to return '+tag)
            if(a&&p.planted)check(away<30,'planted actor left seat '+tag+' by '+away)
            if(a&&away>2)stats.awayFrames++
            const illustrated=a&&solo&&a.hits.every(h=>h.target===a.target)
            const paper=f.paper,sprite=paper?.node.getComponent(cc.Sprite),frame=sprite?.spriteFrame
            check(sprite?.enabledInHierarchy&&paper.node.opacity>0&&frame?.textureLoaded(),'missing sprite '+tag)
            if(illustrated){
                check(f.illustrated&&f.soloRain===(id===10001)&&away<.01&&paper.clip===f.style.finisher+'0'&&
                    paper.index===12,'caster broke guard '+tag)
                check(f.node.opacity===Math.round(255*(1-p.blackout)),'caster veil '+tag)
            }else check(f.node.opacity>0,'hidden sprite '+tag)
            check(typeof paper.clip==='string'&&paper.clip&&Number.isInteger(paper.index)&&paper.index>=0,'bad pose '+tag)
            if(!a)continue
            check(clips.get(a)===f.clip,'wrong clip '+tag)
            if(!r.animations.includes(paper.clip))r.animations.push(paper.clip)
            if(!r.clips.includes(f.clip))r.clips.push(f.clip)
            const major=a.kind==='ultimate'
            const pose=paper.clip+'/'+paper.index,rect=frame.getRect()
            const area=[key(frame.getTexture()),rect.x,rect.y,rect.width,rect.height].join(',')
            check(rect.width>0&&rect.height>0,'empty frame '+tag)
            if(!rendered){
                rendered={id,at:a.at,pose,frame:key(frame),area,grips:0,tips:0,moved:false,planted:p.planted}
                stats.seen.push(rendered)
                r[major?'major':'normal']++
            }
            check(rendered.planted===p.planted,'stance changed mid-turn '+tag)
            if(p.cutIn>=0){
                // The report must hold before the first hit while the artwork plays.
                rendered.hold??=ms
                check(!hit&&ms===rendered.hold&&p.cutIn>=(rendered.progress??0)&&p.cutIn<=1,'cut-in timing '+tag)
                rendered.progress=p.cutIn
                const sprite=s.screen.getChildByName('inkPortrait')?.getChildByName('painting')?.getComponent(cc.Sprite)
                if(!s.fm.isPause&&sprite?.enabledInHierarchy&&sprite.node.parent.opacity>0){
                    const rect=sprite.spriteFrame.getRect()
                    const cel=[rect.x,rect.y].join(',')
                    const sequence=rendered.cels??=[]
                    if(sequence[sequence.length-1]!==cel)sequence.push(cel)
                }
                if(!s.fm.isPause&&p.cutIn>=.35&&p.cutIn<=.65){
                    const panel=s.screen.getChildByName('inkPortrait')
                    const node=panel?.getChildByName('painting'),art=node?.getComponent(cc.Sprite)
                    check(p.blackout>=.98&&art?.enabledInHierarchy&&panel.opacity>0&&node.opacity>0,'hidden portrait '+tag)
                    check(art.spriteFrame?.textureLoaded()&&art.spriteFrame.getTexture()===cc.resources.get('inkPortrait/'+id,cc.Texture2D),'wrong portrait '+tag)
                    if(!rendered.portrait)r.portraits++
                    rendered.portrait=true
                }
            }else if(solo&&hit&&p.blackout>=.98)rendered.impact=true
            // Check the scene after the portrait. A slow browser may skip a
            // charge phase but must never step backwards or restart on impact.
            const rain=id===10001,stage=rain?p.rift:p.cast
            if(illustrated&&p.cutIn<0&&p.blackout>=.98&&stage?.root.active){
                const blade=rain?stage.blade.pose:stage.pose
                check(finite(blade)&&Number.isFinite(blade.tipX)&&Number.isFinite(blade.tipY),'invalid drawn pose '+tag)
                const {cel}=blade,sequence=rendered.sweep??=[]
                check(Number.isInteger(cel)&&cel>=0&&cel<=3&&(!hit||cel===3),'mistimed sweep '+tag)
                if(cel!==sequence.at(-1)){
                    check(!sequence.length||cel>sequence.at(-1),'repeated swing '+tag)
                    sequence.push(cel)
                }
                const root=rain?stage.blade.root:stage.root
                check(!root.getChildByName(rain?'shenSweep':'caster'),'oversized figure on stage '+tag)
                const actor=rain?stage.blade.seated:stage.miniatures.get(id)
                const mini=actor?.node
                const seated=mini?.getComponent(cc.Sprite)
                check(seated?.enabledInHierarchy&&mini.opacity>0&&seated.spriteFrame?.textureLoaded()&&
                    paper.film.pages.includes(seated.spriteFrame.getTexture()),'missing or wrong paper caster '+tag)
                const target=p.fighters[a.target]
                const foot={x:(mini.x-target.foot.x)*s.canvas.scaleX,y:(mini.y-target.foot.y)*s.canvas.scaleY}
                rendered.seat??=foot
                check(close(rendered.seat,foot)&&mini.angle===0,'caster left its mark '+tag)
                const steps=rendered.casting??=[],n=actor.index,clip=id>0?'ritual':'quell'
                check(actor.clip===clip&&Number.isInteger(n)&&n>=0&&n<(id>0?24:26),'bad '+clip+' pose '+tag)
                check(!steps.length||n>=steps.at(-1),'reversed '+clip+' '+tag)
                if(n!==steps.at(-1))steps.push(n)
                const film=actor.film.data
                const [page,x,y,w,h,px,py,gx,gy,tx,ty]=film.frames[film.clips[clip][n]]
                const rect=seated.spriteFrame.getRect()
                check(seated.spriteFrame.getTexture()===actor.film.pages[page]&&rect.x===x&&rect.y===y&&
                    rect.width===w&&rect.height===h&&Math.abs(mini.anchorX*w-px)<.01&&Math.abs((1-mini.anchorY)*h-py)<.01,
                    'wrong '+clip+' sprite or anchor '+tag)
                if(id===-1){
                    const point=(x,y)=>({x:mini.x+(x-px)*mini.scale,y:mini.y+(py-y)*mini.scale})
                    check(close(point(gx,gy),blade)&&close(point(tx,ty),{x:blade.tipX,y:blade.tipY}),'axe left hand '+tag)
                    check(stage.paints.slice(27,31).filter(f=>f?.textureLoaded()&&
                        f.getTexture()===cc.resources.get('inkPortrait/xingtian',cc.Texture2D)).length===4,'missing axe plates '+tag)
                }
                if(!rain){
                    check(blade.id===id,'wrong caster '+tag)
                    for(const [other,actor] of stage.miniatures)
                        check(other===id||!actor.node.active,'previous actor left on stage '+tag)
                }
                const halo=stage.halo
                if(id<0)check(!halo.root.activeInHierarchy,'enemy inherited hero halo '+tag)
                if(id>0&&halo.root.activeInHierarchy&&halo.root.opacity>100){
                    const dy=halo.root.y-mini.y,h=cc.winSize.height/s.canvas.scaleY
                    check(Math.abs(halo.root.x-mini.x)<.01&&dy>.21*h&&Math.abs(dy-halo.ring.node.width*129/384)<.09*h,
                        'paper actor missed lower halo edge '+tag)
                }
                if(hit&&id>0&&!rendered.halo){
                    const ring=halo.ring,frame=ring.spriteFrame
                    check(halo.id===id&&halo.root.activeInHierarchy&&halo.root.opacity>0&&ring.enabledInHierarchy&&
                        ring.node.opacity>0&&frame?.textureLoaded(),'hidden or stale hero halo '+tag)
                    const rect=frame.getRect()
                    check(frame.getTexture()===cc.resources.get('inkPortrait/heroHalo',cc.Texture2D)&&
                        Math.floor((rect.x+rect.width/2)/384)+5*Math.floor((rect.y+rect.height/2)/384)===haloIds.indexOf(id),
                        'wrong halo crop '+tag)
                    rendered.halo=true
                }
                if(rain&&hit){
                    check(blade.release===1,'unfinished sword sweep at impact '+tag)
                    rendered.bladeAtHit=true
                }else if(!rain&&hit){
                    const target=p.fighters[a.target]
                    const spark=id===-1?stage.marks.find(m=>m.node.active&&m.node.parent===stage.front&&
                        m.spriteFrame===stage.paints[23])?.node:stage.flash
                    if(spark?.active&&spark.opacity>0){
                        check(close(spark,target.node),'flash missed target '+tag)
                        rendered.bladeAtHit=true
                    }
                }
            }
            // Require distinct artwork as well as a new frame object.
            if(pose!==rendered.pose&&key(frame)!==rendered.frame&&area!==rendered.area)rendered.moved=true
            const grip=f.grip(),tip=f.tip(),actual=paper.grip(s.canvas),edge=paper.grip(s.canvas,'edge')
            check(finite(grip),'invalid grip '+tag)
            if(actual!=null){
                check(close(actual,grip),'grip drift '+tag)
                rendered.grips++
                r.grips++
                if(major)r.majorGrip++
            }
            if(tip!=null)check(finite(tip)&&!close(tip,grip),'invalid tip '+tag)
            if(edge!=null){
                check(close(edge,tip),'weapon drift '+tag)
                rendered.tips++
                r.tips++
            }
            if(capture&&id>0&&ms>=a.at+250&&(!ui.picture||major&&!stats.picture.major)){
                ui.picture=cc.game.canvas.toDataURL('image/png')
                stats.picture={id,ms,major}
            }
        }
    }
    function draw(){
        const s=ui.scene(),p=s?.playback,b=s?.plan?.hunt
        if(!p||!b||!s.time)return
        try{
            sample(s,p,b,s.time*1000)
            if(!s.ended)return
            check(cursor===b.events.length,'truncated replay')
            ui.done=true
        }catch(e){ui.failure=String(e.stack||e)}
        cc.director.off(cc.Director.EVENT_AFTER_DRAW,draw)
    }
    cc.director.on(cc.Director.EVENT_AFTER_DRAW,draw)
}

// Strict rules for fresh guests. Migrated legacy saves are covered separately.
function verifyTurns(b,stats){
    assert.equal(b.mode,'turn')
    assert(Number.isInteger(b.roundLimit)&&b.roundLimit>0&&!('limitMs' in b))
    assert.equal(b.team.length,4)
    assert.equal(b.units.length,5)
    assert.deepEqual(b.units.filter(u=>u.id<0).map(u=>[u.id,u.skin,u.name,u.ultimate,u.cell]),
        [[-1,'lord','刑天','干戚裂岳',4]])
    const units=new Map(b.units.map(u=>[u.id,{...u}]))
    const width=stats.columns
    assert.equal(units.size,5)
    assert.equal(units.get(-1).hp,b.hp,'boss bar must show the whole encounter')
    assert.deepEqual(b.team.map(id=>units.get(id).cell),b.cells)
    for(const sign of [1,-1]){
        const side=b.units.filter(u=>sign*u.id>0)
        assert.equal(new Set(side.map(u=>u.cell)).size,side.length)
        assert(side.every(u=>Number.isInteger(u.cell)&&u.cell>=0&&u.cell<width*stats.lanes&&!('path' in u||'reach' in u)))
    }
    assert(b.events.length&&stats.frames>50&&stats.awayFrames>0)
    assert(Math.abs(stats.time-b.durationMs)<.001)
    assert.equal(stats.seen.length,b.events.length,'missing on-screen turn')
    const order=[...units.values()].sort((a,b)=>b.speed-a.speed)
    let round=1,next=0,end=0,contacts=0
    for(const [i,e] of b.events.entries()){
        assert(units.get(-1).hp>0&&b.team.some(id=>units.get(id).hp),'turn after settlement')
        while(next<order.length&&!order[next].hp)next++
        if(next===order.length){
            round++
            next=0
            while(!order[next].hp)next++
        }
        const actor=order[next++],target=units.get(e.target),tag=e.hero+' '+e.kind+' @ '+e.at
        assert.equal(e.round,round,tag)
        assert(round<=b.roundLimit&&e.at>=end&&e.end>e.at&&e.end<=b.durationMs,tag)
        end=e.end
        assert.equal(e.hero,actor.id,'turn order '+tag)
        // Target the nearest occupied lane, then its frontmost living defender.
        const rank=u=>Math.abs(Math.floor(u.cell/width)-Math.floor(actor.cell/width))*width-u.cell%width
        const choices=[...units.values()].filter(u=>u.hp>0&&u.id*actor.id<0)
        assert.equal(target,choices.sort((a,b)=>rank(a)-rank(b))[0],'wrong target '+tag)
        assert(e.hits.length,tag)
        assert.equal(e.kind,actor.rage===b.rageMax?'ultimate':'normal',tag)
        actor.rage=e.rage
        let last=e.at
        for(const h of e.hits){
            assert(h.at>=last&&h.at<=e.end&&h.target===e.target&&target.hp>0&&h.damage>0&&h.hp>=0,tag)
            assert.equal(h.hp,target.hp-h.damage,tag)
            target.hp=h.hp
            target.rage=h.rage
            last=h.at
            contacts++
        }
        const drawn=stats.seen[i]
        assert(drawn.id===e.hero&&drawn.at===e.at,'wrong actor or start '+tag)
        if(e.kind==='ultimate'&&!drawn.planted&&e.hits.every(h=>h.target===e.target)){
            assert(!drawn.moved&&drawn.sweep?.length>=2&&drawn.bladeAtHit,'missing staged attack '+tag)
            assert.equal(!!drawn.halo,e.hero>0,'wrong halo ownership '+tag)
            assert(drawn.casting?.length>=4,'missing paper motion '+tag)
        }else assert(drawn.moved,'no sprite change '+tag)
        assert(drawn.grips&&drawn.tips,'missed grip or weapon tip '+tag)
        if(e.kind==='ultimate'&&!drawn.planted){
            assert(drawn.portrait&&drawn.impact,'missing portrait or dark impact '+tag)
            const count=new Set(drawn.cels).size
            assert(count>=6&&drawn.cels.length===count,'missing or repeating animation frames '+tag)
        }
    }
    assert.equal(stats.round,round)
    assert.equal(stats.contacts,contacts)
    const reason=!units.get(-1).hp?'kill':b.team.every(id=>!units.get(id).hp)?'wipe':'limit'
    assert.equal(b.reason,reason)
    assert.equal(b.win,reason==='kill')
    if(reason==='limit'){
        assert.equal(round,b.roundLimit)
        assert(order.slice(next).every(u=>!u.hp),'truncated final round')
    }
    return [...units.values()].map(u=>[u.id,u.hp,u.rage])
}

async function play(browser,formation,number){
    // No persistent profile, imported cookies or reused guest keys.
    const ctx=await browser.newContext({viewport:{width:1392,height:720},hasTouch:true,isMobile:true})
    const page=await ctx.newPage(),errors=[],requests=[]
    page.setDefaultTimeout(90000)
    page.on('pageerror',e=>errors.push(String(e.stack||e).slice(0,500)))
    page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_FAILED'))errors.push(m.text().slice(0,350))})
    page.on('request',r=>{
        if(r.method()!=='POST')return
        const endpoint=new URL(r.url()).pathname.split('/').pop()
        if(!local(r.url()))errors.push('nonlocal API '+endpoint)
        if(endpoint==='login'&&r.postDataJSON().guestKey)errors.push('reused guest')
        requests.push(endpoint)
    })
    const tap=async name=>{
        await page.waitForFunction(k=>!!rosterUI.find(k),name)
        const [x,y]=await page.evaluate(k=>{
            const p=rosterUI.find(k).convertToWorldSpaceAR(cc.v2())
            return [p.x*innerWidth/cc.winSize.width,(1-p.y/cc.winSize.height)*innerHeight]
        },name)
        await page.touchscreen.tap(x,y)
        await page.waitForTimeout(120)
    }
    const response=name=>page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname.endsWith('/jade/'+name))
    try{
        await page.addInitScript(({key,formation})=>{
            if(window===top&&/^https?:$/.test(location.protocol))localStorage.setItem(key,JSON.stringify(formation))
        },{key,formation})
        await page.goto(url)
        await page.waitForFunction(()=>window.__require&&window.cc&&cc.find&&cc.find('Canvas/lineBtn')?.activeInHierarchy&&__require('AssetManager').default.getPrefab('awardPanel'))
        await page.evaluate(()=>{
            function find(name,n=cc.find('Canvas')){
                if(!n?.activeInHierarchy)return
                if(n.name===name)return n
                for(const child of n.children){const v=find(name,child);if(v)return v}
            }
            window.rosterUI={find,scene:()=>__require('GameManager').default.getFM()?.brush}
        })
        await page.waitForFunction(()=>rosterUI.find('loginBtn')&&__require('InkEvolution').onlineJade())
        await tap('loginBtn')
        await page.waitForFunction(()=>!!rosterUI.find('huntMenu'))
        assert.deepEqual(await page.evaluate(()=>__require('HuntFormation').loadFormation([])),formation)
        await tap('huntMenu')
        await tap('tier2')
        await page.evaluate(observe,!!out)
        const [start,finish]=await Promise.all([response('start'),response('finish'),tap('huntStart')])
        assert(start.ok()&&finish.ok())
        const b=(await start.json()).data.battle,result=(await finish.json()).data
        assert.equal(b.mode,'turn')
        assert.equal(b.tier,2)
        assert.deepEqual(b.team,formation.team)
        assert.deepEqual(b.cells,formation.cells)
        assert.equal(finish.request().postDataJSON().battleId,b.id)
        assert.equal(result.win,b.win)
        await page.waitForFunction(()=>rosterUI.failure||(rosterUI.done&&rosterUI.find('huntAgain')))
        const info=await page.evaluate(()=>{
            const ui=window.rosterUI,s=ui.scene()
            return {error:ui.failure,stats:ui.stats,plan:s.plan.hunt,win:s.won,saved:s.voyage.saved,
                pending:!!__require('JadeService').pendingBattle(),picture:ui.picture}
        })
        assert.ifError(info.error&&new Error(info.error))
        assert.deepEqual(info.plan,b)
        assert(info.saved&&!info.pending&&info.win===b.win)
        for(const name of ['login','start','finish'])assert.equal(requests.filter(r=>r===name).length,1,name)
        assert.deepEqual(errors,[])
        const {stats}=info
        verifyTurns(b,stats)
        assert(stats.seen.every(e=>!e.planted),'expected full staging for a new guest')
        delete stats.seen
        if(out){
            assert(info.picture?.startsWith('data:image/png;base64,'))
            fs.writeFileSync(path.join(out,'roster-'+number+'.png'),Buffer.from(info.picture.split(',')[1],'base64'))
        }
        console.log('Team',number,b.reason,b.durationMs+'ms',stats.frames+' frames',stats.contacts+' hits',
            Object.values(stats.actors).map(r=>r.id+'×'+r.majorGrip).join(' '))
        return {formation,win:b.win,reason:b.reason,...stats}
    }catch(e){
        console.error('Team',number,'requests',requests,'errors',errors)
        throw e
    }finally{await ctx.close()}
}

async function main(){
    assert(local(url),'Use a loopback BRUSH_URL')
    if(out)fs.mkdirSync(out,{recursive:true})
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
    const runs=[]
    try{
        for(const formation of squads)runs.push(await play(browser,formation,runs.length+1))
    }finally{await browser.close()}
    const actors=runs.flatMap(r=>Object.values(r.actors)),ids=new Set(actors.map(r=>r.id)),art=new Set()
    if(out)fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify({runs},null,2))
    assert.equal(ids.size,20)
    assert.deepEqual([...ids].filter(id=>id<0),[-1])
    for(const id of ids){
        const samples=actors.filter(r=>r.id===id)
        const label=id+' '+samples[0].name
        const name=samples[0].art
        assert(name&&!art.has(name),label+' missing or duplicate art '+name)
        art.add(name)
        assert(samples.some(r=>r.normal>0&&r.grips>0&&r.tips>0),label+' missing routine')
        assert(samples.some(r=>r.majorGrip&&r.portraits),label+' missing ultimate or portrait')
    }
    console.log('PASS',ids.size,'actors with staged ultimates,',art.size,'unique arts,',
        runs.length,'settled turn replays')
}
module.exports={chromium,observe,verifyTurns}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1})
