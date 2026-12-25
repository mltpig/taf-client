"""Exercise the live Cocos stage, including its pause, pool and scene exit paths."""
import json, os
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(__file__).resolve().parents[1]
errors=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1200,'height':750})
    page.on('pageerror',lambda e:errors.append(e.stack[:540]))
    page.route('**/api/**',lambda r:r.abort())
    page.goto(os.environ['INK_URL'])
    page.wait_for_function("window.__require && __require('HeroManager').default.heroData.length>0")
    page.evaluate("""()=>{
        window.mod=name=>__require(name).default
        mod('PlayerManager').initOutLine()
        mod('GameUtils').loadScene({name:'pve',type:1,mapId:100001,waveId:60101})
    }""")
    page.wait_for_function("mod('GameManager').getFM()?.pveScene?.towers?.length>0")
    page.evaluate("""()=>{
        window.fm=mod('GameManager').getFM()
        window.fx=fm.ink
        fm.pveScene.startFight()
        fm.pauseGame()
    }""")
    page.wait_for_function("fx.tide.flowing")
    result=page.evaluate("""()=>{
        const log={},check=(state,key)=>{if(!state)throw Error(key);log[key]=true}
        const key=mod('PlayerManager'),wake=fx.wake,s=wake.theatre
        const stage=fx.node,cast=mod('InkTheatre'),P={x:-160,y:20},T={x:120,y:20}
        const tick=()=>fx.lateUpdate(1/60)
        const emit=(id,beat='release')=>cast.cue(fx,id,beat,P,T)
        fx.flush();tick()
        emit(100022)
        const local=()=>!stage.getChildByName('SmithBackdrop')&&s.active.every(a=>a.node.width<cc.winSize.width&&a.node.height<cc.winSize.height)
        check(s.active.length===2&&s.active.some(a=>a.design.key==='cut')&&local(),'dashAndIai')
        emit(100062);for(let i=0;i<3;i++)emit(100062,'field')
        check(s.active.length===3&&local(),'localOverlap')
        const altar=s.active.find(x=>x.design.key==='altar')
        check(altar.node.x===T.x&&altar.node.y===T.y,'oneAimedAltar')
        const art=__require('SmithFrames').clips
        log.atlases=[fx.tide.tex,fx.tide.extra].map(t=>[t.width,t.height])
        log.fireSize=[altar.node.width,altar.node.height]
        check(altar.node.width===art.altar.w&&altar.node.height===art.altar.h,'nativeAltar')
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
        key._isForbidEffect=true;tick();emit(100022)
        check(!s.active.length&&local(),'disabled')
        key._isForbidEffect=false;tick();emit(100022)
        check(s.active.length===2&&s.active.every(item=>previous.has(item.node)),'reused')
        for(let i=0;i<350;i++)emit(100112,'pulse')
        log.peak=s.active.length
        check(log.peak===76&&new Set(s.active.map(e=>e.node)).size===76,'dense')
        fm.resumeGame();fm.setTimeScale(2)
        for(let i=0;i<150;i++)tick()
        check(!s.active.length&&s.free.length===76&&local(),'expired')
        const brush=new (mod('BrushEffects'))(stage)
        const contacts={cross:'shine',echo:'contact_blue',shatter:'contact_frost'}
        const {pixelFrame}=__require('PixelClips')
        for(const [kind,clip] of Object.entries(contacts)){
            brush.cast(kind,P,T,220,.8)
            brush.tick(.05)
            const [line,glint]=brush.pool
            check(brush.next===2&&line.node.height<=6&&line.node.parent===brush.lower&&
                glint.node.parent===brush.upper&&glint.node.width<=32&&glint.node.height<=32&&
                glint.spriteFrame===pixelFrame(brush.texture,clip,.05/.15),kind+'Contact')
            brush.tick(.12)
            check(brush.next===1&&!glint.node.active,kind+'Faded')
            brush.tick(1)
        }
        const kinds='wall prison summon river seal echo cross shatter storm wildfire venom chord boss'.split(' ')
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
        const rows=__require('InkRepertoire')
        log.screens=[]
        log.skills=[]
        for(const id of Object.keys(rows.majors).map(Number)){
            fx.flush();tick()
            emit(id)
            const row=rows.repertoire.get(id).find(r=>r.key===rows.majors[id])
            if(row.beat!=='release')emit(id,row.beat)
            const frames=new Set()
            for(let i=0;i<60;i++){
                if(!local())log.screens.push(id)
                for(const a of s.active)if(a.design===row&&a.sprite.spriteFrame?.getRect().width>1)frames.add(a.sprite.spriteFrame)
                s.tick(stage,1/60,true)
            }
            if(!frames.size)throw Error('Missing main art '+id)
            log.skills.push(id)
        }
        check(log.screens.length===0&&log.skills.length===19,'localOnly')
        emit(100092);emit(100092,'field')
        for(let i=0;i<90;i++)emit(100092,'strike')
        check(s.active.length===1&&s.active[0].design.key==='taiji','oneSeal')
        fx.flush();tick()
        targets.forEach((m,i)=>m.node.setPosition(P.x+99-i,P.y))
        emit(100182)
        check(s.cyclones.size===3&&targets.slice(-3).every(e=>s.cyclones.has(e)),'threeClosest')
        emit(100182)
        check(s.active.length===3,'noDuplicateCyclone')
        s.tick(stage,.72,true)
        check(!s.active.length&&!s.cyclones.size,'cyclonesExpired')
        emit(100232)
        const covered=()=>targets.every(e=>s.rifts.has(e)&&s.rifts.get(e).follow===e)
        check(covered()&&s.rifts.size===90&&s.active.length===90,'allRifts')
        emit(100232)
        check(covered()&&s.active.length===90,'noStack')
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
        check(!s.rifts.size&&!s.active.length,'empty')
        m.isDead=false
        emit(100232)
        check(s.rifts.size===1,'single')
        emit(100182)
        check(s.cyclones.size===1&&s.cyclones.has(m),'singleCyclone')
        targets[4].isDead=false
        emit(100182)
        check(s.cyclones.size===2&&s.active.length===3,'twoCyclones')
        fx.flush()
        check(!wake.pending&&!s.active.length&&!s.free.length&&!fx.tide.live.size&&!s.rifts.size&&!s.cyclones.size,'flush')
        tick();emit(100022)
        check(s.active.length===2&&local(),'reopen')
        fx.close();fx.close()
        check(!wake.pending&&!fx.fm&&!fx.tide.ready,'exit')
        return log
    }""")
    browser.close()
    assert not errors,errors
    print(result)
    (out/'lifecycle.json').write_text(json.dumps(result,indent=2))
