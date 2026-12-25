"""Inspect 19 normal attacks on both swings, at 1x and 2x, after Cocos draws.

INK_BASE_URL and INK_URL select pre-lift and synchronized Web Mobile builds.
Use -B and optionally set INK_POSE_OUTPUT to redirect the comparison JSON.
This test keeps the renderer, animation components and combat queues active.
Only the gap between independent attacks is fast-forwarded to idle.
"""
import json
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

from direct import NORMALS, SETUP, battle


PROBE = r"""async ids => {
    const {DS}=__require('Global'), {STATETYPE,SKILLTYPE}=__require('FightEnum')
    const scene=fm.pveScene, theatre=fx.wake.theatre, director=cc.director
    const actorTick=mod('ActorBase').prototype.update2
    const actors=ids.map(id=>scene.heros.find(h=>+h.normalSkill===id))
    const stage=fm.stageDatas[8], runs=[]
    mod('PlayerManager')._isForbidNumber=true
    scene.createMonster({id:'50003',rate:stage.hp_rate,level:stage.lv,pathId:'80001'})
    const target=scene.monsters.at(-1)
    target.node.setPosition(-56,0)
    actors.forEach((h,i)=>h.node.setPosition(-188,114-76*i))
    const hp=()=>DS(target._realValue.realFight.hp)
    const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
    const world=n=>n.convertToWorldSpaceAR(cc.v2())
    const round=x=>Math.round(x*1000)/1000
    const bone=(a,name)=>{
        const m=a.getBone(name).globalTransformMatrix
        return [round(m.tx),round(m.ty),round(Math.atan2(m.b,m.a)*180/Math.PI)]
    }
    let frame, pass, rows, damage, count=0
    function check(ok,note) {
        if (!ok) throw Error(ids.join(',')+' pass '+pass+' frame '+frame+' '+note)
    }
    function mark(id,event) {
        const row=rows.find(r=>r.id===+id)
        check(row && !(event in row.events),'unexpected '+event+' '+id)
        row.events[event]=frame
    }
    function watch(obj,key,after) {
        const fn=obj[key]
        obj[key]=function(...args) {
            const result=fn.apply(this,args)
            after(result,...args)
            return result
        }
    }
    for (const h of actors) watch(h,'addAtkAct',()=>mark(h.normalSkill,'gesture'))
    watch(theatre,'place',(layer,d)=>{
        if (layer && (d.move==='thread' || d.move==='slash')) mark(d.skill,d.move)
    })
    const change=target._realValue.changeHp
    target._realValue.changeHp=function(value) {
        const prior=hp()
        change.call(this,value)
        if (hp()<prior) {
            check(!damage,'overlapping HP writes')
            damage={frame,loss:prior-hp()}
        }
    }
    watch(fx,'hit',(_,id,node)=>{
        check(node===target.node && damage?.frame===frame && damage.loss>0,'missing HP change')
        mark(id,'hp')
        damage=null
    })
    function reset() {
        frame=0
        const speed=pass<2 ? 1 : 2
        rows=actors.map(h=>({id:+h.normalSkill,name:h.data.name,turn:pass%2+1,speed,
            events:{},armAt:null,visibleAt:null,cutAt:null,samples:0,raised:0,
            firstError:0,laterError:0,scale:cc.view.getScaleX()}))
        fm.setTimeScale(speed)
        while (fm.FRAME!==3) fm.nextFrame()
        // No clock skips within the measured interval.
        for (let i=0;i<108;i++) {
            for (const h of actors) h.cast.update(1/60)
            fx.lateUpdate(1/60)
        }
        check(!theatre.active.length && !damage,'previous attack pending')
    }
    const visible=a=>a.node.activeInHierarchy && a.node.opacity>0 &&
        a.sprite.spriteFrame?.getRect().width>1
    function sample(h,r) {
        const g=h.cast.gesture, a=g.armature
        const arm=a.getSlot('turnArm'), hand=a.getSlot('turnHand')
        const ready=arm.displayIndex>=0 && hand.displayIndex===arm.displayIndex &&
            arm.display && hand.display && a.getSlot('body').displayIndex<0 &&
            g.display.node.activeInHierarchy
        if (ready && r.armAt===null) r.armAt=frame
        const layers=theatre.active.filter(l=>+l.design.skill===r.id && visible(l))
        const line=layers.find(l=>l.design.move==='thread')
        const cut=layers.find(l=>l.design.move==='slash')
        if (cut && r.cutAt===null) r.cutAt=frame
        if (!line) return
        const end=world(target.node)
        check(line.follow===target && distance(world(line.node),end)<.01,'line end '+r.id)
        if (r.visibleAt===null) {
            r.visibleAt=frame
            r.mode=g.mode
            r.arm=arm.displayIndex
            r.hand=hand.displayIndex
            r.timeMs=round(g.state.currentTime*1000)
            check(cut && cut.follow===target && distance(world(cut.node),end)<.01,
                'missing strike '+r.id)
            if (ready) {
                const v='v'+r.arm+'_'
                r.shoulder=bone(a,v+'Shoulder')
                r.elbow=bone(a,v+'Elbow')
                r.wrist=bone(a,v+'Wrist')
                r.prop=bone(a,'v'+r.hand+'_Prop')
            }
        }
        r.samples++
        if (ready) {
            r.raised++
            // Read the actual visible skin independently of InkRelease.
            const grip=a.getBone('v'+hand.displayIndex+'_Prop').globalTransformMatrix
            const pin=g.display.node.convertToWorldSpaceAR(cc.v2(grip.tx,grip.ty))
            const tail=line.node.convertToWorldSpaceAR(cc.v2(-line.node.width,0))
            const error=distance(pin,tail)
            if (r.samples===1) r.firstError=error
            else r.laterError=Math.max(r.laterError,error)
        }
    }
    pass=0
    fm.resumeGame()
    reset()
    const before=()=>{director._deltaTime=1/60}
    director.on(cc.Director.EVENT_BEFORE_UPDATE,before)
    await new Promise((resolve,reject)=>{
        // Isolate one attack per actor from waves and repeated AI casts.
        // InkCast.update and InkStage.lateUpdate run on the normal scheduler.
        scene.update=function() {
            try {
                count++
                if (!frame) {
                    for (const h of actors) {
                        const state=h.states.find(s=>s.pid===STATETYPE.skill && s.pos===SKILLTYPE.normal)
                        h.doskill(state)
                    }
                } else {
                    fm.nextFrame()
                    if (fm.checkFrame()) for (const h of actors) actorTick.call(h,fm.getFrame())
                }
            } catch(e) {reject(e)}
        }
        const drawn=()=>{
            try {
                actors.forEach((h,i)=>sample(h,rows[i]))
                if (++frame<23) return
                for (const r of rows) {
                    check(r.visibleAt!==null && r.cutAt===r.visibleAt && r.armAt!==null &&
                        ['gesture','thread','slash','hp'].every(k=>r.events[k]===r.visibleAt),
                        'event mismatch '+JSON.stringify(r))
                    runs.push(r)
                }
                if (++pass<4) return reset()
                director.off(cc.Director.EVENT_AFTER_DRAW,drawn)
                director.off(cc.Director.EVENT_BEFORE_UPDATE,before)
                fm.pauseGame()
                check(count===92,'draw count')
                resolve()
            } catch(e) {reject(e)}
        }
        director.on(cc.Director.EVENT_AFTER_DRAW,drawn)
    })
    return runs
}"""


