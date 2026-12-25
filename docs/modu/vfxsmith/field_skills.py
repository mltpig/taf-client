"""Offline Brush scene. Cast through its hero buttons and normal target command."""
from pathlib import Path
import os,json,base64,subprocess
from playwright.sync_api import sync_playwright
from imageio_ffmpeg import get_ffmpeg_exe
out=Path(__file__).resolve().parent
work=Path(os.environ['INK_CAPTURE'])
work.mkdir(exist_ok=True)
url=os.environ['BRUSH_URL']
errors=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    p=browser.new_page(viewport={'width':1280,'height':720},has_touch=True)
    p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
    p.on('pageerror',lambda e:errors.append(e.stack[:400]))
    p.goto(url)
    p.wait_for_function("window.__require && __require('HeroManager').default.heroData.length===19 && __require('AssetManager').default.getPrefab('awardPanel')")
    p.evaluate("""()=>{
        const mod=k=>__require(k).default
        mod('PlayerManager').initOutLine()
        window.scene=()=>mod('GameManager').getFM()?.brush
        const book=__require('BrushTypes').books[0]
        const brush={chapter:1,team:[10027,10024,10004,10002],pens:['wall','prison'],pact:'none'}
        mod('GameUtils').loadScene({name:'pve',type:1,mapId:String(book.mapId),waveId:String(book.waveId),customData:{brush}})
    }""")
    p.wait_for_function('()=>!!scene()?.hud')
    p.mouse.click(20,300)
    p.evaluate("""()=>{
        const s=scene()
        s.deploy(6);s.automatic=false;s.startFight()
        if(!s.started)throw Error('start blocked')
        for(const a of s.queue.slice(0,4))a.hp=100000
        s.auto(false)
        for(const h of s.heroes)s.rage(h,h._skill.getMaxRage()+1)
        window.shots=[]
        window.traces={}
        cc.director.on(cc.Director.EVENT_BEFORE_UPDATE,()=>{cc.director._deltaTime=1/30})
    }""")
    p.wait_for_function("scene().enemies.filter(e=>!e.isDead).length>=4&&!scene().fm.isPause",timeout=12500)
    result=p.evaluate("""async()=>{
        const s=scene(),fx=s.fm.ink,c=cc.game.canvas
        let frame=0
        const log=[]
        return new Promise((resolve,reject)=>{
            const cut=()=>{
                try{
                    for(const a of fx.wake.theatre.active){
                        const k=a.design.key
                        if(!['delayCut','rift','roar'].includes(k)||!a.node.activeInHierarchy||a.node.opacity<5||a.sprite.spriteFrame?.getRect().width<2)continue
                        const r=traces[k]||(traces[k]={first:frame,last:frame})
                        r.last=frame
                    }
                    shots.push(c.toDataURL('image/jpeg',.93).split(',')[1])
                    if([7,84,165].includes(frame)){
                        const i=[7,84,165].indexOf(frame),h=s.heroes[i]
                        const dist=e=>Math.hypot(e.node.x+80,e.node.y*1.65)
                        const foe=s.enemies.filter(e=>!e.isDead).sort((a,b)=>dist(a)-dist(b))[0]
                        const btn=s.hud.bottom.getChildByName('brushRow'+i).getChildByName('brushSkill'+i)
                        btn.emit('click')
                        if(s.hud.tool.skill!==h||!foe)throw Error('selection '+i+' '+h.pid+' '+h._skill.isFull())
                        s.hud.select({})
                        s.pressSkill(h,cc.v2(foe.node.x,foe.node.y))
                        log.push([frame,h.pid,h.initiativeSkill])
                    }
                    if(++frame===228){
                        cc.director.off(cc.Director.EVENT_AFTER_DRAW,cut)
                        s.fm.pauseGame()
                        resolve({log,traces})
                    }
                }catch(e){cc.director.off(cc.Director.EVENT_AFTER_DRAW,cut);reject(e)}
            }
            cc.director.on(cc.Director.EVENT_AFTER_DRAW,cut)
        })
    }""")
    print(result,errors,flush=True)
    assert not errors and all(result['traces'][key]['last']-result['traces'][key]['first']>=13 for key in ('delayCut','rift','roar'))
    for first in range(0,228,12):
        for j,frame in enumerate(p.evaluate('i=>shots.slice(i,i+12)',first)):
            (work/f'{first+j:03d}.jpg').write_bytes(base64.b64decode(frame))
    browser.close()
subprocess.run([get_ffmpeg_exe(),'-loglevel','error','-y','-framerate','30','-i',str(work/'%03d.jpg'),'-frames:v','228','-c:v','libx264','-preset','fast','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',str(out/'field.mp4')],check=True)
(out/'field.json').write_text(json.dumps(result,indent=2)+'\n')
