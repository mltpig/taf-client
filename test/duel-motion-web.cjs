// Sample the actual Creator sprite geometry in an isolated local web build.
// No account, matchmaking, or writes to the server are needed.
const assert=require('node:assert/strict'),path=require('node:path')
const {chromium}=require('./jade-roster.cjs')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18480/'
const source=path.resolve(process.env.DUE_SERVER||path.join(__dirname,'../../due-server'),'internal/pvp/luban')
const beasts=require(path.join(source,'tbstorybeast.json'))
const [rule]=require(path.join(source,'tbrule.json'))

async function play({beasts,rule}){
    const Stage=__require('DuelStage').default,Beast=__require('ShanhaiArt').default
    const {preparePaper}=__require('HuntPaper'),{tables}=__require('ModuTables')
    const {box}=__require('BrushUi'),root=cc.find('Canvas')
    const draw=()=>new Promise(done=>cc.director.once(cc.Director.EVENT_AFTER_DRAW,done))
    const check=(condition,msg)=>{if(!condition)throw Error(msg)}
    const webGL=cc.game.renderType===cc.game.RENDER_TYPE_WEBGL
    check(webGL,'WebGL renderer is required to test the mesh poses')
    const results=[]
    // Record local vertices, not the world position. Sliding a still sprite
    // across the arena would count as just one pose here.
    function pose(node){
        const sprite=node.getComponent(cc.Sprite)||node.getComponentInChildren(cc.Sprite),frame=sprite?.spriteFrame
        check(frame?.textureLoaded(),'missing '+node.name)
        const grid=frame.vertices,r=frame.getRect()
        const key=[r.x,r.y,r.width,r.height]
        if(sprite.type===cc.Sprite.Type.MESH){
            check(grid?.x.length>4,'invalid mesh')
            for(let i=0;i<grid.x.length;i+=3){
                const x=grid.x[i],y=grid.y[i]
                check(Number.isFinite(x+y),'invalid joint')
                key.push(Math.round(x*10),Math.round(y*10))
            }
        }
        return key.join(',')
    }
    const cell=[2,3,6,8,5]
    for(let k=0;k<beasts.length;k+=5){
        const heroes=tables.units.slice(k,k+5),team=heroes.length?heroes:tables.units.slice(0,1)
        const group=beasts.slice(k,k+5).map(v=>({...v,id:-v.id-1}))
        const units=[...team,...group].map((v,i)=>({...v,ranged:v.ranged??v.role==='ranged',
            hp:9000,maxHp:9000,rage:100,guard:false,shield:0,cell:cell[i%5]}))
        const parent=box(root,'motionProbe',0,0,1280,720),bodies={}
        await Promise.all(group.map(b=>{
            const body=bodies[b.id]=box(parent,'monster'+b.id,0,0,1,1)
            return Beast.draw(body,b.id,tables.stage[0].heroHeight*.86,false,true)
        }))
        await preparePaper(team.map(u=>u.id),[],parent)
        const stage=new Stage(parent,units,0,100,()=>{},{},undefined,bodies)
        stage.fx.unschedule(stage.tick)
        try{
            await draw()
            for(const row of [...heroes,...group]){
                const id=row.id,actor=stage.fighters[id],name=row.name
                const sample=(kind)=>{
                    const major=kind==='ultimate',target=id<0?team[0].id:group[0].id
                    const end=major?rule.ultimateMs:rule.normalMs,first=major?rule.ultimateHitMs:rule.normalHitMs
                    const n=major?row.beats:1
                    const hits=Array.from({length:n},(_,j)=>({target,kind,fx:row.fx,damage:1,rage:100,
                        at:first+Math.floor(j*(end-rule.recoverMs-first)/Math.max(1,n-1)),hp:8999-j}))
                    const e={hero:id,target,at:0,end,kind,hits,rage:0,round:1}
                    const poses=new Set()
                    let done=0,prev=-1,last
                    stage.play({start:units,orders:[],round:1,events:[e],durationMs:end,
                        playbackMs:end+(major?rule.ultimateHoldMs:0)},()=>done++)
                    for(let i=0;!done&&i<140;i++){
                        // Medium ultimates stay on the actor's own film.
                        const node=major&&!actor.paper?.medium?(actor.beast?.sheet?stage.beasts.node:stage.pigment.node):actor.body
                        const key=pose(node)
                        if(stage.now===prev)check(key===last,name+' pose moved during hit stop')
                        poses.add(key)
                        prev=stage.now;last=key
                        stage.tick(1/60)
                    }
                    check(done===1&&stage.fighters[target].unit.hp===9000-n,name+' dropped hit or failed to finish')
                    return poses.size
                }
                const cycle=new Set()
                for(let j=0;j<32;j++){
                    stage.tick(tables.stage[0].breathMs/32000)
                    actor.beast?.update(tables.stage[0].breathMs/32000)
                    cycle.add(pose(actor.body))
                }
                const normal=id<0?sample('normal'):null
                const cast=id===10001?null:sample('ultimate')
                if(actor.paper?.medium){
                    // Exposure counts include held frames. Require every distinct
                    // drawing in the exported idle and unawakened cast to play.
                    const clips=actor.paper.film.data.clips
                    const base=clips.tideSea0?'tideSea':'storm'
                    const idleFrames=new Set(clips.breath).size
                    const castFrames=new Set([0,1,2].flatMap(i=>clips[base+i])).size
                    check(cycle.size===idleFrames&&cast===castFrames,name+' missing medium drawings')
                }
                results.push({id,name,idle:cycle.size,normal,cast,medium:!!actor.paper?.medium,illustrated:!!actor.paper?.illustrated})
            }
        }finally{stage.destroy();parent.destroy();await draw()}
    }
    return results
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
        const results=await page.evaluate(play,{beasts,rule})
        assert.deepEqual(errors,[])
        assert.equal(results.length,75)
        if(process.env.TRACE_MOTION)console.table(results)
        assert.equal(results.filter(r=>r.medium).length,6)
        const gaps=results.filter(r=>r.idle<(r.illustrated?16:r.medium&&r.id!==10034?8:32)||
            r.normal!==null&&r.normal<16||r.cast!==null&&r.cast<(r.medium?16:24))
        assert.deepEqual(gaps,[])
        console.log('WebGL pose coverage:',results.length,'idle cycles, 50 regular attacks, 74 ultimates')
    }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
