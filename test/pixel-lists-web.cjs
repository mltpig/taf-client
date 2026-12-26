// All deployed scroll view layouts, including offscreen recycling. No writes to real player data.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs')
const url=process.env.BRUSH_URL||'http://127.0.0.1:18473/'
const names=['fight/defend','fight/fight','fight/machineSelect','fight/runeSelect','main/achieve','main/ad','main/book','main/daily','main/exchange','main/map','main/rank'].map(k=>'prefab/'+k+'Layer')
const assets=['assets/res/scene/pve.fire',...names.map(n=>'assets/resources/'+n+'.prefab')]
const layouts=assets.flatMap(f=>JSON.parse(fs.readFileSync(f)).filter(n=>n.templateType&&n._virtual!=null))
assert.equal(layouts.length,17)
for(const n of layouts)assert(n.templateType===2&&n._slideMode===1&&n._virtual&&!n.cyclic&&!n.lackCenter&&!n.frameByFrameRenderNum)
async function main(){
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.stack.slice(0,380)))
  await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
  await page.goto(url)
  await page.waitForFunction(()=>window.__require&&window.cc&&cc.find('Canvas/lineBtn')?.activeInHierarchy&&__require('HeroManager').default.heroData.length===__require('SmithRoster').released?.length)
  await page.evaluate(()=>{
    const mod=k=>__require(k).default
    mod('PlayerManager').initOutLine()
    mod('GameUtils').loadScene({name:'main',type:0})
  })
  await page.waitForFunction(()=>cc.director.getScene().name==='main'&&cc.find('Canvas')?.getComponent(__require('MainScene').default))
  const tap=async name=>{
    const [x,y]=await page.evaluate(name=>{
       const n=cc.find('Canvas').getComponentsInChildren(cc.Button).find(b=>b.node.activeInHierarchy&&b.node.name===name)?.node
       if(!n)throw Error('No active button '+name)
       const p=n.convertToWorldSpaceAR(cc.v2())
       return [p.x/cc.winSize.width*innerWidth,(1-p.y/cc.winSize.height)*innerHeight]
    },name)
    await page.touchscreen.tap(x,y)
    await page.waitForTimeout(280)
  }
  await tap('bookBtn')
  await page.waitForFunction(()=>cc.find('Canvas').getComponentInChildren(__require('BookLayer').default)?.haveList1?.numItems)
  const book=await page.evaluate(()=>{
    const root=cc.find('Canvas').getComponentInChildren(__require('BookLayer').default).node
    const tabs=root.getChildByName('btnBg').children
    return {
      tabs:tabs.map(n=>n.name),
      lists:root.children.filter(n=>n.getComponent(cc.ScrollView)).map(n=>n.name),
      labels:root.getComponentsInChildren(cc.Label).map(l=>l.string).join(' '),
      centered:tabs[0].y===-tabs[1].y&&tabs[0].getBoundingBox().yMin>tabs[1].getBoundingBox().yMax
    }
  })
  assert.deepEqual(book.tabs,['heroBtn','monsterBtn'])
  assert.deepEqual(book.lists,['haveList1','haveList3'])
  assert.doesNotMatch(book.labels,/秘籍|至宝/)
  assert(book.centered)
  if(process.env.BRUSH_OUT){
    fs.mkdirSync(process.env.BRUSH_OUT,{recursive:true})
    await page.screenshot({path:process.env.BRUSH_OUT+'/collection.png'})
  }
  for(const tab of ['heroBtn','monsterBtn','heroBtn']){
    await tap(tab)
    await page.evaluate(async tab=>{
        const layer=cc.find('Canvas').getComponentInChildren(__require('BookLayer').default)
        const heroes=tab==='heroBtn'
        const list=heroes?layer.haveList1:layer.haveList3
        if(!list.node.activeInHierarchy||!list.numItems)throw Error(tab+' not loaded')
        if(!layer[tab].selected||layer.exchangeBtn.activeInHierarchy!==heroes)throw Error(tab+' incorrect selection')
        for(const to of ['scrollToBottom','scrollToTop']){
           list.scrollView[to](0)
           list.node.emit('scrolling')
           await new Promise(r=>setTimeout(r,120))
           if(!list.content.children.length)throw Error(tab+' empty '+to)
           const rects=list.content.children.map(n=>n.getBoundingBox()).sort((a,b)=>a.y-b.y)
           for(let i=1;i<rects.length;i++)if(rects[i].y+.5<rects[i-1].yMax)throw Error(tab+' overlap')
        }
    },tab)
  }
  await tap('backBtn')
  await page.waitForFunction(()=>!cc.find('Canvas').getComponentInChildren(__require('BookLayer').default))
  await page.evaluate(()=>{
    __require('GameUtils').default.loadScene({name:'pve',type:1,mapId:'100001',waveId:'60101'})
  })
  await page.waitForFunction(()=>__require('GameManager').default.getFM()?.pveScene?.towers?.length)
  const result=await page.evaluate(async names=>{
    const mod=k=>__require(k).default,screen=cc.find('Canvas'),List=mod('List'),Item=mod('ListItem')
    const scene=mod('GameManager').getFM().pveScene
    const assert=(val,reason)=>{if(!val)throw Error(reason)}
    const bar=scene.heroList
    assert(bar.numItems&&bar.content.children.every(n=>!!n.getComponent(mod('HeroIcon')).data),'classic lineup')
    const stats=[]
    for(const name of names){
        const asset=await new Promise((resolve,reject)=>cc.resources.load(name,cc.Prefab,(e,p)=>e?reject(e):resolve(p)))
        const host=cc.instantiate(asset)
        for(const list of host.getComponentsInChildren(List)){
            const n=list.node,key=name+' '+n.name
            n.removeFromParent(false)
            const log=[]
            list.renderEvent=new cc.Component.EventHandler()
            list.renderEvent.emit=([child,i])=>{child.rendered=i}
            list.selectedEvent=new cc.Component.EventHandler()
            list.selectedEvent.emit=args=>log.push(args.slice(1))
            n.active=true; screen.addChild(n)
            const scroll=n.getComponent(cc.ScrollView)
            list.numItems=72
            const visible=()=>list.content.children.map(x=>x.rendered).sort((a,b)=>a-b)
            assert(visible()[0]===0&&visible().length<72,key+' initial '+visible())
            if(list.selectedMode>0){
                const a=list.content.children.find(x=>x.rendered===0).getComponent(Item)
                list.selectedId=0
                assert(a.selected&&log.length===1,key+' selection')
                list.selectedId=0
                assert(list.selectedMode===1?a.selected&&log.length===1:!a.selected&&log.length===2,key+' repeat')
                if(list.selectedMode===2){list.selectedId=1;list.selectedId=0;list.multSelected.shift();list.updateAll();assert(a.selected,key+' queue')}
            }
            const initial=visible().length
            for(let j=0;j<2;j++){
                if(scroll.horizontal)scroll.scrollToRight(0)
                else scroll.scrollToBottom(0)
                n.emit('scrolling')
                const v=visible()
                assert(v.includes(71)&&!v.includes(0)&&new Set(v).size===v.length,key+' end '+v)
                if(scroll.horizontal)scroll.scrollToLeft(0)
                else scroll.scrollToTop(0)
                n.emit('scrolling')
                assert(visible()[0]===0,key+' rewind '+visible())
            }
            list.numItems=0
            assert(list.content.children.length===0,key+' reset')
            list.numItems=2
            assert(visible().length===2,key+' reload '+visible())
            stats.push([key,initial])
            n.destroy()
        }
        host.destroy()
    }
    return stats
  },names)
  assert.equal(result.length,16)
  assert.deepEqual(errors,[])
  console.log('List regression passed: classic lineup and 16 scrolling lists',JSON.stringify(result))
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
