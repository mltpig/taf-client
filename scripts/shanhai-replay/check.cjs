// Verify the distribution files through the same offline entry point a reviewer opens.
const {chromium}=require('../../test/jade-roster.cjs')
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs')
const {pathToFileURL}=require('node:url')
const root=path.resolve(__dirname,'../..')
const out=path.join(root,'build/shanhai-replay')
const preview=process.argv.includes('--preview')
const url=pathToFileURL(path.join(preview?out:path.join(root,'docs/modu/shanhai'),'kings.html')).href
fs.mkdirSync(out,{recursive:true})
async function main(){
    const browser=await chromium.launch({channel:'chrome'})
    try{
        const errors=[]
        const page=await browser.newPage({viewport:{width:1370,height:860},isMobile:true,hasTouch:true})
        page.on('pageerror',e=>errors.push(e.message))
        page.on('requestfailed',r=>{if(!r.failure()?.errorText.includes('ERR_ABORTED'))errors.push(r.url()+r.failure()?.errorText)})
        page.setDefaultTimeout(8000)
        await page.goto(url+(preview?'#27':'#31'))
        await page.waitForFunction(()=>running&&film.readyState>=2&&!film.seeking)
        await page.locator('#hits button').last().click()
        await page.waitForFunction(()=>!film.seeking)
        await page.screenshot({path:path.join(out,'review.png'),fullPage:true})
        const audit=await page.evaluate(async()=>{
            const check=(x,msg)=>{if(!x)throw Error(msg)}
            const result=[]
            // currentTime may point to a frame still waiting in the decode queue.
            // Wait for that exact frame to reach the compositor, too.
            const seek=expected=>new Promise((resolve,reject)=>{
                const timeout=setTimeout(()=>reject(Error('seek timeout on frame '+expected)),5000)
                let decoded=false,finished=false
                const done=()=>{if(decoded&&finished){clearTimeout(timeout);resolve()}}
                function presented(now,metadata){
                    if(Math.round(metadata.mediaTime*fps)===expected){decoded=true;done()}
                    else film.requestVideoFrameCallback(presented)
                }
                film.requestVideoFrameCallback(presented)
                film.addEventListener('seeked',()=>{finished=true;done()},{once:true})
            })
            for(const hurt of [false,true]){
                const rows=items.filter(r=>!hurt||r.receive)
                if(!rows.length)continue
                let total=0
                for(const [index,r] of rows.entries()){
                    const pos=items.indexOf(r)
                    volumes.children[Math.floor(pos/10)].click()
                    list.children[pos%10].click()
                    if(hurt&&!mode)$('hurt').click()
                    check(mode===hurt&&item.id===r.id,'wrong mode or lord '+r.id)
                    check(buttons.length===clip.hits.length,'missing hit '+r.id)
                    check($('beats').hidden===(hurt||r.id<=30||r.hits.length<=4),'wrong extra art link '+r.id)
                    if(index===0){
                        if(film.readyState<1)await new Promise(resolve=>film.addEventListener('loadedmetadata',resolve,{once:true}))
                        const end=rows.at(-1),last=hurt?end.receive:end
                        check(Math.abs(film.duration*fps-last.start-last.length)<1.1,'wrong video duration '+film.duration)
                    }
                    for(const [i,b] of buttons.entries()){
                        const h=clip.hits[i],ready=seek(clip.start+h.frame)
                        b.click()
                        await ready
                        const actual=Math.floor(film.currentTime*fps)-clip.start
                        check(actual===h.frame&&!running&&film.paused&&b.getAttribute('aria-pressed')==='true','wrong hit '+r.id+' '+i+' '+actual)
                        check($('detail').textContent.includes('余血 '+h.hp),'wrong target HP')
                        total++
                    }
                }
                result.push({hurt,shots:rows.length,total})
            }
            return result
        })
        console.log(audit)
        if(!preview){
            assert.equal(audit[0].shots,50)
            assert.equal(audit[1].shots,20)
            assert.equal(audit[0].total,181)
        }
        await page.locator('#speed').selectOption('.5')
        await page.locator('#next').check()
        await page.locator('#play').click()
        await page.waitForFunction(()=>item.id===(mode?31:1)&&running&&film.playbackRate===.5)
        await page.locator('#next').uncheck()
        if(!preview){
            await page.locator('#cast').click()
            await page.waitForFunction(()=>!mode&&running&&film.readyState>=2&&film.playbackRate===.5)
        }
        await page.locator('#speed').selectOption('.25')
        await page.locator('#volumes button').last().click()
        await page.locator('#list button').last().click()
        await page.waitForFunction(()=>running&&film.playbackRate===.25)
        await page.locator('#hits button').last().click()
        await page.waitForFunction(()=>!film.seeking)
        await page.locator('#stepBack').click()
        await page.waitForFunction(()=>!film.seeking&&frame===clip.hits.at(-1).frame-1)
        await page.keyboard.press('ArrowRight')
        await page.waitForFunction(()=>!film.seeking&&frame===clip.hits.at(-1).frame)
        for(const [width,height] of [[320,640],[375,667],[390,844],[620,860],[667,375],[844,390],[915,412],[1024,768],[1440,900]]){
            await page.setViewportSize({width,height})
            await page.evaluate(()=>new Promise(resolve=>{scrollTo(0,0);requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))}))
            if([320,390,667,844,1024].includes(width))await page.screenshot({path:path.join(out,'review-'+width+'.png'),fullPage:false})
            const display=await page.evaluate(()=>({
                width:document.documentElement.scrollWidth,
                over:[...document.querySelectorAll('button')].filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.textContent),
                bottom:Math.round($('hits').getBoundingClientRect().bottom)
            }))
            assert.equal(display.width,width)
            assert.deepEqual(display.over,[],String(width)+'px')
            if(width>height&&height<500)assert(display.bottom<=height,'hit strip overflow '+width+'px')
        }
        if(audit.length===2){
            await page.setViewportSize({width:667,height:375})
            await page.evaluate(()=>{
                const longest=items.filter(r=>r.receive).sort((a,b)=>b.receive.hits.length-a.receive.hits.length)[0]
                select(longest,true,false)
                buttons.at(-1).click()
            })
            await page.waitForFunction(()=>film.readyState>=2&&!film.seeking&&frame===clip.hits.at(-1).frame)
            await page.evaluate(()=>Promise.all(Array.from(document.images).map(i=>i.decode())))
            assert.equal(await page.evaluate(()=>new Set(buttons.map(b=>b.offsetTop)).size),1)
            assert(await page.evaluate(()=>$('detail').getBoundingClientRect().bottom<=innerHeight))
            await page.screenshot({path:path.join(out,'review-long.png')})
        }
        assert.deepEqual(errors,[])
        console.log('All seeks, both slow speeds, loop, stepping, mode switches and 9 viewports passed')
    }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
