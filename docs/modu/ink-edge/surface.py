"""Exercise visual dispatch for all damaging rows, then sample the GPU on a paused live puppet."""
import json, os
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[3]
rows=json.loads((root/'assets/resources/json/static_skill.json').read_text()).values()
ids=[r['id'] for r in rows if r['atk']>0]
errors=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1200,'height':750})
    page.on('pageerror',lambda e:errors.append(e.stack[:650]))
    page.on('console',lambda m:errors.append(m.text[:500]) if m.type=='error' and 'net::' not in m.text else None)
    page.route('**/api/**',lambda route:route.abort())
    page.goto(os.environ.get('INK_URL','http://127.0.0.1:18915'))
    page.wait_for_function("window.__require && __require('HeroManager').default.heroData.length>0")
    page.evaluate("""()=>{
        window.mod=name=>__require(name).default
        mod('PlayerManager').initOutLine()
        mod('GameUtils').loadScene({name:'pve',type:1,mapId:100001,waveId:60101})
    }""")
    page.wait_for_function("mod('GameManager').getFM()?.pveScene?.towers?.length>0")
    page.evaluate("""()=>{
        window.fm=mod('GameManager').getFM()
        window.s=fm.pveScene
        window.fx=fm.ink
        s.startFight()
        s.createMonster({id:'50003',rate:s.stageData.hp_rate,level:s.stageData.lv,pathId:'80001'})
        window.actor=s.monsters[0]
        actor.node.setPosition(0,0)
        fm.pauseGame()
    }""")
    page.wait_for_timeout(150)
    results=page.evaluate("""async ids=>{
        const node=actor.node,art=actor.headIcon.getChildByName('inkRig')
        const parts=art.children.filter(n=>n.active).map(n=>n.getComponent(cc.Sprite)||n.getComponent(dragonBones.ArmatureDisplay)).filter(Boolean)
        const original=parts.map(sp=>sp.getMaterial(0))
        const restored=()=>parts.every((sp,i)=>sp.getMaterial(0)===original[i])
        const report={version:cc.ENGINE_VERSION,parts:parts.length,routes:{},samples:{},restores:0}
        if(!parts.length || !fx.surface.effect || !fx.blade.effect)throw Error('missing rig or shader')
        for(const id of ids){
            fx.hit(id,node,id%2===0,17)
            const a=fx.surface.live.get(node)
            if(a.parts.length!==parts.length || !a.parts.every(p=>p.sprite.getMaterial(0)===p.applied &&
                p.applied.effectAsset===fx.surface.effect))throw Error('material mismatch '+id)
            const dye=a.material.getProperty("dye",0)
            const route=['cut','pierce','ice','diffusion','bolt','pressure'][Math.round(dye[3])]
            ;(report.routes[route]??=[]).push(id)
            fx.releaseContact(node)
            if(!restored())throw Error('release '+id)
            report.restores++
        }
        fx.flush()
        const player=mod('PlayerManager')
        const draw=()=>new Promise(ok=>cc.director.once(cc.Director.EVENT_AFTER_DRAW,ok))
        fx.hit(100012,node,true,0)
        const phase=fx.surface.live.get(node).age
        await draw();await draw()
        if(phase!==fx.surface.live.get(node).age)throw Error('paused material advanced')
        player._isForbidEffect=true
        await draw();await draw()
        if(fx.surface.live.size || fx.wake.events.length || !restored())throw Error('toggle left paint')
        player._isForbidEffect=false
        await draw()
        fx.flush()
        report.toggleAndPause=true
        const c=cc.game.canvas,buf=document.createElement('canvas')
        buf.width=buf.height=108
        const ctx=buf.getContext('2d',{willReadFrequently:true})
        const capture=()=>new Promise(ok=>cc.director.once(cc.Director.EVENT_AFTER_DRAW,()=>{
            ctx.drawImage(c,c.width/2-54,c.height/2-54,108,108,0,0,108,108)
            ok(ctx.getImageData(0,0,108,108).data)
        }))
        const delta=(a,b)=>{
            let n=0
            for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>32)n++
            return n
        }
        const base=await capture()
        for(const id of [100012,100172,100102,100062,100242,100292,100192]){
            const color=__require('InkSurface').pigment(id)
            fx.surface.start(node,art,color,id===100012?-.3:id===100172?0:-Math.PI/2,true,.32)
            const a=fx.surface.live.get(node)
            fx.surface.tick(.17*a.life,true)
            const early=await capture()
            fx.surface.tick(.19*a.life,true)
            const late=await capture()
            fx.surface.tick(a.life,true)
            const end=await capture()
            report.samples[id]={first:delta(base,early),second:delta(base,late),moved:delta(early,late),residual:delta(base,end)}
            if(!restored())throw Error('stale sprite '+id)
        }
        // Exercise both mobile display directions and the 24-receiver cap.
        for(let i=0;i<30;i++){
            s.createMonster({id:['50001','50002','50021','50022'][i%4],rate:s.stageData.hp_rate,level:s.stageData.lv,pathId:'80001'})
            const a=s.monsters[s.monsters.length-1]
            a.node.setPosition(125+i*24,90)
            a.headIcon.scaleX=i%2 ? 1 : -1
            fx.hit(100102,a.node,true,-90)
        }
        report.limit=fx.surface.live.size
        await draw()
        fx.flush()
        report.cleared=!fx.surface.live.size && !fx.surface.spare.length && !fx.wake.pending &&
            !fx.blade.pending && !fx.active.length && !fx.contacts.size && restored()
        return report
    }""",ids)
    print(json.dumps(results,ensure_ascii=False))
    browser.close()
    assert not errors,errors[:3]
    assert results['limit']==24 and results['cleared'] and results['restores']==len(ids)
    assert len(results['routes'])==6
    for item in results['samples'].values():
        assert min(item['first'],item['second'],item['moved'])>8 and item['residual']==0,item
    Path(os.environ.get('INK_SURFACE',Path(__file__).with_suffix('.json'))).write_text(json.dumps(results,indent=2))
