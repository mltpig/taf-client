"""In-memory Chrome profile, Creator 2.4.6 Web Mobile, no video or save export.

INK_URL selects a local debug build. INK_LIFECYCLE_OUTPUT redirects the JSON.
INK_BASELINE optionally compares a previous report's trajectories and HP.
INK_CHECK_RECORD optionally ties the browser to a decoded check.cjs report.
Reports predating the 19-hero check contain the first 20 fixtures only.
An expanded baseline also verifies beam and bloom, including individual HP steps.
INK_REQUIRE_DRAW=1 requires the launch-time filament contract. Step zero is
the actual addAtkAct call, after targeting and the normal attack wind-up.
The first fixture exercises the event layer and its pools directly. The next
fixtures run real hero launches against a controlled target and the loaded
Cocos collision manager. They step the normal bullet, launcher, area and VFX
queues, independent of ambient AI and wave spawns.
"""
import json, os, hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path(__file__).resolve().parents[1]
url=os.environ.get('INK_URL','http://127.0.0.1:19931')
report=Path(os.environ.get('INK_LIFECYCLE_OUTPUT',out/'lifecycle.json'))
errors=[]
slashStyles={
    **dict.fromkeys([100011,100041,100091,100101,100181,100212,100231,100271,100301],'voidCut'),
    **dict.fromkeys([100021,100031,100061,100071,100111,100171,100191,100241,100253,100291],'brush')
}
oldStyles={
    **dict.fromkeys([100011,100041,100071,100171],'moon'),
    **dict.fromkeys([100061,100091,100101,100241,100301],'arc'),
    100191:'orbit',100212:'beam',100253:'bloom'
}
def battle(browser,ids):
    page=browser.new_page(viewport={'width':1200,'height':750})
    page.on('pageerror',lambda e:errors.append(e.stack[:540]))
    page.on('console',lambda m:errors.append(m.text[:450]) if m.type=='error' and
            any(k in m.text.lower() for k in ('shader','program','glsl')) else None)
    page.route('**/api/**',lambda r:r.abort())
    page.goto(url)
    page.wait_for_function("window.__require && __require('HeroManager').default.heroData.length>0")
    page.evaluate("""()=>{
        window.mod=name=>__require(name).default
        mod('PlayerManager').initOutLine()
        mod('GameUtils').loadScene({name:'pve',type:1,mapId:100001,waveId:60101})
    }""")
    page.wait_for_function("mod('GameManager').getFM()?.pveScene?.towers?.length>0")
    page.evaluate("""ids=>{
        window.fm=mod('GameManager').getFM()
        window.fx=fm.ink
        const s=fm.pveScene,p=mod('PlayerManager')
        ids.forEach((id,i)=>{
            if(!p.getHeroData(id))p._heroData.push({...p._heroData[0],id:String(id)})
            const tower=s.towers[i]
            s.createHero(mod('HeroManager').getHeroDataById(id),tower.pos,tower.index)
        })
        s.startFight()
        fm.pauseGame()
    }""",ids)
    page.wait_for_function("fx.tide.flowing && !!fx.tide.extra && !!fx.wake.theatre.tex")
    return page

