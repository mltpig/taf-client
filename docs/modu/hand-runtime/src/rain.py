"""沈照红「血雨万剑」实战回归。指定 INK_URL 和可选 INK_RAIN_OUTPUT。

在独立的 Chrome 上下文中加载 Creator Web Mobile 调试包。使用游戏自身的
拖拽、发射、碰撞、伤害和特效代码。固定敌人位置，按 PVE 时钟单步推进
这些队列，隔离刷怪、寻路和自动普攻。报告时间以发射帧为零点。
"""
import json
import os
from pathlib import Path

from playwright.sync_api import sync_playwright


def battle(browser, url, errors):
    # lifecycle.py runs its full suite at import time, so keep this entry independent.
    page = browser.new_page(viewport={"width": 1200, "height": 750})
    page.on("pageerror", lambda e: errors.append(e.stack or str(e)))
    page.route("**/api/**", lambda route: route.abort())
    page.goto(url)
    page.wait_for_function("window.__require && __require('HeroManager').default.heroData.length>0")
    page.evaluate("""() => {
        window.mod = name => __require(name).default
        mod('PlayerManager').initOutLine()
        mod('GameUtils').loadScene({name:'pve', type:1, mapId:100001, waveId:60101})
    }""")
    page.wait_for_function("mod('GameManager').getFM()?.pveScene?.towers?.length>0")
    page.evaluate("""() => {
        window.fm = mod('GameManager').getFM()
        window.fx = fm.ink
        const s = fm.pveScene, tower = s.towers[0]
        s.createHero(mod('HeroManager').getHeroDataById(10001), tower.pos, tower.index)
        s.startFight()
        fm.pauseGame()
    }""")
    page.wait_for_function("fx.tide.flowing && !!fx.tide.extra && !!fx.wake.theatre.tex")
    return page


