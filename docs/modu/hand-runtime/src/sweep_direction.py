"""顾雁行「风卷千重」八向回归。INK_OLD_URL、INK_URL 分别指向两份 Web Mobile 调试包。

沿用 lifecycle.SWORD_FORMS 的扇形内外五个靶子，沿瞄准方向转动整组目标。
每次发射手动推进 PVE 队列，隔离走位及自动普攻。检验真实碰撞、逐次扣血、
图集帧和舞台变换。角度表示屏幕上从上向下的轴偏向右边多少度。
"""
import json
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

from direct import SETUP
from rain import battle


PROBE = r"""upright => {
    const scene=fm.pveScene, hero=scene.heros.find(h=>+h.pid===10007)
    const theatre=fx.wake.theatre, collision=cc.director.getCollisionManager()
    const {clips,registration}=__require('SmithFrames'), {pixelFrame}=__require('PixelClips')
    const {DS}=__require('Global'), skill=hero._addition.getSkillData('100072')
    const keys=['sickle','sickle2','sickle3','sickle4','sickle5']
    const times=JSON.parse(skill.hurtTime)
    const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
    const round=x=>Math.round(x*10000)/10000
    let q,frame
    const check=(ok,msg,data)=>{
        if(!ok)throw Error([upright?'new':'old',q?.direction,q?.speed,frame,msg,JSON.stringify(data)].join(' '))
    }
    check(+hero.initiativeSkill===100072 && skill.type===9 && skill.atk===.8 &&
        same(JSON.parse(skill.dragData),[500,60]) && same(times,[0,.2,.4,.6,.8]) &&
        collision.enabled,'skill or collision',skill)
    const watch=(o,k,after)=>{
        const fn=o[k]
        o[k]=function(...args){
            const value=fn.apply(this,args)
            after(value,...args)
            return value
        }
    }
    const stage=fm.stageDatas[8], places=[[115,0],[206,82],[100,143],[-125,0],[680,0]]
    const units=places.map((_,i)=>{
        scene.createMonster({id:'50003',rate:stage.hp_rate,level:stage.lv,pathId:'80001'})
        const m=scene.monsters.at(-1)
        watch(m.node,'emit',(_,e)=>{if(q && e==='ink-hit')q.signals.push([frame,i])})
        return m
    })
    const hp=()=>units.map(m=>DS(m._realValue.realFight.hp))
    const live=new Map()
    watch(scene,'createBullet',(b,d)=>{
        if(+d.id!==100072)return
        q.bullets++
        watch(b,'bulletEnd',()=>q.pulses.push(frame))
    })
    watch(fx,'hit',(_,id,n)=>{
        if(+id===100072)q.hits.push([frame,units.findIndex(m=>m.node===n)])
    })
    const measure=(a,stroke)=>{
        const n=a.node, {key}=stroke, c=clips[key], [ax,ay]=registration[key]
        const top=n.convertToWorldSpaceAR(cc.v2(0,n.height*(1-ay)))
        const foot=n.convertToWorldSpaceAR(cc.v2(0,-n.height*ay))
        const angle=round(Math.atan2(foot.x-top.x,top.y-foot.y)*180/Math.PI)
        const err=Math.hypot(n.x-q.pin[0],n.y-q.pin[1])
        check(n.scaleX===q.sign && n.scaleY===1 && Math.abs(n.anchorX-ax)<1e-6 &&
            Math.abs(n.anchorY-ay)<1e-6 && Math.abs(n.width/n.height-c.w/c.h)<.001,
            'mirror / anchor / ratio',[key,n.scaleX,n.scaleY,n.anchorX,n.anchorY,ax,ay])
        check(err<=.71,'contact anchor',[key,n.x,n.y,q.pin])
        check(Math.abs(angle-q.expected)<.001 && (!upright || n.angle===0),
            'world axis',[key,angle,n.angle,q.expected])
        check(same(stroke.at,[n.x,n.y]),'drifting contact',key)
        stroke.angle=angle
        q.maxError=Math.max(q.maxError,err)
    }
    watch(theatre,'place',(a,d)=>{
        if(+d.skill!==100072 || d.beat!=='sweep')return
        check(a && d.move==='wave' && a.node.parent===theatre.front,'missing wave',d)
        const stroke={frame,key:d.key,at:[a.node.x,a.node.y],poses:[]}
        live.set(a,stroke)
        q.strokes.push(stroke)
        measure(a,stroke)
    })
    mod('PlayerManager')._isForbidNumber=true
    fm.resumeGame()
    const rows=[]
    for(const speed of [1,2])for(const [direction,x,y] of [
        ['E',1,0],['NE',1,1],['N',0,1],['NW',-1,1],
        ['W',-1,0],['SW',-1,-1],['S',0,-1],['SE',1,-1]
    ]){
        const length=Math.hypot(x,y),dt=speed/60
        const point=(u,v)=>cc.v2(hero.node.x+(u*x-v*y)/length,hero.node.y+(u*y+v*x)/length)
        const aim=point(320,0), center=point((115+Math.hypot(206,82))/2,0)
        units.forEach((m,i)=>{
            m._realValue.changeHp(DS(m._realValue.realFight.maxHp))
            m.node.setPosition(point(...places[i]))
        })
        fm.setTimeScale(speed)
        fx.lateUpdate(1/60)
        live.clear()
        q={direction,speed,sign:x<0?-1:1,pin:[center.x,center.y],maxError:0,
            expected:upright?0:y*(x<0?-45:x>0?45:90),
            pulses:[],signals:[],hits:[],losses:[],strokes:[],bullets:0}
        check(DS(fm.gameSpeed)===speed && fx.visible,'speed / effects')
        let prev=hp()
        frame=0
        hero.addLaunchStart('100072',aim)
        for(frame=1;frame<=2/dt;frame++){
            scene.advanceUnits(scene.bullets,dt)
            collision.update(dt)
            scene.advanceUnits(scene.launchs,dt)
            scene.advanceUnits(scene.hurtRects,dt)
            fx.lateUpdate(1/60)
            const next=hp(),loss=next.map((h,i)=>round(prev[i]-h))
            if(loss.some(Boolean))q.losses.push([frame,...loss])
            prev=next
            for(const a of theatre.active){
                if(+a.design.skill!==100072 || a.design.beat!=='sweep')continue
                const stroke=live.get(a), {key,poses}=stroke
                measure(a,stroke)
                const f=a.sprite.spriteFrame, frames=clips[key].frames
                const index=frames.findIndex((_,i)=>pixelFrame(theatre.tex,key,(i+.5)/frames.length)===f)
                check(index>=0,'wrong frame',key)
                if(a.node.activeInHierarchy && a.node.opacity>0 && f.getRect().width>1 && !poses.includes(index))
                    poses.push(index)
            }
        }
        check(q.bullets===1 && q.pulses.length===5 && q.strokes.length===5 &&
            q.hits.length===10 && same(q.hits,q.signals) && q.losses.length===5,'counts',q)
        for(const [i,t] of q.pulses.entries()){
            const stroke=q.strokes[i],loss=q.losses[i]
            const targets=q.hits.filter(([f])=>f===t).map(([,j])=>j).sort()
            check(t>0 && Math.abs((t-1)*dt-times[i])<=dt+.0001 && stroke.frame===t &&
                stroke.key===keys[i] && stroke.poses.length>1,'step timing / clip',q)
            check(same(targets,[0,1]) && loss[0]===t && loss.slice(1).every((d,j)=>j<2?d>0:d===0),
                'sector / damage',q)
        }
        check(!theatre.active.length && !scene.bullets.length && !scene.launchs.length,'cleanup')
        rows.push(q)
        q=null
        // Normal frames drain deferred component removals before reuse of the
        // pooled bullet node. The synchronous PVE stepping above skips this.
        cc.Object._deferredDestroy()
    }
    return rows
}"""


