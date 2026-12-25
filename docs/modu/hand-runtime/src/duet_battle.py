"""唐小满、金砺实战回归。INK_URL 指向 Creator Web Mobile 调试包。

通过战斗场景的 SkillDrag 与 WorkFocus 发射。按 PveScene 的倍速分帧顺序
推进管理器、发射器、真实碰撞与 HurtRect，隔离刷怪、寻路和普通攻击。
报告中的时间是从首片区域建立起经过的战斗逻辑秒数，起始逻辑步记作 0。
"""
import json
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

from direct import SETUP
from rain import battle


PROBE = r"""async ({id,speed,hidden,reverse,interrupt,art})=>{
    const flower=id===100252, pid=flower?10025:10002
    const name=flower?'彼岸花海':'八面佛', range=flower?480:360, r=flower?125:96
    const atk=flower?1:7.2, times=flower?[.2]:[1.15]
    const scene=fm.pveScene, hero=scene.heros.find(h=>+h.pid===pid)
    const theatre=fx.wake.theatre, collision=cc.director.getCollisionManager()
    const player=mod('PlayerManager'), {DS}=__require('Global')
    const {DRAGTARGETTYPE,SKILLTYPE,BUFFGROWTYPE}=__require('FightEnum')
    const xy=p=>[p.x,p.y], round=x=>Math.round(x*10000)/10000
    const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
    let frame=0,tick=0,peak=0
    const check=(ok,msg,data)=>{
        if(!ok)throw Error([id,speed,hidden,tick,frame,msg,JSON.stringify(data)].join(' '))
    }
    const watch=(o,k,after)=>{
        const fn=o[k]
        o[k]=function(...args){
            const result=fn.apply(this,args)
            after(result,...args)
            return result
        }
    }
    const skill=hero._skill.getSkillData()
    check(+hero.initiativeSkill===id && collision.enabled,'roster or physics')
    for(const s of [skill,mod('StaticManager').getStaticValue('static_skill',String(id))]){
        const hurt=JSON.parse(s.hurtTime)
        check(+s.id===id && s.skillType===SKILLTYPE.major && s.type===6 && s.dragType===2 &&
            s.range===range && same(JSON.parse(s.dragData),[range,r]) && same(JSON.parse(s.hurtRect),[r]) &&
            s.name===name && s.atk===atk && same(hurt,times) &&
            (!flower || (s.effectDelay===3.6 && same(JSON.parse(s.extra),[.6]))), 'table',s)
    }
    player._isForbidNumber=true
    player._isForbidEffect=hidden
    fm.resumeGame()
    fm.setTimeScale(speed)
    const step=fm.getFrame(), paint=()=>fx.lateUpdate(1/60), time=()=>round(tick*step)
    paint()
    check(step===.05 && DS(fm.gameSpeed)===speed && fx.visible===!hidden,'clock or effects')
    const start=hero.startPos.clone(), sign=reverse?-1:1
    const center=start.add(cc.v2(sign*184,45)), shift=110
    const areas=[], casts=[], hits=[], signals=[], pulses=[], calls=[]
    const labels=['center','innerEdge','outerEdge','corner','reentry','late','guard']
    if(flower)labels.push('overlap','beforeClose','atClose','lastField','switch')
    const stage=fm.stageDatas[8]
    const units=labels.map((label,i)=>{
        scene.createMonster({id:'50003',rate:stage.hp_rate,level:stage.lv,pathId:'80001'})
        const m=scene.monsters.at(-1)
        watch(m.node,'emit',(_,event,...args)=>{
            if(event!=='ink-hit')return
            check(!args.length,'extra ink-hit arguments')
            signals.push([frame,i])
        })
        watch(m._hurtDeal,'addHurt',(_,data)=>{
            check(+data.id===id,'unexpected skill',data.id)
            calls.push([frame,i])
        })
        return m
    })
    const body=units[0].bodyCollider, w=body.size.width/2, h=body.size.height/2
    const hp=()=>units.map(m=>DS(m._realValue.realFight.hp))
    const before=hp()
    units[6]._realValue.setBuffList({key:String(BUFFGROWTYPE.skillHurt),uid:'test-guard',per:true,value:-25})
    const outside=[0,r+h+40], first=[-78,0], second=[shift+78,0], both=[65,0]
    const place=(i,[x,y])=>units[i].node.setPosition(center.x+sign*x-body.offset.x,center.y+y-body.offset.y)
    // Flower checks the monster origin. Volley uses the circle / body contact.
    const edge=r+(flower?0:w)
    const initial=[[0,0],[-edge+1,0],[-edge-1,0],[-r*.8-(flower?0:w),r*.8+(flower?0:h)],first,outside,
        flower?second:[0,35],outside,outside,outside,outside,first]
    units.forEach((m,i)=>place(i,initial[i]))
    // The second flower field starts seven logic steps later. The defender
    // stands in this field alone. Targets 0 and 7 occupy the intersection.
    const moves=flower?[
        [7,4,outside],[10,4,first],[18,4,outside],[23,4,first],[30,4,outside],[55,4,first],
        [9,5,first],[14,5,outside],[19,5,second],[19,7,both],
        [75,8,first],[76,9,first],[82,10,second],
        [8,11,outside],[12,11,second],[19,11,first],[28,11,second]
    ]:[[11,4,outside],[12,5,first],[24,4,first],[32,5,outside]]
    const echoes=[],notifications=[]
    watch(fx,'hit',(_,sid,n,heavy,direction)=>{
        const i=units.findIndex(u=>u.node===n)
        notifications.push([frame,i])
        if(!flower && +sid===0 && i>=0){
            echoes.push([frame,i])
            return
        }
        check(+sid===id && i>=0 && direction===(flower?90:Math.atan2(n.y-center.y,n.x-center.x)*180/Math.PI),'source or impact vector',[sid,i,direction])
        hits.push([frame,i])
    })
    watch(fx,'pulse',(_,sid,n,last)=>{
        const i=areas.findIndex(a=>a.node===n)
        check(+sid===id && i>=0 && same(xy(n),casts[i].aim),'pulse origin',sid)
        const p={time:time(),frame,area:i,last}
        if(art && !hidden && !flower){
            const winds=theatre.active.filter(a=>a.volley?.field===n&&a.design.key==="windTip")
            const guardian=theatre.active.find(a=>a.volley?.field===n&&a.design.key==="dharma")
            check(guardian && guardian.blows===pulses.length+1 && guardian.impactAt===guardian.age &&
                guardian.sprite.spriteFrame===pixelFrame(theatre.tex,'dharma',12.5/18),'spirit missed pulse',p)
            check(winds.length===8 && winds.every(a=>a.blows===1 && a.impactAt===a.age &&
                Math.hypot(a.node.x-n.x,a.node.y-n.y)<.001 &&
                a.sprite.spriteFrame===pixelFrame(theatre.tex,a.design.key,.75)),'winds missed pulse',p)
            p.winds=winds.map(a=>a.wind)
        }
        pulses.push(p)
    })
    const {clips,registration}=__require('SmithFrames'), {pixelFrame}=__require('PixelClips')
    const paints={}, poses={}, bound=new Map(), petals=[], bursts=[]
    const travel=Array.from({length:8},()=>[])
    const required=flower?['higan','pistil']:['dharma','windTip','windBreak']
    let nextAim
    if(art)watch(theatre,'place',(a,d)=>{
        if(+d.skill!==id)return
        const key=d.key
        check(!hidden && a && required.includes(key),'unbound or unexpected effect',d)
        const actor=key==='dharma', point=key==='pistil'
        const at=actor?start:point?a.follow?.node:nextAim
        check(at && (point?units.includes(a.follow):!a.follow),'effect attachment',key)
        if(point)petals.push([frame,units.indexOf(a.follow)])
        if(key==='windBreak')bursts.push(time())
        check(a.node.parent===(actor||key==='higan'?theatre.back:theatre.front),'depth',key)
        const scale=a.node.scaleX
        check(!actor || scale===sign,'mirror',[key,scale,sign])
        bound.set(a,{at,scale})
        if(!paints[key]){
            paints[key]={count:0,scaleX:scale,poses:0}
            poses[key]=new Set()
        }
        paints[key].count++
    })
    const measure=()=>{
        if(!art)return
        for(const a of theatre.active){
            if(+a.design.skill!==id)continue
            const {key}=a.design, {at,scale}=bound.get(a), n=a.node, f=a.sprite.spriteFrame
            const clip=clips[key], pin=registration[key] || [.5,.5]
            const joint=key==='windTip'&&travel[a.wind]
            if(joint){
                if(a.blows)check(Math.hypot(n.y-at.y,n.x-at.x)<.001,'missed joint pulse',key)
                else if(n.opacity>30)joint.push([frame,Math.round(n.x-at.x),Math.round(n.y-at.y)])
            }
            check(n.scaleX===scale && n.scaleY===1 && (joint||n.angle===0) &&
                Math.hypot(n.anchorX-pin[0],n.anchorY-pin[1])<.001 &&
                (joint||Math.hypot(n.x-at.x,n.y-at.y)<=.71) &&
                (Math.abs(n.width/n.height-clip.w/clip.h)<.001),
                'detached, tilted or stretched',[key,xy(n),xy(at),n.angle,n.scaleX,n.anchorX,n.anchorY,pin])
            const index=clip.frames.findIndex((_,i)=>pixelFrame(theatre.tex,key,(i+.5)/clip.frames.length)===f)
            check(index>=0,'wrong atlas frame',key)
            if(f.getRect().width>1 && n.opacity>0 && n.activeInHierarchy)poses[key].add(index)
        }
    }
    const launch=aim=>{
        nextAim=aim
        hero._skill.fullRage()
        const drag=new (mod('SkillDrag'))({pos:start,attacker:hero,bAttr:skill,
            type:DRAGTARGETTYPE.hero,prefab:scene.dragBase})
        const cursor=drag.dragScript, point=d=>start.add(cc.v2(sign*d*.8,d*.6))
        drag.onTouchMove(point(620))
        const clamp=xy(cursor.targetPos)
        check(cursor.targetPos.sub(point(range)).mag()<.001,'range clamp',clamp)
        drag.onTouchMove(aim)
        check(cursor.circleCollider.radius===r && same(xy(cursor.circleCollider.offset),xy(aim)) &&
            same(xy(cursor.targetPos),xy(aim)), 'preview')
        drag.onTouchEnds(aim,false)
        const queue=hero._work.works
        check(!hero._skill.isFull() && DS(hero._skill.getRage())===0 && queue.length===1 &&
            +queue[0].id===id && same(xy(queue[0].arg),xy(aim)), 'skill queue')
        hero._work.update2()
        const area=scene.hurtRects.at(-1)
        check(area && !areas.includes(area) && area.attacker===hero && +area.bAttr.id===id &&
            area.node.getComponent(cc.CircleCollider)?.radius===r && same(xy(area.node),xy(aim)),
            'live damage collider')
        areas.push(area)
        casts.push({time:time(),aim:xy(aim),clamp,attack:DS(area.fight.attack),rage:DS(area.fight.rage)})
    }
    hero.faceX(center.x)
    launch(center)
    const {attack,rage}=casts[0], raw=attack*atk*(1+Math.max(0,rage-200)*.0025)
    const normal=Math.floor(raw),guard=Math.floor(raw*.75)
    check(guard>0 && guard<normal && before.every(v=>v>normal*(flower?9:2)),'fixture HP or attack')
    check(!__require('ModuTables').tables.roster[10025].effect,'unexpected extra kit')
    const history=labels.map(()=>[]), frames=[],pausedAt=flower?15:22
    const freeze=()=>JSON.stringify([hp(),hits,pulses,fx.clock,fm.timer,
        scene.hurtRects.map(a=>[a.timer,xy(a.node)]),
        theatre.active.map(a=>[a.age,a.node.opacity,xy(a.node)])])
    const began=DS(fm.timer)
    let paused=false
    while(tick<116){
        fm.nextFrame()
        const logic=fm.checkFrame()
        const prev=hp(), index=hits.length
        if(logic){
            if(flower && tick===7)launch(center.add(cc.v2(sign*shift,0)))
            for(const [t,i,p] of moves)if(t===tick)place(i,p)
            if(!flower && tick===14){
                // Move the caster across the mark and turn back toward it.
                // The pending blow must keep its original direction.
                hero.node.setPosition(center.x+sign*175,center.y-55)
                hero.faceX(center.x)
                check(hero.headIcon.scaleX===-sign,'turn fixture')
            }
            if(tick===pausedAt){
                fm.pauseGame()
                const snapshot=freeze()
                for(let j=0;j<15;j++){scene.update(1/60);paint()}
                check(snapshot===freeze(),'pause leak')
                fm.resumeGame()
                paused=true
            }
        }
        scene.advanceUnits(scene.bullets,DS(fm.gameSpeed)/60)
        collision.update(1/60)
        if(logic){
            fm.update2(step)
            scene.advanceUnits(scene.launchs,step)
            scene.advanceUnits(scene.hurtRects,step)
        }
        paint()
        measure()
        peak=Math.max(peak,theatre.active.length+fx.active.length)
        for(const a of scene.hurtRects){
            const i=areas.indexOf(a)
            check(i>=0 && same(xy(a.node),casts[i].aim) &&
                a.node.getComponent(cc.CircleCollider).radius===r, 'area moved or resized',i)
        }
        const loss=hp().map((v,i)=>round(prev[i]-v))
        const victims=hits.slice(index).map(([,i])=>i)
        check(!echoes.length && new Set(victims).size===victims.length && loss.every((d,i)=>
            d===(victims.includes(i)?i===6?guard:normal:0)), 'duplicate or wrong damage',{victims,loss,raw})
        if(victims.length){
            check(logic && Math.abs(DS(fm.timer)-began-time()-step)<.0001,'timer mismatch')
            for(const i of victims)history[i].push(time())
            frames.push([time(),frame])
        }
        if(interrupt && logic && tick===23){
            const count=hits.length, n=scene.hurtRects.length
            check(paused && count>0 && n===(flower?2:1),'interrupt precondition')
            const {wake,tide,contacts,pool,active}=fx
            fm.pauseGame()
            scene.node.destroy()
            await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
            check(!cc.isValid(scene) && !fm.ink && !fx.fm && !wake.pending && !tide.ready &&
                !contacts.size && !pool.size() && !active.length && !theatre.active.length &&
                !theatre.free.length && count===hits.length && same(notifications,signals),'interrupted cleanup')
            return {id,hits:count,areas:n,closed:true}
        }
        if(logic)tick++
        frame++
        cc.Object._deferredDestroy()
    }
    const totals=hp().map((v,i)=>round(before[i]-v))
    check(same(notifications,signals) && same(hits,calls) && history.every((row,i)=>
        totals[i]===row.length*(i===6?guard:normal)),
        'notifications or totals',{history,totals})
    check(paused && scene.hurtRects.length===0 && !scene.bullets.length && !scene.launchs.length &&
        !fx.active.length && !theatre.active.length && !fx.contacts.size && (hidden?peak===0:peak>0),
        'expiry / visibility',[peak,scene.hurtRects.length,fx.active.length,theatre.active.length,fx.contacts.size])
    if(art && !hidden){
        for(const key of required){
            check(poses[key]?.size>1,'missing animation',key)
            paints[key].poses=poses[key].size
        }
        check(flower?paints.higan.count===2 && same(petals,hits):
            required.every(k=>paints[k].count===(k==='windTip'?8:1)) && same(bursts,times),
            'paint count or beat',[paints,petals,bursts])
        if(!flower){
            for(const path of travel){
                check(new Set(path.map(p=>p.slice(1).join(':'))).size>=12,'missing flight',path)
                check(Math.hypot(...path[0].slice(1))>65 && Math.hypot(...path.at(-1).slice(1))<32,'missed aim',path)
            }
            const middle=travel[0][Math.floor(travel[0].length*.6)][0]
            const tips=travel.map(path=>path.find(r=>r[0]===middle))
            check(tips.every(Boolean)&&new Set(tips.map(p=>p.slice(1).join(':'))).size===8,'overlap',tips)
        }
    }
    fx.flush()
    check(!fx.wake.pending && !theatre.free.length && !fx.pool.size() && !fx.tide.live.size,'flush')
    fx.close()
    check(!fx.fm && !fx.tide.ready,'close')
    const rule=flower?{delay:.2,duration:3.6,cooldown:.6,origin:'center'}:
        {bursts:times,origin:'body',turnedAt:.7,travel}
    return {id,name,speed,hidden,reverse,range,radius:r,rule,atk,normal,guard,step,casts,
        hits:hits.length,calendar:Object.fromEntries(labels.map((l,i)=>[l,history[i]])),frames,pulses,
        totals,peak,paused,paints,passiveHits:echoes.length,closed:true}
}"""


