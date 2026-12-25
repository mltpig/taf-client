// Exercise the three-pane route, the complete source duration and scrubbing.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const path=require('node:path'),fs=require('fs'),crypto=require('crypto')
const home=path.resolve(__dirname,'..')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
    const p=await browser.newPage({viewport:{width:1340,height:790}})
    const errors=[]
    p.on('pageerror',m=>errors.push(String(m)))
    p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
    await p.goto('http://127.0.0.1:19928/plates.html#altar')
    await p.waitForFunction("document.querySelector('#title').textContent.includes('三轮')")
    assert.equal(await p.locator('canvas:visible').count(),3)
    const samples=await p.evaluate(async()=>{
       const sample=document.createElement('canvas')
       sample.width=105;sample.height=66
       const sc=sample.getContext('2d',{willReadFrequently:true})
       function read(){
          sc.clearRect(0,0,105,66)
          sc.drawImage(screens[2].canvas,0,0,105,66)
          const px=sc.getImageData(0,0,105,66).data
          let h=2166136261,area=0
          for(let i=0;i<px.length;i+=4){if(px[i+3]>=26)area++;h=Math.imul(h^px[i],16777619);h=Math.imul(h^px[i+3],16777619)}
          return [h>>>0,area]
       }
       const list=[]
       for(let i=0;i<entries.length;i++){
          await choose(i);play(false)
          if(name!==entries[i][0])throw Error('bad sheet')
          const frames=new Set();let matte=0,peak=0,visible=0
          for(let k=0;k<clip.ms.length;k++){
             step(k)
             if(!q('#check').textContent.endsWith('　0 像素'))matte++
             const [h,count]=read()
             if(count>=8){frames.add(h);visible++}
             peak=Math.max(peak,count)
          }
          q('#impact').click()
          const hit=read()
          step(0)
          q('#impact').click()
          const again=read()
          list.push({key:name,poses:card[0]==='fire'||card[0]==='thunder'?16:8,
             frameCount:clip.ms.length,mismatchedMasks:matte,distinctSamples:frames.size,
             visibleSamples:visible,peak,impact:hit[1],stableSeek:again[0]===hit[0]})
       }
       return list
    })
    assert.equal(samples.length,28)
    assert.equal(samples.reduce((a,b)=>a+b.frameCount,0),1355)
    const bad=samples.filter(row=>row.mismatchedMasks||row.distinctSamples<10||row.impact<15||!row.stableSeek)
    assert.deepEqual(bad,[])
    await p.click('#dark');await p.click('#mask');await p.click('#paper')
    await p.click('#solo');assert.equal(await p.locator('canvas:visible').count(),1)
    await p.keyboard.press('Escape');assert.equal(await p.locator('canvas:visible').count(),3)
    await p.click('[data-speed=".25"]');await p.click('#play');await p.waitForFunction('running && speed===.25')
    await p.click('#impact');await p.waitForFunction('!running')
    const ix=await p.evaluate('frame')
    await p.keyboard.press('ArrowLeft');assert.equal(await p.evaluate('frame'),ix-1)
    await p.keyboard.press('ArrowRight');assert.equal(await p.evaluate('frame'),ix)
    await p.click('[data-speed="1"]');await p.click('#auto')
    await p.waitForFunction("name==='lance'",null,{timeout:6000})
    await p.click('#auto')
    await p.setViewportSize({width:390,height:844})
    assert.equal(await p.evaluate('document.body.scrollWidth<=innerWidth'),true)
    await p.locator('canvas').last().click()
    assert.equal(await p.locator('canvas:visible').count(),1)
    await p.click('#all');assert.equal(await p.locator('canvas:visible').count(),3)
    assert.deepEqual(errors,[])
    const {book}=await p.evaluate('({book:Freehand.book})')
    const grid=require(home+'/freehand/grid.json')
    for(let [key,row]of Object.entries(grid)){
       const loc=['fire','thunder'].includes(key)?'../ink-duet/art/':'freehand/'
       const image=fs.readFileSync(path.resolve(home,loc+key+'.png'))
       assert.equal(crypto.createHash('sha256').update(image).digest('hex'),row.sha256)
    }
    const registration=new Set(Object.values(book).map(t=>t[0]+'-'+t[1]))
    assert.equal(registration.size,28)
    fs.writeFileSync(home+'/freehand/checks.json',JSON.stringify({
       sheets:Object.keys(grid).length,spells:registration.size,paintedCels:samples.reduce((sum,v)=>sum+v.poses,0),
       samples,controls:['3 panes','single','impact','step back and forward','palette','mask','slow motion','autoplay next','390px layout']},null,2)+'\n')
    console.log('28 moves, 1355 matched source frames, 240 painted cels')
    console.log('scrub, auto, compare, slow, desktop and mobile-width OK')
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
