// Serve a local Web Mobile build at BRUSH_URL. CUT_FRAMES saves the last
// blow and the transition to the result at 30 fps. No account or API needed.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {chromium}=require('./jade-roster.cjs')
const url=new URL(process.env.BRUSH_URL||'http://127.0.0.1:19833/')

async function sample(){
    const {box}=__require('BrushUi'),{tables}=__require('ModuTables')
    const {prepareView,arenaView}=__require('BattleView'),{preparePaper}=__require('HuntPaper')
    const Field=__require('DuelField').default,Hunt=__require('HuntPlayback').default
    const player=__require('PlayerManager').default,canvas=cc.find('Canvas')
    const draw=()=>new Promise(resolve=>cc.director.once(cc.Director.EVENT_AFTER_DRAW,resolve))
    const check=(ok,msg)=>{if(!ok)throw Error(msg)}
    function find(node,name){
        if(!node.activeInHierarchy||!cc.isValid(node,true))return
        if(node.name===name)return node
        for(const child of node.children){
            const hit=find(child,name)
            if(hit)return hit
        }
    }
    const unit=(id,cell)=>{
        const row=id===-1?tables.enemies.find(e=>e.id===1):tables.units.find(h=>h.id===Math.abs(id))
        return {...row,id,cell,ranged:row.role==='ranged',maxHp:1500,hp:300,rage:50,shield:0}
    }
    const strike=(hero,target,at=0)=>({hero,target,round:1,kind:'normal',rage:70,at,end:at+640,
        hits:[{target,at:at+280,kind:'normal',hp:0,damage:300,rage:50,fx:'cross'}]})
    const team=[10002,10003,10006,10011,10019]
    const start=[-1,1].flatMap(sign=>team.map((id,i)=>({
        ...unit(sign*id,[5,0,7,2,3][i]),hp:sign<0?1100:([10002,10019].includes(id)?300:0)
    })))
    const round={start,round:1,events:[strike(-10003,10019),strike(-10002,10002,640)],
        durationMs:1280,playbackMs:1280,orders:[]}
    await Promise.all([prepareView(0),prepareView(arenaView)])

    async function duel(side,disabled){
        player.resetShowEffect(disabled)
        const root=box(canvas,'cutTest',0,0,1280,720)
        root.zIndex=30000
        root.scale=Math.min(cc.winSize.width/1280,cc.winSize.height/720)
        await preparePaper(team,[],root)
        const battle={round:1,roundLimit:20,units:start,rageMax:100,rounds:[],reason:'pending',winner:-1}
        const room={battle,side,names:['长风','听雨'],phase:'playing'}
        const field=new Field(root,{data:{room,rules:{}}},()=>{throw Error('unexpected order')},()=>{})
        let results=0
        const settle=field.result.bind(field)
        field.result=()=>{results++;settle()}
        const {stage}=field,active=name=>find(root,name),button=name=>active(name).emit('click')
        stage.fx.unschedule(stage.tick)
        try{
            // A fresh response closes the room while the winning round is queued.
            room.phase='done'
            Object.assign(battle,{rounds:[round],winner:1,reason:'wipe',units:start.map(u=>u.id>0?{...u,hp:0}:u)})
            field.update()
            button('storySpeed')
            button('storySpeed')
            check(stage.speed===4,'failed to switch to 4x')
            if(!side||disabled){
                for(let i=0;i<21;i++){
                    stage.tick(1/60)
                    check(!active('finalCut'),'defeat or disabled effects triggered the cut')
                }
                check(results===1&&active('duelDone'),'ordinary settlement was delayed')
                return
            }
            let shown=0,written=false,blade=false,split=false,paused=false,frames=0
            const pose=n=>[n.x,n.y,n.angle,n.scaleX,n.scaleY,n.opacity]
            for(let i=0;i<180&&!active('duelDone');i++){
                stage.tick(1/60)
                if(window.saveCutFrame&&i%2===0){await draw();await window.saveCutFrame(frames++)}
                if(!active('finalCut'))continue
                check(!active('duelDone'),'result covered the cut')
                const a=active('cutUpper'),b=active('cutLower')
                if(!a||!b||!a.opacity||!b.opacity)continue
                check(!stage.fighters[10002].hp,'the penultimate enemy triggered a cut')
                shown++
                const nib=active('cutWriting').getComponent(cc.Mask)
                if(nib&&nib.alphaThreshold>0&&nib.alphaThreshold<1){
                    check(!active('cutBlade'),'slash interrupted the brush strokes')
                    written=true
                }
                const edge=active('cutBlade')
                if(edge&&!blade){
                    const from=edge.convertToWorldSpaceAR(cc.v2(-100,0))
                    const to=edge.convertToWorldSpaceAR(cc.v2(100,0))
                    check(from.x<to.x&&from.y>to.y,'slash must run from upper left to lower right')
                    check(written&&nib.alphaThreshold===0,'missing calligraphy before slash')
                    check(active('cutWash').opacity<255,'opaque wash hides the battlefield')
                    blade=true
                }
                split=split||Math.hypot(a.x-b.x,a.y-b.y)>8
                if(shown===12){
                    check(stage.fighters[10019].hp===0&&stage.now<round.durationMs,'missing slowed lethal hit')
                    const sample=()=>JSON.stringify([stage.now,pose(a),pose(b),pose(active('finalCut'))])
                    const before=sample()
                    button('battlePause')
                    field.update()
                    stage.tick(2)
                    check(sample()===before&&!active('duelDone'),'pause advanced the cut')
                    button('battlePause')
                    paused=true
                }
            }
            check(paused&&shown>24&&blade&&split,'missing glyph, split or blade at 4x')
            stage.tick(3)
            check(results===1&&active('duelDone')&&!active('finalCut'),'settlement missing or repeated')
            if(window.saveCutFrame){await draw();await window.saveCutFrame(frames++)}
            button('duelReview')
            button('duelReplay')
            for(let i=0;i<90&&!active('finalCut');i++)stage.tick(1/60)
            check(active('finalCut'),'final round replay lost its cut')
            return {shown,frames}
        }finally{
            field.destroy()
            await draw()
            check(!active('finalCut'),'cut survived stage teardown')
            root.destroy()
        }
    }
    await duel(0,false)
    await duel(1,true)
    const result=await duel(1,false)

    const screen=box(canvas,'huntTest',0,0,1440,720)
    await preparePaper([10002],[-1],screen)
    const scene={screen,canvas:box(screen,'board',0,0,1440,720),time:0,speed:2,heroes:[],fx(){},fm:{ink:{}}}
    const hunt=new Hunt(scene,{team:[10002],units:[unit(10002,5),unit(-1,4)],rageMax:100,
        win:true,reason:'kill',events:[strike(10002,-1)],durationMs:640})
    try{
        let done=false,shown=0
        for(let i=0;i<180&&!done;i++){
            scene.time=hunt.advance(scene.speed/60)
            done=hunt.tick()
            if(find(screen,'finalCut'))shown++
        }
        check(done&&!find(screen,'finalCut')&&shown>24,'hunt settled before the cut finished')
        check(hunt.hits===1&&hunt.damage===300&&hunt.hp===0,'incorrect hunt totals')
    }finally{hunt.dispose();screen.destroy()}
    return result
}

async function main(){
    assert(['127.0.0.1','localhost','[::1]'].includes(url.hostname))
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{
        const [width,height]=(process.env.BRUSH_SIZE||'1280x720').split('x').map(Number)
        const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block'})
        const errors=[],out=process.env.CUT_FRAMES
        page.on('pageerror',e=>errors.push(e.message))
        if(out){
            fs.mkdirSync(out,{recursive:true})
            await page.exposeFunction('saveCutFrame',async i=>{
                assert(Number.isInteger(i))
                await page.screenshot({path:path.join(out,String(i).padStart(3,'0')+'.png')})
            })
        }
        await page.route('**/*',r=>r.request().method()==='GET'&&new URL(r.request().url()).origin===url.origin?r.continue():r.abort())
        await page.goto(url.href)
        await page.waitForFunction(()=>window.__require&&window.cc&&cc.find?.('Canvas/lineBtn')?.activeInHierarchy&&__require('ModuTables').tables?.units?.length)
        const result=await page.evaluate(sample)
        assert.deepEqual(errors,[])
        console.log('Final cut, mirrored duel and hunt',result)
    }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