# Seconds are specified independently of the engine timers. Two spider lily fields
# are open on [0.2, 3.8) and [0.55, 4.15). Re-entry never resets the 0.6 s lock.
FLOWER = {
    'center': [.2, .8, 1.4, 2, 2.6, 3.2, 3.8],
    'innerEdge': [.2, .8, 1.4, 2, 2.6, 3.2],
    'outerEdge': [], 'corner': [],
    'reentry': [.2, .8, 1.4, 2.75, 3.35],
    'late': [.45, 1.05, 1.65, 2.25, 2.85, 3.45, 4.05],
    'guard': [.55, 1.15, 1.75, 2.35, 2.95, 3.55],
    'overlap': [.95, 1.55, 2.15, 2.75, 3.35, 3.95],
    'beforeClose': [3.75], 'atClose': [], 'lastField': [4.1],
    'switch': [.2, .8, 1.4, 2, 2.6, 3.2, 3.8],
}
CONVERGE = [1.15]
VOLLEY = {
    'center': CONVERGE, 'innerEdge': CONVERGE, 'outerEdge': [], 'corner': [],
    'reentry': [], 'late': CONVERGE, 'guard': CONVERGE,
}


def verify(row):
    flower = row['id'] == 100252
    expected = FLOWER if flower else VOLLEY
    seen = row['calendar']
    if seen != expected:
        raise AssertionError({t: (expected[t], seen.get(t)) for t in expected if expected[t] != seen.get(t)})
    if len(row['casts']) != (2 if flower else 1):
        raise AssertionError(row['casts'])
    if not flower and ([(p['time'], p['last']) for p in row['pulses']] !=
                       [(t, t == CONVERGE[-1]) for t in CONVERGE]):
        raise AssertionError(row['pulses'])
    for sec, frame in row['frames']:
        if abs(sec*60 - frame*row['speed']) > 1.001:
            raise AssertionError(('speed drift', sec, frame, row['speed']))
    if flower:
        for label, seq in seen.items():
            if any(round(b-a, 4) < .6 for a, b in zip(seq, seq[1:])):
                raise AssertionError(('cooldown', label, seq))


