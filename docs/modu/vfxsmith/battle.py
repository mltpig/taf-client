"""Capture battle actions from the built client. Skip quiet intervals between the selected waves."""
import base64, json, os, subprocess, wave
from pathlib import Path
import numpy as np
from imageio_ffmpeg import get_ffmpeg_exe
from playwright.sync_api import sync_playwright
root=Path.cwd()
out=Path(__file__).resolve().parent
work=Path(os.environ['INK_CAPTURE'])
work.mkdir(exist_ok=True)
url=os.environ.get('BRUSH_URL','http://127.0.0.1:18473/')
cases=[(1,1,165),(7,1,165),(5,1,165),(9,1,165)]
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
        const brush={chapter,team:({1:[10001,10010,10006,10007],7:[10023,10009,10027,10018],
            5:[10002,10010,10025,10030],9:[10017,10021,10019,10029]})[chapter],pact:'none'}
        mod('GameUtils').loadScene({name:'pve',type:1,mapId:String(book.mapId),waveId:String(book.waveId),customData:{brush}})
    }""",dict(chapter=chapter))
    page.wait_for_function("()=>!!scene()?.hud")
    page.mouse.click(20,300)
    page.evaluate("""({waveNo})=>{
        const s=scene()
        s.deploy(6)
        s.startFight()
        if(!s.started)throw Error('start blocked')
        s.queue[0].hp=100000
        for(const h of s.heroes)s.rage(h,h._skill.getMaxRage()+1)
        window.choose=()=>{
            const sheet=s.hud.sheet?.getChildByName('paper')
            const btn=sheet?.getChildByName('brushLearn0')||sheet?.getChildByName('brushStyle0')||sheet?.getChildByName('brushRest')
            if(!btn)throw Error('Unknown pause')
            btn.emit('click')
        }
    }""",dict(waveNo=waveNo))
    result=page.evaluate(r"""async ({frames})=>{
        const s=scene(),fm=s.fm,c=cc.game.canvas
        const buf=window.buf=[],samples=[]
        let frame=0,waiting=0
        const paint=__require('InkTheatre').default,original=paint.cue
        paint.cue=function(stage,id,beat,...args){
            if(beat==='release'||beat==='passive')samples.push([frame,id,beat])
            return original.call(this,stage,id,beat,...args)
        }
        cc.director.on(cc.Director.EVENT_BEFORE_UPDATE,()=>{cc.director._deltaTime=1/30})
        const atStart=s.kills
        return new Promise((resolve,reject)=>{
            const timeout=setTimeout(()=>reject(Error('capture stalled at '+frame)),45000)
            const draw=()=>{
                if(s.fm.isPause&&!s.ended&&++waiting>24){choose();waiting=0}
                if(frame===36){
                    const foe=s.enemies.find(m=>!m.isDead)
                    if(foe)for(const h of s.heroes)if(h._skill.isFull())s.pressSkill(h,cc.v2(foe.node.x,foe.node.y))
                }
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
    assert result['samples'],result
    print(chapter,result['wave'],result['kills'],len(result['samples']),flush=True)
    for first in range(0,frames,12):
        for j,frame in enumerate(page.evaluate("i=>buf.slice(i,i+12)",first)):
            (work/f'{first+j:03d}.jpg').write_bytes(base64.b64decode(frame))
    page.close()
    ff('-framerate',30,'-i',work/'%03d.jpg','-frames:v',frames,'-c:v','libx264','-preset','fast','-crf',18,
       '-pix_fmt','yuv420p',work/f'part{chapter}.mp4')
    (work/f'stats{chapter}.json').write_text(json.dumps(result))
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
    for case in cases:
        if not (work/f'part{case[0]}.mp4').exists():capture(browser,*case)
    browser.close()
(work/'clips.txt').write_text(''.join(f"file 'part{c[0]}.mp4'\n" for c in cases))
(out/'battle.json').write_text(json.dumps([json.loads((work/f'stats{c[0]}.json').read_text()) for c in cases],indent=2))
ff('-f','concat','-safe','0','-i',work/'clips.txt','-c','copy','-movflags','+faststart',out/'battle.mp4')
