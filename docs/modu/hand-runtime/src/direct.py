"""19 位侠客单体普攻回归。运行前指定 INK_URL，可用 INK_DIRECT_OUTPUT 保存报告。

使用真实普攻状态、前摇、PVE 调度、发射和扣血逻辑。手动单步推进指定侠客的
ActorBase 与战场队列，隔离自动重施、刷怪和寻路。帧号从本次 doskill 开始
计算，起手帧以实际 addAtkAct 为准。无需旧弹道报告。
"""
import json
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

from rain import battle


NORMALS = (100011, 100021, 100031, 100041, 100061, 100071, 100091, 100101,
           100111, 100171, 100181, 100191, 100212, 100231, 100241, 100253,
           100271, 100291, 100301)


SETUP = """ids => {
    const scene=fm.pveScene, player=mod('PlayerManager')
    for (const id of ids) {
        if (id===10001) continue
        if (!player.getHeroData(id)) player._heroData.push({...player._heroData[0],id:String(id)})
        const tower=scene.towers[scene.heros.length]
        scene.createHero(mod('HeroManager').getHeroDataById(id),tower.pos,tower.index)
    }
    if (!ids.every(id=>scene.heros.some(h=>+h.pid===id))) throw Error('lineup '+ids)
}"""


PROBE = r"""ids => {
    const rng=__require('Global'), {DS}=rng
    const {SKILLTYPE,STATETYPE}=__require('FightEnum')
    const {autoClips,clips,clipColors}=__require('SmithFrames')
    const {pixelFrame}=__require('PixelClips')
    const actorTick=mod('ActorBase').prototype.update2
    const scene=fm.pveScene, theatre=fx.wake.theatre, player=mod('PlayerManager')
    const collision=cc.director.getCollisionManager()
    const stage=fm.stageDatas[8], results=[], nodes=new Set()
    player._isForbidNumber=false
    let q, hero, frame, receiver, seed
    // Compare identical combat rolls. Cocos node IDs and paint particles use
    // their own Math.random calls and must not shift the critical-hit roll.
    for (const key of ['random1','random2']) {
        const original=rng[key]
        rng[key]=function(...args){
            if (!q) return original.apply(this,args)
            const save=Math.random
            Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
            try {return original.apply(this,args)} finally {Math.random=save}
        }
    }
    const check=(ok,msg,actual)=>{
        if (!ok) throw Error([q?.id,q?.mode,q?.speed,frame,msg,JSON.stringify(actual)].join(' '))
    }
    const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
    const watch=(o,key,after)=>{
        const original=o[key]
        o[key]=function(...args){
            const result=original.apply(this,args)
            after(result,...args)
            return result
        }
    }
    const mark=(key,m)=>{
        check(!(key in q.events),'duplicate '+key,q.events)
        q.events[key]=frame
        if (m) {
            if (!receiver) receiver=m
            check(m===receiver && units.includes(m) && !m.isDead,'wrong recipient '+key)
        }
    }
    const units=Array.from({length:3},()=>{
        scene.createMonster({id:'50003',rate:stage.hp_rate,level:stage.lv,pathId:'80001'})
        const m=scene.monsters.at(-1)
        watch(m._hurtDeal,'addHurt',(_,def,fight)=>{
            check(+def.id===q.id && fight.uid===hero.uid,'incorrect attribution')
            mark('hurt',m)
        })
        watch(m._realValue,'changeHp',()=>{if(q)mark('hp',m)})
        watch(m.node,'emit',(_,name,...args)=>{
            if (name!=='ink-hit') return
            check(!args.length,'ink-hit payload')
            mark('signal',m)
        })
        return m
    })
    const hp=()=>units.map(m=>DS(m._realValue.realFight.hp))
    for (const h of scene.heros) {
        watch(h,'addAtkAct',()=>{
            check(h===hero,'wrong caster')
            mark('pose')
            // A simultaneous volley must not hold the basic damage number
            // behind a previous hit on the same actor.
            if (q.mode==='visible' && q.speed===2) {
                const target=units[q.queuedTarget]
                fm.flyNum('17',__require('FightEnum').FLYTYPE.hurt,target.node,target)
                q.burst=true
            }
        })
        watch(h._work,'add',(_,id,target)=>{
            check(h===hero && +id===q.id && units.includes(target),'wrong queue')
            mark('queued')
            q.queuedTarget=units.indexOf(target)
            if (q.mode==='retired') {
                target.isDead=true
                target._realValue.forceDead()
            }
        })
    }
    watch(fx,'hit',(_,id,node)=>{
        const m=units.find(m=>m.node===node)
        check(+id===q.id && m,'unexpected hit',id)
        mark('hit',m)
    })
    watch(fm,'addRecord',(_,uid,hurt)=>{
        check(uid===hero.uid && hurt>0,'damage credit')
        mark('record')
        q.damage=hurt
    })
    for (const [obj,key] of [[scene,'createBullet'],[scene,'createHurtRects'],[fx,'beam']])
        watch(obj,key,()=>check(false,'unexpected '+key))
    const world=n=>n.convertToWorldSpaceAR(cc.v2())
    const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
    function grip(){
        const g=hero.cast.gesture, arm=g.armature
        const hand=arm.getSlot('turnHand'),upper=arm.getSlot('turnArm')
        check(hand.displayIndex>=0 && upper.displayIndex===hand.displayIndex &&
            hand.display && upper.display,'hand not yet raised',g.mode)
        const pin=arm.getBone('v'+hand.displayIndex+'_Prop').globalTransformMatrix
        return g.display.node.convertToWorldSpaceAR(cc.v2(pin.tx,pin.ty))
    }
    function inspect(a) {
        const {move,key,skill}=a.design, n=a.node, line=move==='thread'
        const art=clips[key], sp=a.sprite, f=sp.spriteFrame
        check(+skill===q.id && a.follow===receiver && receiver.uid===a.uid,'stale layer',key)
        check(n.activeInHierarchy && n.opacity>0 && f?.getRect().width>1 && !sp.trim,
            'invisible frame',key)
        check(art.frames.some((_,j)=>pixelFrame(theatre.tex,key,(j+.5)/art.frames.length)===f),
            'incorrect atlas frame',key)
        const end=gap(world(n),world(receiver.node))
        q.error=Math.max(q.error,end)
        if (line) {
            check(n.anchorX===1 && n.anchorY===.5 && a.origin===hero.node &&
                a.owner===hero && a.ownerUid===hero.uid,'thread ownership')
            const tail=n.convertToWorldSpaceAR(cc.v2(-n.width,0))
            check(a.grip===hero.cast.gesture.display,'missing held-prop origin')
            q.error=Math.max(q.error,gap(tail,grip()))
        } else check(Math.abs(n.width/n.height-art.w/art.h)<.001,'slash aspect')
        check(q.error<.01,'alignment error',q.error)
    }
    watch(theatre,'place',(a,d)=>{
        if (!a || +d.skill!==q.id) return
        const line=d.move==='thread'
        check(a.age===0 && a.follow && (line ? d.beat==='swift' && d.key===q.jet :
            d.move==='slash' && d.beat==='strike' && d.key===q.cut),'unexpected layer',d)
        mark(d.move,a.follow)
        if (nodes.has(a.node)) q.reused++
        nodes.add(a.node)
    })
    const tick=()=>fx.lateUpdate(1/60)
    const snapshot=()=>JSON.stringify([hero.asynData?.timer,hero._work.works.length,hp(),q.events,
        fx.clock,theatre.active.map(a=>[a.age,a.node.x,a.node.y,a.node.opacity]),
        fx.numbers.map(n=>[n.age,n.node.x,n.node.y,n.node.opacity])])
    const pause=()=>{
        fm.pauseGame()
        const held=snapshot()
        for (let i=0;i<9;i++) {scene.update(1/60);tick()}
        check(snapshot()===held,'advanced in pause')
        fm.resumeGame()
        q.pauses++
    }
    function run(id,mode,speed) {
        const hidden=mode==='off', dead=mode==='dead', missing=mode==='empty'
        const retired=mode==='retired', redirect=mode==='redirect'
        const cancelled=dead || missing || retired
        const victim=redirect?1:0
        hero=scene.heros.find(h=>+h.pid===Math.floor(id/10))
        const state=hero.states.find(s=>s.pid===STATETYPE.skill && s.pos===SKILLTYPE.normal)
        const def=hero._addition.getSkillData(String(id)), {jet,hit:cut}=autoClips[id]
        frame=0
        receiver=null
        seed=id
        units.forEach((m,i)=>{
            m.isDead=false
            m._realValue.changeHp(DS(m._realValue.realFight.maxHp))
            const sign=hero.node.x<0?1:-1
            const distance=missing ? def.range+500 : Math.min(132,def.range*.68)
            m.node.setPosition(hero.node.x+sign*(distance+i*8),hero.node.y+(speed===1?31:-31)+i*4)
        })
        q={id,hero:+hero.pid,name:hero.data.name,mode,speed,jet,cut,tone:clipColors[cut],
           events:{},error:0,pauses:0,reused:0,damage:0}
        check(+hero.normalSkill===id && +state?.skillId===id && q.tone===clipColors[jet],
            'wrong normal')
        for (const d of [def,mod('StaticManager').getStaticValue('static_skill',String(id))]) {
            check(+d.id===id && d.skillType===SKILLTYPE.normal && d.type===1 && d.search===0 &&
                d.atk>0 && same(JSON.parse(d.launch),[1]) && same(JSON.parse(d.campType),[1]) &&
                !JSON.parse(d.hurtRect).length && !JSON.parse(d.hurtTime).length,'skill contract',d)
        }
        fm.resumeGame()
        fm.setTimeScale(speed)
        player._isForbidEffect=hidden
        tick()
        check(fx.visible===!hidden && !theatre.active.length && !hero.asynData &&
            !hero._work.works.length && collision.enabled,'unclean start')
        const target=hero.checkTarget(def)
        check(missing ? !target : target===units[0] && units.every(m=>hero.inRange(m,def.range)),
            'target acquisition')
        // doskill normally begins at the end of a game logic tick.
        if (!fm.checkFrame()) fm.nextFrame()
        check(fm.checkFrame(),'logic phase')
        hero.doskill(state)
        if (!missing) {
            check(hero.asynData && hero.asynData.act===def.actTime/1000,'no wind-up')
            pause()
            // The actor is still allocated when a concurrent attack kills it.
            // Simulate this interval before MonsterActor leaves the scene.
            if (dead || redirect) {
                for (const m of dead?units:[target]) {m._realValue.forceDead();m.isDead=true}
            }
            else target.node.y+=9
        }
        const before=hp()
        let logic=0
        for (frame=1;frame<=120/speed;frame++) {
            fm.nextFrame()
            scene.advanceUnits(scene.bullets,DS(fm.gameSpeed)/60)
            collision.update(1/60)
            if (fm.checkFrame()) {
                const step=fm.getFrame()
                logic+=step
                actorTick.call(hero,step)
                scene.advanceUnits(scene.launchs,step)
                scene.advanceUnits(scene.hurtRects,step)
                if (q.events.pose===frame && !cancelled) {
                    q.logicTime=Number(logic.toFixed(6))
                    const e=q.events
                    check(Math.abs(logic-def.actTime/1000)<step+1e-6,'wind-up duration',logic)
                    check(['queued','hp','signal','hit','hurt','record'].every(k=>e[k]===frame) &&
                        q.queuedTarget===victim && receiver===units[victim] && q.damage>0,
                        'delayed or wrong hit',e)
                    check(hidden ? !theatre.active.length : e.thread===frame && e.slash===frame &&
                        theatre.active.length===2,'missing same-frame strokes',e)
                    grip()
                    mark('raised')
                    const tag=fx.numbers[fx.numbers.length-1]
                    check(tag && tag.owner===receiver.uid && tag.label.string===String(q.damage) &&
                        tag.age===0 && tag.node.opacity>0 && tag.node.activeInHierarchy,'missing same-frame number',tag?.age)
                    if (q.burst) check(fx.numbers.length===2 && gap(fx.numbers[0].node,tag.node)>=22,
                        'overlapping immediate numbers',q.id)
                    mark('number',receiver)
                    theatre.active.forEach(inspect)
                    pause()
                }
            }
            const landed=q.events.pose && !cancelled
            // Retiring after queue insertion is an external death. No HP write
            // from HurtDeal is allowed for this case or the surviving neighbours.
            if (retired && q.events.queued===frame) before[0]=0
            check(hp().every((v,i)=>Math.abs(before[i]-v-(landed && i===victim?q.damage:0))<.001),
                'early, repeated or splash damage',{before,now:hp(),events:q.events})
            if (landed && !hidden && frame===q.events.pose+1) {
                receiver.node.x+=4
                receiver.node.y-=3
            }
            tick()
            if (landed && !hidden && frame<=q.events.pose+1) {
                check(theatre.active.length===2,'lost stroke or moving target')
                theatre.active.forEach(inspect)
            }
        }
        q.loss=hp().map((v,i)=>Math.round(before[i]-v))
        if (cancelled) {
            check(!q.damage && !receiver && same(Object.keys(q.events),retired?['queued']:[]),
                'attack on unavailable target',q)
        } else {
            check(q.pauses===2 && q.events.pose>0 && q.damage && (hidden ?
                !('thread' in q.events || 'slash' in q.events) : !!q.events.slash),
                'incomplete attack',q)
        }
        check(!theatre.active.length && !theatre.threads && !scene.launchs.length &&
            !scene.bullets.length && !scene.hurtRects.length && !hero._work.works.length &&
            !hero.asynData && !fx.contacts.size && !fx.numbers.length && !fm.flyNumber,'pending work')
        results.push(q)
        q=null
    }
    for (const id of ids) {
        for (const speed of [1,2]) {
            run(id,'visible',speed)
            run(id,'off',speed)
        }
        run(id,'empty',1)
        run(id,'dead',2)
        run(id,'redirect',1)
        run(id,'retired',2)
    }
    check(theatre.free.length>=2 && results.some(r=>r.reused===2),'pool not reused')
    fx.flush()
    check(!fx.wake.pending && !theatre.free.length && !fx.tide.live.size && !fx.pool.size(),'flush')
    fx.close()
    fx.close()
    check(!fx.fm && !fx.tide.ready,'exit')
    return results
}"""


