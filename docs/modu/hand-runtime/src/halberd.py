"""Wen Jiuzhang's native basic attack in the real Creator battle.

INK_BEFORE / INK_AFTER point to builds with identical NativeArts rules.
Only the second canvas is recorded. Two stationary targets stay in range
and normal targeting and damage run automatically at 60 Hz.
"""
import base64
import hashlib
import json
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from imageio_ffmpeg import get_ffmpeg_exe
from playwright.sync_api import sync_playwright


OUT = Path(__file__).resolve().parents[1]
URLS = (os.getenv("INK_BEFORE", "http://127.0.0.1:19942/"),
        os.getenv("INK_AFTER", "http://127.0.0.1:19943/"))
FPS = 27
START = 73
END = 218

RUN = r"""async ({record, start, end}) => {
    const s=scene(), fm=s.fm, fx=fm.ink, theatre=fx.wake.theatre
    const {ATTRTYPE}=__require('FightEnum'), {ES}=__require('Global')
    const {clips,autoClips}=__require('SmithFrames'), {pixelFrame}=__require('PixelClips')
    const check=(yes,message)=>{if(!yes)throw Error(message)}
    const wrap=(o,k,fn)=>{
        const old=o[k]
        o[k]=function(...args){const r=old.apply(this,args);fn(r,...args);return r}
    }
    let seed=1247, frame=0
    // Separate gameplay rolls from the renderer and object allocations.
    for(const key of ['random1','random2']){
        const g=__require('Global'),roll=g[key]
        g[key]=function(...args){
            const keep=Math.random
            Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
            try{return roll.apply(this,args)}finally{Math.random=keep}
        }
    }
    const player=mod('PlayerManager'), id=100191, seat=s.towers[2]
    player._isForbidNumber=true
    s.createHero(mod('HeroManager').getHeroDataById(10019),seat.pos,seat.index)
    check(!fm.brush&&s.heros.length===1,'Expected an isolated classic hero')
    const h=s.heros[0], caster=h.node
    const skill=h._addition.getSkillData(String(id))
    check(+h.normalSkill===id && skill.atk===1.4 && skill.range===320 &&
        skill.campType==='[1]' && skill.type===1 && skill.hurtRect==='[]','NativeArts rules missing')
    // Keep the scene's targeting, animation, clocks and collision system.
    // Suppress only additional wave spawns and automatic ultimate casts.
    s.startFight()
    s.updateMonster=()=>{}
    h._auto.auto=false
    fm.setTimeScale(1)
    const xy=n=>[n.x,n.y]
    const world=n=>n.convertToWorldSpaceAR(cc.v2())
    const combat={hero:+h.pid,normal:id,range:skill.range,factor:skill.atk,attack:h._realValue.getUseAttr(ATTRTYPE.attack),
        caster:xy(caster),targets:[],casts:[],launches:[],projectiles:[],hpChanges:[],signals:[],hits:[],areas:0}
    const art={style:autoClips[id].style,table:JSON.stringify(clips),events:[],layers:{},paired:[],maxCentreError:0}
    const hp=m=>m._realValue.getUseAttr(ATTRTYPE.hp)
    for(const [i,[dx,dy]] of [[56,0],[117,0]].entries()){
        s.createMonster({id:'50003',rate:ES(1),level:ES(1),pathId:'80001'})
        const m=s.monsters[s.monsters.length-1]
        m.node.setPosition(caster.x+dx,caster.y+dy)
        m._realValue.resetUseAttr(ATTRTYPE.speed,0)
        combat.targets.push({index:i,id:50003,pos:xy(m.node),startHp:hp(m)})
        const hurt=m._hurtDeal, original=hurt.addHurt
        hurt.addHurt=function(def,...args){
            const before=hp(m)
            const r=original.call(this,def,...args)
            if(before!==hp(m))combat.hpChanges.push([frame,+def.id,i,before-hp(m)])
            return r
        }
        m.node.on('ink-hit',()=>combat.signals.push([frame,i]))
    }
    wrap(fx,'cast',(_,skill,owner)=>combat.casts.push([frame,+skill,...xy(owner)]))
    wrap(s,'createLaunch',(_,data)=>combat.launches.push([frame,+data.bAttr.id,s.monsters.indexOf(data.target)]))
    wrap(s,'createBullet',(_,data)=>combat.projectiles.push([frame,+data.id]))
    wrap(s,'createHurtRects',()=>combat.areas++)
    wrap(fx,'hit',(_,skill,p)=>combat.hits.push([frame,+skill,s.monsters.findIndex(m=>m.node===p),...xy(p)]))
    wrap(theatre,'place',(a,d)=>{
        if(d.skill===id&&a)art.events.push([frame,d.key,d.move,d.beat])
    })
    const canvas=cc.game.canvas, crop=document.createElement('canvas')
    crop.width=768;crop.height=432
    const origin=world(caster),v=cc.view.getViewportRect()
    const left=Math.round(v.x+(origin.x+30)*cc.view.getScaleX()-crop.width/2)
    const top=Math.round(canvas.height-v.y-(origin.y+10)*cc.view.getScaleY()-crop.height/2)
    art.camera={canvas:[canvas.width,canvas.height],crop:[left,top,crop.width,crop.height]}
    const ctx=crop.getContext('2d')
    window.take=[]
    cc.director.on(cc.Director.EVENT_BEFORE_UPDATE,()=>{cc.director._deltaTime=1/60})
    await new Promise((resolve,reject)=>{
        const inspect=()=>{
            try {
                let layers=0
                for(const a of theatre.active){
                    const {skill,key,move,beat}=a.design
                    if(skill!==id)continue
                    const n=a.node, sp=a.sprite, c=clips[key]
                    const data=art.layers[key]||(art.layers[key]={plane:n.parent===theatre.back?'back':'front',
                        z:n.parent.zIndex,samples:0,visible:0,poses:[]})
                    if(move==='orbit'){
                        const far=key==='orbitFar'
                        check((far||key==='wave_100191') && a.follow===h && a.uid===h.uid,'Incorrect orbit owner')
                        check(n.parent===(far?theatre.back:theatre.front)&&
                            theatre.back.zIndex<caster.zIndex&&caster.zIndex<theatre.front.zIndex,'Invalid depth order')
                        const p=world(n), q=world(caster)
                        art.casterZ=caster.zIndex
                        art.maxCentreError=Math.max(art.maxCentreError,Math.hypot(p.x-q.x,p.y-q.y))
                        layers++
                    }else if(record&&beat==='swift')throw Error('Unexpected travelling basic attack')
                    const pose=c.frames.findIndex((_,i)=>pixelFrame(fx.tide.tex,key,(i+.5)/c.frames.length)===sp.spriteFrame)
                    check(pose>=0,'Unknown animation pose')
                    data.samples++
                    if(n.activeInHierarchy && n.opacity>3 && sp.spriteFrame.getRect().width>1){
                        data.visible++
                        if(!data.poses.includes(pose))data.poses.push(pose)
                    }
                }
                if(layers){check(layers===2,'Partial orbit');art.paired.push(frame)}
                if(record && frame>=start){
                    ctx.drawImage(canvas,left,top,crop.width,crop.height,0,0,crop.width,crop.height)
                    take.push(crop.toDataURL('image/png').split(',')[1])
                }
                if(++frame===end){cc.director.off(cc.Director.EVENT_AFTER_DRAW,inspect);fm.pauseGame();resolve()}
            }catch(e){cc.director.off(cc.Director.EVENT_AFTER_DRAW,inspect);reject(e)}
        }
        cc.director.on(cc.Director.EVENT_AFTER_DRAW,inspect)
    })
    check(s.monsters.length===2,'Unexpected ambient target')
    s.monsters.forEach((m,i)=>{
        combat.targets[i].endHp=hp(m)
        check(xy(m.node).every((x,j)=>x===combat.targets[i].pos[j]),'Target moved')
    })
    return {combat,art}
}"""


