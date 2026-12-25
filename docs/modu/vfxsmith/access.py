"""Exercise release, prior saves and real in-battle level changes in disposable Chrome."""
import os, json, pathlib
from playwright.sync_api import sync_playwright
out=pathlib.Path(__file__).resolve().parent
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1200,'height':750})
    errors=[]
    page.on('pageerror',lambda e:errors.append(e.message))
    page.route('**/api/**',lambda r:r.abort())
    page.goto(os.environ['INK_URL'])
    page.wait_for_function("window.__require&&__require('HeroManager').default.heroData.length>0")
    first=page.evaluate("""()=>{
        window.mod=name=>__require(name).default
        const P=mod('PlayerManager'),S=mod('StaticManager'),H=mod('HeroManager')
        P.initOutLine()
        const {playable,availableTeam,released}=__require('SmithRoster')
        const check=(ok,k)=>{if(!ok)throw Error(k)}
        const book=mod('Ver').LOCALSTORAGEKEY.bookData
        const table=S.getStaticValues('static_hero')
        const old=table.map(h=>+h.id)
        const open=H.heroData.map(h=>+h.id)
        check(open.length===19 && old.length===32 && open.every(playable),'roster')
        P._bookData=old.map(id=>({id:String(id),type:1}))
        P._heroData=old.map(id=>({...P._heroData[0],id:String(id)}))
        const saved=JSON.stringify(P._heroData)
        const unlocked=H.openHeroData.map(h=>+h.id)
        check(unlocked.length===open.length&&unlocked.every(playable),'classic')
        P.refreshLocalStorage(book)
        check(P.getLocalStorage(book).length===32,'flushOne')
        P.refreshAllLocalStorage()
        check(P.getLocalStorage(book).length===32&&JSON.stringify(P._heroData)===saved,'flushAll')
        const filtered=availableTeam([10013,10023,10033,10001])
        check(filtered[1]===10023&&filtered[3]===10001&&new Set(filtered).size===4&&filtered.every(playable),'restore')
        const pools={}
        for(const box of new Set(S.getStaticValues('static_box').map(b=>b.box))){
            const picks=S.getBoxRandData(String(box),2,150)
            check(picks.length===150&&picks.every(i=>playable(JSON.parse(S.getStaticValue('static_item',String(i.bid)).value)[0])),'box '+box)
            const list=S.boxList.get(String(box)).get(2)
            check(list.every(row=>playable(JSON.parse(S.getStaticValue('static_item',String(JSON.parse(row.item).bid)).value)[0])),'pool '+box)
            pools[box]=list.length
        }
        mod('GameUtils').loadScene({name:'pve',type:1,mapId:100001,waveId:60101})
        return {open,unlocked,preserved:old.length,oldPartyRepair:filtered,pools}
    }""")
    page.wait_for_function("mod('GameManager').getFM()?.pveScene?.towers?.length>0 && mod('GameManager').getFM().ink.tide.ready")
    stats=page.evaluate("""async ()=>{
        const fm=mod('GameManager').getFM(),s=fm.pveScene,fx=fm.ink
        const t=s.towers[2], H=mod('HeroManager'), T=fx.wake.theatre
        s.createHero(H.getHeroDataById('10001'),t.pos,t.index)
        const hero=s.heros[0],num=__require('Global').DS
        s.startFight()
        let seen=0
        const sample=T.sample
        T.sample=function(a){
            sample.call(this,a)
            if(a.design.key==='rank'&&a.sprite.spriteFrame.getRect().width>1)seen++
        }
        const wait=n=>new Promise(resolve=>{
            const draw=()=>{if(--n===0){cc.director.off(cc.Director.EVENT_AFTER_DRAW,draw);resolve()}}
            cc.director.on(cc.Director.EVENT_AFTER_DRAW,draw)
        })
        await wait(3)
        if(seen)throw Error('Pillar at spawn')
        hero.addExp(1)
        if(seen)throw Error('Pillar on non-level experience')
        const from=num(hero._level)
        hero.addExp(80)
        await wait(19)
        const to=num(hero._level)
        if(!seen||to<=from)throw Error('Level-up visual missing '+[seen,from,to])
        fm.pauseGame()
        return {from,to,rankFrames:seen}
    }""")
    page.screenshot(path=str(out/'level.png'))
    browser.close()
    assert not errors,errors
    print(first,stats)
    (out/'access.json').write_text(json.dumps(dict(**first,**stats),indent=2))
