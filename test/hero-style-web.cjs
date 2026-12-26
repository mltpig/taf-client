// Verify migration on a cold browser and a reload using the shipped battle UI.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {chromium}=require('playwright-core')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18473/'
const atlasIds=['','B','C','D'].map(s=>JSON.parse(fs.readFileSync(
    __dirname+'/../assets/resources/inkCast/paperPlayers'+s+'_tex.json.meta')).uuid)

async function run(browser){
    const key='modu.heroStyle',save='modu.brush.1.9'
    const record=JSON.stringify({wave:18,ticket:true,kills:164,wins:2})
    const storageState={cookies:[],origins:[{origin:new URL(url).origin,localStorage:[
        {name:key,value:'pixel'},{name:save,value:record}
    ]}]}
    const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,storageState})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    const storage=()=>page.evaluate(([key,save])=>[key,save].map(k=>cc.sys.localStorage.getItem(k)),[key,save])
    for(const attempt of ['legacy pixel preference','clean reload']){
        await page.goto(url)
        await page.waitForFunction(()=>window.__require&&window.cc&&cc.find('Canvas/lineBtn')?.activeInHierarchy&&
            !!__require('AssetManager').default.getPrefab('awardPanel'))
        assert.deepEqual(await storage(),[null,record],attempt+' at login')
        await page.evaluate(()=>{
            window.find=(name,n=cc.find('Canvas'))=>{
                if(!n?.activeInHierarchy)return
                if(n.name===name)return n
                for(const c of n.children){const a=find(name,c);if(a)return a}
            }
            window.s=()=>__require('GameManager').default.getFM()?.brush
        })
        for(const k of ['lineBtn','okBtn','towerMenu','chapterBtn','brushStart','brushSuggest','brushGo']){
            await page.waitForFunction(key=>!!find(key),k)
            await page.waitForTimeout(310)
            await page.touchscreen.tap(...await page.evaluate(key=>{
                const p=find(key).convertToWorldSpaceAR(cc.v2())
                return [innerWidth*p.x/cc.winSize.width,innerHeight*(1-p.y/cc.winSize.height)]
            },k))
        }
        await page.waitForFunction(()=>s()?.started&&s().heroes.length>0)
        const actors=await page.evaluate(()=>{
            const hasSwitch=n=>n.name==='heroStyle'||n.children.some(hasSwitch)
            if(hasSwitch(cc.find('Canvas')))throw Error('old hero style switch still mounted')
            if(cc.resources.getDirWithPath('inkCast').some(r=>/riverPlayers[B-D]?_tex$/.test(r.path)))
                throw Error('retired hero texture still packaged')
            return s().heroes.map(h=>{
                const {costumes,gesture}=h.cast
                const atlas=gesture.display.dragonAtlasAsset
                const slots=gesture.armature.getSlots().filter(slot=>slot.displayIndex>=0)
                if(!slots.length||slots.some(slot=>slot.getTexture()!==atlas.texture))
                    throw Error('unexpected skin override for '+h.pid)
                return {id:+h.pid,pages:costumes.map(p=>p._uuid),atlas:atlas._uuid,
                    size:[atlas.texture.width,atlas.texture.height]}
            })
        })
        for(const {id,pages,atlas,size} of actors){
            assert.deepEqual(pages,atlasIds)
            const rig=id===10002?10015:id
            assert.equal(atlas,atlasIds[Math.floor((rig-(rig>10014?10002:10001))/8)])
            assert.deepEqual(size,[2048,2048])
        }
        assert.deepEqual(await storage(),[null,record],attempt+' in battle')
        console.log('HD paper only, no switch, saved progress intact:',attempt,actors.map(a=>a.id))
    }
    assert.deepEqual(errors,[])
}
;(async()=>{
    const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
    try{await run(b)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