def capture(browser, source, record):
    page = browser.new_page(viewport=dict(width=4320, height=2700))
    errors = []
    page.on("pageerror", lambda e: errors.append(e.stack[:400]))
    url = source.rstrip("/") + "/"
    page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
    page.goto(url)
    page.wait_for_function("""window.__require && __require('HeroManager').default.heroData.length===19 &&
        __require('AssetManager').default.getPrefab('awardPanel')""")
    page.evaluate("""()=>{
        window.mod=n=>__require(n).default
        const p=mod('PlayerManager')
        p.initOutLine()
        if(!p.getHeroData(10019))p._heroData.push({...p.getHeroData('10001'),id:'10019'})
        window.scene=()=>mod('GameManager').getFM()?.pveScene
        mod('GameUtils').loadScene({name:'pve',type:1,mapId:'100001',waveId:'60101'})
    }""")
    page.wait_for_function("""scene()?.towers?.length>=4 && scene().fm.ink?.tide?.flowing &&
        scene().fm.ink.tide.extra && scene().fm.ink.wake.theatre.tex""")
    data = page.evaluate(RUN, dict(record=record, start=START, end=END))
    assert not errors, errors
    art = data['art']
    art['frameTableHash'] = hashlib.sha256(art.pop('table').encode()).hexdigest()
    print(art['style'], data['combat'], art['layers'], flush=True)
    frames = []
    if record:
        for n in range(0, END-START, 12):
            frames.extend(base64.b64decode(v) for v in page.evaluate("n=>take.slice(n,n+12)", n))
    page.close()
    return data, frames