PROBE = r"""async ({speed, hidden, interrupt}) => {
    const scene = fm.pveScene, actor = scene.heros.find(h => +h.pid === 10001)
    const player = mod('PlayerManager'), theatre = fx.wake.theatre
    const {DS} = __require('Global')
    const {DRAGTARGETTYPE, BUFFGROWTYPE, SKILLTYPE} = __require('FightEnum')
    const {clips,registration} = __require('SmithFrames')
    const {pixelFrame} = __require('PixelClips')
    const collision = cc.director.getCollisionManager()
    const same = (a,b) => JSON.stringify(a) === JSON.stringify(b)
    const xy = p => [p.x,p.y]
    const check = (ok, message, details) => {
        if (!ok) throw Error('100012 '+speed+'x hidden='+hidden+' '+message+' '+JSON.stringify(details))
    }
    const id = 100012, times = [.3,.55,.8,1.05], radius = 136
    const row = mod('StaticManager').getStaticValue('static_skill',String(id))
    const skill = actor._skill.getSkillData()
    check(collision.enabled && +actor.initiativeSkill === id, 'actor/physics')
    for (const s of [row,skill]) {
        check(+s.id === id && s.name === '血雨万剑' && s.skillType === SKILLTYPE.major &&
            s.type === 6 && s.dragType === 2 && s.range === 500 &&
            same(JSON.parse(s.dragData),[500,radius]) && same(JSON.parse(s.hurtRect),[radius]) &&
            same(JSON.parse(s.hurtTime),times) && s.atk === 2, 'runtime skill',s)
    }
    player._isForbidNumber = true
    player._isForbidEffect = hidden
    fm.resumeGame()
    fm.setTimeScale(speed)
    fx.lateUpdate(1/60)
    check(fx.visible === !hidden && DS(fm.gameSpeed) === speed, 'settings')

    // Probe the 500-unit clamp, then release at a distinct point within range.
    actor._skill.fullRage()
    check(actor._skill.isFull(), 'no rage')
    const from = actor.startPos
    const drag = new (mod('SkillDrag'))({pos:from, attacker:actor, bAttr:skill,
        type:DRAGTARGETTYPE.hero, prefab:scene.dragBase})
    const x = from.x < 0 ? 1 : -1, y = from.y < 0 ? 1 : -1
    const point = d => cc.v2(from.x+x*4*d/5, from.y+y*3*d/5)
    const aim = point(300), cursor = drag.dragScript
    drag.onTouchMove(point(625))
    const clamp = xy(cursor.targetPos)
    check(cursor.targetPos.sub(point(500)).mag() < .001, 'cast range',clamp)
    drag.onTouchMove(aim)
    check(same(xy(cursor.targetPos),xy(aim)) && cursor.circleCollider.radius === radius &&
        same(xy(cursor.circleCollider.offset),xy(aim)), 'drag preview')

    const stage = fm.stageDatas[8]
    const names = ['center','edge','guard','outside','corner','leaving','entering']
    let frame = 0
    const signals = [], hits = [], pulses = []
    const monsters = names.map((name,i) => {
        scene.createMonster({id:'50003',rate:stage.hp_rate,level:stage.lv,pathId:'80001'})
        const m = scene.monsters.at(-1)
        // Creator pads listener callbacks with undefined arguments. Observe the
        // original emission to verify the zero-payload contract.
        const emit = m.node.emit
        m.node.emit = function(event,...args) {
            if (event === 'ink-hit') {
                check(!args.length,'ink-hit arguments')
                signals.push([frame,i])
            }
            return emit.call(this,event,...args)
        }
        return m
    })
    const body = monsters[0].bodyCollider, w = body.size.width/2, h = body.size.height/2
    // The bodies are boxes. Place the nearest edge at 135 / 137 units, plus a
    // diagonal case outside the circle but inside its axis-aligned square.
    const offsets = [[0,0],[radius+w-1,0],[-78,49],[radius+w+1,0],
        [-w-100,-h-100],[0,-94],[0,h+radius+28]]
    const place = (i,[dx,dy]) => monsters[i].node.setPosition(
        aim.x+dx-body.offset.x,aim.y+dy-body.offset.y)
    offsets.forEach((p,i) => place(i,p))
    // A controlled reduction on one test monster exercises the actual RealValue
    // skill-damage branch. It is not a permanent property of monster 50003.
    monsters[2]._realValue.setBuffList({key:String(BUFFGROWTYPE.skillHurt),
        uid:'rain-test',per:true,value:-25})
    const hp = () => monsters.map(m => DS(m._realValue.realFight.hp))
    const before = hp()
    const observe = (obj,key,record) => {
        const original = obj[key]
        obj[key] = function(...args) {
            const result = original.apply(this,args)
            record(result,...args)
            return result
        }
    }
    let area
    observe(fx,'pulse',(_,skillId,node,last) => {
        check(+skillId === id && node === area.node && same(xy(node),xy(aim)), 'pulse origin')
        pulses.push({frame, timer:area.timer, last, wallSeconds:frame/60})
    })
    observe(fx,'hit',(_,skillId,node) => {
        check(+skillId === id,'wrong hit source',skillId)
        hits.push([frame,monsters.findIndex(m => m.node === node)])
    })
    const effects = {bloodRain:0,bloodPoint:0}, contacts = []
    const valid = {}, poses = {}, painted = new Set()
    for (const key of Object.keys(effects)) {
        const art = clips[key]
        check(art && registration[key], 'missing art',key)
        valid[key] = new Set(art.frames.map((_,i) => pixelFrame(theatre.tex,key,(i+.5)/art.frames.length)))
        poses[key] = new Set()
    }
    observe(theatre,'place',(a,d) => {
        if (+d.skill !== id) return
        const rain = d.key === 'bloodRain'
        check(!hidden && a && (rain || d.key === 'bloodPoint'), 'unexpected cue',d)
        check(rain ? d.beat === 'field' && d.move === 'ground' && a.life === 1.5 &&
            a.node.parent === theatre.back && !a.follow && a.impactAt === times[0] :
            d.beat === 'strike' && d.move === 'centre' && a.life === .23 &&
            a.node.parent === theatre.front && monsters.includes(a.follow), 'wrong cue',d)
        effects[d.key]++
        if (!rain) contacts.push([frame,monsters.indexOf(a.follow)])
    })
    drag.onTouchEnds(aim,false)
    const works = actor._work.works
    check(!actor._skill.isFull() && DS(actor._skill.getRage()) === 0 && works.length === 1 &&
        +works[0].id === id && same(xy(works[0].arg),xy(aim)), 'queued aim')
    actor._work.update2()
    check(scene.launchs.length === 1 && scene.bullets.length === 1 && scene.hurtRects.length === 1,
        'expected one immediate area')
    area = scene.hurtRects[0]
    const circle = area.node.getComponent(cc.CircleCollider)
    check(circle?.radius === radius && same(xy(area.node),xy(aim)) &&
        +area.bAttr.id === id && area.bAttr.atk === 2 && same(area.hurtTime,times) &&
        area.attacker === actor && same(hp(),before), 'damage area')
    const attack = DS(area.fight.attack), rage = DS(area.fight.rage)
    const raw = attack*2*(1+Math.max(0,rage-200)*.0025)
    const ordinary = Math.floor(raw), reduced = Math.floor(raw*.75)
    check(reduced > 0 && reduced < ordinary && before.every(v => v > ordinary*4),
        'insufficient HP or attack',{before,attack,rage})

    const step = fm.getFrame(), tick = () => fx.lateUpdate(1/60)
    const freeze = () => JSON.stringify([area.timer,fx.clock,hp(),hits,pulses,
        theatre.active.map(a => [a.age,a.node.x,a.node.y,a.node.opacity])])
    let swapped = false, peak = 0, visibleFrames = 0
    for (frame=0; frame<180/speed; frame++) {
        if (pulses.length === 2 && !swapped) {
            fm.pauseGame()
            const snapshot = freeze()
            for (let i=0;i<12;i++) { scene.update(1/60); tick() }
            check(snapshot === freeze(), 'changed during pause')
            fm.resumeGame()
            place(5,offsets[6])
            place(6,offsets[5])
            swapped = true
        }
        const prior = hp(), count = pulses.length
        // Same movement/logic clocks as PveScene.update, without waves or auto casts.
        fm.nextFrame()
        scene.advanceUnits(scene.bullets,DS(fm.gameSpeed)/60)
        collision.update(1/60)
        if (fm.checkFrame()) {
            scene.advanceUnits(scene.launchs,step)
            scene.advanceUnits(scene.hurtRects,step)
        }
        tick()
        peak = Math.max(peak,fx.active.length+theatre.active.length)
        let visible = false
        for (const a of theatre.active) {
            if (+a.design.skill !== id) continue
            const key = a.design.key, n = a.node, f = a.sprite.spriteFrame
            const pin = registration[key], art = clips[key]
            const p = key === 'bloodRain' ? aim : a.follow.node
            check(Math.hypot(n.x-p.x,n.y-p.y) <= .71 &&
                Math.hypot(n.anchorX-pin[0],n.anchorY-pin[1]) < .001 &&
                Math.abs(n.width/n.height-art.w/art.h) < .001 && valid[key].has(f),
                'frame, aspect or pin',key)
            if (n.activeInHierarchy && n.opacity && f.getRect().width > 1) {
                poses[key].add(f)
                if (a.follow) painted.add(a.follow)
                visible = true
            }
        }
        if (visible) visibleFrames++
        const loss = hp().map((v,i) => prior[i]-v)
        if (count === pulses.length) {
            check(loss.every(v => !v),'damage outside pulse',{frame,loss})
            continue
        }
        const pulse = pulses[count]
        pulse.delay = pulse.timer - times[count]
        pulse.loss = loss
        pulse.targets = hits.filter(([f]) => f === frame).map(([,i]) => i).sort()
        const expected = [0,1,2,swapped ? 6 : 5]
        check(pulses.length === count+1 && pulse.last === (count===3) &&
            pulse.timer >= times[count]-1e-6 && pulse.timer <= times[count]+step+1e-6 &&
            Math.abs(pulse.wallSeconds*speed-pulse.timer) <= 1/60+1e-6, 'pulse timing',pulse)
        check(same(pulse.targets,expected) && loss.every((v,i) =>
            v === (expected.includes(i) ? i === 2 ? reduced : ordinary : 0)), 'pulse damage',
            {pulse,ordinary,reduced,expected})
        if (interrupt) {
            // Leave before the second beat. Exercise the real manager teardown
            // while the field and all four first-hit sprites are still live.
            fm.pauseGame()
            const live = theatre.active.filter(a => +a.design.skill === id)
            check(live.length === 5 && effects.bloodRain === 1 && effects.bloodPoint === 4,
                'missing active effects before exit')
            // PveScene.onDestroy owns clearFM. Let Cocos deactivate child
            // components before the manager releases the stage they read.
            const {tide,wake,active,contacts,pool}=fx
            scene.node.destroy()
            await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
            check(!cc.isValid(scene) && !fm.ink && !fx.fm && !tide.ready && !wake.pending &&
                !theatre.active.length && !theatre.free.length && !active.length &&
                !contacts.size && !tide.live.size && !pool.size() &&
                hits.length === 4 && same(signals,hits), 'interrupted exit')
            return {afterPulse:pulses.length, released:live.length, hits:hits.length, closed:true, sceneDestroyed:true}
        }
    }
    const total = hp().map((v,i) => before[i]-v)
    check(pulses.length === 4 && hits.length === 16 && same(hits,signals) &&
        same(total,[4*ordinary,4*ordinary,4*reduced,0,0,2*ordinary,2*ordinary]), 'total hits',
        {pulses,hits,signals,total})
    const uniqueFrames = {bloodRain:poses.bloodRain.size,bloodPoint:poses.bloodPoint.size}
    check(hidden ? peak === 0 && !effects.bloodRain && !contacts.length :
        effects.bloodRain === 1 && same(contacts,hits) && painted.size === 5 &&
        uniqueFrames.bloodRain > 3 && uniqueFrames.bloodPoint > 1,
        'effect visibility',{peak,visibleFrames,effects,uniqueFrames,contacts})
    check(!scene.bullets.length && !scene.launchs.length && !scene.hurtRects.length &&
        !theatre.active.length && !fx.active.length && !fx.contacts.size, 'expiry')
    fx.flush()
    check(!fx.wake.pending && !fx.tide.live.size && !theatre.free.length && !fx.pool.size(), 'flush')
    fx.close()
    fx.close()
    check(!fx.fm && !fx.tide.ready, 'exit')
    return {speed, hidden, id, name:skill.name, type:skill.type, dragType:skill.dragType,
        from:xy(from), clamp, aim:xy(aim), radius, times, step, attack, rage,
        coefficient:skill.atk, totalCoefficient:skill.atk*pulses.length,
        guardPercent:25, names, offsets, bodySize:[w*2,h*2], before, pulses, total,
        hits:hits.length, signals:signals.length, paused:true, peak, visibleFrames,
        effects, uniqueFrames, expired:true, flushed:true, closed:true}
}"""


