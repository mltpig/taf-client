// Offline WebGL smoke test. Serve a local Creator Web Mobile build at BRUSH_URL.
// Use signed seats and the installed server's timings. No login or API traffic.
const assert=require('node:assert/strict'),path=require('node:path')
const {chromium}=require('./jade-roster.cjs')
const url=process.env.BRUSH_URL||'http://127.0.0.1:19833/'
const [rule]=require(path.resolve(process.env.DUE_SERVER||path.join(__dirname,'../../due-server'),'internal/pvp/luban/tbrule.json'))

async function battle(rule){
    const Stage=__require('DuelStage').default,ink=__require('HuntSignatures')
    const {box}=__require('BrushUi'),{preparePaper,PaperActor}=__require('HuntPaper')
    const {tables}=__require('ModuTables'),{releaseTime}=__require('HuntMotion')
    const check=(ok,message)=>{if(!ok)throw Error(message)}
    const draw=()=>new Promise(done=>cc.director.once(cc.Director.EVENT_AFTER_DRAW,done))
    check(cc.game.renderType===cc.game.RENDER_TYPE_WEBGL,'WebGL required')
    // The same target and sword film participate in every test. Keep them
    // resident until all probes finish instead of fetching them on each side.
    const canvas=cc.find('Canvas'),target=tables.units[1].id
    await preparePaper([target],[],canvas)
    const standby=new PaperActor(canvas,target,1)
    standby.node.active=false
    const cast=ink.missile
    let count=0,shots=0,replays=0,worst=0,draws=0,mediums=0
    ink.missile=(...args)=>{draws++;return cast(...args)}
    try{
        for(const hero of tables.units){
            const parent=box(cc.find('Canvas'),'normalProbe',0,0,1280,720)
            const units=[hero,tables.units[1]].map((u,i)=>({...u,id:i?-u.id:u.id,cell:5,
                hp:9000,maxHp:9000,shield:0,guard:false,rage:0,ranged:u.role==='ranged'}))
            await preparePaper([...new Set(units.map(u=>Math.abs(u.id)))],[],parent)
            const style=tables.styles.find(s=>s.id===hero.id),ranged=units[0].ranged
            const kind='normal',end=rule.normalMs,first=rule.normalHitMs
            for(const side of [0,1]){
                const stage=new Stage(parent,units,side,rule.rageMax,()=>{},{})
                stage.fx.unschedule(stage.tick)
                const a=stage.fighters[hero.id],v=stage.fighters[units[1].id]
                try{
                    await draw()
                    const paths=a.paper.medium?[hero.id===10034?'tidePalm':'strike']:style.routine
                    for(const [j,clip] of paths.entries()){
                        if(!side&&a.paper.medium)mediums++
                        if(!side)count++
                        const hit={target:units[1].id,at:first,kind,hp:8850,damage:150,rage:5,fx:hero.fx}
                        const e={hero:hero.id,round:j+1,kind,hits:[hit],target:hit.target,at:0,end,rage:40}
                        const release=a.paper.medium?first-first*.41:releaseTime(e,ranged),launch=!a.paper.medium&&ink.hasMissile(style.art)
                        let completed
                        const start=(speed,cross=false)=>{
                            completed=0
                            stage.speed=speed
                            const start=units.map((u,i)=>({...u,cell:cross?[2,8][i]:5}))
                            stage.play({start,events:[e],orders:[],round:j+1,durationMs:end,playbackMs:end},()=>completed++)
                            if(!a.paper.medium)check(a.clip===clip,clip+' rotation')
                        }
                        start(1)
                        stage.tick((release-1)/1000)
                        check(a.paper.clip===clip+'0'&&v.unit.hp===9000,clip+' early contact')
                        const last=draws
                        stage.tick(.001000001)
                        check(a.paper.clip===clip+'1'&&a.paper.index===0,clip+' release cel')
                        if(!a.paper.medium)check(a.paper.frameIndex===a.paper.film.data.clips[clip+'1'][0],
                            clip+' contact was replaced with a different costume')
                        const p=a.paper.grip(stage.fx.node,'edge')
                        if(!ranged){
                            const d=Math.abs(p.x-v.foot.x)
                            worst=Math.max(d,worst)
                            check(d<.1,clip+' missed by '+d)
                            check(Math.abs(p.y-v.foot.y-v.height*.56)<v.height*.24,clip+' wrong contact height')
                        }else if(launch){
                            const from=stage.strokes[0].from
                            check(draws===last+1&&Math.hypot(p.x-from.x,p.y-from.y)<.1,clip+' detached projectile')
                            shots++
                        }
                        await draw()
                        check(a.paper.sprite.spriteFrame.textureLoaded(),clip+' unloaded texture')
                        stage.tick(1)
                        check(completed===1&&v.unit.hp===8850,clip+' wrong damage')
                        for(const fps of [30,60])for(const speed of [1,2]){
                            start(speed,fps===30)
                            let seen=false,air=false
                            for(let n=0;!completed&&n<80;n++){
                                const previous=draws
                                stage.tick(1/fps)
                                if(a.paper.illustrated){
                                    const {node,film,frameIndex}=a.paper
                                    const [,,,w,h,px,py]=film.data.frames[frameIndex]
                                    check(Math.abs(node.width-w)+Math.abs(node.height-h)<.001,clip+' resized drawing')
                                    check(Math.abs(node.anchorX*w-px)+Math.abs((1-node.anchorY)*h-py)<.001,clip+' lost foot anchor')
                                    for(const axis of [node.scaleX,node.scaleY]){
                                        check(Math.abs(Math.abs(axis)*film.data.height/a.height-1)<.0001,clip+' changed body scale')
                                    }
                                    check(Math.abs(Math.abs(a.body.scaleX)-Math.abs(a.body.scaleY))<.0001,clip+' stretched pose')
                                }
                                const flying=stage.now>=release&&stage.now<first
                                if(launch){
                                    check(draws-previous===(flying?1:0),clip+' missing or duplicate projectile')
                                    air=air||flying
                                }
                                if(!seen&&stage.now>=first){
                                    seen=true
                                    if(!ranged)check(a.paper.clip===clip+'1'&&a.paper.index===0,clip+' skipped contact')
                                    check(v.unit.hp===8850,clip+' skipped damage')
                                }
                            }
                            check(seen&&completed===1&&(!launch||air),clip+' incomplete replay')
                            check(Math.hypot(a.body.x-a.foot.x,a.body.y-a.foot.y)<.1,clip+' failed to return')
                            replays++
                        }
                    }
                }finally{stage.destroy();await draw()}
                if(!side)await preparePaper([...new Set(units.map(u=>Math.abs(u.id)))],[],parent)
            }
            parent.destroy()
            await draw()
        }
    }finally{ink.missile=cast;standby.dispose()}
    return {count,shots,replays,worst,mediums}
}
async function main(){
    const origin=new URL(url)
    assert(['127.0.0.1','localhost','[::1]'].includes(origin.hostname))
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{
        const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'})
        const errors=[]
        page.on('pageerror',e=>errors.push(e.message))
        await page.route('**/*',r=>new URL(r.request().url()).origin===origin.origin?r.continue():r.abort())
        await page.goto(url)
        await page.waitForFunction(()=>window.__require&&window.cc&&cc.find?.('Canvas/lineBtn')?.activeInHierarchy&&__require('ModuTables').tables?.units?.length)
        const result=await page.evaluate(battle,rule)
        assert.deepEqual(errors,[])
        assert.deepEqual([result.count,result.shots,result.replays,result.mediums],[45,16,360,6])
        console.log('Hero normals in WebGL',result)
    }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
