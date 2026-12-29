// Verify migration on a cold browser and a reload using the shipped battle UI.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {chromium}=require('playwright-core')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18473/'
const read=path=>JSON.parse(fs.readFileSync(__dirname+'/../assets/resources/'+path))
const roster=read('json/modu_roster.json')
const films=Object.fromEntries(Object.keys(roster).filter(id=>roster[id].ultimate).map(id=>{
    const path='inkFilms/'+id
    const pages=Array.from({length:read(path+'.json').pages},(_,i)=>{
        const {uuid,width,height}=read(path+'_'+i+'.png.meta')
        return [uuid,width,height]
    })
    return [id,{source:read(path+'.json.meta').uuid,pages}]
}))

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
        if(attempt==='legacy pixel preference'){
            assert.deepEqual(await storage(),[null,null],attempt+' cleared on first launch')
            await page.evaluate(([key,value])=>cc.sys.localStorage.setItem(key,value),[save,record])
        }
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
        await page.waitForFunction(()=>s()?.started&&s().heroes.length>0&&s().heroes.every(h=>
            h.cast.tower?.paper?.sprite?.spriteFrame?.textureLoaded()))
        const actors=await page.evaluate(()=>{
            const hasSwitch=n=>n.name==='heroStyle'||n.children.some(hasSwitch)
            if(hasSwitch(cc.find('Canvas')))throw Error('old hero style switch still mounted')
            if(cc.resources.getDirWithPath('inkCast').some(r=>/riverPlayers[B-D]?_tex$/.test(r.path)))
                throw Error('retired hero texture still packaged')
            return s().heroes.map(h=>{
                const {tower,gesture}=h.cast,p=tower.paper
                const sprite=cc.find('headIcon/inkRig/hero'+h.pid,h.node)?.getComponent(cc.Sprite)
                const page=p.film.data.frames[p.frameIndex][0]
                if(gesture||!p.illustrated||p.film.id!==+h.pid||sprite!==p.sprite||!sprite.enabledInHierarchy||
                    sprite.spriteFrame.getTexture()!==p.film.pages[page])
                    throw Error('unexpected skin override for '+h.pid)
                return {id:+h.pid,source:p.film.source._uuid,pages:p.film.pages.map(t=>[t._uuid,t.width,t.height])}
            })
        })
        for(const {id,source,pages} of actors)assert.deepEqual({source,pages},films[id],'painted pages for '+id)
        assert.deepEqual(await storage(),[null,record],attempt+' in battle')
        console.log('HD paper only, no switch, saved progress intact:',attempt,actors.map(a=>a.id))
    }
    assert.deepEqual(errors,[])
}
;(async()=>{
    const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
    try{await run(b)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
