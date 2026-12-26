// BRUSH_URL=http://127.0.0.1:18473/ node test/last-light-audio.cjs
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18473/'
const names=['light','a','b','c','d','e','heavy','finish'].map(k=>'fist-'+k)

// Install before the engine starts. Observe calls without muting or blocking them.
// A one-shot effect could finish between scenes, so keep the full history.
function watchPlayback(){
    const played=window.playback=[]
    for(const type of [AudioBufferSourceNode,OscillatorNode,ConstantSourceNode]){
        const start=type.prototype.start
        type.prototype.start=function(...args){
            const manager=window.fm?.(),bank=manager?.ink?.impacts?.clips
            const clip=bank&&[...bank.values()].find(c=>c._nativeAsset===this.buffer)
            const valid=clip&&!this.loop&&this.context.state==='running'&&!manager.isPause&&
                manager.pveState===__require('FightEnum').PVESTATE.battle&&cc.audioEngine.getEffectsVolume()>0
            played.push(valid?clip.name:'unexpected '+type.name+'.start')
            return start.apply(this,args)
        }
    }
    const play=HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play=function(...args){
        played.push(this.tagName+'.play')
        return play.apply(this,args)
    }
    document.addEventListener('playing',e=>{
        if(e.target instanceof HTMLMediaElement)played.push(e.target.tagName+' autoplay')
    },true)
}

