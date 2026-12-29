// Renderer fixtures only. No room, orders, API substitutions or combat rolls.
// Run test/pvp-online.cjs separately to exercise real two-client combat.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {chromium}=require(require.resolve('playwright-core',{paths:[
    __dirname,path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
]}))
const base=Number(process.env.PVP_BASE_PORT||18191)
assert(Number.isInteger(base)&&base>=1024&&base<=65533,'Invalid PVP_BASE_PORT')
const preview='pvp-preview'+(process.env.PVP_BASE_PORT?'-'+base:'')
const out=process.env.PVP_OUT||path.resolve(__dirname,'../build',preview,'stage')

async function sample(){
    const Stage=__require('DuelStage').default
    const {preparePaper,originalSheet,fieldSheet,guardSheet}=__require('HuntPaper')
    const {tables,uiCopy}=__require('ModuTables')
    const {box,picture}=__require('BrushUi')
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
    const check=(v,msg)=>{if(!v)throw Error(msg)}
    // This suite checks Shen's blade and the 18 shared painted sheets.
    const {fields}=__require('HuntSheets')
    const heroes=tables.units.filter(u=>u.id===10001||fields[u.id]).sort((a,b)=>a.id-b.id)
    check(heroes.length===19&&new Set(heroes.map(u=>u.id)).size===19,'Expected the 19-hero cast')
    // A saved opt-in must not restore the control, including after returning
    // from room entry. This uses the same lobby and buttons as an online room.
    localStorage.setItem('modu.duel.illustrations.1','on')
    const lobby=box(cc.find('Canvas'),'lobbyTest',0,0,1440,720),noop=()=>{}
    try{
        const profile={rules:{},formation:{team:heroes.slice(0,5).map(v=>v.id)}}
        __require('DuelPages').lobby(lobby,profile,'123456',noop,noop,noop,noop,noop,{})
        const desk=lobby.getChildByName('duelDesk')
        check(!lobby.getChildByName('duelPortraits'),'legacy portrait control')
        desk.getChildByName('duelJoin').emit('click')
        check(!desk.active,'room keypad did not open')
        lobby.getChildByName('duelKeypad').getChildByName('duelJoinBack').emit('click')
        check(desk.active&&lobby.getChildByName('duelHelp').active&&!lobby.getChildByName('duelPortraits'),'failed to restore lobby')
    }finally{lobby.destroy()}
    const report={mode:'Cocos DuelStage fixtures, offline playback only',casts:[],outcomes:[],interruptions:[],slowFrames:[],shots:[]}
    const page=box(cc.find('Canvas'),'stageTest',0,0,1280,720)
    page.zIndex=30000
    page.scale=Math.min(cc.winSize.width/1280,cc.winSize.height/720)
    const back=picture(page,'abyssTerrace',0,78,1800,900)
    async function shot(name){
        await frame()
        await frame()
        check(back.getComponent(cc.Sprite).spriteFrame?.textureLoaded(),'Missing duel background')
        await window.saveStageFrame(name)
        report.shots.push(name+'.png')
    }
    const hp=5000
    const makeTeam=team=>[1,-1].flatMap(sign=>team.map((u,i)=>({
        id:sign*u.id,name:u.name,ultimate:u.ultimate,ranged:u.role==='ranged',
        cell:[5,0,7,2,3][i],speed:u.speed,hp,maxHp:hp,rage:100,guard:false,shield:0
    })))
    function makeRound(start,hero,flags={},kind='ultimate',ko=false){
        const u=heroes.find(v=>v.id===Math.abs(hero)),target=-hero,major=kind==='ultimate'
        const end=major?1050:620,first=major?510:280,count=major?u.beats:1
        const damage=flags.immune||flags.dodge?0:flags.crit?(flags.block?90:150):(flags.block?60:100)
        const units=start.map(v=>({...v,hp:ko&&v.id===target?damage:hp,
            rage:v.id===target?35:major?100:10}))
        const hits=Array.from({length:ko?1:count},(_,i)=>({
            at:first+Math.floor((end-first-250)*i/Math.max(1,count-1)),target,kind,fx:u.fx,
            damage,hp:ko?0:hp-damage*(i+1),rage:damage?40:35
        }))
        const e={round:1,at:0,end,hero,target,kind,rage:major?0:50,hits,...flags}
        return {round:1,start:units,events:[e],durationMs:end,playbackMs:end+(major?530:0),
            auto:[false,false],orders:[{skill:0,target:0},{skill:0,target:0}]}
    }

    async function exercise(team,side){
        const start=makeTeam(team)
        await preparePaper(team.map(u=>u.id),[])
        const stage=new Stage(page,start,side,100,()=>{})
        // Only this stage is stepped by hand. Canvas drawing, resources and
        // other Cocos components continue ticking on the real director.
        stage.fx.unschedule(stage.tick)
        const ink=stage.pigment,field=ink.field,rift=stage.rift
        const shen=team.some(u=>u.id===10001)
        const ready=()=>stage.atlases.length===2&&(!shen||rift?.blade.ready&&
            rift.tip.spriteFrame?.textureLoaded()&&rift.frames.length===4&&rift.halo.ready)
        let context='side '+side
        const expect=(v,msg)=>check(v,context+' @ '+stage.now+' ms: '+msg)
        const clean=()=>{
            const layers=[field.back,field.front,field.spirit,...field.accents]
            expect(!ink.node.active&&!ink.receiver.active&&layers.every(v=>!v.node.active),'paint still visible')
            expect(!rift?.root.active&&!rift?.flare.active,'sword tide still visible')
            expect(!stage.title.node.active,'stale move title')
            expect(!page.getChildByName('inkPortrait'),'stale portrait')
        }
        function sync(){
            stage.sync(start)
            clean()
            for(const f of stage.seats){
                const n=f.paper.node
                expect(f.unit.hp===hp&&n.activeInHierarchy&&n.opacity>0&&!f.tally.node.active,'stale fighter '+f.unit.id)
                expect(Math.abs(n.x-f.foot.x)<.01&&Math.abs(n.y-f.foot.y)<.01,'fighter displaced '+f.unit.id)
            }
        }
        async function replay(hero,flags={},kind='ultimate',ko=false){
            const round=makeRound(start,hero,flags,kind,ko),e=round.events[0],id=Math.abs(hero)
            const actor=stage.fighters[hero],victim=stage.fighters[-hero],face=(side===0)===(hero>0)?1:-1
            const labels=Object.keys(flags),full=kind==='ultimate'&&!ko&&!labels.length
            const key=labels.join('-'),cells=new Set()
            context=[side,hero,kind,key,ko?'KO':''].join('/')
            expect(actor!==victim&&actor.face===face&&victim.face===-face,'seat ownership')
            let done=0,i=0,tally='',elapsed=0
            stage.play(round,()=>done++)
            while(!done){
                stage.tick(.025)
                elapsed+=25
                expect(!page.getChildByName('inkPortrait'),'skill portrait mounted during battle')
                expect(elapsed<=round.playbackMs+1000,'clock failed to finish')
                if(full&&id!==10001&&ink.node.active)cells.add(ink.frame)
                if(full&&id===10001&&rift.root.active)cells.add(rift.blade.seated.index)
                const before=i
                while(i<e.hits.length&&e.hits[i].at<=stage.now)i++
                const last=e.hits[i-1]
                expect(actor.unit.hp===hp&&actor.unit.rage===e.rage,'caster state')
                expect(victim.unit.hp===(last?.hp??(ko?e.hits[0].damage:hp))&&
                    victim.unit.rage===(last?.rage??35),'target state at beat '+i)
                if(before===i)continue
                const label=victim.tally
                tally=label.string
                expect(label.node.activeInHierarchy&&label.node.opacity>0,'hidden tally')
                for(const flag of labels){
                    const word=uiCopy.Duel[flag]
                    expect(word&&tally.includes(word),'missing '+flag+' in '+tally)
                }
                const amount=e.hits.slice(0,i).reduce((sum,h)=>sum+h.damage,0)
                if(amount)expect(tally.match(/\d+/)?.[0]===String(amount),'expected '+amount+', got '+tally)
                else{
                    expect(!/\d/.test(tally),'spurious damage '+tally)
                    expect(!ink.receiver.active,'evaded strike used the hit reaction')
                    if(flags.dodge)expect(Math.abs(victim.paper.node.x-victim.foot.x)>1,'dodge did not move')
                }
                if(full){
                    expect(stage.title.string===actor.unit.ultimate,'wrong title')
                    if(id===10001){
                        expect(rift.root.activeInHierarchy&&rift.flare.activeInHierarchy&&
                            rift.root.scaleX===face&&rift.flare.scaleX===face&&
                            rift.blade.seated.clip==='ritual'&&!ink.node.active,'missing sword tide')
                        const {x,y,tipX,tipY}=rift.blade.pose
                        expect([x,y,tipX,tipY].every(Number.isFinite),'invalid sword projection')
                    }else{
                        const sprite=n=>n.getComponent(cc.Sprite).spriteFrame
                        const cel=sprite(ink.node),counter=sprite(ink.receiver)
                        expect(ink.node.activeInHierarchy&&ink.node.opacity>0&&ink.node.scaleX===face&&
                            cel?.textureLoaded()&&cel.getTexture()===originalSheet(id),'wrong caster or mirror')
                        expect(stage.ink.id===id&&stage.ink.index===i-1,'ink out of sync')
                        expect(!rift?.root.active&&ink.receiver.activeInHierarchy&&counter?.textureLoaded()&&
                            counter.getTexture()===guardSheet(id),'wrong drawn receiver')
                        expect([field.front,field.back].some(v=>v.node.activeInHierarchy&&v.node.opacity>0&&
                            v.spriteFrame?.getTexture()===fieldSheet(id)),'missing field at contact')
                    }
                }
                if(!side&&!before&&!ko){
                    if(full&&[10001,-10001,10003,-10019].includes(hero))await shot('ultimate-'+(hero>0?'left-':'right-')+id)
                    if(labels.length&&kind==='ultimate')await shot('outcome-'+key)
                }
            }
            expect(done===1&&i===e.hits.length&&!stage.playing,'incomplete timeline')
            clean()
            if(full){
                expect(cells.size>=4,'static illustration')
                expect(elapsed>round.durationMs,'missing presentation clock')
                report.casts.push({side,hero,face,frames:cells.size,beats:i,hp:victim.unit.hp,tally,elapsed})
            }else report.outcomes.push({side,hero,kind,flags,ko,hp:victim.unit.hp,tally})
            sync()
        }
        try{
            const until=performance.now()+10000
            while(!ready()&&performance.now()<until)await frame()
            expect(ready(),'missing duel textures')
            for(const u of team){
                if(report.casts.some(c=>c.side===side&&c.hero===u.id))continue
                for(const sign of [1,-1])await replay(sign*u.id)
            }
            if(shen){
                for(const kind of ['normal','ultimate']){
                    for(const flags of [{immune:true},{dodge:true},{block:true},{crit:true},{block:true,crit:true}]){
                        await replay(-10003,flags,kind)
                    }
                }
                await replay(10003,{},'ultimate',true)
                for(const hero of [-10001,10003]){
                    context='interrupt '+hero+' side '+side
                    const round=makeRound(start,hero)
                    let done=0
                    stage.play(round,()=>done++)
                    for(let i=0;stage.now<520&&i<80;i++)stage.tick(.025)
                    expect(stage.now>=520&&(hero===-10001?rift.root.active:ink.receiver.active),'missing interrupted effect')
                    sync()
                    stage.tick(3)
                    expect(!done,'cancelled callback fired')
                    clean()
                    report.interruptions.push({side,hero})
                    stage.play(round,()=>done++)
                    stage.tick(4)
                    stage.tick(.1)
                    const last=round.events[0].hits.at(-1),victim=stage.fighters[-hero]
                    expect(done===1&&victim.unit.hp===last.hp&&victim.unit.rage===last.rage,'slow-frame drain')
                    clean()
                    report.slowFrames.push({side,hero,hp:victim.unit.hp})
                }
            }
        }finally{stage.destroy()}
        expect(!cc.isValid(stage.root,true)&&!ink.ready&&!rift?.blade.ready,'stage still retained')
        await frame()
    }
    try{
        for(let i=0;i<heroes.length;i+=5){
            const group=heroes.slice(i,i+5)
            if(group.length<5)group.push(heroes[1])
            for(const side of [0,1])await exercise(group,side)
        }
        return report
    }finally{page.destroy()}
}

