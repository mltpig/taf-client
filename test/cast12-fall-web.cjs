// Offline WebGL regression. A nonlethal contact shows the guard sheet.
// The lethal contact must hand back to the full fall, including the landing.
const assert=require('node:assert/strict')
const {chromium}=require('./jade-roster.cjs')
const url=new URL(process.env.BRUSH_URL||'http://127.0.0.1:18480/')

async function sample(){
    const {preparePaper}=__require('HuntPaper'),{tables}=__require('ModuTables')
    const Fighter=__require('HuntFighter').default,Cast=__require('HuntCast').default
    const Duel=__require('DuelStage').default,{box}=__require('BrushUi')
    const canvas=cc.find('Canvas'),draw=()=>new Promise(resolve=>cc.director.once(cc.Director.EVENT_AFTER_DRAW,resolve))
    const check=(value,message)=>{if(!value)throw Error(message)}
    check(cc.game.renderType===cc.game.RENDER_TYPE_WEBGL,'WebGL required')
    const {fields}=__require('HuntSheets')
    const units=tables.units.filter(u=>u.id===10001||fields[u.id])
    const attacker=units.find(u=>u.id===10003),boss=tables.enemies.find(u=>u.id===1)
    const unit=(u,id)=>({...u,id,ranged:u.role==='ranged',cell:5,hp:500,maxHp:500,shield:0,rage:100})
    const first=410,last=540,end=1000,fall=tables.stage[0].fallMs
    const times=[first,last,...[.25,.5,.85,1].map(t=>last+fall*t)]
    for(const [i,hero] of units.entries())for(const duel of [true,false]){
        const root=box(canvas,'fallProbe',0,0,1280,720)
        const source=duel?unit(attacker,attacker.id):unit(boss,-1)
        const target=unit(hero,duel?-hero.id:hero.id)
        const hits=[first,last].map((at,j)=>({at,target:target.id,kind:'ultimate',damage:250,hp:j?0:250,rage:100,fx:source.fx}))
        const attack={hero:source.id,target:target.id,hits,kind:'ultimate',round:1,at:0,end,rage:0}
        await preparePaper(duel?[hero.id,source.id]:[hero.id],duel?[]:[-1],root)
        const start=[source,target]
        const stage=duel?new Duel(root,start,i%2,100,()=>{}):new Cast(root)
        const actor=duel?null:new Fighter(root,source,null,100)
        const victim=duel?stage.fighters[target.id]:new Fighter(root,target,null,100)
        try{
            if(duel){
                stage.fx.unschedule(stage.tick)
                stage.play({start,events:[attack],round:1,orders:[],durationMs:end},()=>{})
            }else{
                actor.begin(attack,victim)
                victim.expect(attack)
            }
            const tag=hero.id+(duel?' duel':' hunt'),seen=new Set()
            const body=duel?victim.body:victim.node,paper=victim.paper,guard=stage.pigment.receiver
            for(const ms of times){
                if(duel)stage.tick((ms+.00001-stage.now)/1000)
                else{
                    const hit=hits.find(h=>h.at===ms)
                    if(hit)victim.hit(attack,hit,actor)
                    victim.paint(ms,1,true,false,1)
                    stage.paint(actor,victim,ms,1)
                }
                const visible=body.opacity>0&&paper.node.opacity>0&&paper.node.activeInHierarchy
                if(ms===first){
                    check(guard.activeInHierarchy&&!visible,tag+' missing live guard')
                    continue
                }
                check(!guard.active&&paper.clip==='fall',tag+' guard covers fall at '+ms)
                check(visible===(ms<last+fall),tag+' incorrect fade at '+ms)
                if(visible){
                    check(body.zIndex===guard.zIndex,tag+' behind ground effects')
                    for(const node of [body,paper.node]){
                        check(Math.abs(Math.abs(node.scaleX)-Math.abs(node.scaleY))<1e-5,tag+' stretched fall at '+ms)
                        check(Math.abs(node.angle)<1e-5,tag+' rotated twice at '+ms)
                    }
                    seen.add(paper.frameIndex)
                }
            }
            check(seen.size===4,tag+' skipped a fall drawing')
        }finally{
            if(duel)stage.destroy()
            else{stage.dispose();actor.dispose();victim.dispose()}
            root.destroy()
            await draw()
        }
    }
    return units.length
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
        assert.equal(await page.evaluate(sample),19)
        assert.deepEqual(errors,[])
        console.log('WebGL: all 19 illustrated heroes guard, fall and fade in hunt and duel')
    }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