def main():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--enable-unsafe-swiftshader"])
        old, _ = capture(browser, URLS[0], False)
        new, frames = capture(browser, URLS[1], True)
        browser.close()
    combat, art = new['combat'], new['art']
    assert combat == old['combat'], 'Gameplay diverged between builds'
    assert art['style'] == 'orbit' and old['art']['style'] == 'arc'
    assert len(frames) == END-START
    assert not combat['areas'] and len(combat['casts']) == 2
    assert [a[1] for a in combat['casts']] == [100191]*2
    assert len(combat['projectiles']) == len(combat['signals']) == len(combat['hpChanges']) == 2
    assert [x[:3] for x in combat['hits']] == [x[:3] for x in combat['hpChanges']]
    assert [x[2] for x in combat['launches']] == [x[2] for x in combat['hits']] == [0,0]
    assert combat['targets'][1]['startHp'] == combat['targets'][1]['endHp']
    assert art['maxCentreError'] < .001 and len(art['paired']) >= 8
    for key in ('orbitFar', 'wave_100191'):
        assert len(art['layers'][key]['poses']) >= 2
        assert [v[0] for v in art['events'] if v[1] == key] == [v[0] for v in combat['projectiles']]
    ffmpeg = get_ffmpeg_exe()
    with TemporaryDirectory() as directory:
        clip = Path(directory)/'halberd.mp4'
        subprocess.run([ffmpeg, '-loglevel', 'error', '-xerror', '-f', 'image2pipe',
            '-framerate', str(FPS), '-i', 'pipe:0', '-an', '-c:v', 'libx264', '-crf', '13',
            '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(clip)],
            input=b''.join(frames), check=True)
        movie = clip.read_bytes()
    result = dict(scene='Classic 100001 / 60101, two level-one stationary 50003 targets, no ambient waves, '
                  'auto-targeted basics only, hidden damage numbers, 0-based game frames.',
                  sourceHz=60, startFrame=START, frameCount=len(frames), fps=FPS,
                  speed=FPS/60, sha256=hashlib.sha256(movie).hexdigest(),
                  matchedGameplay=True, combat=combat, before=old['art'], after=art)
    (OUT/'halberd.mp4').write_bytes(movie)
    (OUT/'halberd.json').write_text(json.dumps(result, indent=2, ensure_ascii=False)+'\n')
    print("Verified",len(frames),"frames,",len(art['paired']),"paired samples",flush=True)


if __name__ == '__main__':
    main()
