// Run from the repository root with BRUSH_URL pointing at a Web Mobile build.
// All purchases, trial offers and clicks happen in a new offline browser profile.
const {chromium}=require("playwright-core")
const assert=require("node:assert/strict")
const fs=require("node:fs")
const path=require("node:path")
const out=process.env.BRUSH_OUT||"/tmp/ferry-words"
const url=process.env.BRUSH_URL||"http://127.0.0.1:18368/"
fs.mkdirSync(out,{recursive:true})
async function main(){
    const browser=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]})
    try {
        const page=await browser.newPage({viewport:{width:667,height:375},hasTouch:true,isMobile:true})
        const errors=[]
        page.on("pageerror",e=>errors.push(e.stack?.slice(0,500)))
        await page.route("**/*",r=>r.request().url().startsWith(url)?r.continue():r.abort())
        await page.goto(url)
        await page.waitForFunction(()=>window.__require&&window.cc&&cc.director.getScene()?.name==="login"&&
            __require("HeroManager").default.heroData.length===__require("SmithRoster").released?.length&&__require("AssetManager").default.getPrefab("awardPanel"))
        await page.evaluate(()=>{
            window.mod=k=>__require(k).default
            mod("PlayerManager").initOutLine()
            window.scene=()=>mod("GameManager").getFM()?.pveScene
            window.find=(key,n=cc.director.getScene())=>{
                if(!n?.activeInHierarchy)return
                if(n.name===key)return n
                for(const child of n.children){
                    const match=find(key,child)
                    if(match)return match
                }
            }
            mod("GameUtils").loadScene({name:"pve",type:1,mapId:"100001",waveId:"60101"})
        })
        await page.waitForFunction(()=>scene()?.towers?.length>=4)
        await page.evaluate(()=>{
            const s=scene(),fm=s.fm
            fm.addRandom(1)
            fm.selectRune()
        })
        async function tap(key) {
            await page.waitForFunction(key=>!!find(key),key)
            const pos=await page.evaluate(key=>{
                const p=find(key).convertToWorldSpaceAR(cc.v2())
                return [innerWidth*p.x/cc.winSize.width,innerHeight*(1-p.y/cc.winSize.height)]
            },key)
            await page.touchscreen.tap(...pos)
        }
        await page.waitForFunction(()=>!!find("runeSelectItem"))
        await page.waitForTimeout(460)
        const before=await page.evaluate(()=>scene().fm.getRandom())
        await tap("runeSelectItem")
        await page.waitForFunction(()=>find("runeDes")?.getComponent(cc.Label)?.string)
        const result=await page.evaluate(()=>{
            const arts=__require("BrushArts")
            if(arts.artCopy||arts.default.prototype.choices||__require("BrushSchools").relics)
                throw Error("Unexpected battle draft")
            const fmt=__require("FerryRuneText")
            const sm=mod("StaticManager")
            const runes=[...sm.getRune(1),...sm.getRune(2),...sm.getRuneSuper(1),...sm.getRuneSuper(2)]
            const misses=[]
            for(const r of runes) {
                const before=JSON.stringify(r)
                const plain=fmt.runeText(r),more=fmt.upgradeText(r)
                if(!plain||plain===r.des||/undefined|NaN|#|携带之后|佩戴之后/.test(plain+more)||JSON.stringify(r)!==before)misses.push([r.id,plain,more])
                if(r.old_rune_id&&fmt.runeText({...r,id:r.old_rune_id,superData:r})!==plain)misses.push(r.id)
            }
            const label=find("runeDes").getComponent(cc.Label).string
            return {count:runes.length,misses,label,valid:runes.some(r=>fmt.runeText(r)===label)}
        })
        console.log(JSON.stringify(result))
        await page.waitForTimeout(460)
        await page.screenshot({path:path.join(out,"classic.png")})
        assert.deepEqual(result.misses,[])
        assert.equal(result.count,194)
        assert(result.valid)
        assert.equal(await page.evaluate(()=>scene().fm.getRandom()),before)
        await tap("runeBtn")
        await page.waitForFunction(before=>scene().fm.getRandom()===before-1,before)
        assert.deepEqual(errors,[])
        console.log("Classic reward, 667×375: all stat rows checked, one confirmation took one reward")
    } finally { await browser.close() }
}
main().catch(e=>{console.error(e);process.exitCode=1})