PROBE=r"""// Keep the actual PVE actors, launchers, bullet pool, collision manager and
// damage code. Only advance those queues: no ambient waves or AI recasts.
cases=>{
    const scene=fm.pveScene,stage=fx.node,s=fx.wake.theatre
    const {autoClips,clips,clipColors,shades}=__require('SmithFrames'),{swift,toneOf}=__require('InkRepertoire')
    // These two normal attacks were promoted from support skills. In the
    // original native build neither went through the wave/autoClips table.
    const earlier={
        100212:{style:'beam',jet:'silverLine',hit:'flare'},
        100253:{style:'bloom',jet:'bloom',hit:'bloom'}
    }
    const full=!!(autoClips[100212]||autoClips[100253])
    const onPose=typeof mod('InkTheatre').draw==='function'
    const {pixelFrame}=__require('PixelClips'),{DS}=__require('Global')
    const check=(condition,msg)=>{if(!condition)throw Error(msg)}
    const player=mod('PlayerManager'),result=[]
    // Isolate the game rolls from material creation and engine UUIDs.
    let seed=4131
    for(const key of ['random1','random2']){
        const g=__require('Global'),fn=g[key]
        g[key]=function(...args){
            const save=Math.random
            Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
            try{return fn.apply(this,args)}finally{Math.random=save}
        }
    }
    const collision=cc.director.getCollisionManager()
    check(collision.enabled,'Collision manager not enabled')
    player._isForbidNumber=true
    const validMaterial=sp=>{
        const m=sp.getMaterial(0)
        const key=m?.effectAsset?.name||m?.effect?._name||m?.name
        check(key&&key.includes('river'),'unexpected material '+key)
        return key
    }
    const world=n=>n.convertToWorldSpaceAR(cc.v2())
    const error=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
    const wrap=(o,fn,observe)=>{
        const method=o[fn]
        o[fn]=function(...args){const r=method.apply(this,args);observe(r,...args);return r}
    }
    let active=null
    const pool=new Set()
    const orbitNodes=new Set()
    const cuts=new WeakMap()
    const slashNodes=new Set()
    for(const hero of scene.heros)wrap(hero,'addAtkAct',()=>{
        const q=active
        if(!q?.thread||q.caster!==hero)return
        check(q.thread.pose===undefined&&!q.events.length&&!q.thread.starts.length,'Wrong pose order '+q.id)
        q.thread.pose=q.step
    })
    function inspectThread(a,q){
        const n=a.node,clip=a.design.key,d=q.thread
        const point=onPose&&d.target==='point'
        const follow=point?!a.follow:onPose?a.follow===q.receiver:q.receivers.includes(a.follow)
        check(clip===q.flight&&a.origin===q.caster.node&&follow,'Wrong slash endpoints '+q.id)
        check(n.anchorX===1&&n.anchorY===.5&&n.height>0&&n.height<24&&a.life>0&&a.life<=.11,'Not a short, thin slash '+q.id)
        const index=clips[clip].frames.findIndex((_,j)=>pixelFrame(s.tex,clip,(j+.5)/clips[clip].frames.length)===a.sprite.spriteFrame)
        check(index>=0&&!a.sprite.trim,'Unexpected thread frame '+q.id)
        q.material=validMaterial(a.sprite)
        // Check both vertices after the actual Cocos rotation and scaling.
        const tail=n.convertToWorldSpaceAR(cc.v2(-n.width,0))
        let expected=world(q.caster.node)
        if(a.grip){
            const g=q.caster.cast.gesture,slot=g.armature.getSlot('turnHand')
            check(a.grip===g.display && slot.displayIndex>=0 && slot.display,'Dormant hand '+q.id)
            const pin=g.armature.getBone('v'+slot.displayIndex+'_Prop').globalTransformMatrix
            expected=g.display.node.convertToWorldSpaceAR(cc.v2(pin.tx,pin.ty))
            d.fromGrip=true
        }
        d.maxStartError=Math.max(d.maxStartError,error(tail,expected))
        const end=point?stage.convertToWorldSpaceAR(q.aim):world(a.follow.node)
        d.maxEndError=Math.max(d.maxEndError,error(world(n),end))
        if(onPose&&error(q.receiver.node,q.aim)>.1)d.aimSeparated=true
        d.samples++
        if(n.opacity>0&&a.sprite.spriteFrame.getRect().width>1)d.visible++
    }
    // The halberd stays on its wielder. The recipient of the actual
    // attack (or the ally in the earlier build) is deliberately elsewhere.
    function inspectOrbit(a,q){
        const {key,move}=a.design,n=a.node,o=q.orbit,far=key==='orbitFar'
        check(move==='orbit'&&(far||key===q.flight),'Unexpected halberd layer '+key)
        check(q.bullets===1&&a.follow===q.caster&&a.uid===q.caster.uid,'Incorrect halberd owner or timing')
        check(n.parent===(far?s.back:s.front)&&s.back.zIndex<q.caster.node.zIndex&&
              s.front.zIndex>q.caster.node.zIndex,'Incorrect halberd draw order')
        check(n.anchorX===.5&&n.anchorY===.5&&!a.sprite.trim,'Uncentred halberd')
        const c=clips[key],frame=a.sprite.spriteFrame
        const index=c.frames.findIndex((_,i)=>pixelFrame(fx.tide.tex,key,(i+.5)/c.frames.length)===frame)
        check(index>=0&&Math.abs(n.width/n.height-c.w/c.h)<.001,'Incorrect halberd pose '+key)
        q.material=validMaterial(a.sprite)
        o.maxCentreError=Math.max(o.maxCentreError,error(world(n),world(q.caster.node)))
        o.samples++
        orbitNodes.add(n)
        const poses=far?o.far:o.near
        if(n.opacity>0&&frame.getRect().width>1&&!poses.includes(index))poses.push(index)
    }
    function inspectShot(n,sp,key){
        const q=active,c=clips[key],frame=sp.spriteFrame
        const i=c.frames.findIndex((_,j)=>pixelFrame(fx.tide.tex,key,(j+.5)/c.frames.length)===frame)
        check(i>=0&&!sp.trim&&key===q.flight,'Unexpected flight '+key)
        q.material=validMaterial(sp)
        const [page,,,w,h,left,top]=c.frames[i],offset=frame.getOffset(),size=frame.getOriginalSize()
        check(frame.getTexture()===[fx.tide.tex,fx.tide.extra][page],'Flight texture '+key)
        const x=c.tip[i]-left,y=c.lipY[i]+.5-top
        const dx=(offset.x+x-w/2+size.width*(.5-n.anchorX))*n.width/size.width
        const dy=(offset.y+h/2-y+size.height*(.5-n.anchorY))*n.height/size.height
        const tip=n.convertToWorldSpaceAR(cc.v2(dx,dy))
        q.maxTipError=Math.max(q.maxTipError,error(tip,world(n)))
        q.samples++
        if(!q.poses.includes(i))q.poses.push(i)
        return tip
    }
    wrap(scene,'createBullet',(bullet,d)=>{
        if(+d.id!==active?.id)return
        if(active.thread)check(!fx.tide.live.has(bullet.aniNode),'Visible flight at launch '+d.id)
        active.shot=bullet
        active.bullets++;active.events.push([active.step,'launch'])
        if(pool.has(bullet.node))active.reused=true
        pool.add(bullet.node)
    })
    wrap(fx,'beam',()=>check(!active?.thread,'Extra beam on slash '+active?.id))
    wrap(fx.tide,'sample',(ok,n)=>{
        if(!active||!ok)return
        const l=fx.tide.live.get(n)
        if(l?.wave)inspectShot(n,l.sprite,l.clip)
        else if(l&&active.legacy){
            const q=active,c=clips[q.flight]
            check(l.clip===q.flight&&c.frames.some((_,j)=>pixelFrame(s.tex,q.flight,(j+.5)/c.frames.length)
                ===l.sprite.spriteFrame),'Wrong legacy attack frame '+q.id)
            q.material=validMaterial(l.sprite)
            q.samples++
        }
    })
    wrap(fx.tide,'release',(_,n)=>{
        if(!active||n!==active.shot?.aniNode||active.swift)return
        check(n.anchorX===(active.style==='beam'?0:.5)&&n.anchorY===.5&&!fx.tide.live.has(n),'Leaked flight anchor')
        const material=n.getComponent(cc.Sprite).getMaterial(0)
        active.releasedMaterial=material?.effectAsset?.name||material?.effect?._name||material?.name
        check(active.releasedMaterial!==active.material,'Pooled sprite retained flight shader')
    })
    // Creation and first visibility are distinct in older builds. place()
    // calls sample() before returning, including an immediately visible cut.
    wrap(s,'place',(a,d)=>{
        const q=active
        if(!q||!a||d.skill!==q.id||!q.thread)return
        const i=q.receivers.indexOf(a.follow)
        if(slashNodes.has(a.node))q.thread.reused=true
        slashNodes.add(a.node)
        if(onPose&&d.move==='thread'){
            check(q.thread.pose===q.step&&!q.events.length&&!q.thread.starts.length,'Expected one line on attack pose '+q.id)
            check(a.age===0&&q.thread.visible===1,'Line invisible at attack pose '+q.id)
            q.thread.starts.push([q.step,i])
            return
        }
        check(i>=0,'Unhit slash recipient '+q.id)
        check(q.events.some(([t,k])=>t===q.step&&k==='hit'),'Slash before damage '+q.id)
        if(d.move==='thread'){q.thread.starts.push([q.step,i]);return}
        check(d.key===q.contact&&d.beat===q.beat&&d.move==='slash','Incorrect slash assignment '+q.id)
        q.contactStarts++;q.events.push([q.step,q.beat])
        if(q.multi)q.multi.cuts.push(i)
        const cut=cuts.get(a)
        check(cut&&cut.hit===q.step&&cut.target===i,'Missing first sample '+q.id)
        q.thread.cuts.push(cut)
    })
    wrap(s,'sample',(_,a)=>{
        const q=active
        if(!q||a.design.skill!==q.id)return
        if(a.design.move==='thread')return inspectThread(a,q)
        if(a.design.beat==='swift'){
            check(!q.thread,'Thread also played a flying blade '+q.id)
            if(q.orbit)return inspectOrbit(a,q)
            inspectShot(a.node,a.sprite,a.design.key)
            return
        }
        if(q.style==='bloom'){
            // The area bloomed just before the damage loop. Check it at
            // the aim and record the separate strike cue on the real victim.
            check(a.design.key===q.contact&&a.design.beat==='pulse'&&
                a.design.move==='lift'&&a.x===q.aim.x&&a.y===q.aim.y-9&&a.dy===32,'Misplaced legacy bloom')
            if(a.age===0)q.pulses.push(q.step)
            q.contactSamples++
            validMaterial(a.sprite)
            return
        }
        check(a.design.key===q.contact&&q.receivers.includes(a.follow),'Unexpected recipient '+q.id)
        check(a.design.beat===q.beat,'Unexpected event '+q.id)
        if(q.thread&&a.age===0)
            cuts.set(a,{target:q.receivers.indexOf(a.follow),hit:q.step,visible:null,poses:[]})
        if(q.thread&&!a.node.opacity)return
        const c=clips[q.contact]
        const index=c.frames.findIndex((_,i)=>pixelFrame(fx.tide.tex,q.contact,(i+.5)/c.frames.length)===a.sprite.spriteFrame)
        check(index>=0,'Mismatched hit frame '+q.id)
        if(q.thread){
            const cut=cuts.get(a)
            check(cut&&cut.target===q.receivers.indexOf(a.follow),'Cut lit before contact or switched recipient '+q.id)
            if(onPose&&a.age===0)check(a.sprite.spriteFrame.getRect().width>1,'Transparent first slash '+q.id)
            if(cut.visible===null){cut.visible=q.step;cut.age=a.age}
            check(Math.abs(a.node.width/a.node.height-c.w/c.h)<.001&&!a.sprite.trim,'Distorted slash '+q.id)
            if(a.sprite.spriteFrame.getRect().width>1&&!cut.poses.includes(index))cut.poses.push(index)
        }
        validMaterial(a.sprite)
        q.maxFollowError=Math.max(q.maxFollowError,error(world(a.node),world(a.follow.node)))
        q.contactSamples++
        if(!q.thread&&a.age===0){
            q.contactStarts++;q.events.push([q.step,q.beat])
            if(q.multi)q.multi.cuts.push(q.receivers.indexOf(a.follow))
        }
    })
    wrap(mod('InkTheatre'),'cue',(_,stage,id,beat,p)=>{
        const q=active
        if(q?.style!=='bloom'||+id!==q.id||beat!=='strike')return
        check(p===q.receiver.node&&q.pulses.includes(q.step),'Bloom without matching contact')
        q.contactStarts++;q.events.push([q.step,beat])
    })
    wrap(fx,'hit',(_,id,n,heavy,direction,source)=>{
        const q=active
        if(!q||+id!==q.id)return
        const victim=q.receivers.findIndex(unit=>unit.node===n)
        check(victim>=0,'Wrong opponent '+id)
        if(q.multi)q.multi.targets.push(victim)
        q.hits++;q.events.push([q.step,'hit'])
        if(source&&source===q.shot.node&&q.type===1&&!q.swift){
            const l=fx.tide.live.get(q.shot.aniNode)
            q.impactError=error(inspectShot(q.shot.aniNode,l.sprite,l.clip),world(n))
        }
    })
    wrap(fx,'assist',(_,id,n)=>{
        if(+id===active?.id){
            check(n===active.receiver.node,'Wrong ally '+id)
            active.assists++;active.events.push([active.step,'buff'])
        }
    })
    wrap(scene,'createHurtRects',(area,d)=>{
        if(+d.bAttr.id!==active?.id)return
        const q=active
        q.fields++;q.events.push([q.step,'field'])
        q.fieldError=Math.max(q.fieldError||0,error(area.node,q.aim))
        if(q.shot&&!q.swift){
            const sp=q.shot.aniNode,l=fx.tide.live.get(sp)
            q.impactError=error(q.legacy?world(q.shot.node):inspectShot(sp,l.sprite,l.clip),world(area.node))
        }
    })
    const spawn=()=>{
        scene.createMonster({id:'50003',rate:fm.stageDatas[8].hp_rate,level:fm.stageDatas[8].lv,pathId:'80001'})
        const enemy=scene.monsters.at(-1)
        // Inspect the sender. Cocos pads listener callbacks with undefined.
        wrap(enemy.node,'emit',(_,name,...args)=>{
            if(name==='ink-hit'&&active){check(!args.length,'ink-hit arguments');active.signals++}
        })
        return enemy
    }
    const enemy=spawn()
    const group=cases.some(r=>r[4]==='crowd')?[enemy,spawn(),spawn()]:null
    const heroFor=id=>scene.heros.find(h=>+h.pid===id)
    const freeze=layers=>{
        const frames=layers.map(a=>[a.age,a.sprite.spriteFrame,a.node.opacity,a.node.x,a.node.y])
        fm.pauseGame();fx.lateUpdate(1/60)
        check(layers.length&&layers.every((a,j)=>s.active.includes(a)&&a.age===frames[j][0]&&
            a.sprite.spriteFrame===frames[j][1]&&a.node.opacity===frames[j][2]&&
            a.node.x===frames[j][3]&&a.node.y===frames[j][4]),'Slash advanced during pause')
        fm.resumeGame()
    }
    const run=(heroId,dx,dy,speed,mode='')=>{
        const hidden=mode==='hidden'
        fm.resumeGame();fm.setTimeScale(speed)
        const dt=speed/60
        const actor=heroFor(heroId),id=+actor.normalSkill,skill=actor._addition.getSkillData(String(id))
        const direct=typeof actor.liveEnemy==='function'&&full
        const relocate=mode==='miss',miss=relocate&&!direct
        const {style,jet,hit}=autoClips[id]||earlier[id]
        const friend=!skill.atk
        const receiver=friend?heroFor(10025):enemy
        const aim=cc.v2(actor.node.x+dx,actor.node.y+dy)
        enemy.node.setPosition(miss?-550:aim.x,miss?-320:aim.y)
        check(!receiver.isDead,'Target dead before shot')
        const gesture=actor.cast.gesture
        const q=active={id,heroId,name:actor.data.name,rig:gesture.display.armatureName,
            style,flight:jet,contact:hit,type:skill.type,speed,miss,hidden,swift:swift.has(id),
            receiver,receivers:[receiver],aim,beat:friend?'assist':'strike',step:0,events:[],damageSteps:[],trajectory:[],bullets:0,fields:0,samples:0,poses:[],
            contactStarts:0,contactSamples:0,signals:0,hits:0,assists:0,maxTipError:0,maxFollowError:0}
        if(!autoClips[id])q.legacy=true
        if(style==='bloom')q.pulses=[]
        if(full){
            check(+actor.pid===heroId&&+actor.data.id===heroId&&Math.floor(id/10)===heroId,'Changed hero slot '+heroId)
            check(q.rig==='h'+(heroId===10002?10015:heroId)&&gesture.armature.name===q.rig,'Wrong armature '+heroId)
            if(heroId===10002)check(q.name==='金砺'&&gesture.armature.getSlot('hammer'),'Wrong Jin Li art or name')
            q.tone=clipColors[jet]
            q.palette=shades[q.tone]
            check(q.tone&&q.tone===clipColors[hit]&&toneOf(id)===q.tone&&q.palette?.length>=2,'Mismatched palette '+id)
            check(jet==='wave_'+id&&hit==='seal_'+id&&autoClips[id].body===jet,'Crossed slash clips '+id)
            check(swift.get(id)?.move==='thread'&&!friend,'Expected a damage-driven slash '+id)
        }
        if(mode==='crowd'){
            group[1].node.setPosition(aim.x-22,aim.y+17)
            group[2].node.setPosition(aim.x+21,aim.y-16)
            q.receivers=group
            q.multi={targets:[],cuts:[],hpLoss:group.map(m=>DS(m._realValue.realFight.hp))}
        }
        if(swift.get(id)?.move==='thread'){
            check(style==='brush'||style==='voidCut','Unexpected thread for '+id)
            q.caster=actor
            q.thread={onPose,samples:0,visible:0,starts:[],cuts:[],maxStartError:0,maxEndError:0}
            if(!full){
                mod('InkTheatre').prepare(fx,id,actor,receiver.node,skill.actTime/1000)
                check(!s.active.length,'Premature slash during wind-up '+id)
            }
        }
        if(id===100191&&clips.orbitFar&&style==='orbit'){
            check(style==='orbit'&&q.swift&&actor!==receiver&&error(world(actor.node),world(receiver.node))>20,'Missing caster-bound halberd')
            q.caster=actor
            q.orbit={samples:0,near:[],far:[],maxCentreError:0}
            mod('InkTheatre').prepare(fx,id,actor,receiver.node,skill.actTime/1000)
            check(!s.active.length,'Halberd appeared before launch')
        }
        const hp=()=>DS(receiver._realValue.realFight.hp)
        const before=hp()
        const last=q.receivers.map(m=>DS(m._realValue.realFight.hp))
        const launch=JSON.parse(skill.launch),expected=direct?0:launch[0]===4?launch[1]:1
        if(direct){
            check(skill.type===1&&launch.length===1&&launch[0]===1&&skill.hurtRect==='[]'&&skill.hurtTime==='[]','Non-single skill '+id)
            q.direct=true
        }
        const sampleHp=()=>q.receivers.forEach((m,j)=>{
            const current=DS(m._realValue.realFight.hp)
            if(current!==last[j])q.damageSteps.push([q.step,j,last[j]-current])
            last[j]=current
        })
        player._isForbidEffect=hidden
        fx.lateUpdate(1/60)
        const lock=skill.type===1||skill.type===11
        if(full){
            // Let the real targeting code choose a unit or a saved point.
            // In the miss case, the enemy leaves after the point is stored.
            const work=actor._work,d=q.thread
            check(!actor.asynData&&!work.works.length,'Unfinished wind-up '+id)
            if(miss)enemy.node.setPosition(aim)
            actor.doskill({skillId:String(id)})
            if(relocate)enemy.node.setPosition(-550,-320)
            check(actor.asynData&&actor.asynData.act===skill.actTime/1000,'No wind-up '+id)
            d.windup=0
            while(!work.works.length&&d.windup<60){
                actor.updateAsyn(dt)
                d.windup++
                check(!s.active.length&&!q.events.length&&!d.starts.length&&d.pose===undefined,'Premature line '+id)
            }
            check(work.works.length===1&&Math.abs(d.windup*dt-skill.actTime/1000)<dt+.00001,'Wrong release '+id)
            const arg=work.works[0].arg
            d.target=arg.uid?'actor':'point'
            check(lock?arg===receiver:!arg.uid&&error(arg,aim)<.001,'Wrong target selection '+id)
            work.update2()
            sampleHp()
            if(direct)check(q.hits===1&&q.signals===1&&q.damageSteps.length===1&&q.damageSteps[0][0]===0&&
                q.damageSteps[0][1]===0&&!scene.bullets.length&&!scene.launchs.length&&!scene.hurtRects.length,'Expected one immediate hit '+id)
            check(d.pose===0,'Missing attack gesture '+id)
            if(onPose&&!hidden&&mode!=='zero'){
                const lines=s.active.filter(a=>a.design.move==='thread'&&a.design.skill===id)
                check(lines.length===1&&d.starts.length===1&&d.visible===1,'Missing immediate line '+id)
                check(lines[0].owner===actor&&lines[0].ownerUid===actor.uid,'Wrong line owner '+id)
                freeze(lines)
                d.paused=true
            }
        }else actor.addLaunchStart(String(id),lock?receiver:aim)
        let forward=1
        for(let i=0;i<Math.ceil(5/dt);i++){
            q.step=i+1
            if(!miss&&!friend&&skill.type!==4&&(direct||expected===1))enemy.node.setPosition(aim.x+.41*i,aim.y-.23*i)
            scene.advanceUnits(scene.bullets,dt)
            for(const b of scene.bullets)q.trajectory.push([q.step,b.node.x,b.node.y,b.node.angle])
            collision.update(dt)
            scene.advanceUnits(scene.launchs,dt)
            scene.advanceUnits(scene.hurtRects,dt)
            sampleHp()
            fx.lateUpdate(1/60)
            const b=q.shot,l=b?.aniNode&&fx.tide.live.get(b.aniNode)
            if(q.orbit||q.thread)check(!l,'Unexpected projectile '+id)
            if(q.thread&&b?.aniNode?.activeInHierarchy&&b.aniNode.opacity>0)
                check(!b.aniNode.getComponent(cc.Sprite).spriteFrame,'Visible simulation bullet '+id)
            if(q.thread&&id===100011&&!q.pausedVisibility&&s.active.some(a=>a.design.move==='slash'&&a.node.opacity)){
                const layers=s.active.filter(a=>a.design.skill===id)
                // At double speed a long shot can outlive its short line.
                check(onPose||layers.length===2,'Missing contact pair')
                freeze(layers)
                q.pausedVisibility=true
            }
            if(l&&hidden)check(b.aniNode.opacity===0,'Disabled projectile still visible')
            if(l&&b.node.activeInHierarchy&&b.aniNode.opacity>0&&!q.legacy){
                const edge=world(b.aniNode)
                const heading=edge.sub(b.aniNode.convertToWorldSpaceAR(cc.v2(-10,0)))
                const to=skill.type===1?world(enemy.node).sub(edge):stage.convertToWorldSpaceAR(aim).sub(edge)
                if(skill.type!==4&&to.mag()>5)forward=Math.min(forward,heading.dot(to)/(heading.mag()*to.mag()))
                if(!i&&id===100011){
                    const sp=l.sprite,pose=sp.spriteFrame
                    fm.pauseGame();fx.lateUpdate(1/60)
                    check(sp.spriteFrame===pose&&error(world(b.aniNode),edge)<.01,'Moving during pause')
                    player._isForbidEffect=true;fx.lateUpdate(1/60)
                    check(!b.aniNode.opacity,'Paused projectile stayed visible')
                    player._isForbidEffect=false;fx.lateUpdate(1/60)
                    check(b.aniNode.opacity>0&&sp.spriteFrame===pose,'Failed to resume projectile')
                    q.pausedVisibility=true
                    fm.resumeGame()
                }
            }
            if(!scene.bullets.length&&!scene.hurtRects.length&&!scene.launchs.length&&!s.active.length)break
        }
        q.hpLoss=before-hp()
        q.minForward=forward
        delete q.shot;delete q.receiver;delete q.receivers;delete q.aim;delete q.caster
        if(q.multi){
            q.multi.hpLoss=q.multi.hpLoss.map((hp,i)=>hp-DS(group[i]._realValue.realFight.hp))
            if(direct)check(q.hits===1&&q.multi.hpLoss[0]>0&&q.multi.hpLoss.slice(1).every(h=>!h)&&
                String(q.multi.targets)==='0'&&String(q.multi.cuts)==='0','Splash on direct hit '+id)
            else check(q.hits===3&&q.multi.hpLoss.every(h=>h>0)&&new Set(q.multi.targets).size===3&&
                JSON.stringify(q.multi.targets)===JSON.stringify(q.multi.cuts),'Wrong multi-target slash recipients '+id)
        }
        if(q.thread){
            const d=q.thread
            d.hitSteps=q.events.filter(e=>e[1]==='hit').map(e=>e[0])
            const starts=hidden||mode==='zero'?[]:onPose?[d.pose]:[...new Set(d.hitSteps)]
            check(JSON.stringify(starts)===JSON.stringify(d.starts.map(e=>e[0])),'Thread timing or duplicate '+JSON.stringify(q))
            check(starts.length?d.visible>0:d.samples===0,'Invisible or spurious thread '+id)
            if(onPose){
                d.leadSteps=d.starts.length?d.hitSteps.map(t=>t-d.starts[0][0]):[]
                check(d.leadSteps.every(n=>direct?n===0:n>0),'Thread timing drift '+id)
                check(d.cuts.every(c=>c.poses.length>1&&c.visible===c.hit&&c.age===0),'Delayed slash '+id)
                check(hidden?!d.cuts.length:JSON.stringify(q.damageSteps.map(([t,i])=>[t,i]).sort())===
                    JSON.stringify(d.cuts.map(c=>[c.hit,c.target]).sort()),'Cuts and HP diverged '+id)
            }else{
                check(d.starts.every(([step,i])=>d.cuts.some(c=>c.hit===step&&c.target===i)),'Thread missed its real victim '+id)
                // Old builds reveal the cut after a 25 ms lead.
                check(d.cuts.every(c=>c.poses.length>1&&c.visible>=c.hit&&c.age>=.025&&c.age<.025+dt+.00001),'Incorrect reveal time '+JSON.stringify(d.cuts))
            }
            check(d.maxStartError<.01&&d.maxEndError<.01,'Misaligned thread '+JSON.stringify(d))
            check(!q.samples&&s.free.every(a=>!a.origin&&!a.follow&&!a.owner&&!a.grip),'Flight or leaked slash '+id)
        }
        if(q.orbit){
            const o=q.orbit
            check(o.near.length>1&&o.far.length>1&&o.maxCentreError<.01&&orbitNodes.size===2,'Missing or misplaced halberd')
            check([...orbitNodes].every(n=>s.free.some(a=>a.node===n&&!a.follow)),'Leaked halberd')
        }
        check(q.bullets===expected&&(q.orbit||q.thread||q.samples>0)&&q.maxTipError<.01&&q.maxFollowError<.01&&forward>.95,JSON.stringify(q))
        if(miss)check(!q.hits&&!q.signals&&!q.hpLoss&&!q.contactStarts&&q.fields===1,JSON.stringify(q))
        else if(hidden)check(q.hpLoss>0&&q.hits===q.signals&&!q.contactStarts,JSON.stringify(q))
        else if(friend)check(q.assists===1&&!q.hits&&!q.signals&&!q.hpLoss&&q.contactStarts===1,JSON.stringify(q))
        else check(q.hits>0&&q.hits===q.signals&&q.hits===q.contactStarts&&q.hpLoss>0,JSON.stringify(q))
        if((id===100191||id===100301)&&!friend)
            check(skill.type===1&&JSON.parse(skill.campType)[0]===1&&q.hits===1&&q.fields===0&&!q.assists,'Expected single-target strike '+id)
        if(style==='beam')check(q.type===11&&q.hits===1&&q.fields===0,'Missing legacy mirror hit')
        else if(!q.swift&&q.type!==4)check(q.impactError<.01,JSON.stringify(q))
        if(style==='bloom')check(q.type===2&&q.fields===1&&q.pulses.length===1&&q.hits===1,'Missing legacy bloom')
        if(q.fields)check(q.fieldError<.01,JSON.stringify(q))
        if(!q.swift)check(q.releasedMaterial,'Missing pooled material '+JSON.stringify(q))
        check(!fx.tide.live.size&&!s.active.length&&!scene.bullets.length&&!scene.hurtRects.length,'Leaking projectile '+id)
        result.push(q);active=null
        if(q.orbit){
            // Exercise the recycled nodes without another gameplay launch.
            const cast=()=>mod('InkTheatre').launchWave(fx,{attacker:actor,bAttr:skill,startPos:actor.node},receiver.node)
            const tick=()=>fx.lateUpdate(1/60)
            cast()
            const pair=s.active.slice(),origin=actor.node.getPosition()
            check(pair.length===2&&pair.every(a=>orbitNodes.has(a.node)&&a.age===0&&a.follow===actor),'Halberd pool reuse')
            check(pair[0].life===pair[1].life&&pair[0].node.width===pair[1].node.width&&
                pair[0].node.height===pair[1].node.height,'Halberd layers lost registration')
            tick()
            const age=pair[0].age,frames=pair.map(a=>a.sprite.spriteFrame)
            fm.pauseGame();tick()
            check(age>0&&pair.every((a,j)=>a.age===age&&a.sprite.spriteFrame===frames[j]),'Paused halberd moved')
            fm.resumeGame();fm.setTimeScale(2)
            actor.node.setPosition(origin.x+15.5,origin.y-9.25)
            tick()
            const movingError=Math.max(...pair.map(a=>error(world(a.node),world(actor.node))))
            q.orbit.maxCentreError=Math.max(q.orbit.maxCentreError,movingError)
            check(movingError<.01&&pair.every(a=>Math.abs(a.age-age*3)<.00001),'Halberd follow / speed')
            actor.node.setPosition(origin)
            player._isForbidEffect=true;tick();cast()
            check(!s.active.length,'Hidden halberd remained active')
            q.orbit.reused=q.orbit.paused=q.orbit.doubleSpeed=q.orbit.moving=q.orbit.disabled=true
        }
        player._isForbidEffect=false
        fm.pauseGame()
    }
    for(const settings of cases)run(...settings)
    return result
}
"""

