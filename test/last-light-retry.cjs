// Deterministic boundary checks on a built Web Mobile client. Skip quiet
// waves and dispatch lethal hits to avoid measuring damage balance here.
const assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18473/'

async function run(page){
    const errors=[]
    page.on('pageerror',e=>errors.push(e.stack.slice(0,650)))
    page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_FAILED'))errors.push(m.text().slice(0,300))})
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    page.setDefaultTimeout(14500)
    await page.goto(url)
    await page.waitForFunction(()=>window.__require&&window.cc&&cc.director.getScene()?.name==='login'&&
        __require('HeroManager').default.heroData.length===__require('SmithRoster').released?.length&&__require('AssetManager').default.getPrefab('awardPanel'))
    await page.evaluate(()=>{
        window.mod=k=>__require(k).default
        mod('PlayerManager').initOutLine()
        window.scene=()=>mod('GameManager').getFM()?.brush
        window.record=()=>cc.sys.localStorage.getItem('modu.brush.1.1')
        window.find=(key,n=cc.find('Canvas'))=>{
            if(!n?.activeInHierarchy)return
            if(n.name===key)return n
            for(const child of n.children){const v=find(key,child);if(v)return v}
        }
        window.rewards=()=>__require('InkEvolution').ledger().bag.length
        window.openRun=()=>{
            const brush={chapter:1,team:[10001,10010,10006,10007],pact:'none'}
            const book=__require('BrushTypes').books[0]
            mod('GameUtils').loadScene({name:'pve',type:1,mapId:String(book.mapId),waveId:String(book.waveId),customData:{brush}})
        }
        window.begin=()=>{
            const s=scene(),hero=s.heroes[0]
            s.relocate(hero,s.towers.find(t=>!t.node).pos)
            s.automatic=false
            if(s.pickStyle||s.learn||s.arts.choices)throw Error('Retired draft API')
            s.wave=5
            s.startFight()
        }
        window.clearNow=()=>{
            const s=scene()
            s.since=Math.max(0,...s.queue.map(e=>e.at))+.05
            s.progress(.05)
            for(const m of s.enemies.slice())if(!m.isDead)s.hit(s.heroes[0],m,1e8,'cross')
            s.progress(.05)
        }
        window.passage=(n,chase)=>{
            const s=scene()
            if(n===12){
                clearNow()
                s.countdown=0
                s.wave=11
                s.nextWave()
            }
            s.since=7
            s.progress(.05)
            const captain=s.enemies.find(m=>!m.isDead&&s.field.get(m).spec.tag==='captain')
            if(!captain)throw Error('Missing vanguard in wave '+n)
            s.hit(s.heroes[0],captain,1e8,'cross')
            s.progress(.05)
            const early=find('brushRest')?{pending:s.remaining,live:s.enemies.filter(m=>!m.isDead).length}:null
            const choose=()=>{
                if(!find('study0')||!s.fm.isPause)throw Error('Missing martial choice at '+n)
                find('study0').emit('click')
                if(!find('brushRest')||!s.fm.isPause)throw Error('No choice after defeating captain '+n)
                find(chase?'brushChase':'brushRest').emit('click')
            }
            if(early)choose()
            clearNow()
            if(!early)choose()
            for(let i=0;i<44&&s.wave===n;i++){
                if(s.fm.isPause)throw Error('Unexpected or repeated choice at '+n)
                s.progress(.05)
            }
            if(s.wave!==n+1)throw Error('Did not leave wave '+n)
            const q=s.checkpoint.enemy
            const vessel=q.find(t=>t.tag==='skiff')
            const guards=vessel?q.filter(t=>t.path===vessel.path&&t.tag==='normal'&&[3.4,5.1].includes(t.at)).length:0
            const giftsBefore=s.prize.gifts
            if(vessel){
                s.since=vessel.at
                s.progress(.05)
                const m=s.enemies.find(m=>!m.isDead&&s.field.get(m).spec.tag==='skiff')
                if(!m||!m.node.getChildByName('brushParcel'))throw Error('Missing marked skiff')
                if(n===6)for(const h of s.heroes)h._skill.costRage()
                s.hit(s.heroes[0],m,1e8,'cross')
                if(n===6&&!s.heroes.every(h=>h._skill.isFull()))throw Error('First skiff failed to fill party rage')
            }
            return {wave:n,early,guards,ships:q.filter(t=>t.tag==='skiff').length,life:s.life,shield:s.shield,giftsBefore,gifts:s.prize.gifts}
        }
        window.openRun()
    })
    const ready=()=>page.waitForFunction(()=>scene()?.hud&&scene()!==window.previous&&!scene().started&&find('brushGo'))
    const press=async key=>{
        await page.waitForFunction(k=>!!find(k),key)
        const xy=await page.evaluate(k=>{
            window.previous=scene()
            const p=find(k).convertToWorldSpaceAR(cc.v2())
            return [innerWidth*p.x/cc.winSize.width,innerHeight*(1-p.y/cc.winSize.height)]
        },key)
        await page.touchscreen.tap(...xy)
    }
    await ready()
    const main=await page.evaluate(()=>{
        begin()
        const s=scene()
        s.harm(2)
        const six=passage(6,true),twelve=passage(12,true)
        const cp=s.checkpoint
        s.harm(6)
        s.progress(.05)
        return {six,twelve,cp,record:record()}
    })
    console.log('Hunt',JSON.stringify([main.six,main.twelve]))
    assert.deepEqual([main.six.ships,main.twelve.ships],[1,1])
    assert.deepEqual([main.six.guards,main.twelve.guards],[2,2])
    assert.deepEqual([main.six.giftsBefore,main.six.gifts,main.twelve.giftsBefore,main.twelve.gifts],[0,1,1,3])
    assert.equal(main.cp.wave,13)
    assert.equal(await page.evaluate(()=>rewards()),0)
    assert.equal(Object.values(main.cp.study).reduce((a,b)=>a+b,0),2)
    assert.equal(main.cp.gift,1)
    assert.equal(main.cp.life,4)
    assert.equal(main.cp.automatic,false)
    for(const key of ['shades','guard','assist','pool','style','arts','hand'])assert(!(key in main.cp),key+' survived in checkpoint')
    assert(main.cp.enemy.some(a=>a.tag==='skiff'))
    assert.equal(JSON.parse(main.record).wave,13)
    assert(!JSON.parse(main.record).ticket)

    for(const key of ['brushRetryWave','brushRetry']){
        await press(key)
        await ready()
        const replay=await page.evaluate(()=>{
            const s=scene()
            if(!s.practice)throw Error('Wrong practice mode')
            s.startFight()
            const cp=s.checkpoint
            clearNow()
            return {cp,record:record(),won:s.won,wave:s.wave,ended:s.ended,prizes:s.prize.gifts}
        })
        assert.deepEqual(replay.cp,main.cp,'Restored roster, tickets, enemy queue or resources differ')
        assert(replay.won&&replay.ended&&replay.wave===13,'Practice should end after the single restored wave')
        assert.equal(replay.prizes,3)
        assert.deepEqual(await page.evaluate(()=>[rewards(),!!find('brushEvolution')]),[0,false])
        assert(await page.evaluate(()=>scene().voyage.talents.length>0))
        assert.equal(replay.record,main.record,'Practice changed a previous score or issued a ticket')
    }
    await press('brushLeave')
    await press('towerMenu')
    await page.waitForFunction(()=>!!find('brushBtn'))
    assert.equal(await page.evaluate(()=>record()),main.record)
    await page.evaluate(()=>openRun())
    await ready()
    const rest=await page.evaluate(()=>{
        begin()
        const s=scene()
        s.harm(1)
        const six=passage(6,false),twelve=passage(12,false)
        const m=s.spawn({id:50003,path:s.paths[0],tag:'skiff',hp:5000,at:0})
        s.harbor.arrive(m,s.field.get(m).spec)
        return {six,twelve,escaped:m.isDead,post:[s.life,s.shield,s.prize.gifts],record:record()}
    })
    console.log('Dock',JSON.stringify([rest.six,rest.twelve]))
    assert.deepEqual([rest.six.life,rest.six.shield,rest.twelve.life,rest.twelve.shield],[6,false,6,true])
    assert.equal(rest.six.ships+rest.twelve.ships,0)
    assert(rest.escaped)
    assert.deepEqual(rest.post,[6,true,0],'A lost skiff consumed light or granted a reward')
    assert.equal(rest.record,main.record)
    assert.deepEqual(errors.slice(0,3),[])
    for(const event of [main.six,main.twelve,rest.six,rest.twelve])
        assert.equal(event.early,null,'The repair/hunt prompt interrupted combat in wave '+event.wave)
    console.log('Repair, ward, skiff, both skiff rewards, wave 13 checkpoint, replay win twice, clean re-entry and score isolation passed')
}
;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
    try{await run(await browser.newPage({viewport:{width:1280,height:720},isMobile:true,hasTouch:true}))}
    finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