async function run(page){
    const errors=[],requests=new Set()
    const audioFile=/\/(audio|music|sound|sfx)\/|\.(wav|mp3|m4a|ogg|aac|flac|opus|weba|mid|caf)$/i
    page.on('request',r=>{
        const path=new URL(r.url()).pathname
        if(audioFile.test(path)||r.headers()['sec-fetch-dest']==='audio')requests.add(path)
    })
    page.on('response',r=>{
        if(/^audio\//i.test(r.headers()['content-type']))requests.add(new URL(r.url()).pathname)
    })
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(/BrushMusic|AudioManager/.test(m.text()))errors.push(m.text())})
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    page.setDefaultTimeout(18000)
    await page.addInitScript(watchPlayback)
    await page.goto(url)
    await page.waitForFunction(()=>window.__require&&window.cc&&cc.find&&
        cc.find('Canvas/lineBtn')?.activeInHierarchy&&__require('AssetManager').default.getPrefab('awardPanel'))
    const clips=await page.evaluate(()=>cc.resources.getDirWithPath('').filter(i=>
        (cc.AudioClip&&i.ctor===cc.AudioClip)||/^(audio|music|sound|sfx|inkHit)\//i.test(i.path)).map(i=>i.path))
    assert.deepEqual(clips.sort(),names.map(n=>'inkHit/'+n).sort(),'only the selected fist takes belong in the game')
    await page.evaluate(()=>{
        window.find=(name,n=cc.find('Canvas'))=>{
            if(!n?.activeInHierarchy)return
            if(n.name===name)return n
            for(const c of n.children){const r=find(name,c);if(r)return r}
        }
        window.mod=k=>__require(k).default
        window.fm=()=>mod('GameManager').getFM()
        window.scene=()=>fm()?.brush
    })
    const wait=k=>page.waitForFunction(key=>!!find(key),k)
    async function tap(key){
        await wait(key)
        await page.waitForTimeout(320)
        await page.touchscreen.tap(...await page.evaluate(k=>{
            const p=find(k).convertToWorldSpaceAR(cc.v2())
            return [innerWidth*p.x/cc.winSize.width,innerHeight*(1-p.y/cc.winSize.height)]
        },key))
    }
    async function start(){
        await page.waitForFunction(()=>fm()?.ink?.impacts?.clips.size===8&&!!find('brushGo'))
        await tap('brushSuggest')
        await tap('brushGo')
        await page.waitForFunction(()=>scene()?.started&&scene().heroes.length&&scene().enemies.length)
    }
    for(const k of ['lineBtn','okBtn','towerMenu','chapterBtn','brushStart'])await tap(k)
    assert.deepEqual(await page.evaluate(()=>playback),[],'unexpected sound before battle')
    await start()
    await page.waitForFunction(()=>scene().kills>0)
    await page.waitForFunction(()=>playback.length>0)
    const files=await page.evaluate(()=>[...fm().ink.impacts.clips.values()].map(c=>new URL(c.nativeUrl,location.href).pathname))
    assert.deepEqual([...requests].sort(),files.sort(),'unexpected audio download')
    await page.evaluate(()=>fm().pauseGame())
    await page.waitForFunction(()=>fm().ink.impacts.voices.length===0)
    const burst=await page.evaluate(()=>{
        const s=scene(),bank=fm().ink.impacts,begin=playback.length
        fm().resumeGame()
        const m=s.spawn({id:50001,tag:'normal',hp:100000,path:s.paths[0],at:0})
        s.hit(s.heroes[0],m,0,'cross')
        bank.tick(false)
        const missed=playback.length-begin
        for(let i=0;i<7;i++)s.hit(s.heroes[0],m,4,'cross')
        bank.tick(false)
        const played=playback.length-begin
        cc.game.emit(cc.game.EVENT_HIDE)
        const hidden=bank.voices.length
        cc.game.emit(cc.game.EVENT_SHOW)
        return {missed,played,hidden}
    })
    assert.deepEqual(burst,{missed:0,played:1,hidden:0},'empty hits, same-frame hits or background audio')
    const count=await page.evaluate(()=>{
        cc.audioEngine.setEffectsVolume(0)
        fm().resumeGame()
        const s=scene(),m=s.spawn({id:50001,tag:'normal',hp:100000,path:s.paths[0],at:0})
        // Exercise a real follow-up even if there is a lull in normal attacks.
        s.hit(s.heroes[0],m,4,'cross')
        return playback.length
    })
    await page.waitForTimeout(400)
    assert.equal(await page.evaluate(()=>playback.length),count,'muted hit played')
    await page.evaluate(()=>cc.audioEngine.setEffectsVolume(1))
    await page.waitForFunction(n=>playback.length>n,count)
    // Cover an actual kill, elite spawn, ward break and restart during combat.
    await page.evaluate(()=>{
        const s=scene(),path=s.paths[0]
        s.spawn({id:50003,tag:'captain',hp:20000,path,at:0})
        window.ward=s.spawn({id:50001,tag:'ward',hp:10000,path,at:0})
        if(!s.boss||s.chapter.marks.get(ward).phase!==0)throw Error('missing elite or intact ward')
        s.status(ward,'freeze',1)
    })
    await page.waitForFunction(()=>scene().chapter.marks.get(ward)?.phase===1)
    await page.evaluate(()=>{window.oldBank=fm().ink.impacts;scene().leave(true)})
    for(const win of [false,true]){
        await start()
        assert(await page.evaluate(()=>!oldBank.voices.length&&!oldBank.clips.size),'old scene retained sounds')
        await page.evaluate(()=>scene().harm(4))
        await page.waitForFunction(()=>scene().life===2&&scene().time>1)
        // Isolate the two result screens from the full 18-wave balance run.
        await page.evaluate(win=>{
            const s=scene()
            if(win){s.wave=18;s.finish(true)}
            else s.harm(2)
        },win)
        await wait('brushRetry')
        assert.deepEqual(await page.evaluate(()=>[scene().ended,scene().won,scene().life]),[true,win,win?2:0])
        await page.waitForFunction(()=>fm().ink.impacts.voices.length===0)
        await page.evaluate(()=>{window.oldBank=fm().ink.impacts})
        await tap(win?'brushLeave':'brushRetry')
    }
    await tap('towerMenu')
    await wait('chapterBtn')
    if(!await page.evaluate(()=>!!find('setBtn')))await tap('moreBtn')
    await tap('setBtn')
    await wait('playLayer')
    const controls=await page.evaluate(()=>{
        const hasMusic=n=>/^music(Slider|Handle|Txt)$/.test(n.name)||n.children.some(hasMusic)
        return hasMusic(find('playLayer'))
    })

    // Classic PvE used a separate track on scene entry.
    const beforeClassic=await page.evaluate(()=>playback.length)
    await page.evaluate(()=>{
        const wave=mod('StaticManager').getWaveData('60101')
        mod('GameUtils').loadScene({type:wave.pveType,name:'pve',mapId:100001,waveId:'60101'})
    })
    await page.waitForFunction(()=>!scene()&&fm()?.pveScene?.towers?.length>=4)
    await page.evaluate(()=>{
        const s=fm().pveScene
        for(const [i,h] of mod('PlayerManager').heroData.slice(0,4).entries()){
            const t=s.towers[[2,1,0,3][i]]
            s.createHero(mod('HeroManager').getHeroDataById(h.id),t.pos,t.index)
        }
        s.startFight()
    })
    await page.waitForFunction(()=>fm().pveScene.telemetry.read().samples>0)
    await page.waitForFunction(n=>playback.length>n,beforeClassic)
    const played=await page.evaluate(()=>playback)
    assert.deepEqual(errors,[])
    assert.equal(controls,false,'legacy music controls returned')
    assert.deepEqual([...requests].sort(),files.sort(),'unexpected audio request')
    assert.deepEqual(played.filter(name=>!names.includes(name)),[],'unexpected audio playback')
    console.log('Fist hits passed: touch, battle, mute, retry, loss, win, settings, classic PvE.',played.length,'starts',new Set(played))
}

chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=user-gesture-required']}).then(async browser=>{
    try{
        await run(await browser.newPage({viewport:{width:1280,height:720},isMobile:true,hasTouch:true}))
    }finally{await browser.close()}
}).catch(e=>{console.error(e);process.exitCode=1})