# This fixture checks line recycling independently of damage. The timed
# launches above validate the engine's actual targeting and hit events.
DRAW_POOL=r"""()=>{
    const s=fx.wake.theatre,scene=fm.pveScene,cast=mod('InkTheatre'),p=mod('PlayerManager')
    const [hero,other]=scene.heros,target=scene.monsters[0],id=+hero.normalSkill
    const point=cc.v2(hero.node.x+92,hero.node.y+35)
    target.node.setPosition(point)
    const log={},check=(ok,k)=>{if(!ok)throw Error('Line lifecycle '+k);log[k]=true}
    const tick=()=>s.tick(fx.node,1/60,true)
    const draw=()=>cast.draw(fx,id,hero,target.node,target)
    const empty=()=>!s.threads&&!s.active.length&&s.free.every(a=>!a.origin&&!a.owner&&!a.follow&&!a.grip)
    fm.resumeGame();fm.setTimeScale(1);fx.lateUpdate(1/60)
    cast.draw(fx,id,hero,null)
    cast.draw(fx,id,hero,hero.node)
    check(empty(),'emptyAim')
    draw();draw()
    check(s.threads===1&&s.active.length===1,'noDuplicate')
    const line=s.active[0],before=hero.node.getPosition()
    hero.node.setPosition(before.x+12,before.y+6)
    target.node.setPosition(point.x-13,point.y+21)
    tick()
    const tail=line.node.convertToWorldSpaceAR(cc.v2(-line.node.width,0))
    check(tail.sub(hero.node.convertToWorldSpaceAR(cc.v2())).mag()<.01&&
        line.node.getPosition().sub(target.node.getPosition()).mag()<.01,'bothMoving')
    const uid=target.uid
    target.uid+='-new';tick();target.uid=uid
    check(empty(),'targetReused')
    cast.draw(fx,id,hero,point)
    check(s.active[0]===line&&!line.follow&&line.age===0,'pointReused')
    const owner=hero.uid
    hero.uid+='-new';tick();hero.uid=owner
    check(empty(),'casterReused')
    hero.node.setPosition(before)
    draw();p._isForbidEffect=true;fx.lateUpdate(1/60);draw()
    check(empty(),'disabled')
    p._isForbidEffect=false;fx.lateUpdate(1/60)
    // Exercise both allocation orders, including all 19 colours. A busy
    // opening must not subtract from the separate budget for contact cuts.
    const fill=()=>{
        for(const a of [hero,other])for(const key of Object.keys(__require('SmithFrames').autoClips))
            cast.draw(fx,+key,a,point)
    }
    fill()
    for(let i=0;i<90;i++)cast.cue(fx,id,'strike',target.node,hero.node,0,0,0,target)
    log.slashes=s.active.filter(a=>a.design.move==='slash').length
    log.lines=s.active.filter(a=>a.design.move==='thread').length
    check(log.lines===32&&log.slashes===46&&s.active.length===78,'separateLimits')
    s.tick(fx.node,1,true)
    check(empty(),'released')
    for(let i=0;i<100;i++)cast.cue(fx,100112,'pulse',point)
    const live=s.active.length
    fill()
    log.peak=s.active.length
    check(live===76&&s.threads===32&&log.peak===108,'dense')
    s.tick(fx.node,1,true)
    check(empty()&&s.free.length===76,'retired')
    draw();fx.flush()
    check(empty()&&!s.free.length,'flush')
    fx.lateUpdate(1/60);draw()
    check(s.threads===1,'reopen')
    fx.close()
    check(empty()&&!s.free.length,'exit')
    return log
}"""