async function main(){
    fs.mkdirSync(out,{recursive:true})
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
    try{
        const p=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true,isMobile:true})
        const errors=[],origins=[base,base+1,base+2].map(port=>'http://127.0.0.1:'+port)
        p.on('pageerror',e=>errors.push(e.message))
        p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_FAILED'))errors.push(m.text().slice(0,180))})
        await p.route('**/*',r=>origins.includes(new URL(r.request().url()).origin)?r.continue():r.abort())
        await p.exposeFunction('saveStageFrame',async name=>{
            assert.match(name,/^[a-z0-9-]+$/)
            await p.screenshot({path:path.join(out,name+'.png')})
        })
        await p.goto(origins[1]+'/')
        await p.waitForFunction(()=>window.__require&&window.cc&&cc.find&&cc.find('Canvas/lineBtn')?.activeInHierarchy&&
            __require('AssetManager').default.getPrefab('awardPanel')&&__require('ModuTables').tables?.units?.length)
        const report=await p.evaluate(sample)
        assert.deepEqual(errors,[])
        assert.equal(report.casts.length,76)
        for(const a of report.casts){
            const b=report.casts.find(c=>c.side!==a.side&&c.hero===a.hero)
            assert.deepEqual({...a,side:b.side,face:-a.face},b,'Perspective mismatch for '+a.hero)
        }
        assert.equal(report.outcomes.length,22)
        assert.equal(report.interruptions.length,4)
        assert.equal(report.slowFrames.length,4)
        fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(report,null,2)+'\n')
        console.log('Cocos stage fixtures passed',report.casts.length,'casts,',report.outcomes.length,'outcomes,',report.shots.length,'screenshots in',out)
    }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