def run(url):
    errors, rows = [], []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', args=['--enable-unsafe-swiftshader'])
        # rain.battle brings Shen and starts a paused, offline stage. Add up to
        # three allies at a time, respecting the stage's deployed hero limit.
        for first in range(1, len(NORMALS), 3):
            ids = NORMALS[0 if first == 1 else first:first+3]
            page = battle(browser, url, errors)
            page.evaluate(SETUP, [skill // 10 for skill in ids])
            rows.extend(page.evaluate(PROBE, ids))
            page.close()
        browser.close()
    if errors:
        raise RuntimeError(errors)
    if len(rows) != len(NORMALS)*8 or len({q['tone'] for q in rows}) != len(NORMALS):
        raise ValueError('Incomplete hero or colour coverage')
    for skill in NORMALS:
        shots = [q for q in rows if q['id'] == skill and q['mode'] in ('visible','off')]
        if len(shots) != 4 or len({(q['logicTime'],q['damage']) for q in shots}) != 1:
            raise ValueError(f'{skill} inconsistent launch times or damage')
        one, two = (next(q['events']['pose'] for q in shots if q['speed']==s) for s in (1, 2))
        if abs(one-2*two)>2:
            raise ValueError(f'{skill} speed scaling {one} / {two}')
    counts = {key: sum(key in q['events'] for q in rows)
              for key in ('pose','raised','thread','slash','hp','signal','hit','hurt','record','number')}
    return dict(heroes=len(NORMALS), targets=3, cases=len(rows), counts=counts,
                pauses=sum(q['pauses'] for q in rows), maxError=max(q['error'] for q in rows),
                cleared=True, errors=errors, runs=rows)


if __name__ == '__main__':
    output = json.dumps(run(os.environ['INK_URL']), ensure_ascii=False, indent=2)
    if os.getenv('INK_DIRECT_OUTPUT'):
        Path(os.environ['INK_DIRECT_OUTPUT']).write_text(output+'\n', encoding='utf-8')
    else:
        print(output)