def run(url):
    errors, runs = [], []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--enable-unsafe-swiftshader"])
        for speed in (1, 2):
            for hidden in (False, True):
                page = battle(browser, url, errors)
                runs.append(page.evaluate(PROBE, {"speed": speed, "hidden": hidden}))
                page.close()
        page = battle(browser, url, errors)
        interrupted = page.evaluate(PROBE, {"speed": 1, "hidden": False, "interrupt": True})
        page.close()
        browser.close()
    if errors:
        raise RuntimeError(errors)
    for case in runs[1:]:
        if case["total"] != runs[0]["total"]:
            raise AssertionError("speed or visibility changed damage")
        for a, b in zip(runs[0]["pulses"], case["pulses"]):
            if a["loss"] != b["loss"] or a["timer"] != b["timer"]:
                raise AssertionError("different logical pulse")
            if abs(a["frame"] - b["frame"] * case["speed"]) > 1:
                raise AssertionError("unexpected speed scaling")
    return {"skill": "血雨万剑", "runs": runs, "interrupted": interrupted, "errors": errors}


if __name__ == "__main__":
    report = run(os.environ["INK_URL"])
    output = json.dumps(report, ensure_ascii=False, indent=2)
    if os.environ.get("INK_RAIN_OUTPUT"):
        Path(os.environ["INK_RAIN_OUTPUT"]).write_text(output+"\n", encoding="utf-8")
    else:
        print(output)
