// BRUSH_URL points to a local Web Mobile build. Load only that build's
// static assets. No login, real room, server request or stored player state.
const assert=require('node:assert/strict'),path=require('node:path')
const {chromium}=require('./jade-roster.cjs')
const url=new URL(process.env.BRUSH_URL||'http://127.0.0.1:18081/')
assert(['localhost','127.0.0.1','[::1]'].includes(url.hostname))
const luban=path.resolve(process.env.DUE_SERVER||path.join(__dirname,'../../due-server'),'internal/pvp/luban')
const [board]=require(path.join(luban,'tbformation.json'))
const [mirror]=require(path.join(luban,'../../arena/luban/tbmirror.json'))
const lessons=require(path.join(luban,'../../arena/luban/tbdrill.json'))
const formation={...board,...mirror}
const skills=require(path.join(luban,'tborder.json'))
const [tactics]=require(path.join(luban,'tbtactics.json'))
const tacticSkills=require(path.join(luban,'tbtacticskill.json')).map(s=>({...s,hint:s.hint.replace('{value}',s.value)}))
const [rules]=require(path.join(luban,'tbrule.json'))
const [stage]=require(path.join(luban,'tbstorystage.json'))
const beasts=require(path.join(luban,'tbstorybeast.json'))

// Exercise the real HUDs up to their submission callback. Mirrored teams
// deliberately have identical names and opposite signed wire IDs.
async function fixture({formation,skills,rules,side,stage,beasts,tactics,tacticSkills,lesson}){
    const {box}=__require('BrushUi'),{tables}=__require('ModuTables')
    const {team,cells,numbers}=formation
    const units=[1,-1].flatMap(sign=>team.map((id,i)=>{
        const hero=tables.units.find(v=>v.id===id)
        return {...hero,id:id*sign,cell:cells[i],ranged:hero.role==='ranged',
            maxHp:hero.hp,hp:i===1?0:hero.hp,shield:0}
    }))
    const battle={...rules,units,skills,round:1,rounds:[],priority:0,spirits:[],mana:[rules.startMana,rules.startMana]}
    const room={id:'room',phase:'playing',side,battle,names:['A','B'],locked:[false,false],misses:[0,0]}
    const service=window.service={data:{room,rules:{...rules,numbers,spirits:[],automatic:true,tactics,tacticSkills}},writing:false,remaining:tactics.firstMs/1000}
    const orders=window.orders=[]
    const submit=o=>orders.push(o)
    let root,field
    window.mana=n=>{battle.mana.fill(n);return mount('duel')}
    window.mount=async mode=>{
        field?.destroy()
        __require('DuelPages').clear(root)
        root=box(cc.find('Canvas'),'dragTest',0,0,1280,720)
        root.zIndex=30000
        root.scale=Math.min(cc.winSize.width/1280,cc.winSize.height/720)
        // Disposing the last actor releases its film. Prepare each new
        // combat view just as DuelRoom does when changing screens.
        if(mode==='duel'||mode==='drill'){
            const {arenaView,prepareView}=__require('BattleView')
            await Promise.all([prepareView(arenaView),__require('HuntPaper').preparePaper(team,[],root)])
        }
        const arena=mode==='duel'||mode==='drill'
        battle.tactics=arena?tactics:undefined
        battle.skills=arena?tacticSkills:skills
        if(mode==='story'){
            // Campaign turns stay automatic, including when entered after PvP.
            battle.skills=[]
            root.scale=Math.min(cc.winSize.width/1440,cc.winSize.height/720)
            Object.assign(service.data,{formation,stages:[stage]})
            Object.assign(room,{id:'story',stage:0,names:['我方',stage.name]})
            battle.units=units.filter(u=>u.id>0).map(u=>({...u,hp:u.maxHp})).concat(stage.foes.map((id,i)=>({
                ...beasts.find(b=>b.id===id),id:-id-1,cell:stage.cells[i],hp:stage.hp,
                maxHp:stage.hp,rage:stage.initialRage,shield:0
            })))
            new (__require('ShanhaiBattle').default)(root,service,(op,body)=>submit({op,...body}))
        }else if(mode==='practice'){
            field=undefined
            __require('StoryPracticePanel').choices(root,units,numbers,skills,rules.startMana,submit,'','')
        }else if(mode==='drill'){
            const {allowed,stage,priority,visible,targets,enemySkill,hintSkill,hintTarget,candidateRage}=lesson
            battle.priority=priority
            battle.units=units.map(u=>({...u,hp:u.maxHp,
                rage:candidateRage&&targets.includes(-Math.abs(u.id))?candidateRage:u.rage}))
            const reveal=visible?{enemy:{skill:enemySkill,target:targets[0]},hint:{skill:hintSkill,target:hintTarget}}:
                {candidates:targets,tieFirst:[-10010,-10034]}
            const drill={side,battle,allowed,stage,id:'drill',rev:12,history:[],...reveal}
            field=new (__require('DuelPractice').default)(root,drill,service.data.rules,(op,body)=>submit({op,...body}),false)
        }else{
            field=new (__require('DuelField').default)(root,service,submit,()=>{})
        }
    }
    window.find=function visit(key,n=root){
        if(!n.activeInHierarchy)return
        if(n.name===key)return n
        for(const child of n.children){const r=visit(key,child);if(r)return r}
    }
    window.point=key=>{
        const n=find(key)
        if(!n)throw Error('Missing '+key)
        const v=n.convertToWorldSpaceAR(cc.v2()),r=cc.game.canvas.getBoundingClientRect()
        return {x:r.left+r.width*v.x/cc.winSize.width,y:r.top+r.height*(1-v.y/cc.winSize.height)}
    }
    await mount('duel')
}

