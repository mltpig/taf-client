"""Two Creator debug builds. Chrome test context only, no profile or network API needed."""
import base64, json, os, subprocess, tempfile, wave
from pathlib import Path
import numpy as np
from playwright.sync_api import sync_playwright
from imageio_ffmpeg import get_ffmpeg_exe
out=Path(__file__).resolve().parent
cache=Path(os.getenv("INK_CAPTURE",tempfile.mkdtemp()))
cache.mkdir(exist_ok=True)
print('frames',cache,flush=True)
ids=[[10001,10017],[10002,10010],[10019],[10003,10006,10024,10029]]
titles=['一剑穿云    ·    六雁齐飞','疾风快刀    ·    寒梅十落','金甲镇渡','十针落雨    ·    流火    ·    惊蛰']
frames=150
run=r"""async ({ids,scene,frames,record})=>{
    const mod=n=>__require(n).default
    const fm=mod('GameManager').getFM(),s=fm.pveScene,fx=fm.ink
    const c=cc.game.canvas
    cc.director.on(cc.Director.EVENT_BEFORE_UPDATE,()=>{cc.director._deltaTime=1/60})
    const player=mod('PlayerManager')
    ids.forEach((id,i)=>{
        if(!player.getHeroData(id))player._heroData.push({...player._heroData[0],id:String(id)})
        const t=s.towers[[2,1,0,3][i]]
        s.createHero(mod('HeroManager').getHeroDataById(id),t.pos,t.index)
    })
    const stats={size:[c.width,c.height],bullets:{},angles:[],hits:0,hp:[],peak:0,pool:0,draws:[],ms:[],voices:0,clips:[],frames:[],directions:[],shapes:{}}
    const count=(o,k)=>o[k]=(o[k]||0)+1
    const wrap=(o,k,post)=>{const fn=o[k];o[k]=function(...args){const result=fn.apply(this,args);post(result,...args);return result}}
    let index=0
    wrap(s,'createBullet',(b,d)=>{count(stats.bullets,d.id)
        if(+d.id===100172)wrap(b,'bulletStart',()=>stats.angles.push(Math.round(b.node.angle)))})
    wrap(cc.Node.prototype,'emit',(_,name,...args)=>{if(name==='ink-hit'){stats.hits++;if(args.length)stats.bad=true}})
    const real=mod('RealValue').prototype,change=real.changeHp
    real.changeHp=function(hp){
        const read=()=>__require('Global').DS(this.realFight.hp)
        const prev=read();change.call(this,hp)
        if(read()<prev)stats.hp.push([index,prev-read()])
    }
    wrap(fx,'stroke',(_,key)=>count(stats.shapes,key))
    wrap(fx,'hit',(_,id,p,heavy,dir)=>{if(id===100172 && Number.isFinite(dir))stats.directions.push(Math.round(dir))})
    if(fm.foley){
        stats.sounds=Array.from(fm.foley.clips.keys())
        wrap(cc.audioEngine,'play',(handle,clip,loop,gain)=>{
            if(handle>=0 && !loop && clip && stats.sounds.includes(clip.name.replace(/\.wav$/,'')))
                stats.clips.push([index,clip.name.replace(/\.wav$/,''),gain])
        })
    }
    s.startFight()
    const fire=(i,id,p)=>s.heros[i].addLaunchStart(String(id),p)
    const pack=(n)=>{
        for(let i=0;i<n;i++){
            s.createMonster({id:'50003',rate:fm.stageDatas[scene===3?5:2].hp_rate,level:fm.stageDatas[scene===3?5:2].lv,pathId:'80001'})
            const a=s.monsters[s.monsters.length-1]
            a.node.setPosition(-25+i%5*56, -24+Math.floor(i/5)*64)
        }
    }
    const strike=()=>{
        if(index===4)pack(scene===3?21:scene===0?10:8)
        if(index===9){
            if(scene===0)fire(0,100012,cc.v2(310,12))
            if(scene===1)fire(0,100022,s.heros[0])
            if(scene===2)fire(0,100192,cc.v2(0,0))
            if(scene===3)fire(0,100032,cc.v2(50,0))
        }
        if(index===22 && scene===1)fire(1,100102,cc.v2(0,0))
        if(index===40 && scene===0)fire(1,100172,cc.v2(290,99))
        if(scene===3){
            if(index===24)fire(1,100062,cc.v2(12,12))
            if(index===42)fire(2,100242,cc.v2(68,0))
            if(index===59)fire(3,100292,cc.v2(67,17))
        }
    }
    window.captured=[]
    const scratch=document.createElement('canvas');scratch.width=820;scratch.height=450
    const ctx=scratch.getContext('2d')
    let stamp=performance.now()
    await new Promise(resolve=>{
        const capture=()=>{
            const now=performance.now()
            stats.ms.push(now-stamp);stamp=now
            stats.draws.push(cc.renderer.drawCalls)
            stats.peak=Math.max(stats.peak,fx.active.length)
            stats.pool=Math.max(stats.pool,fx.pool.size())
            if(fm.foley)stats.voices=Math.max(stats.voices,fm.foley.channels.length)
            if(record){
                ctx.drawImage(c,0,c.height*.19,c.width*820/1200,c.height*.6,0,0,820,450)
                window.captured.push(scratch.toDataURL('image/jpeg',.95).split(',')[1])
            }
            if(++index===frames){
                cc.director.off(cc.Director.EVENT_AFTER_DRAW,capture)
                fm.pauseGame()
                resolve()
            }else strike()
        }
        cc.director.on(cc.Director.EVENT_AFTER_DRAW,capture)
    })
    return stats
}"""
def capture(p,label,case,record):
    base=os.getenv('INK_'+label.upper(),'http://127.0.0.1:'+('18773' if label=='before' else '18774'))
    errors=[]
    page=p.new_page(viewport={'width':1200,'height':750})
    page.on("pageerror",lambda e:errors.append(e.stack[:500]) if len(errors)<3 else None)
    page.route('**/api/**',lambda r:r.abort())
    page.goto(base)
    page.wait_for_function("window.__require && __require('HeroManager').default.heroData.length>0")
    page.evaluate("""scenario=>{
        // Keep established random1/random2 formulas; isolate the game's PRNG
        // from visual IDs and other incidental calls in the engine.
        let seed=46539+scenario
        const g=__require('Global')
        for (const key of ['random1','random2']){
            const prev=g[key]
            g[key]=(...args)=>{
                const keep=Math.random
                Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
                try{return prev(...args)}finally{Math.random=keep}
            }
        }
        const circle=__require("LaunchCircleActor").default.prototype, launch=circle.createBullet
        circle.createBullet=function(...args){
            const keep=Math.random
            Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
            try{return launch.apply(this,args)}finally{Math.random=keep}
        }
        __require('PlayerManager').default.initOutLine()
        __require('GameUtils').default.loadScene({name:'pve',type:1,mapId:100001,waveId:60101})
    }""",case)
    page.wait_for_function("__require('GameManager').default.getFM()?.pveScene?.towers?.length>0")
    page.wait_for_timeout(400)
    result=page.evaluate(run,dict(ids=ids[case],scene=case,frames=frames,record=record))
    assert not errors,errors
    if record:
        for offset in range(0,frames,15):
            for i,data in enumerate(page.evaluate("i=>captured.slice(i,i+15)",offset)):
                (cache/f'{label}{case}-{offset+i:03}.jpg').write_bytes(base64.b64decode(data))
    page.close()
    assert len(result['hp'])==result['hits'] and not result.get('bad')
    assert result['peak']<=96 and result['voices']<=6
    if label=='after':
        assert not result['sounds'] and not result['clips'], 'Unexpected foley in silent build'
    for k in ['ms','draws']:
        values=result.pop(k)[10:]
        result[k]=[round(float(n),2) for n in np.percentile(values,[50,95])]
    print(label,case,'hits',result['hits'],'peak',result['peak'],'draw',result['draws'],'ms',result['ms'],'audio',len(result['clips']),flush=True)
    return result

