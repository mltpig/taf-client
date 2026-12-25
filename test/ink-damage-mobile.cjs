// Cocos Web Mobile, fixed render step, no changes to the damage logic.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18473/'
async function boot(browser) {
    const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
    page.on('pageerror',e=>{throw e})
    await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    await page.goto(url)
    await page.waitForFunction(()=>window.__require&&window.cc&&cc.director.getScene()?.name==='login'&&
        __require('HeroManager').default.heroData.length&&__require('AssetManager').default.getPrefab('awardPanel'))
    await page.evaluate(()=>{
        window.mod=k=>__require(k).default
        mod('PlayerManager').initOutLine()
        const book=__require('BrushTypes').books[0]
        const brush={chapter:1,team:[10001,10010,10006,10007],pact:'none'}
        mod('GameUtils').loadScene({name:'pve',type:1,mapId:String(book.mapId),waveId:String(book.waveId),customData:{brush}})
    })
    await page.waitForFunction(()=>mod('GameManager').getFM()?.brush?.hud)
    return page
}
async function measure(browser,lane,groups,delay=0){
    const p=await boot(browser)
    try{
       const result=await p.evaluate(async({groups,delay,lane})=>{
          const s=mod('GameManager').getFM().brush
          s.deploy(6);s.startFight();s.fm.setTimeScale(1)
          const fm=s.fm,{FLYTYPE}=__require('FightEnum'),path=s.paths[lane]
          // Isolate test input from allied attacks and other wave spawns. The battle,
          // animation, walking speed, number creation, layout and rendering remain live.
          for(const h of s.heroes) h.update2=()=>{}
          for(const wave of s.queue)wave.at+=10
          const enemies=groups.map((words,i)=>{
             const m=s.spawn({id:50002,tag:'normal',hp:100000,path,at:0})
             const d=s.field.get(m)
             d.along=321+58*(i-(groups.length-1)/2)
             m.node.setPosition(s.field.ahead(m,0))
             return m
          })
          const frames=[],live=new Map()
          const w=innerWidth/cc.winSize.width,h=innerHeight/cc.winSize.height
          const box=(x,y,width,height)=>({x:x*w,y:(cc.winSize.height-y-height)*h,w:width*w,h:height*h})
          const body=m=>{
             const top=m.node.convertToWorldSpaceAR(cc.v2(m.nsize.width/2,m.nsize.height/2))
             const low=m.node.convertToWorldSpaceAR(cc.v2(-m.nsize.width/2,-m.nsize.height/6))
             return box(low.x,low.y,top.x-low.x,top.y-low.y)
          }
          const label=n=>{
             const el=n.node.getChildByName('numTxt')||n.node.getComponentInChildren(cc.Label)?.node
             if(!el)throw Error('missing damage node')
             const word=el.getComponent(cc.Label).string,alpha=n.node.opacity*(el===n.node?1:el.opacity/255)*(el.activeInHierarchy?1:0)
             const b=el.getBoundingBoxToWorld()
             if(alpha>0&&!live.has(word))live.set(word,f)
             return {word,alpha,age:n.age,live:live.has(word)?f-live.get(word)+1:0,...box(b.x,b.y,b.width,b.height)}
          }
          let f=-23
          return await new Promise((resolve,reject)=>{
             const clock=setTimeout(()=>reject(new Error('render timeout')),30000)
             function before(){
                cc.director._deltaTime=1/60
                if(f<1)return
                groups.forEach((words,i)=>words.forEach((word,j)=>{
                   if(f===1+j*delay){
                      const m=enemies[i]
                      fm.flyNum(word,j%2?FLYTYPE.crit:FLYTYPE.hurt,m.node.getPosition(),m)
                   }
                }))
             }
             function after(){
                try{
                   if(fm.isPause||!s.started||s.ended)throw Error('battle inactive')
                   if(f>0){
                      frames.push({bodies:enemies.map(body),numbers:fm.ink.numbers.map(label)})

                   }
                   if(++f===91){
                      clearTimeout(clock)
                      cc.director.off(cc.Director.EVENT_BEFORE_UPDATE,before)
                      cc.director.off(cc.Director.EVENT_AFTER_DRAW,after)
                      resolve(frames)
                   }
                } catch(e) { clearTimeout(clock);reject(e) }
             }
             cc.director.on(cc.Director.EVENT_BEFORE_UPDATE,before)
             cc.director.on(cc.Director.EVENT_AFTER_DRAW,after)
          })
       },{groups,delay,lane})
       const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*
           Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y))
       const counts=new Map()
       let peak=0,covered=0
       for(const {numbers,bodies} of result){
           // Exclude the initial contact and translucent tails.
           const active=numbers.filter(n=>n.live>=4&&n.alpha>130)
           for(const [i,n] of active.entries()){
               counts.set(n.word,(counts.get(n.word)||0)+1)
               assert(n.x>=0&&n.x+n.w<=844&&n.y>=42&&n.y+n.h<=390,'clipped label '+n.word)
               for(const a of active.slice(i+1))
                   peak=Math.max(peak,overlap(n,a)/Math.min(n.w*n.h,a.w*a.h))
               for(const a of bodies)
                   covered=Math.max(covered,overlap(n,a)/(a.w*a.h))
           }
       }
       for(const word of groups.flat())assert(counts.get(word)>=9,'missed or too brief: '+word)
       assert(peak<=.12,'pair overlap '+peak)
       assert(covered<=.25,'covered monster '+covered)
       console.log('844x390, lane',lane,'peak overlap', (peak*100).toFixed(1)+'%')
    }finally{await p.close()}
}
;(async()=>{
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
    try{
        const crowd=[['117','263','154','389'],['124','317','96','423'],['215','304','132','462']]
        await measure(browser,3,[['117','263','154','389','96']])
        await measure(browser,3,crowd)
        await measure(browser,3,crowd,6)
        await measure(browser,3,crowd.map(words=>words.map(w=>w.padEnd(4,'6'))))
        await measure(browser,0,crowd)
    }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
