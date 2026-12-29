// Built Web Mobile client, disposable offline browser context. No server requests.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18480/'
const out=process.env.BRUSH_OUT||'/tmp/modu-ink-double'

async function run(browser){
    const page=await browser.newPage({viewport:{width:1440,height:810},hasTouch:true})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.stack||e.message))
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    await page.goto(url)
    await page.waitForFunction(()=>window.__require&&window.cc&&cc.director.getScene()?.name==='login'&&
        __require('HeroManager').default.heroData.length===19&&__require('AssetManager').default.getPrefab('awardPanel'))
    const ids=await page.evaluate(()=>{
        window.M=id=>__require(id).default
        M('PlayerManager').initOutLine()
        window.battle=()=>M('GameManager').getFM()?.brush
        window.check=(ok,msg)=>{if(!ok)throw Error(msg)}
        window.distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
        window.pairsReady=count=>{
            const s=battle()
            return s.heroes.length===count&&s.martial.doubles.size===count&&s.heroes.every(h=>
                [h.cast,s.doubleOf(h)?.cast].every(c=>c?.tower?.paper?.sprite?.spriteFrame?.textureLoaded()))
        }
        window.checkPairs=()=>{
            for(const h of battle().heroes){
                const d=battle().doubleOf(h),n=d.node,cast=n.getComponent(M('InkCast'))
                const original=h.cast.tower.paper,p=cast.tower.paper
                check(n.activeInHierarchy&&distance(n,h.node)>20&&!n.getComponent(M('HeroActor')),'invalid double '+h.pid)
                check(!cast.gesture&&!h.cast.gesture&&p.illustrated&&p.film.id===+h.pid&&p.film===original.film&&
                    p!==original&&cast.tower!==h.cast.tower,'wrong shared costume or pose owner '+h.pid)
                for(const [root,actor] of [[n,p],[h.node,original]]){
                    const sprite=cc.find('headIcon/inkRig/hero'+h.pid,root)?.getComponent(cc.Sprite)
                    const page=actor.film.data.frames[actor.frameIndex][0]
                    check(sprite===actor.sprite&&sprite.enabledInHierarchy&&sprite.spriteFrame?.textureLoaded()&&
                        sprite.spriteFrame.getTexture()===actor.film.pages[page],'wrong painted body '+h.pid)
                }
            }
        }
        window.pose=()=>[battle().time,...Array.from(battle().martial.doubles.values(),d=>{
            const g=d.cast.tower,p=g.paper
            return [d.node.x,d.node.y,d.node.opacity,d.cast.clock,g.mode,g.age,g.idle,p.clip,p.index,p.frameIndex]
        })]
        return M('HeroManager').heroData.map(h=>+h.id)
    })
    assert.equal(new Set(ids).size,19)
    fs.mkdirSync(out,{recursive:true})
    async function enter(chapter,team){
        await page.evaluate(({chapter,team})=>{
            const book=__require('BrushTypes').books[chapter-1]
            const brush={chapter,team,pact:'none',rivers:chapter===1}
            M('GameUtils').loadScene({name:'pve',type:1,mapId:String(book.mapId),waveId:String(book.waveId),customData:{brush}})
        },{chapter,team})
        await page.waitForFunction(n=>battle()?.plan?.chapter===n&&battle().hud,chapter)
    }
    for(let offset=0;offset<ids.length;offset+=4){
        const team=Array.from({length:4},(_,i)=>ids[(offset+i)%ids.length])
        const chapter=offset/4+1
        await enter(chapter,team)
        await page.evaluate(()=>{
            const s=battle(),w=s.workshop
            if(w){
                w.silver=1000
                check(!w.recommend()&&!w.go(),'river deployment failed')
            }else{
                s.deploy(6)
                s.startFight()
            }
            check(s.started&&s.heroes.length===4,'missing party')
            s.auto(false)
            const {martial}=s
            martial.tick(.05)
            check(!martial.doubles.size,'double before study')
            check(s.voyage.options()[0].id==="echo","missing first ink card")
            s.studyArt("echo")
            check(!s.voyage.options().some(k=>k.id==="echo"),"already learned ink card")
            martial.tick(.05)
            martial.tick(.05)
            check(martial.doubles.size===4,'expected one double per hero')
            if(w){
                const hero=s.heroes[0],shade=martial.doubles.get(hero).node,from=shade.getPosition()
                const seat=s.towers.map(t=>t.pos).find(p=>!s.shiftError(hero,p)&&distance(p,hero.node)>180)
                check(seat&&!s.shift(hero,seat),'no legal shift')
                martial.tick(.05)
                check(distance(from,shade)>50&&distance(hero.node,shade)<110,'double stayed behind')
            }
            s.fm.pauseGame()
        })
        await page.waitForFunction(()=>pairsReady(4))
        const still=await page.evaluate(()=>{
            checkPairs()
            return pose()
        })
        await page.screenshot({path:path.join(out,'ink-double-'+chapter+'.png')})
        assert.deepEqual(await page.evaluate(()=>{battle().update(.15);return pose()}),still,'paused double moved')
        const roster=await page.evaluate(()=>{
            const s=battle()
            s.fm.resumeGame()
            const m=s.spawn({...s.queue.find(x=>x.tag==='normal'),hp:1000000})
            const hp=()=>m._realValue.getUseAttr(__require('FightEnum').ATTRTYPE.hp)
            const hits=[],hurt=m._hurtDeal.addHurt
            m._hurtDeal.addHurt=function(def,fight,...args){
                const before=hp()
                const result=hurt.call(this,def,fight,...args)
                hits.push({def,fight,damage:before-hp()})
                return result
            }
            const counted=(obj,key)=>{
                let count=0
                const original=obj[key]
                obj[key]=function(...args){count++;return original.apply(this,args)}
                return ()=>count
            }
            const combos=counted(s.arts,'cast'),contacts=counted(s.arts,'strike')
            for(const h of s.heroes){
                const d=s.martial.doubles.get(h)
                const g=d.cast.tower
                hits.length=0
                const strikes=contacts()
                h.addLaunchStart(h.normalSkill,m)
                // mirror() resolves native hits on the release frame for both actors.
                check(g.mode==='strike'&&!g.major&&g.paper.clip===g.style.routine[g.index]+'1'&&
                    g.paper.index===0&&g.paper.frameIndex===h.cast.tower.paper.frameIndex,'double normal pose '+h.pid)
                check(hits.length===2&&hits.filter(t=>t.fight.inkDouble).length===1&&
                    hits.every(t=>t.fight.uid===h.uid&&+t.def.id===+h.normalSkill&&t.damage>0),'normal hits '+h.pid)
                check(contacts()===strikes+1,'double triggered on-hit combo '+h.pid)
                const cost=counted(h._skill,'costRage'),casts=s.casts,starts=combos(),index=s.launchs.length
                h._skill.fullRage()
                s.pressSkill(h,m.node.getPosition())
                h._work.update2()
                check(g.mode==='strike'&&g.major&&g.paper.clip===g.style.finisher+'0','double ultimate pose '+h.pid)
                const pair=s.launchs.slice(index).map(x=>x.data).filter(x=>+x.bAttr.id===+h.initiativeSkill)
                const own=pair.find(x=>!x.fight.inkDouble),copy=pair.find(x=>x.fight.inkDouble)
                check(pair.length===2&&own&&copy&&pair.every(x=>x.fight.uid===h.uid),'ultimate pair '+h.pid)
                check(distance(own.startPos,copy.startPos)>20&&distance(d.node,copy.startPos)<1,'ultimate origin '+h.pid)
                check(cost()===1&&!h._skill.isFull()&&s.casts===casts+1&&combos()===starts+1,'duplicate cost or combo '+h.pid)
            }
            s.fm.pauseGame()
            return s.heroes.map(h=>+h.pid)
        })
        assert.deepEqual(roster,team)
        assert.deepEqual(errors,[])
        console.log('Verified paired attacks',team.join(','))
    }

    await page.evaluate(()=>{
        const jade=__require('InkEvolution'),sets=__require('ModuTables').tables.jade.sets
        const kit=sets.findIndex(x=>x.effects[0].mode==='echo')
        const bag=Array.from({length:4},(_,slot)=>({uid:slot+1,set:kit,slot,owner:10001,grade:0,level:0,sub:[0],roll:[1]}))
        jade.setRemote({profile:{next:5,dust:0,bag,plans:{},best:{}},bonuses:{
            10001:{stats:{attack:0,skill:0,proc:0},counts:sets.map((_,i)=>i===kit?4:0),effects:[sets[kit].effects[0]]}
        }})
    })
    await enter(6,[10001,10010,10006,10007])
    await page.evaluate(()=>{
        const s=battle()
        s.startFight()
        window.wearer=s.heroes.find(h=>+h.pid===10001)
        check(!s.doubleOf(wearer)&&!s.martial.doubles.size,'turn-based gear leaked into tower defense')
    })
    async function advance(wave){
        for(let i=0;i<50;i++)if(await page.evaluate(n=>{
            const s=battle()
            for(let j=0;j<106&&!s.fm.isPause&&!s.ended&&s.wave<n;j++){
                s.update(.05)
                cc.director.getCollisionManager().update(.05)
            }
            return s.fm.isPause||s.ended||s.wave>=n
        },wave))break
    }
    await advance(4)
    await page.waitForFunction(()=>battle().wave===3&&battle().hud.sheet?.getChildByName('paper')?.getChildByName('study0'),null,{timeout:4000})
    await page.screenshot({path:path.join(out,'ink-study.png')})
    await page.evaluate(()=>{
        const s=battle()
        s.hud.sheet.getChildByName('paper').getChildByName('study0').emit('click')
        check(s.heroes.length===3&&s.martial.doubles.size===3&&s.doubleOf(wearer),'study should grant a double to every hero')
    })
    await advance(6)
    await page.evaluate(()=>{
        const s=battle()
        check(s.wave===6&&s.heroes.length===4&&s.martial.doubles.size===4&&s.heroes.every(h=>s.doubleOf(h)),'late hero missing double')
    })
    await page.waitForFunction(()=>battle().wave===6&&battle().enemies.length>1&&pairsReady(4),null,{timeout:9000})
    await page.evaluate(()=>checkPairs())
    await page.screenshot({path:path.join(out,'ink-party.png')})
    assert.deepEqual(errors,[])
    console.log('Verified gear isolation, wave 3 study and four persistent doubles')

}
;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{await run(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