def run(browser, url, upright):
    errors = []
    page = battle(browser, url, errors)
    try:
        page.evaluate(SETUP, [10007])
        rows = page.evaluate(PROBE, upright)
        if errors:
            raise AssertionError(errors)
        return rows
    finally:
        page.close()


def compare(old, new):
    if len(old) != 16 or len(new) != 16:
        raise AssertionError('expected 8 directions at each speed')
    cases = []
    for prior, current in zip(old, new):
        def strip_angles(row):
            return {**row, 'expected': None,
                    'strokes': [{**s, 'angle': None} for s in row['strokes']]}
        if strip_angles(prior) != strip_angles(current):
            raise AssertionError((prior, current))
        strokes = current['strokes']
        cases.append(dict(direction=current['direction'], speed=current['speed'],
                          oldDegrees=[s['angle'] for s in prior['strokes']],
                          degrees=[s['angle'] for s in strokes], scaleX=current['sign'],
                          anchor=strokes[-1]['at'], pinError=round(current['maxError'], 5),
                          frames=current['pulses'], damage=[v[1:3] for v in current['losses']],
                          poses=[len(s['poses']) for s in strokes]))
    return dict(skill=100072, hz=60, targets=['axis', 'inside', 'outside', 'behind', 'far'],
                clips=[s['key'] for s in new[0]['strokes']], damageTargets=[0, 1],
                compared=['pulses', 'hits', 'signals', 'damage', 'anchors', 'poses'],
                maxPinError=round(max(c['maxError'] for c in new), 5),
                pulses=sum(len(c['pulses']) for c in new), hits=sum(len(c['hits']) for c in new),
                cases=cases)


if __name__ == '__main__':
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel='chrome', args=['--enable-unsafe-swiftshader'])
        try:
            before = run(chrome, os.environ.get('INK_OLD_URL', 'http://127.0.0.1:19971/'), False)
            after = run(chrome, os.environ.get('INK_URL', 'http://127.0.0.1:19994/'), True)
            report = compare(before, after)
        finally:
            chrome.close()
    output = Path(os.environ.get('INK_SWEEP_OUTPUT', Path(__file__).resolve().parents[1] / 'sweep-direction.json'))
    output.write_text(json.dumps(report, ensure_ascii=False, separators=(',', ':')) + '\n')
    print(len(report['cases']), 'cases,', report['pulses'], 'pulses,', report['hits'], 'hits')
