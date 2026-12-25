"""Record the real Brush fire spell and observe any radius guides it leaves on hit."""
from pathlib import Path
import os,json,base64
from playwright.sync_api import sync_playwright
work=Path(os.environ['INK_CAPTURE'])
work.mkdir(exist_ok=True)
def capture(browser,label):
    url=os.environ['INK_'+label.upper()].rstrip('/')+'/'
    p=browser.new_page(viewport={'width':1280,'height':720},has_touch=True)
    errors=[]
    p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
    p.on('pageerror',lambda e:errors.append(e.stack[:400]))
    p.goto(url)
    p.wait_for_function("window.__require && __require('HeroManager').default.heroData.length===19 && __require('AssetManager').default.getPrefab('awardPanel')")
    p.evaluate("""()=>{
        const mod=k=>__require(k).default
        mod('PlayerManager').initOutLine()
        window.scene=()=>mod('GameManager').getFM()?.brush
        const book=__require('BrushTypes').books[0]
        const brush={chapter:1,team:[10006,10025,10027,10004],pens:['wall','prison'],pact:'none'}
        mod('GameUtils').loadScene({name:'pve',type:1,mapId:String(book.mapId),waveId:String(book.waveId),customData:{brush}})
    }""")
    p.wait_for_function('()=>!!scene()?.hud')
    p.mouse.click(20,300)
    result=p.evaluate("""async()=>{
        const s=scene(),fx=s.fm.ink,c=cc.game.canvas,h=s.heroes[0]
        s.automatic=false;s.startFight();s.auto(false)
        if(!s.started)throw Error('start blocked')
        for(const m of s.queue.slice(0,5))m.hp=100000
        s.rage(h,h._skill.getMaxRage()+1)
        const guide=s.effects.guide,circle=guide.circle
        const clips=__require('SmithFrames').clips
        const stats={rings:0,fireHits:0,fireFrames:0,comboFrames:0,firstHit:-1,altarFrames:0,
             native:[clips.altar.w,clips.altar.h],patch:[clips.fire.w,clips.fire.h],circleFrames:0}
        let draws=0,n=0,waiting=0,begun=false,seed=7154
        const old=fx.hit
        fx.hit=function(id,...args){
            if(+id===100062){stats.fireHits++;if(stats.firstHit<0)stats.firstHit=n}
            return old.call(this,id,...args)
        }
        guide.circle=function(...args){draws++;return circle.apply(this,args)}
        const launcher=__require('LaunchCircleActor').default.prototype,original=launcher.createBullet
        launcher.createBullet=function(...args){
            const random=Math.random
            Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
            try{return original.apply(this,args)}finally{Math.random=random}
        }
        window.shots=[]
        cc.director.on(cc.Director.EVENT_BEFORE_UPDATE,()=>{cc.director._deltaTime=1/60})
        return new Promise((resolve,reject)=>{
            const draw=()=>{
                if(!begun){
                    const alive=s.enemies.filter(e=>!e.isDead&&e.node.y<0&&e.node.x>-430)
                    if(++waiting>550){cc.director.off(cc.Director.EVENT_AFTER_DRAW,draw);return reject(Error('empty stage'))}
                    if(!alive.length)return
                    const d=e=>Math.hypot(e.node.x+120,e.node.y*1.7)
                    const foe=alive.sort((a,b)=>d(a)-d(b))[0]
                    s.hud.bottom.getChildByName('brushRow0').getChildByName('brushSkill0').emit('click')
                    if(s.hud.tool.skill!==h)return reject(Error('hero not selected'))
                    s.hud.select({})
                    s.pressSkill(h,cc.v2(foe.node.x,foe.node.y))
                    begun=true;draws=0
                }
                if(fx.wake.theatre.active.some(a=>a.design.key==='altar'))stats.altarFrames++
                if(s.arts.patches.length)stats.comboFrames++
                const active=s.effects.marks.some(m=>m.kind==='wildfire')
                if(active)stats.fireFrames++
                if(stats.firstHit>=0&&draws){stats.circleFrames++;stats.rings+=draws}
                draws=0
                shots.push(c.toDataURL('image/jpeg',.98).split(',')[1])
                if(++n===150){
                    cc.director.off(cc.Director.EVENT_AFTER_DRAW,draw)
                    s.fm.pauseGame();resolve(stats)
                }
            }
            cc.director.on(cc.Director.EVENT_AFTER_DRAW,draw)
        })
    }""")
    print(label,result,errors,flush=True)
    assert not errors and result['fireHits'] and result['altarFrames']>15 and result['comboFrames']>15
    for i in range(0,150,12):
        for j,img in enumerate(p.evaluate('i=>shots.slice(i,i+12)',i)):
            (work/f'{label}-{i+j:03d}.jpg').write_bytes(base64.b64decode(img))
    p.close()
    return result
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    data={key:capture(browser,key) for key in ['before','after']}
    browser.close()
    assert data['before']['circleFrames']>0 and not data['after']['rings']
    assert data['before']['fireFrames']>15 and data['after']['fireFrames']==0
    assert data['before']['fireHits']==data['after']['fireHits']
    (work/'fire.json').write_text(json.dumps(data,indent=2)+'\n')