# Exercise the real BulletHcircle and collider list, including two simultaneous
# victims per pulse and three targets which must take no damage.
SWORD_FORMS=r"""speed=>{
    const scene=fm.pveScene,actor=scene.heros.find(h=>+h.pid===10007)
    const s=fx.wake.theatre,collision=cc.director.getCollisionManager()
    const {clips}=__require('SmithFrames'),{pixelFrame}=__require('PixelClips'),{DS}=__require('Global')
    const skill=actor._addition.getSkillData('100072')
    const times=JSON.parse(skill.hurtTime),dt=speed/60
    const check=(b,msg)=>{if(!b)throw Error('100072 '+msg)}
    check(times.length===5&&skill.type===9&&collision.enabled,'unexpected skill')
    const sign=speed===1?1:-1
    const point=(x,y)=>cc.v2(actor.node.x+sign*x,actor.node.y+y)
    const places=[[115,0],[206,82],[100,143],[-125,0],[680,0]]
    let step=0,bullets=0
    const events=[],pulses=[],signals=[],strokes=[],live=new Map()
    const hook=(obj,key,record)=>{
        const f=obj[key]
        obj[key]=function(...args){const v=f.apply(this,args);record(v,...args);return v}
    }
    const units=places.map(([x,y],i)=>{
        scene.createMonster({id:'50003',rate:fm.stageDatas[8].hp_rate,level:fm.stageDatas[8].lv,pathId:'80001'})
        const m=scene.monsters.at(-1)
        m.node.setPosition(point(x,y))
        hook(m.node,'emit',(_,event)=>{if(event==='ink-hit')signals.push([step,i])})
        return m
    })
    hook(scene,'createBullet',(b,d)=>{
        if(+d.id!==100072)return
        bullets++
        hook(b,'bulletEnd',()=>pulses.push(step))
    })
    hook(fx,'hit',(_,id,n)=>{if(+id===100072)events.push([step,units.findIndex(u=>u.node===n)])})
    hook(s,'place',(a,d)=>{
        if(+d.skill!==100072||d.beat!=='sweep')return
        check(a&&d.move==='wave','missing sweep')
        const stroke={step,key:d.key,poses:[]}
        if(clips.sickle2){
            const expected=point((115+Math.hypot(206,82))/2,0)
            stroke.pinError=Math.hypot(a.node.x-expected.x,a.node.y-expected.y)
            check(a.node.scaleX*sign>0&&a.node.scaleY>0&&stroke.pinError<=.71,'mirroring / impact pin '+d.key)
        }
        live.set(a,stroke)
        strokes.push(stroke)
    })
    const hp=()=>units.map(u=>DS(u._realValue.realFight.hp))
    const before=hp()
    fm.resumeGame();fm.setTimeScale(speed)
    mod('PlayerManager')._isForbidNumber=true
    actor.addLaunchStart('100072',point(320,0))
    for(step=1;step<=2/dt;step++){
        scene.advanceUnits(scene.bullets,dt)
        collision.update(dt)
        scene.advanceUnits(scene.launchs,dt)
        scene.advanceUnits(scene.hurtRects,dt)
        fx.lateUpdate(1/60)
        for(const a of s.active){
            if(+a.design.skill!==100072||a.design.beat!=='sweep')continue
            const {key,poses}=live.get(a),c=clips[key],f=a.sprite.spriteFrame
            const i=c.frames.findIndex((_,j)=>pixelFrame(s.tex,key,(j+.5)/c.frames.length)===f)
            check(i>=0&&Math.abs(a.node.width/a.node.height-c.w/c.h)<.001,'wrong frame or scale '+key)
            if(a.node.opacity>0&&f.getRect().width>1&&!poses.includes(i))poses.push(i)
        }
    }
    const hpLoss=hp().map((v,i)=>before[i]-v)
    check(bullets===1&&pulses.length===5&&strokes.length===5,'expected five actual pulses and sweeps')
    const keys=['sickle','sickle2','sickle3','sickle4','sickle5']
    for(const [i,t] of pulses.entries()){
        const stroke=strokes[i],key=clips.sickle2?keys[i]:'sickle'
        check(stroke.step===t&&t>0&&Math.abs((t-1)*dt-times[i])<=dt+.0001,'wrong timing '+i)
        check(stroke.key===key&&stroke.poses.length>1,'wrong pose sequence '+key)
        const victims=events.filter(([k])=>k===t).map(([,j])=>j).sort()
        check(victims.join(',')==='0,1','wrong recipients '+i+' '+JSON.stringify(events))
    }
    check(events.length===10&&JSON.stringify(signals)===JSON.stringify(events),'duplicate or missing hit')
    check(hpLoss.every((v,i)=>i<2?v>0:v===0),'sector damage '+JSON.stringify(hpLoss))
    check(!s.active.length&&!scene.bullets.length&&!scene.launchs.length,'not released')
    return {id:100072,speed,times,bullets,pulses,events,hpLoss,strokes}
}"""

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    page=battle(browser,[])
    result=page.evaluate("""()=>{
        const log={},check=(state,key)=>{if(!state)throw Error(key);log[key]=true}
        const key=mod('PlayerManager'),wake=fx.wake,s=wake.theatre
        const stage=fx.node,cast=mod('InkTheatre'),P={x:-160,y:20},T={x:120,y:20}
        const tick=()=>fx.lateUpdate(1/60)
        // Read post-adaptation rows from Creator, not the unmodified JSON.
        const runtimeSkill=id=>mod('StaticManager').getStaticValue('static_skill',String(id))
        const native=log.nativeArts=runtimeSkill(100191).atk>0
        const radius=id=>JSON.parse(runtimeSkill(id).hurtRect)[0]
        const emit=(id,beat=native&&(id===100182||id===100232)?'field':'release')=>{
            if(beat!=='field')return cast.cue(fx,id,beat,P,T)
            const data=runtimeSkill(id),[w,h]=JSON.parse(data.hurtRect)
            cast.cue(fx,id,beat,P,null,JSON.parse(data.hurtTime)[0]||0,w,h)
        }
        const volley=()=>emit(100022,'field')
        fx.flush();tick()
        volley()
        const local=()=>!stage.getChildByName('SmithBackdrop')&&s.active.every(a=>a.node.width<cc.winSize.width&&a.node.height<cc.winSize.height)
        check(s.active.length===9&&s.active.filter(a=>a.design.key==='windTip').length===8&&
            s.active.some(a=>a.design.key==='dharma')&&local(),'avatarAndVolley')
        emit(100062);for(let i=0;i<3;i++)emit(100062,'field')
        check(s.active.length===10&&local(),'localOverlap')
        const altar=s.active.find(x=>x.design.key==='altar')
        check(altar.node.x===T.x&&altar.node.y===T.y,'oneAimedAltar')
        const {clips:art,registration,apex}=__require('SmithFrames')
        log.anchors=[]
        log.fieldPeaks=[]
        const verifyAnchor=a=>{
            const key=a.design.key,pin=registration?.[key]
            if(!pin||log.anchors.includes(key))return
            if(Math.hypot(a.node.anchorX-pin[0],a.node.anchorY-pin[1])>.0001)
                throw Error('Incorrect registration '+key)
            log.anchors.push(key)
        }
        log.atlases=[fx.tide.tex,fx.tide.extra].map(t=>[t.width,t.height])
        log.fireSize=[altar.node.width,altar.node.height]
        const sameRatio=a=>Math.abs(a.node.width/a.node.height-art[a.design.key].w/art[a.design.key].h)<.0001
        check(sameRatio(altar),'altarRatio')
        const painted=sp=>sp.getMaterial(0)?.effectAsset?.name==='river'
        log.clips=Object.keys(art).length
        log.frames=Object.values(art).reduce((n,c)=>n+c.frames.length,0)
        const pooled=fx.atlas.getSpriteFrames()
        log.pooledFrames=pooled.length
        check(pooled.length>0&&pooled.every(f=>f.getTexture()&&f.getRect().width>1),'strokeAtlas')
        const a=s.active[0],frame=a.sprite.spriteFrame
        for(let i=0;i<5;i++)tick()
        check(a.age===0&&frame===a.sprite.spriteFrame,'paused')
        fm.resumeGame();fm.setTimeScale(1);tick()
        const one=a.age
        fm.setTimeScale(2);tick()
        check(one>0&&Math.abs(a.age-3*one)<.00001,'doubleSpeed')
        fm.pauseGame();const age=a.age;tick()
        check(a.age===age,'pauseAgain')
        const previous=new Set(s.active.map(e=>e.node))
        key._isForbidEffect=true;tick();volley()
        check(!s.active.length&&local(),'disabled')
        key._isForbidEffect=false;tick();volley()
        check(s.active.length===9&&s.active.every(item=>previous.has(item.node)),'reused')
        for(let i=0;i<350;i++)emit(100112,'pulse')
        log.peak=s.active.length
        check(log.peak===76&&new Set(s.active.map(e=>e.node)).size===76,'dense')
        fm.resumeGame();fm.setTimeScale(2)
        for(let i=0;i<150;i++)tick()
        check(!s.active.length&&s.free.length===76&&local(),'expired')
        const brush=new (mod('BrushEffects'))(stage)
        const contacts={cross:'shine',echo:'contact_blue',shatter:'contact_frost'}
        const {pixelFrame}=__require('PixelClips')
        // Confirm the resolved Cocos frame rather than trusting the source
        // atlas dimensions. This includes clips without a direct launch cue.
        const pages=[fx.tide.tex,fx.tide.extra]
        for(const [id,c] of Object.entries(art)){
            for(const [i,[page,x,y,w,h,left,top]] of c.frames.entries()){
                const f=pixelFrame(pages[0],id,(i+.5)/c.frames.length)
                const rect=f.getRect(),origin=f.getOriginalSize(),shift=f.getOffset()
                if(f.getTexture()!==pages[page]||origin.width!==c.w||origin.height!==c.h||
                    rect.x!==x||rect.y!==y||rect.width!==w||rect.height!==h||
                    shift.x!==left+(w-c.w)*.5||shift.y!==(c.h-h)*.5-top)
                    throw Error('Cocos atlas registration '+id+' #'+i)
            }
        }
        log.spriteFrames=true
        for(const [kind,clip] of Object.entries(contacts)){
            brush.cast(kind,P,T,220,.8)
            brush.tick(.05)
            const [line,glint]=brush.pool
            check(brush.next===2&&line.node.height<glint.node.height&&line.node.parent===brush.lower&&
                glint.node.parent===brush.upper&&glint.node.width<line.node.width&&painted(glint)&&painted(line)&&
                glint.spriteFrame===pixelFrame(brush.texture,clip,.05/.15),kind+'Contact')
            brush.tick(.12)
            check(brush.next===1&&!glint.node.active,kind+'Faded')
            brush.tick(1)
        }
        const kinds='wall prison summon river seal echo cross shatter storm wildfire venom chord boss'.split(' ')
        if(registration){
            log.brushAspect=[]
            const tests={wall:'rain',seal:'altar',boss:'altar',storm:'storm',wildfire:'fire',
                prison:'rift',river:'snow',summon:'scroll',venom:'venom',chord:'spin'}
            for(const [kind,clip] of Object.entries(tests)){
                brush.cast(kind,cc.v2(-125,0),cc.v2(120,40),79,.96)
                brush.tick(.18)
                const stamp=brush.pool[brush.next-1],n=stamp.node
                if(!painted(stamp)||Math.abs(n.width/n.height-art[clip].w/art[clip].h)>.0001)
                    throw Error('Wrong brush aspect '+kind)
                const pin=registration[clip==='fire'?'altar':clip]
                if(kind!=='wall'&&pin&&Math.hypot(n.anchorX-pin[0],n.anchorY-pin[1])>.0001)
                    throw Error('Wrong brush registration '+kind)
                log.brushAspect.push(kind)
                brush.tick(1)
            }
        }
        const circle=brush.guide.circle
        let circles=0
        brush.guide.circle=function(...args){circles++;return circle.apply(this,args)}
        for(const k of kinds.slice(0,-1))brush.cast(k,cc.v2(-125,0),cc.v2(120,40),79,.96)
        for(let i=0;i<16;i++)brush.tick(.04)
        log.skillCircles=circles
        check(circles===0&&brush.marks.length===kinds.length-1,'noPostHitRings')
        brush.cast('boss',cc.v2(-125,0),cc.v2(120,40),79,.96)
        brush.tick(.04)
        check(circles===1,'oneBossWarning')
        check(brush.marks.length===kinds.length&&brush.next>=kinds.length,'brushEffects')
        key._isForbidEffect=true;brush.tick(0)
        check(circles===2&&brush.next===0&&brush.marks.some(x=>x.kind==='boss'&&x.priority===3),'warningsOnly')
        key._isForbidEffect=false;brush.tick(1)
        check(brush.marks.length===0,'brushExpired')
        brush.dispose();brush.dispose()
        fm.setTimeScale(1);fm.pauseGame()
        const scene=fm.pveScene,monsters=fm.getMonsters()
        const live=m=>!m.isDead&&m.node.activeInHierarchy
        const spawn=()=>scene.createMonster({id:'50003',rate:fm.stageDatas[8].hp_rate,level:fm.stageDatas[8].lv,pathId:'80001'})
        const original=monsters.length
        for(let i=original;i<90;i++)spawn()
        const targets=monsters.filter(live)
        check(targets.length===90,'realCrowd')
        if(native)targets[0].node.setPosition(P.x+23,P.y)
        const rows=__require('InkRepertoire')
        log.screens=[]
        log.skills=[]
        log.passives=[]
        log.visiblePoses={}
        for(const [skill,graphic] of Object.entries({...rows.majors,...rows.passives})){
            const id=+skill
            fx.flush();tick()
            const row=rows.repertoire.get(id).find(r=>r.key===graphic)
            emit(id,row.beat)
            verifyAnchor(s.active.find(a=>a.design===row))
            const frames=new Set()
            const valid=new Set(art[graphic].frames.map((_,i)=>pixelFrame(s.tex,graphic,(i+.5)/art[graphic].frames.length)))
            for(let i=0;i<=Math.ceil(row.life*60);i++){
                if(!local())log.screens.push(id)
                for(const a of s.active){
                    if(a.design!==row)continue
                    const f=a.sprite.spriteFrame
                    if(!painted(a.sprite)||!valid.has(f)||!sameRatio(a))throw Error('Wrong material, frame or aspect ratio '+graphic)
                    if(a.node.opacity>0&&f.getRect().width>1)frames.add(f)
                }
                s.tick(stage,1/60,true)
            }
            if(frames.size<2)throw Error('Missing animation '+id)
            log.visiblePoses[graphic]=frames.size
            if(row.beat==='passive')log.passives.push(id)
            else log.skills.push(id)
            if(row.beat==='field'&&apex){
                // Feed the skill's actual first hurt delay to the same
                // stage API as HurtRect, then check the pose at that time.
                const data=runtimeSkill(id)
                const delay=JSON.parse(data.hurtTime)[0]
                fx.flush();tick()
                emit(id,row.beat)
                const layer=s.active.find(a=>a.design===row)
                if(row.key==='dharma'){
                    // Its contact pose is gated by the field's actual damage pulse.
                    s.tick(stage,delay,true)
                    check(layer.blows===0 && layer.sprite.spriteFrame===pixelFrame(s.tex,'dharma',11.5/18),'spiritWaits')
                    emit(id,'pulse')
                    check(layer.blows===1 && layer.sprite.spriteFrame===pixelFrame(s.tex,'dharma',12.5/18),'spiritVolleys')
                    fx.flush();tick()
                    cast.cue(fx,id,'field',P,T,0)
                    check(s.active.length===10 && s.active.filter(a=>a.volley&&a.blows===1).length===9 &&
                        s.active.some(a=>a.design.key==='windBreak'),'resolvedVolley')
                    s.tick(stage,1,true)
                    check(!s.active.length,'resolvedVolleyClears')
                    continue
                }
                if(row.move==='cyclone'||row.move==='rift'){
                    // Enemy-bound strokes use their own visual timeline.
                    // Their onset must be on the target in the first tick.
                    check(layer.follow===targets[0]&&layer.age===0&&layer.node.x===targets[0].node.x&&
                        layer.node.y===targets[0].node.y,'fieldStart'+id)
                    continue
                }
                if(delay<=0||delay>=layer.life)throw Error('Delay out of range '+id)
                s.tick(stage,delay,true)
                const t=row.start+(row.end-row.start)*apex[graphic]
                if(layer.sprite.spriteFrame!==pixelFrame(s.tex,graphic,t))throw Error('Missed impact pose '+id)
                log.fieldPeaks.push({id,graphic,delay,frame:Math.floor(t*art[graphic].frames.length)})
            }
        }
        check(log.screens.length===0&&log.skills.length===19&&log.passives.length===4&&!art.ward,'localOnly')
        log.auxiliary=[]
        for(const [id,list] of rows.repertoire){
            if(!rows.majors[id])continue
            for(const row of list){
                if(row===list.find(r=>r.key===rows.majors[id]))continue
                fx.flush();tick()
                if(+id===100072&&row.beat==='sweep')
                    cast.cue(fx,id,'sweep',P,T,0,160,30,undefined,list.indexOf(row))
                else emit(id,row.beat)
                const extra=s.active.find(a=>a.design===row)
                if(!extra||!extra.sprite.spriteFrame||!painted(extra.sprite)||!sameRatio(extra))
                    throw Error('Missing secondary layer '+id+' '+row.key)
                verifyAnchor(extra)
                const life=extra.life
                s.tick(stage,life*.45,true)
                const c=art[row.key]
                const pose=c.frames.findIndex((_,i)=>pixelFrame(s.tex,row.key,(i+.5)/c.frames.length)===extra.sprite.spriteFrame)
                if(pose<0)throw Error('Wrong secondary frame '+row.key)
                log.auxiliary.push({id,beat:row.beat,key:row.key,pose})
                s.tick(stage,life,true)
                if(s.active.includes(extra))throw Error('Leaking secondary layer '+row.key)
            }
        }
        if(registration)check(log.anchors.length===Object.keys(registration).length,'allRegistered')
        fx.flush();tick()
        for(let i=0;i<12;i++)cast.cue(fx,30006,'passive',{x:i*44-200,y:0})
        check(s.active.length===4,'waterCap')
        fx.flush();tick()
        emit(100092);emit(100092,'field')
        for(let i=0;i<90;i++)emit(100092,'strike')
        check(s.active.length===1&&s.active[0].design.key==='taiji','oneSeal')
        fx.flush();tick()
        const barrages=()=>s.active.filter(a=>a.design.key==='barrage')
        if(native){
            log.fieldRadius={}
            for(const id of [100182,100232]){
                const r=radius(id),layers=id===100182?s.cyclones:s.rifts
                targets.forEach((m,i)=>m.node.setPosition(P.x+r+1+i,P.y))
                targets[0].node.setPosition(P.x+8,P.y)
                targets[1].node.setPosition(P.x,P.y-r)
                targets[2].node.setPosition(P.x+r+.25,P.y)
                targets[3].node.setPosition(P.x+.8*r,P.y+.8*r)
                emit(id,'release')
                check(!s.active.length,'noPrematureField'+id)
                emit(id)
                check(layers.size===2&&layers.has(targets[0])&&layers.has(targets[1]),'radialFilter'+id)
                if(id===100232)check(barrages().length===1&&barrages()[0].node.x===P.x&&
                    barrages()[0].node.y===P.y,'barrageAtField')
                log.fieldRadius[id]=r
                fx.flush();tick()
            }
        }
        targets.forEach((m,i)=>m.node.setPosition(P.x+99-i,P.y))
        emit(100182)
        check(s.cyclones.size===3&&targets.slice(-3).every(e=>s.cyclones.has(e)),'threeClosest')
        emit(100182)
        check(s.active.length===3,'noDuplicateCyclone')
        s.tick(stage,s.active[0].life-1/60,true)
        check(s.cyclones.size===3&&s.active.length===3,'earlyCycloneExpiry')
        s.tick(stage,2/60,true)
        check(!s.active.length&&!s.cyclones.size,'cyclonesExpired')
        emit(100232)
        const covered=()=>targets.every(e=>s.rifts.has(e)&&s.rifts.get(e).follow===e)
        check(covered()&&s.rifts.size===90&&s.active.length===90+Number(native),'allRifts')
        emit(100232)
        check(covered()&&s.active.length===90+2*Number(native)&&barrages().length===2*Number(native),'noStack')
        const m=targets[0],r=s.rifts.get(m)
        tick();check(r.age===0,'riftPause')
        m.node.x+=12;m.node.y-=34
        s.tick(stage,1/60,true)
        check(r.node.x===m.node.x&&r.node.y===m.node.y,'moving')
        spawn()
        check(!s.rifts.has(monsters[monsters.length-1]),'noLateSpawn')
        targets[1].isDead=true
        targets[2].node.active=false
        targets[3].uid+='-recycled'
        s.tick(stage,1/60,true)
        check(s.rifts.size===87&&targets.slice(1,4).every(x=>!s.rifts.has(x)),'retired')
        key._isForbidEffect=true;tick();emit(100232);emit(100182)
        check(!s.rifts.size&&!s.active.length&&s.free.length<=76,'riftOff')
        key._isForbidEffect=false;tick()
        for(const e of monsters)e.isDead=true
        emit(100232);emit(100182)
        check(!s.rifts.size&&s.active.length===Number(native)&&barrages().length===Number(native),'empty')
        fx.flush();tick()
        m.isDead=false
        m.node.setPosition(P.x+60,P.y)
        emit(100232)
        check(s.rifts.size===1,'single')
        emit(100182)
        check(s.cyclones.size===1&&s.cyclones.has(m),'singleCyclone')
        targets[4].isDead=false
        emit(100182)
        check(s.cyclones.size===2&&s.active.length===3+Number(native),'twoCyclones')
        fx.flush()
        check(!wake.pending&&!s.active.length&&!s.free.length&&!fx.tide.live.size&&!s.rifts.size&&!s.cyclones.size,'flush')
        tick();volley()
        check(s.active.length===9&&local(),'reopen')
        fx.close();fx.close()
        check(!wake.pending&&!fx.fm&&!fx.tide.ready,'exit')
        return log
    }""")
    result['frameTableHash']=hashlib.sha256(page.evaluate("JSON.stringify(__require('SmithFrames').clips)").encode()).hexdigest()
    result['drawOnPose']=page.evaluate("typeof mod('InkTheatre').draw==='function'")
    if os.getenv('INK_REQUIRE_DRAW')=='1':
        assert result['drawOnPose'],'Expected the launch-time line implementation'
    page.close()
    print('Lifecycle checked',len(result['skills']),'main skills',flush=True)
    result['launches']=[]
    fixtures=[
        [[10001,84,-20,1],[10001,-160,105,2],[10011,164,95,2],[10023,168,-96,1],[10006,-136,80,1],
         [10023,245,110,2,'miss'],[10011,126,50,1,'hidden']],
        [[10003,143,-32,2],[10004,-180,75,1],[10009,161,47,2],[10018,-124,-78,1]],
        [[10002,-149,-40,2],[10007,200,-123,1],[10017,212,129,2],[10029,90,56,1]],
        [[10010,122,44,2],[10024,-141,22,1],[10027,103,-34,1]],
        [[10019,44,17,1],[10030,-117,22,2]],
    ]
    # Keep the 20 historical rows, tower positions and seeded rolls identical.
    # These two heroes had no normal attack before the native skill overhaul.
    if result['nativeArts']:
        fixtures.append([[10021,143,-48,1],[10025,-134,53,2]])
    for cases in fixtures:
        ids=list(dict.fromkeys(r[0] for r in cases))
        if 10019 in ids:
            ids.append(10025)
        page=battle(browser,ids)
        rows=page.evaluate(PROBE,cases)
        print('Verified shots',[(q['id'],q['hits'],q['assists']) for q in rows],flush=True)
        result['launches']+=rows
        page.close()
    # Exercise both families against real colliders without changing the
    # original single-victim trajectory and timing fixtures.
    page=battle(browser,[10002,10023])
    result['multiTarget']=page.evaluate(PROBE,[[10002,158,-38,1,'crowd'],[10023,-133,64,2,'crowd']])
    page.close()
    if result['drawOnPose']:
        page=battle(browser,[10001,10023])
        result['zeroAim']=page.evaluate(PROBE,[[10001,0,0,1,'zero'],[10023,0,0,2,'zero']])
        for row in result['zeroAim']:
            assert row['hits']==len(row['thread']['cuts'])==1 and not row['thread']['starts']
        result['drawPool']=page.evaluate(DRAW_POOL)
        page.close()
    if result['nativeArts']:
        result['swordForms']=[]
        for speed in (1,2):
            page=battle(browser,[10007])
            result['swordForms'].append(page.evaluate(SWORD_FORMS,speed))
            page.close()
    browser.close()
    assert not errors,errors
    rows=result['launches']
    expectedIds=set(slashStyles) if result['nativeArts'] else set(slashStyles)-{100212,100253}
    assert {r['id'] for r in rows if r['contactStarts']}==expectedIds
    threads=[r for r in rows if r.get('thread')]
    allSlashes=any(r['id'] in oldStyles and r.get('thread') for r in rows)
    if threads:
        assert {r['id'] for r in threads}==(expectedIds if allSlashes else set(slashStyles)-set(oldStyles))
        assert all(r['swift'] and r.get('thread') for r in rows+result['multiTarget'] if r['style'] in ('brush','voidCut'))
        assert all(len(r['thread']['starts'])==1 for r in result['multiTarget'])
    if allSlashes:
        colours=json.loads(Path(__file__).with_name('colours.json').read_text())
        assert result['nativeArts'] and len(threads)==len(rows)
        assert all(r['style']==slashStyles[r['id']] and r['tone']==colours['tones'][r['contact']] and
                   r['palette']==colours['palettes'][r['tone']] for r in rows+result['multiTarget'])
        assert len({r['tone'] for r in rows})==len({tuple(r['palette']) for r in rows})==19
        assert all(r['pausedVisibility'] for r in rows if r['id']==100011)
        assert any(r['thread'].get('reused') and r['hits'] for r in rows)
        assert all(r['hits']==len(r['damageSteps']) for r in rows+result['multiTarget'])
        result['slashStyles']={r['id']:[r['style'],r['tone']] for r in rows}
    expectedStyles=set() if allSlashes else {'moon','arc'} if threads else {'moon','voidCut','arc','brush'}
    if result['nativeArts'] and not allSlashes:
        expectedStyles.update(['beam','bloom'])
    assert {r['style'] for r in rows if not r['swift'] and r['hits']}==expectedStyles
    direct=all(r.get('direct') for r in rows)
    if direct:
        assert all(r['hits']==r['signals']==1 and not r['bullets'] and not r['fields'] for r in rows)
    else:
        assert any(r.get('reused') and r['hits'] for r in rows)
    result['mode']='Creator Web Mobile, controlled queue stepping, real hero launches and Cocos collisions'
    result['browserErrors']=errors
    result['summary']={k:sum(r[k] for r in rows) for k in ('bullets','hits','signals','assists','contactStarts','contactSamples','samples')}
    result['summary']['heroes']=len(expectedIds)
    result['summary'].update({k:max(r.get(k,0) for r in rows) for k in ('maxTipError','maxFollowError','impactError','fieldError')})
    if threads:
        result['summary'].update(threadSamples=sum(r['thread']['samples'] for r in threads),
                                 threadStarts=sum(len(r['thread']['starts']) for r in threads),
                                 maxThreadError=max(max(r['thread']['maxStartError'],r['thread']['maxEndError']) for r in threads))
    if result['drawOnPose']:
        assert allSlashes and all(r['thread']['onPose'] for r in threads)
        assert {r['thread']['target'] for r in threads if r['thread'].get('aimSeparated') and not r['miss']}==({'actor'} if direct else {'point','actor'})
        assert {r['id'] for r in threads if r['thread']['starts'] and r['hits']}==expectedIds
        leads=[k for r in threads for k in r['thread']['leadSteps']]
        first=[r['thread']['leadSteps'][0] for r in threads if r['thread']['leadSteps']]
        shown=[r for r in threads if not r['hidden']]
        if direct:
            assert all(r['thread']['fromGrip'] for r in shown)
            result['summary']['fromGrip']=len(shown)
        assert all(r['thread']['starts']==[[0,0 if r['thread']['target']=='actor' else -1]] for r in shown)
        result['summary'].update(leadStepRange=[min(leads),max(leads)],firstHitStepRange=[min(first),max(first)],
                                 visibleOnPose=len(shown))
    for row in rows:
        if row.get('orbit'):
            result['summary'].update(orbitSamples=row['orbit']['samples'],maxCentreError=row['orbit']['maxCentreError'])
    for row in rows+result['multiTarget']+result.get('zeroAim',[]):
        data=row.pop('trajectory')
        row['routeSamples']=len(data)
        row['routeHash']=hashlib.sha256(json.dumps(data,separators=(',',':')).encode()).hexdigest()
    if os.getenv('INK_CHECK_RECORD'):
        atlas=json.loads(Path(os.environ['INK_CHECK_RECORD']).read_text())
        assert result['frameTableHash']==atlas['frameTableHash'],'Browser clip metadata differs from checked build'
        assert result['atlases']==[[a['width'],a['height']] for a in atlas['textures']]
        if atlas.get('paint'):
            assert result['pooledFrames']==atlas['paint']['pooledFrames']
        result['matchedAtlas']=True
    if os.getenv('INK_BASELINE'):
        baseline=json.loads(Path(os.environ['INK_BASELINE']).read_text())
        previous=baseline['launches']
        assert len(rows)==len(previous) or (len(rows)==22 and len(previous)==20 and
            [r['id'] for r in rows[20:]]==[100212,100253])
        fields='id style type speed miss hidden beat bullets fields hits signals assists contactStarts events hpLoss routeSamples routeHash'.split()
        if all('damageSteps' in r for r in previous):fields.append('damageSteps')
        styleChanges=[]
        for new,old in zip(rows,previous):
            for field in fields:
                if field=='style' and allSlashes and old[field]!=new[field]:
                    valid={oldStyles.get(new['id'])}
                    if new['id']==100191:valid.add('arc')
                    assert old[field] in valid and new[field]==slashStyles[new['id']],(new['id'],old[field],new[field])
                    styleChanges.append({'id':new['id'],'before':old[field],'after':new[field]})
                    continue
                if field=='style' and new['id']==100191 and new.get('orbit') and old[field]=='arc':
                    assert new[field]=='orbit'
                    styleChanges.append({'id':new['id'],'before':old[field],'after':new[field]})
                    continue
                assert new[field]==old[field],(new['id'],field,new[field],old[field])
        result['comparison']={'matched':len(previous),'fields':fields,'baselineFrameTable':baseline['frameTableHash'],
                              'trajectorySamples':sum(r['routeSamples'] for r in rows[:len(previous)])}
        if all('windup' in r.get('thread',{}) for r in previous):
            timing=['windup','pose','target','hitSteps']
            for new,old in zip(rows+result['multiTarget'],previous+baseline.get('multiTarget',[])):
                for key in timing:
                    assert new['thread'][key]==old['thread'][key],(new['id'],key)
            result['comparison']['attackTiming']=timing
        if len(previous)<len(rows):result['comparison']['additional']=[r['id'] for r in rows[len(previous):]]
        if 'multiTarget' in baseline:
            assert len(result['multiTarget'])==len(baseline['multiTarget'])==2
            for new,old in zip(result['multiTarget'],baseline['multiTarget']):
                for field in fields+['multi']:
                    assert new[field]==old[field],(new['id'],field,new[field],old[field])
            result['comparison']['multiTarget']=len(result['multiTarget'])
        if 'swordForms' in baseline:
            assert len(result['swordForms'])==len(baseline['swordForms'])==2
            for new,old in zip(result['swordForms'],baseline['swordForms']):
                for field in ['id','speed','times','bullets','pulses','events','hpLoss']:
                    assert new[field]==old[field],(new['id'],field,new[field],old[field])
            result['comparison']['swordForms']=len(result['swordForms'])
        if styleChanges:result['comparison']['appearanceChanges']=styleChanges
    print(result['summary'],flush=True)
    report.write_text(json.dumps(result,indent=2)+'\n')
