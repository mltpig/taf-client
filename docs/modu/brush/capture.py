"""Capture actions and foley from the built client. Skip quiet intervals between the selected waves."""
import base64, json, os, subprocess, wave
from pathlib import Path
import numpy as np
from imageio_ffmpeg import get_ffmpeg_exe
from playwright.sync_api import sync_playwright
root=Path.cwd()
out=root/'docs/modu/brush'
import tempfile
work=Path(tempfile.mkdtemp(prefix='modu-brush-'))
work.mkdir(exist_ok=True)
url=os.environ.get('BRUSH_URL','http://127.0.0.1:18473/')
cases=[(1,1,195),(4,5,150),(7,9,150),(5,12,150),(9,18,255)]
def ff(*args):
    subprocess.run([get_ffmpeg_exe(),'-loglevel','error','-y',*map(str,args)],check=True)
def capture(browser,chapter,waveNo,frames):
    page=browser.new_page(viewport={'width':1280,'height':720},has_touch=True)
    errors=[]
    page.on("pageerror",lambda e:errors.append(e.message))
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
    page.goto(url)
    page.wait_for_function("window.__require && window.cc && cc.director.getScene()?.name==='login' && __require('HeroManager').default.heroData.length===19 && __require('AssetManager').default.getPrefab('awardPanel')")
    page.evaluate("""({chapter})=>{
        window.mod=k=>__require(k).default
        mod('PlayerManager').initOutLine()
        window.scene=()=>mod('GameManager').getFM()?.brush
        const book=__require('BrushTypes').books[chapter-1]
        const brush={chapter,team:[10001,10010,10006,10007],pact:'none'}
        mod('GameUtils').loadScene({name:'pve',type:1,mapId:String(book.mapId),waveId:String(book.waveId),customData:{brush}})
    }""",dict(chapter=chapter))
    page.wait_for_function('()=>scene()?.hud')
    page.evaluate("""({waveNo})=>{
        const s=scene()
        if(waveNo>1)s.startFight()
        window.choose=()=>{
            const sheet=s.hud.sheet?.getChildByName('paper')
            const button=['brushLearn0','brushStyle0','brushRest'].map(id=>sheet?.getChildByName(id)).find(Boolean)
            if(button)button.emit('click')
        }
    }""",dict(waveNo=waveNo))
    if waveNo>1:
        for _ in range(110):
            ready=page.evaluate("""goal=>{
                const s=scene()
                for(let i=0;i<113&&!s.ended;i++){
                    if(s.fm.isPause)choose()
                    if(s.wave>=goal && s.since>=(goal===18?6.7:3.1))return true
                    s.update(.05)
                    cc.director.getCollisionManager().update(.05)
                }
                if(s.ended)throw Error('Run over '+s.wave)
                return false
            }""",waveNo)
            if ready:break
        assert ready
    result=page.evaluate(r"""async ({frames})=>{
        const s=scene(),fm=s.fm,c=cc.game.canvas
        const buf=window.buf=[],samples=[]
        let frame=0,waiting=0
        const play=cc.audioEngine.play
        cc.audioEngine.play=function(clip,loop,gain,...args){
            const handle=play.call(this,clip,loop,gain,...args)
            const name=clip?.name?.replace(/\.wav$/,'')
            if(handle>=0&&!loop&&fm.foley.clips.has(name))samples.push([frame,name,gain])
            return handle
        }
        cc.director.on(cc.Director.EVENT_BEFORE_UPDATE,()=>{cc.director._deltaTime=1/30})
        const atStart=s.kills
        return new Promise((resolve,reject)=>{
            const timeout=setTimeout(()=>reject(Error('capture stalled at '+frame)),45000)
            const draw=()=>{
                if(s.fm.isPause&&!s.ended&&++waiting>24){choose();waiting=0}
                if(frame===29&&!s.started)s.startFight()
                buf.push(c.toDataURL('image/jpeg',.94).split(',')[1])
                if(++frame===frames){
                    clearTimeout(timeout)
                    cc.director.off(cc.Director.EVENT_AFTER_DRAW,draw)
                    fm.pauseGame()
                    resolve({samples,chapter:s.plan.chapter,wave:s.wave,kills:s.kills-atStart,combos:s.combos})
                }
            }
            cc.director.on(cc.Director.EVENT_AFTER_DRAW,draw)
        })
    }""",dict(frames=frames))
    assert not errors,errors[:2]
    print(chapter,result['wave'],result['kills'],len(result['samples']),flush=True)
    for first in range(0,frames,12):
        for j,frame in enumerate(page.evaluate("i=>buf.slice(i,i+12)",first)):
            (work/f'{first+j:03d}.jpg').write_bytes(base64.b64decode(frame))
    page.close()
    mix=np.zeros(frames*800)
    for index,key,gain in result['samples']:
        with wave.open(str(root/'assets/resources/inkFx/foley'/(key+'.wav')),'rb') as clip:
            a=np.frombuffer(clip.readframes(clip.getnframes()),dtype='<i2')
            dest=mix[index*800:index*800+len(a)]
            dest+=a[:len(dest)]*gain
    mix[-1440:]*=np.linspace(1,0,1440)
    with wave.open(str(work/'mix.wav'),'wb') as clip:
        clip.setparams((1,2,24000,0,'NONE',''))
        clip.writeframes(np.int16(np.tanh(mix/24000)*28500).tobytes())
    ff('-framerate',30,'-i',work/'%03d.jpg','-i',work/'mix.wav','-frames:v',frames,'-c:v','libx264','-preset','fast','-crf',18,
        '-pix_fmt','yuv420p','-c:a','aac','-b:a','96k',work/f'part{chapter}.mp4')
    (work/f'stats{chapter}.json').write_text(json.dumps(result))
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
    for case in cases:
        if not (work/f'part{case[0]}.mp4').exists():capture(browser,*case)
    browser.close()
(work/'clips.txt').write_text(''.join(f"file 'part{c[0]}.mp4'\n" for c in cases))
ff('-f','concat','-safe','0','-i',work/'clips.txt','-c','copy','-movflags','+faststart',out/'ink.mp4')