def run(url, art=True):
    errors = []
    report = {'hz': 60, 'art': art, 'runs': [], 'interrupted': []}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', args=['--enable-unsafe-swiftshader'])

        def probe(skill, speed=1, hidden=False, interrupt=False):
            page = battle(browser, url, errors)
            try:
                page.evaluate(SETUP, [10025, 10002])
                return page.evaluate(PROBE, dict(id=skill, speed=speed, hidden=hidden, art=art,
                                                 reverse=speed == 2, interrupt=interrupt))
            finally:
                page.close()

        try:
            for skill in (100252, 100022):
                baseline = None
                for speed in (1, 2):
                    for hidden in (False, True):
                        row = probe(skill, speed, hidden)
                        verify(row)
                        if baseline is not None and baseline != row['totals']:
                            raise AssertionError('different damage at another speed or visibility')
                        baseline = row['totals']
                        report['runs'].append(row)
                report['interrupted'].append(probe(skill, interrupt=True))
        finally:
            browser.close()
    if errors:
        raise RuntimeError(errors)
    return report


if __name__ == '__main__':
    report = run(os.environ.get('INK_URL', 'http://127.0.0.1:19994/'))
    output = Path(os.environ.get('INK_DUET_OUTPUT', Path(__file__).resolve().parents[1] / 'duet-battle.json'))
    output.write_text(json.dumps(report, ensure_ascii=False, separators=(',', ':')) + '\n')
    print(len(report['runs']), 'runs,', sum(row['hits'] for row in report['runs']), 'hits,',
          len(report['interrupted']), 'interrupted exits')
