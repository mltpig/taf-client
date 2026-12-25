// Export just the approved, unlettered backdrop layer at original resolution.
const {chromium}=require("playwright-core")
const path=require('node:path')
const {pathToFileURL}=require('node:url')
async function exportB(){
    const browser=await chromium.launch({channel:"chrome"})
    try{
        const page=await browser.newPage({viewport:{width:1774,height:887}})
        const dir=path.resolve(__dirname,'../playflow')
        await page.goto(pathToFileURL(dir+'/index.html').href+'?shot#b-start')
        for(const [screen,key] of [['start','login'],['home','theatreHome']]){
            await page.evaluate(screen=>setView('b',screen),screen)
            await page.evaluate(()=>document.querySelector('.backdrop').decode())
            await page.addStyleTag({content:'#ui > :not(.art){display:none!important}'})
            await page.screenshot({path:path.resolve(__dirname,'../../../../assets/resources/inkStage',key+'.jpg'),quality:96})
        }
    }finally{await browser.close()}
}
exportB().catch(e=>{console.error(e);process.exitCode=1})
