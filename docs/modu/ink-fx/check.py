"""Run against an unmodified debug web-mobile build, in a throwaway browser context."""
import json, os
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.getenv('INK_EVIDENCE',Path(__file__).parent))
out.mkdir(exist_ok=True,parents=True)
errors=[]
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1200,'height':750})
    page.on('pageerror',lambda e:errors.append(e.stack[:600]) if len(errors)<12 else None)
    page.on('console',lambda m:print('console',m.text[:260]) if m.type=='error' and 'net::' not in m.text else None)
    page.route("**/api/**",lambda r:r.abort())
    page.goto(os.getenv('INK_URL','http://127.0.0.1:18671'))
    ev=page.evaluate
    wait=lambda s:page.wait_for_function(s,timeout=15000)
    wait("window.__require && __require('HeroManager').default.heroData.length>0")
    ev("""()=>{
        window.mod=k=>__require(k).default
        mod('PlayerManager').initOutLine()
        mod('GameUtils').loadScene({name:'pve',type:1,mapId:100001,waveId:60101})
    }""")
    wait("mod('GameManager').getFM()?.pveScene?.towers?.length>0")
    print(ev("""()=>{
        window.fm=mod('GameManager').getFM()
        window.s=fm.pveScene;window.fx=fm.ink
        return [cc.ENGINE_VERSION,Array.from(fm.inkBullets.keys()),fx.atlas.getSpriteFrames().map(f=>f.name),s.towers.map(t=>[t.index,t.pos.x,t.pos.y]),mod('PlayerManager')._heroData.length]
    }"""))
    assert not errors
    print('resources',ev("""async ()=>{
        window.inventory={}
        for(const [path,type] of [['icon/rune',cc.SpriteFrame],['animation/buff',cc.SpriteAtlas],
            ['animation/hitEffect',cc.SpriteAtlas],['inkFx',cc.SpriteAtlas],['particle',cc.ParticleAsset]]) {
            const list=await new Promise((ok,bad)=>cc.resources.loadDir(path,type,(err,assets)=>err?bad(err):ok(assets)))
            inventory[path]=list.length
        }
        inventory.bullets=fm.inkBullets.size
        inventory.stroke=fx.atlas.getSpriteFrames().length
        inventory.drag=fm.getSpriteAtlasByName('skillDrag').getSpriteFrames().length
        return inventory
    }"""))
    assert ev("inventory['icon/rune']===105 && inventory.bullets===23 && inventory.stroke===64 && inventory.drag===6 && inventory['animation/buff']===26 && inventory['animation/hitEffect']===22")

    print(ev("""()=>{
        window.stats={bullets:{},pulses:{},hits:0,losses:0,angles:[],guards:0,peak:0,reuses:0}
        const seen=new Set()
        const tap=(obj,key,fn)=>{const old=obj[key];obj[key]=function(...args){let v=old.apply(this,args);fn(v,...args);return v}}
        tap(cc.Node.prototype,'emit',(_,name,...args)=>{if(name==='ink-hit'){stats.hits++;if(args.length)stats.badEvent=true}})
        const real=mod('RealValue').prototype
        const change=real.changeHp
        real.changeHp=function(hp){
            const read=()=>__require('Global').DS(this.realFight.hp)
            const prev=read()
            change.call(this,hp)
            if(read()<prev)stats.losses++
        }
        const count=(obj,key)=>obj[key]=(obj[key]||0)+1
        tap(s,'createBullet',(b,d)=>{
            count(stats.bullets,d.id)
            if(seen.has(b.node))stats.reuses++
            seen.add(b.node)
            if(+d.id===100172)tap(b,'bulletStart',()=>stats.angles.push(Math.round(b.node.angle)))
        })
        tap(fx,'pulse',(_,id,p,last,rapid,finale)=>{
            count(stats.pulses,id)
            if(id===100102 && last && finale)stats.iceFinal=(stats.iceFinal||0)+1
            if(id===100021 && rapid)stats.rapid=(stats.rapid||0)+1
        })
        tap(fx,'summon',()=>stats.guards++)
        tap(fx,'stroke',()=>stats.peak=Math.max(stats.peak,fx.active.length))
        window.stepTest=()=>new Promise(resolve=>{
            const a=fx.active[0],age=a.age
            cc.director.once(cc.Director.EVENT_AFTER_DRAW,()=>resolve(a.age-age))
        })
        const player=mod('PlayerManager')
        window.place=(id,i)=>{
            if(!player.getHeroData(id))player._heroData.push({...player._heroData[0],id:String(id)})
            const t=s.towers[i]
            s.createHero(mod('HeroManager').getHeroDataById(id),t.pos,t.index)
        }
        ;[10001,10002,10010,10017].forEach(place)
        s.startFight()
        for(let i=0;i<13;i++){
            s.createMonster({id:'50003',rate:s.stageData.hp_rate,level:s.stageData.lv,pathId:'80001'})
            const target=s.monsters[s.monsters.length-1]
            target.node.setPosition(18+i%5*48,10+Math.floor(i/5)*42)
        }
        window.fire=(i,id,p)=>s.heros[i].addLaunchStart(String(id),p)
        fire(0,100012,cc.v2(350,68))
        fire(1,100022,s.heros[1])
        fire(2,100102,cc.v2(0,0))
        fire(3,100172,cc.v2(380,96))
        return [stats,s.heros.map(h=>h.pid),fx.active.length,s.monsters.length]
    }"""))
    wait('stats.hits>0 && stats.bullets[100102]>=1')
    assert ev('fm.inkBullets.size===23 && fx.atlas.getSpriteFrames().length===64')
    print('pause',ev("""()=>{fm.pauseGame();window.snap=()=>JSON.stringify([fx.active.map(a=>a.age),s.bullets.map(b=>b.node.x),fx.tide?[...fx.tide.live.values()].map(v=>v.cue.x):[]]);window.before=snap();return [stats,fx.active.length,fx.numbers.length,s.heros[1].inkRapid()]}"""))
    page.wait_for_timeout(220)
    assert ev('before===snap() && fm.isPause && s.heros[1].inkRapid()')
    assert ev("!fx.tide || (fx.tide.ready && fx.tide.masks.size===(fx.tide.installBreath?36:4) && (stats.pausedLayers=fx.tide.live.size)>0)")
    page.screenshot(path=out/'volley.png')
    step=ev('()=>{fm.setTimeScale(2);fm.resumeGame();fire(1,100021,s.monsters.find(m=>!m.isDead));return stepTest()}')
    print('2x step',step)
    assert abs(step-2/60)<1e-6
    ev("stats.doubleStep="+str(step))
    ev("fm.pauseGame()")
    # Hide and re-enable the effect layer without unpausing the simulation.
    ev("mod('PlayerManager')._isForbidEffect=true")
    wait('!fx.active.length && fx.hidden')
    assert ev('fm.isPause && s.bullets.length>0 && s.bullets.every(b=>b.aniNode.opacity===0)')
    assert ev("!fx.tide || [...fx.tide.live.keys()].every(n=>s.bullets.some(b=>b.aniNode===n && !n.opacity))")
    ev("mod('PlayerManager')._isForbidEffect=false")
    wait('!fx.hidden')
    assert ev('s.bullets.every(b=>b.aniNode.opacity===255)')
    ev("stats.visualToggle=true")
    ev("fm.resumeGame()")
    wait('stats.pulses[100102]>=10 && stats.reuses>0')
    print('after',ev("()=>[stats,fm.isPause,s.monsters.length,s.pveState,fx.active.length]"))
    print('errors',errors)
    page.screenshot(path=out/'battle.png')
    assert ev('stats.losses===stats.hits && stats.hits>0 && !stats.badEvent && stats.bullets[100172]===6 && stats.angles.length===6 && stats.bullets[100102]===10 && stats.iceFinal===1 && stats.rapid>0 && stats.peak<=96')
    print(ev("""()=>{
        const old=fm.ink
        window.prev=old;window.prevContacts=old.contacts;window.prevPool=old.pool;window.prevActive=old.active;window.prevNumbers=old.numbers
        mod('GameUtils').loadScene({name:'main',type:0})
        return stats
    }"""))
    wait("cc.director.getScene()?.name==='main' && !prev.fm")
    assert ev('!fm.foley')
    assert ev('!prevContacts.size && prevPool.size()===0 && !prev.atlas && !prevActive.length && !prevNumbers.length && !fm.inkBullets.size')
    assert ev("!prev.tide || (!prev.tide.live.size && !prev.tide.fine?.size && !prev.tide.ready && !prev.tide.masks.size)")
    print('exit passed')
    ev("mod('GameUtils').loadScene({name:'pve',type:1,mapId:100001,waveId:60101})")
    wait("mod('GameManager').getFM()?.pveScene?.towers?.length>0")
    print(ev("""()=>{
        window.fm=mod('GameManager').getFM();window.s=fm.pveScene;window.fx=fm.ink
        for(const h of [...s.heros])s.deleteHero(h)
        place(10019,2)
        s.startFight()
        const tap=(obj,key,fn)=>{const old=obj[key];obj[key]=function(...args){let v=old.apply(this,args);fn(v,...args);return v}}
        tap(s,'createBullet',(_,d)=>{if(+d.id===100192)stats.bullets[d.id]=(stats.bullets[d.id]||0)+1})
        tap(fx,'summon',()=>stats.guards++)
        stats.fields=0
        tap(fx,'field',(_,id)=>{if(id===100192)stats.fields++})
        tap(fx,'pulse',(_,id)=>{if(id===100192)stats.pulses[id]=(stats.pulses[id]||0)+1})
        for(let i=0;i<5;i++){
            s.createMonster({id:'50003',rate:s.stageData.hp_rate,level:s.stageData.lv,pathId:'80001'})
            s.monsters[i].node.setPosition(-50+i*52,0)
        }
        fire(0,100192,cc.v2(0,0))
        return [s.heros.map(h=>h.pid),fx.atlas.getSpriteFrames().length]
    }"""))
    wait("stats.guards && fx.active.some(a=>a.node.name==='ink-guard' && a.age>.19)")
    ev("fm.pauseGame()")
    page.screenshot(path=out/'guardian.png')
    ev("fm.resumeGame()")
    wait('stats.bullets[100192]>=15 && !s.bullets.some(b=>+b.data.id===100192) && !s.hurtRects.some(r=>+r.bAttr.id===100192)')
    print(ev("()=>[fm.isPause,s.pveState,s.bullets.length,s.hurtRects.length]"),errors)
    print('gold',ev('stats'))
    assert ev("stats.guards===1 && !stats.badEvent && stats.bullets[100192]===15 && stats.hits===stats.losses && stats.fields>0 && stats.pulses[100192]===stats.fields*2")
    assert ev("""()=>{
        const player=mod('PlayerManager'),count=fx.active.length
        player._isForbidEffect=true
        fx.hit(100012,s.canvas,true)
        player._isForbidEffect=false
        return count===fx.active.length
    }""")
    ev('s.pveState=__require("FightEnum").PVESTATE.ended')
    wait("!fx.active.length && !fx.pool.size() && !fx.numbers.length && !fx.contacts.size && fm.flyNumber===0")
    assert ev("!fx.tide || (!fx.tide.live.size && !fx.tide.fine?.size && !fx.tide.master && !fx.tide.mist)")
    print('clear passed',errors)
    assert not errors
    (out/'evidence.json').write_text(json.dumps(ev('({version:cc.ENGINE_VERSION,inventory,stats})'),indent=2))
    browser.close()