async function check(browser,touch){
    const viewport=touch?{width:844,height:390}:{width:1280,height:720}
    const page=await browser.newPage({viewport,isMobile:touch,hasTouch:touch,deviceScaleFactor:touch?2:1,serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/*',r=>r.request().method()==='GET'&&new URL(r.request().url()).origin===url.origin?r.continue():r.abort())
    await page.goto(url.href)
    await page.waitForFunction(()=>window.__require&&window.cc&&cc.find?.('Canvas/lineBtn')?.activeInHierarchy)
    const side=touch?0:1,ally=(side?-1:1)*formation.team[0],enemy=-ally
    const lesson=lessons.find(d=>d.side===side&&(side===1||!d.visible))
    await page.evaluate(fixture,{formation,skills,rules,side,stage,beasts,tactics,tacticSkills,lesson})
    const cdp=await page.context().newCDPSession(page)
    const event=(type,p)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[p]:[]})
    const frame=()=>page.evaluate(()=>new Promise(requestAnimationFrame))
    const marks=()=>page.evaluate(()=>find('duelStage')?.children
        .filter(n=>n.activeInHierarchy&&/^mark-?\d+$/.test(n.name)).map(n=>n.name))
    const tap=async key=>{
        const {x,y}=await page.evaluate(k=>point(k),key)
        if(touch)await page.touchscreen.tap(x,y)
        else await page.mouse.click(x,y)
        await frame()
    }
    async function drag(from,to,expected,interrupt){
        const before=await marks()
        const opacity=await page.evaluate(key=>find(key).opacity,from)
        const [a,b]=await page.evaluate(keys=>keys.map(k=>point(k)),[from,to])
        if(touch){
            await event('touchStart',a)
            await event('touchMove',{x:(a.x+b.x)/2,y:(a.y+b.y)/2})
            await event('touchMove',b)
        }else{
            await page.mouse.move(a.x,a.y)
            await page.mouse.down()
            await page.mouse.move(b.x,b.y,{steps:5})
        }
        assert.deepEqual(await page.evaluate(()=>orders),[],'issued before release')
        if(expected||interrupt){
            await frame()
            assert(await page.evaluate(()=>!!find('orderDrag')),'missing drag feedback')
            if(before)assert.deepEqual(await marks(),[to.replace(/^duel(Unit|Target)/,'mark')],'wrong target highlighted')
        }
        if(expected?.skill===1&&from==='duelSkill1'&&process.env.BRUSH_OUT)
            await page.screenshot({path:path.join(process.env.BRUSH_OUT,'spirit-drag.png')})
        if(interrupt==='return'){
            if(touch)await event('touchMove',a)
            else await page.mouse.move(a.x,a.y,{steps:5})
        }
        if(interrupt==='busy')await page.evaluate(()=>{service.writing=true})
        if(interrupt==='lock')await page.evaluate(()=>{
            const r=service.data.room
            r.locked[r.side]=true
            r.mine={skill:0,target:0}
        })
        if(interrupt==='expired')await page.evaluate(()=>{service.remaining=0})
        if(interrupt==='round')await page.evaluate(()=>{service.data.room.battle.round++})
        if(touch)await event(interrupt==='cancel'?'touchCancel':'touchEnd')
        else await page.mouse.up()
        await frame()
        assert.deepEqual(await page.evaluate(()=>orders.splice(0)),expected?[expected]:[],from+' → '+to+' '+(interrupt||''))
        assert(!await page.evaluate(()=>!!find('orderDrag')),'drag feedback still visible')
        assert.equal(await page.evaluate(key=>find(key).opacity,from),opacity,'dragged card kept wrong opacity')
        assert.deepEqual(await marks(),before,'drag left a stale target or cleared the previous selection')
        if(interrupt==='busy')await page.evaluate(()=>{service.writing=false})
        if(interrupt==='lock')await page.evaluate(()=>{
            const r=service.data.room
            r.locked[r.side]=false
            delete r.mine
        })
        if(interrupt==='expired')await page.evaluate(n=>{service.remaining=n},tactics.firstMs/1000)
        if(interrupt==='round')await page.evaluate(()=>{service.data.room.battle.round--})
    }
    const foe='duelTarget'+enemy,friend='duelTarget'+ally
    await frame()
    await drag('duelSkill1',friend)
    await drag('duelSkill2','duelStage')
    if(touch)await drag('duelSkill1',foe,null,'cancel')
    await drag('duelSkill1',foe,null,'busy')
    await drag('duelSkill1',foe,null,'lock')
    await drag('duelSkill1',foe,null,'round')
    await drag('duelSkill1',foe,null,'expired')
    const hint=()=>page.evaluate(()=>find('duelOrderHint').getComponent(cc.Label).string)
    const before=await hint()
    await drag('duelSkill1',foe,null,'return')
    assert.equal(await hint(),before,'return to source mistaken for tap')
    await page.evaluate(()=>mana(0))
    await frame()
    await drag('duelSkill1',foe)
    await page.evaluate(n=>mana(n),rules.startMana)
    await frame()
    for(const s of tacticSkills){
        const target=s.aim==='ally'?ally:enemy
        await drag('duelSkill'+s.id,'duelTarget'+target,{skill:s.id,target})
    }
    await tap('duelSkill2')
    await tap(friend)
    assert.deepEqual(await page.evaluate(()=>orders),[])
    await drag('duelSkill1',foe,null,'return')
    await tap('duelLock')
    assert.deepEqual(await page.evaluate(()=>orders.splice(0)),[{skill:2,target:ally}])
    await page.evaluate(()=>mount('drill'))
    await frame()
    const drillOrder=(skill,target)=>({op:'drillOrder',id:'drill',rev:12,skill,target})
    const ready=()=>page.evaluate(()=>find('drillLock').getComponent(cc.Button).interactable)
    assert.equal(await ready(),false)
    await drag('drillSkill3','duelUnit'+ally)
    await drag('drillSkill4','duelUnit'+enemy)
    for(const s of tacticSkills){
        const own=(side?-1:1)*(s.id>2?10034:10010)
        const target=s.aim==='ally'?own:-own
        await drag('drillSkill'+s.id,'duelUnit'+target,drillOrder(s.id,target))
    }
    const target=lesson.hintTarget||lesson.targets[0]
    if(!lesson.visible){
        await tap('duelUnit'+target)
        assert.equal(await ready(),false,'blind lesson preselected an order')
        await tap('drillSkill3')
    }
    await tap('duelUnit'+target)
    assert.equal(await ready(),true)
    assert.deepEqual(await page.evaluate(()=>orders),[])
    await tap('drillLock')
    assert.deepEqual(await page.evaluate(()=>orders.splice(0)),[drillOrder(lesson.hintSkill||3,target)])
    await tap('drillPass')
    assert.deepEqual(await page.evaluate(()=>orders.splice(0)),[drillOrder(0,0)])
    await page.evaluate(()=>mount('practice'))
    await frame()
    await drag('practiceSkill1','practiceUnit'+(-formation.team[1]))
    await drag('practiceSkill1','practiceUnit'+(-formation.team[0]),{skill:1,target:-formation.team[0]})
    if(touch){
        await page.evaluate(()=>mount('story'))
        await page.waitForFunction(()=>orders.length)
        assert.deepEqual(await page.evaluate(()=>orders),[{op:'order',id:'story',round:1,skill:0,target:0}])
        assert(!await page.evaluate(()=>!!find('duelOrders')))
    }
    assert.deepEqual(errors,[])
    await page.close()
    console.log('PASS',touch?'touch':'mouse',viewport,'duel, drill, practice'+(touch?', campaign':''))
}

async function main(){
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{await check(browser,true);await check(browser,false)}
    finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
