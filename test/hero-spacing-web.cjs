// Run against a Creator Web Mobile build. BRUSH_OUT optionally saves the actual board.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18473/'
async function run(browser){
    const page=await browser.newPage({viewport:{width:1440,height:720},deviceScaleFactor:2,hasTouch:true})
    const errors=[]
    page.on('pageerror',e=>{errors.push(e.message);if(errors.length<3)console.error(e.message)})
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    await page.goto(url)
    await page.waitForFunction(()=>window.__require&&window.cc&&cc.director.getScene()?.name==='login'&&
        __require('HeroManager').default.heroData.length&&__require('AssetManager').default.getPrefab('awardPanel'))
    await page.evaluate(()=>{
        const mod=k=>__require(k).default
        mod('PlayerManager').initOutLine()
        window.scene=()=>mod('GameManager').getFM()?.brush
        const book=__require('BrushTypes').books[0]
        const brush={chapter:1,team:[10001,10002,10006,10007],pact:'none',rivers:true}
        mod('GameUtils').loadScene({name:'pve',type:1,mapId:String(book.mapId),waveId:String(book.waveId),customData:{brush}})
    })
    await page.waitForFunction(()=>scene()?.workshop?.open)
    const action=async fn=>assert.equal(await page.evaluate(fn),'')
    await action(()=>scene().workshop.recruit(0,cc.v2(-300,75)))
    await page.waitForFunction(()=>scene().heroes[0].bloodItem.node.getChildByName('rageLoad').getChildByName('FootSeal'))
    async function inspect(name){
        await page.waitForTimeout(520)
        const result=await page.evaluate(()=>{
            const s=scene()
            return s.heroes.map(h=>{
                const n=h.node,b=n.getChildByName('headIcon'),rig=b.getChildByName('inkRig')
                const p=rig.convertToWorldSpaceAR(cc.v2()),axis=(x,y)=>rig.convertToWorldSpaceAR(cc.v2(x,y)).sub(p).mag()
                const strip=h.bloodItem.node.getChildByName('rageLoad')
                const foot=strip.getChildByName('FootSeal')
                return {x:n.x,y:n.y,z:n.zIndex,scale:Math.abs(b.scaleX),ratio:axis(1,0)/axis(0,1),
                    top:b.convertToWorldSpaceAR(cc.v2(0,b.height*1.5/2)).y,
                    arcBottom:foot.convertToWorldSpaceAR(cc.v2(0,-7)).y,
                    collision:n.getComponent(cc.BoxCollider).size.width,number:h.heroIde.string,
                    arc:foot.activeInHierarchy,bar:strip.getComponent(cc.Sprite).enabled}
            })
        })
        console.log(name,result.map(r=>[r.x,r.y,r.z,r.scale.toFixed(3),r.ratio.toFixed(3)]))
        if(process.env.BRUSH_OUT)await page.screenshot({path:process.env.BRUSH_OUT+'/'+name+'.png',clip:{x:400,y:130,width:480,height:390}})
        result.forEach((r,i)=>{
            assert(Math.abs(r.scale-.628)<.0001,name+' changed the reference hero scale')
            assert(Math.abs(r.ratio-1)<.002,'squashed rig')
            assert.equal(r.collision,55)
            assert.equal(r.number,String(i+1))
            assert(r.arc&&!r.bar)
        })
        return result
    }
    await inspect('solo')
    await action(()=>scene().workshop.recruit(1,cc.v2(-300,0)))
    const [upper,lower]=await inspect('vertical')
    assert(upper.arcBottom>lower.top)
    assert(lower.z>upper.z)
    await action(()=>scene().workshop.move(1,cc.v2(-300,13)))
    await inspect('tight')
    await page.evaluate(()=>scene().workshop.undo())
    await action(()=>scene().workshop.move(1,cc.v2(-225,75)))
    await inspect('horizontal')
    await action(()=>scene().workshop.move(1,cc.v2(-300,150)))
    const [front,back]=await inspect('reverse')
    assert(front.z>back.z)
    await action(()=>scene().workshop.move(1,cc.v2(-110,30)))
    await inspect('apart')
    await page.evaluate(()=>{
        const s=scene()
        for(let i=0;i<3;i++)s.workshop.undo()
        s.heroes[0]._skill.fullRage()
        s.heroes[1]._skill.changeRage(s.heroes[1]._skill.getMaxRage()*.55)
    })
    const [restored,second]=await inspect('ready')
    assert(second.z>restored.z)
    await page.evaluate(()=>{scene().automatic=false;scene().workshop.go()})
    const [battle,below]=await inspect('battle')
    assert(battle.arcBottom>below.top)
    assert.deepEqual(errors,[])
    await page.close()
}
async function main(){
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{await run(browser)}finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
