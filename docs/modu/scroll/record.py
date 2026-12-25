"""Capture the real Cocos canvas, triggering skills in a disposable offline scene.
Requires playwright, numpy, imageio-ffmpeg and Chrome. The game build is untouched.
"""
import base64, json, os, subprocess, tempfile, wave
from pathlib import Path
import numpy as np
from imageio_ffmpeg import get_ffmpeg_exe
from playwright.sync_api import sync_playwright

out = Path(__file__).parent.resolve()
root = out.parents[2]
work = Path(os.environ.get("SCROLL_CAPTURE") or tempfile.mkdtemp())
work.mkdir(exist_ok=True)
url = os.environ.get("SCROLL_URL", "http://127.0.0.1:18475/")
def table(key):
    return json.loads((root / f'assets/resources/json/static_{key}.json').read_text())
maps={**table("map_data"),**table("special_map_data")}
waves={**table("wave_data"),**table("special_wave_data")}
cases=[
    (100001,[10001,10002,10017,10010]),
    (100002,[10002,10003,10006,10024]),
    (100003,[10010,10016,10001,10017]),
    (100004,[10017,10001,10029,10010]),
    (100005,[10019,10007,10004,10003]),
    (100006,[10010,10019,10017,10001]),
    (10002,[10001,10010,10002,10019]),
    (10006,[10017,10006,10024,10003,10001,10002]),
    (10008,[10019,10001,10010,10017])]
record = r"""async ({options,actors,frames})=>{
    const mod=k=>__require(k).default
    const player=mod('PlayerManager')
    player.initOutLine()
    const c=cc.game.canvas
    const samples=[]
    let frame=0, ready=-1, battle=-1
    const buf=window.buf=[]
    const fire=(s,i)=>{
        const h=s.heros[i]
        const m=s.monsters.find(m=>!m.isDead)
        if(!m || !h)return
        const aim=cc.v2(m.node.x,m.node.y)
        h.addLaunchStart(String(h.data.initiativeSkill), +h.pid===10002?h:aim)
    }
    mod('GameUtils').loadScene(options)
    return new Promise((resolve,reject)=>{
        let timer=setTimeout(()=>reject(new Error('capture timeout '+frame)),35000)
        function tick(){
            const fm=mod('GameManager').getFM()
            const s=fm?.pveScene
            if(!s?.scroll?.paper)return
            if(!frame) {
                const play=cc.audioEngine.play
                cc.audioEngine.play=function(clip,loop,gain,...args){
                    const handle=play.call(this,clip,loop,gain,...args)
                    const name=clip?.name?.replace(/\.wav$/,'')
                    if(handle>=0 && !loop && fm.foley.clips.has(name)) samples.push([frame,name,gain])
                    return handle
                }
                cc.director.on(cc.Director.EVENT_BEFORE_UPDATE,()=>{cc.director._deltaTime=1/60})
            }
            if(frame%2===0)buf.push(c.toDataURL('image/jpeg',.94).split(',')[1])
            if(s.towers.length && ready===-1)ready=frame
            if(ready>=0 && battle<0){
                const i=(frame-ready)/3
                if(Number.isInteger(i)&&i<actors.length){
                    const id=actors[i], t=s.towers[i]
                    if(!player.getHeroData(id))player._heroData.push({...player.getHeroData('10001'),id:String(id)})
                    s.createHero(mod('HeroManager').getHeroDataById(id),t.pos,t.index)
                }
                if(frame-ready>=21){s.startFight();battle=frame}
            }
            if(battle>=0){
                const t=frame-battle
                if(t===38 || t===73 || t===100 || t===128)fire(s,[38,73,100,128].indexOf(t))
            }
            if(++frame===frames){
                clearTimeout(timer)
                cc.director.off(cc.Director.EVENT_AFTER_DRAW,tick)
                fm.pauseGame()
                resolve({samples,ready,battle,entrances:s.scroll.entrances.size,actors:s.heros.length})
            }
        }
        cc.director.on(cc.Director.EVENT_AFTER_DRAW,tick)
    })
}"""
def ff(*args):
    subprocess.run([get_ffmpeg_exe(),'-loglevel','error','-y',*map(str,args)],check=True)
def capture(browser,i,stage,actors):
    frames=228
    data=maps[str(stage)]
    options=dict(type=waves[str(data['waveNormal'])]['pveType'],mapId=stage,waveId=data['waveNormal'],name='pve')
    page=browser.new_page(viewport={'width':1280,'height':720})
    errors=[]
    page.on("pageerror",lambda e: errors.append(e.message))
    page.route("**/api/**",lambda r:r.abort())
    page.goto(url)
    page.wait_for_function("window.__require && __require('HeroManager').default.heroData.length===32")
    result=page.evaluate(record,dict(options=options,actors=actors,frames=frames))
    assert not errors and result['actors']==len(actors),(errors,result)
    print(data['name'],result['entrances'],len(result['samples']),flush=True)
    for first in range(0,frames//2,10):
        for j,frame in enumerate(page.evaluate("i=>buf.slice(i,i+10)",first)):
            (work/f'{first+j:03d}.jpg').write_bytes(base64.b64decode(frame))
    page.close()
    mix=np.zeros(frames*400)
    for index,key,gain in result['samples']:
        with wave.open(str(root/'assets/resources/inkFx/foley'/(key+'.wav')),'rb') as clip:
            a=np.frombuffer(clip.readframes(clip.getnframes()),dtype='<i2')
            dest=mix[index*400:index*400+len(a)]
            dest+=a[:len(dest)]*gain
    mix[-960:]*=np.linspace(1,0,960)
    with wave.open(str(work/'mix.wav'),'wb') as clip:
        clip.setparams((1,2,24000,0,'NONE',''))
        clip.writeframes(np.int16(np.tanh(mix/24000)*28500).tobytes())
    ff('-framerate',30,'-i',work/'%03d.jpg','-i',work/'mix.wav','-c:v','libx264','-preset','fast','-crf',18,
       '-pix_fmt','yuv420p','-c:a','aac','-b:a','96k',work/f'part{i}.mp4')
    (work/f'stats{i}.json').write_text(json.dumps(result))
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
    for i,(stage,actors) in enumerate(cases):
        if not (work/f'part{i}.mp4').exists():
            capture(browser,i,stage,actors)
    browser.close()
(work/'clips.txt').write_text(''.join(f"file 'part{i}.mp4'\n" for i in range(len(cases))))
ff('-f','concat','-safe','0','-i',work/'clips.txt','-c','copy','-movflags','+faststart',out/'nine-scrolls.mp4')
