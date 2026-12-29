// Run against a local WebGL build, without a login or any combat simulation.
const assert=require('node:assert/strict')
const {chromium}=require('./jade-roster.cjs')
const url=new URL(process.env.BRUSH_URL||'http://127.0.0.1:18480/')

async function sample(){
    const Cast=__require('InkCast').default,Tower=__require('TowerFigure').default
    const {windHand,raiseHand,gripPosition}=__require('InkRelease'),{figure}=__require('BrushPreview')
    const {tables}=__require('ModuTables'),{released}=__require('SmithRoster')
    const draw=()=>new Promise(resolve=>cc.director.once(cc.Director.EVENT_AFTER_DRAW,resolve))
    const check=(value,message)=>{if(!value)throw Error(message)}
    const ready=async(f,label)=>{
        const end=performance.now()+15000
        while(!f()&&performance.now()<end)await draw()
        check(f(),label+' timeout')
    }
    check(cc.game.renderType===cc.game.RENDER_TYPE_WEBGL,'WebGL required')
    const root=new cc.Node('towerProbe'),owner=new cc.Node('heroItem'),head=new cc.Node('headIcon')
    cc.find('Canvas').addChild(root)
    root.addChild(owner)
    owner.addChild(head)
    const cast=owner.addComponent(Cast),size=cc.size(55,55),battle={brush:true,isPause:true}
    const dress=id=>cast.dress(String(id),size,battle)
    let count=0
    dress(10030)
    dress(10010)
    cast.retire()
    for(const id of released){
        const style=tables.styles.find(s=>s.id===id)
        const icon=figure(root,id,150,0,108,108),preview=icon.getComponent(Tower)
        dress(id)
        await ready(()=>cast.tower?.paper&&preview?.paper,id)
        const tower=cast.tower,actor=tower.paper,data=actor.film.data
        const body=actor.node,rig=body.parent
        check(actor.illustrated&&actor.film.id===id&&actor.film===preview.paper.film,id+' wrong edition')
        check(!cast.gesture&&!rig.getComponentInChildren(dragonBones.ArmatureDisplay),id+' double body')
        check(rig.children.filter(n=>cc.isValid(n,true)&&n.active).length===1,id+' stale load')
        function pose(name){
            check(actor.clip===name,id+' expected '+name+', saw '+actor.clip)
            const [page,,,w,h,x,y]=data.frames[actor.frameIndex]
            check(body.getComponent(cc.Sprite).spriteFrame.getTexture()===cc.resources.get('inkFilms/'+id+'_'+page,cc.Texture2D),id+' atlas')
            check(Math.abs(body.anchorX*w-x)<.01&&Math.abs((1-body.anchorY)*h-y)<.01,id+' foot')
            check(Math.abs(body.scaleX*data.height-82.5)<.01&&body.scaleX===body.scaleY&&rig.scaleX===rig.scaleY,id+' stretch')
        }
        pose('breath')
        for(const move of style.routine){
            windHand(owner,.15)
            const age=tower.age
            cast.update(.08)
            check(tower.age===age,id+' paused')
            tower.sample(.1)
            pose(move+'0')
            cast.strike(0)
            const hand=raiseHand(owner)
            pose(move+'1')
            check(hand===tower&&actor.index===0,id+' release')
            const right=gripPosition(hand,root)
            head.scaleX=-1
            const left=gripPosition(hand,root)
            head.scaleX=1
            check(right&&left&&Math.abs(right.x+left.x)<.01&&Math.abs(right.y-left.y)<.01,id+' grip')
            tower.sample((tower.duration-tower.age)*.7)
            pose(move+'2')
            tower.sample(2)
            pose('breath')
            count++
        }
        cast.strike(0,true)
        pose(style.finisher+'0')
        tower.sample(tower.contact)
        pose(style.finisher+'1')
        tower.sample(2)
        cast.hit()
        pose('flinch')
        icon.destroy()
        cast.fall()
        const remnant=rig.parent
        check(remnant.name==='inkFall'&&!remnant.angle&&remnant.scaleX===remnant.scaleY,id+' fall transform')
        const seen=new Set()
        for(let i=0;i<4;i++){
            if(i)tower.sample(tower.duration/3)
            pose('fall')
            seen.add(actor.frameIndex)
        }
        check(seen.size===4,id+' fall missing frames')
        await ready(()=>!cc.isValid(remnant),id+' remnant')
    }
    root.destroy()
    await draw()
    return [released.length,count]
}
async function main(){
    assert(['127.0.0.1','localhost','[::1]'].includes(url.hostname))
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{
        const page=await browser.newPage({viewport:{width:1280,height:720},serviceWorkers:'block'})
        const errors=[]
        page.on('pageerror',e=>errors.push(e.message))
        await page.route('**/*',r=>new URL(r.request().url()).origin===url.origin?r.continue():r.abort())
        await page.goto(url.href)
        await page.waitForFunction(()=>window.__require&&window.cc&&cc.find?.('Canvas/lineBtn')?.activeInHierarchy&&__require('ModuTables').tables?.units?.length)
        assert.deepEqual(await page.evaluate(sample),[19,39])
        assert.deepEqual(errors,[])
        console.log('WebGL: 19 tower actors and previews, 39 normal attacks, finishers, hits, falls and pool reuse')
    }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