def measure(browser, url, errors):
    result = {}
    for i in range(1, len(NORMALS), 3):
        ids = NORMALS[0 if i == 1 else i:i+3]
        page = battle(browser, url, errors)
        page.evaluate(SETUP, [skill // 10 for skill in ids])
        for row in page.evaluate(PROBE, ids):
            key = row['id'], row['turn'], row['speed']
            result[key] = row
        page.close()
    if len(result) != 4 * len(NORMALS) or errors:
        raise RuntimeError((len(result), errors))
    return result


def compare(old, new):
    rows = []
    for key, cur in sorted(new.items()):
        prev = old[key]
        lag = prev['armAt'] - prev['visibleAt']
        if lag <= 0 or prev['hand'] >= 0 or cur['events'] != prev['events']:
            raise ValueError(('unexpected baseline or changed timing', prev, cur))
        # The terrace applies perspective to headIcon after InkStage.lateUpdate.
        # Report the actual draw-space offset separately for onset and follow.
        if (cur['armAt'] != cur['visibleAt'] or cur['raised'] != cur['samples'] or
                cur['firstError'] >= .5 or cur['laterError'] >= .5):
            raise ValueError(('not aligned', cur))
        rows.append(dict(id=cur['id'], name=cur['name'], turn=cur['turn'], speed=cur['speed'],
                         mode=cur['mode'], frame=cur['visibleAt'], oldLag=lag, hand=cur['hand'],
                         onsetError=cur['firstError'], followError=cur['laterError'],
                         shoulder=cur['shoulder'], elbow=cur['elbow'], wrist=cur['wrist'], prop=cur['prop']))
    return dict(heroes=len(NORMALS), cases=len(rows), fps=60, afterDraw=True,
                oldEarly=sum(r['oldLag'] > 0 for r in rows), aligned=len(rows),
                lineFrames=sum(r['samples'] for r in new.values()),
                maxOnsetError=max(r['firstError'] for r in new.values()),
                maxFollowError=max(r['laterError'] for r in new.values()),
                maxCanvasPixels=max(max(r['firstError'],r['laterError'])*r['scale'] for r in new.values()),
                legend='从前摇起计帧。frame 为抬手、连线、扣血和斩痕同帧，oldLag 为旧版抬手晚于连线的帧数。骨骼数组为骨架空间 x、y、角度。onsetError、followError 分别为首帧和后续帧的最大握持点偏差，单位为设计坐标。',
                samples=rows)


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', args=['--enable-unsafe-swiftshader'])
        old = measure(browser, os.environ['INK_BASE_URL'], [])
        new = measure(browser, os.environ['INK_URL'], [])
        browser.close()
    report = compare(old, new)
    dest = Path(os.environ.get('INK_POSE_OUTPUT', Path(__file__).resolve().parents[1] / 'poses.json'))
    dest.write_text(json.dumps(report, ensure_ascii=False, separators=(',', ':'))+'\n', encoding='utf-8')
