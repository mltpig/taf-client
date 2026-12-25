// Layout study. Browser UI controls a separate, offline copy of the real Creator scene.
const $=q=>document.querySelector(q)
const stage=$('#stage'), ui=$('#ui'), sheet=$('#sheet'),world=$('#world'),overview=$('#overview')
const modes=['a','b','c'], screens=['start','home','plan']
const labels=['推荐开局','地图选关','棋盘主页']
const explain=['选好关卡和队伍，进场时自动摆好两人。','点地图上的地标选关，再决定怎么布阵。','主页就是战场。直接放人，或者点自动布阵。']
const chapterNames=['芦灯渡','走马堤','回声闸','寄书滩','双生埠','无名津','夜灯浦','青崖涧','孤灯城']
const trialNames=['吞灯夜宴','镜中客','纸人还乡','飞骑过江','鳄神潭','听刃行','孤灯守城','咒印林','藏经阁']
const trialPlaces=[7,5,4,2,8,1,9,6,3]
const heroes={10001:'沈照红',10002:'陆横舟',10003:'秦听雨',10004:'迟星野',10006:'祝飞焰',10007:'顾雁行',10009:'巫青篆',10010:'白凝霜',10011:'晏无咎',10017:'燕北川',10018:'骆乘风',10019:'闻九章',10021:'墨连丝',10023:'裴止戈',10024:'温含烟',10025:'唐小满',10027:'桑寄舟',10029:'棠惊蛰',10030:'柳十音'}
let skin='a',step='start',chapter=1,trial=false,team=[10001,10010,10006,10007]
let scene=null,game=null,stamp=0,focus=-1,mode='preview',slot=0,temp=[],dimTimer
const image=(name,cl='')=>`<img class="${cl}" src="art/${name}" alt="" draggable="false">`
const icon=name=>`<i class="ico" style="--icon:url(art/moon${name}.png)"></i>`
const btn=(act,body,cl='',attrs='')=>`<button data-act="${act}" class="${cl}" ${attrs}>${body}</button>`
const chevron=`<i class="chevron"></i>`
const portrait=id=>`<span class="portrait">${image("hero"+id+".png")}</span>`
const row=()=>team.map(portrait).join('')
const two=n=>String(n).padStart(2,'0')
const title=()=>trial?trialNames[chapter-1]:chapterNames[chapter-1]
const locationIndex=()=>trial?trialPlaces[chapter-1]:chapter
const levelTag=()=>trial?'试炼 '+two(chapter):'第 '+chapter+' 关'
const startBtn=(label,act,cl='')=>btn(act,`<b>${label}</b>${chevron}`,'primary '+cl)
const logo=()=>`<div class="logo"><strong>墨渡</strong><i>沉江夜戏</i></div>`
const modeOption=()=>btn('help',`<b>?</b>玩法`,'support')
const navBack=(name='返回')=>btn('back',`<span class="chevron"></span>${name}`,'back',`aria-label="${name||'返回'}"`)
const typeBadge=()=>`<small class="tag">${trial?'特殊试炼':'主线关卡'}</small>`
const lead=()=>`<span class="objective">${image('routeLamp.png')}守住船灯，挡住 <b>18</b> 波敌人</span>`
function opening(){
 const key={a:'night.jpg',b:'pine.png',c:'performance.png'}[skin]
 return `<div class="art">${image(key,'backdrop')}</div>
  <div class="lockup">
    ${logo()}<div class="genre"><i></i>皮影塔防<i></i></div>
    ${startBtn('开始游戏','begin')}
  </div>
  ${modeOption()}`
}
const nav=()=>`<div class="smallNav">
  ${btn('choose',icon('Atlas')+'选关')}
  ${btn('trials',icon('Mask')+(trial?'主线':'试炼'))}
  ${modeOption()}
 </div>`
function harbor(){
 const first=locationIndex()===1
 return `<div class="art">${image(first?'harbor.png':'leaf'+locationIndex()+'.jpg','backdrop '+(first?'':'altArt'))}</div>
  <div class="homebar"><button class="word" data-act="back">墨渡</button>${nav()}</div>
  <div class="mission">
   <div class="kicker">${typeBadge()}<i></i>${levelTag()}</div>
   <h1>${title()}</h1>
   ${lead()}
   ${btn('team',`<span class="teamFaces">${row()}</span><strong>换人 ${chevron}</strong>`,'crew')}
   ${startBtn('进入关卡','prepare','enter')}
   <div class="predeploy">进场时自动布阵，可调整位置</div>
  </div>`
}
// Individual map pins follow the nine actual location IDs. No invented prerequisites.
const points=[[144,573],[205,309],[288,138],[524,433],[718,244],[675,96],[1043,248],[1105,108],[1300,85]]
function mapHome(){
 const stations=points.map(([x,y],i)=>{
  if(trial)i=trialPlaces.indexOf(i+1)
  const current=chapter===i+1, name=(trial?trialNames:chapterNames)[i]
  return btn("dest",`<span class="number">${i+1}</span><span class="pinText">${name}</span>`,"marker"+(current?" current":""),`data-id="${i+1}" aria-label="${trial?"试炼":"主线"}第${i+1}关 ${name}" style="left:${x}px;top:${y}px"`)
 }).join("")
 return `<div class="art">${image('atlas.png','backdrop')}</div>
  <div class="trail">
   <svg viewBox="0 0 1440 720" aria-hidden="true"><path d="M144 573Q350 480 205 309T288 138Q335 390 524 433Q724 488 718 244T675 96Q870 102 1043 248Q1014 152 1105 108Q1200 141 1300 85"/></svg>
   ${stations}
  </div>
  <div class="mapHead">${navBack('')}<strong>${trial?"试炼地图":"主线地图"}</strong>${btn('trials',(trial?"主线关卡":"特殊试炼")+chevron,'trialLink')}</div>
  <div class="destination">
    <div class="kicker">${typeBadge()} <i></i>${levelTag()}</div>
    <h1>${title()}</h1>
    ${lead()}
    ${startBtn('去布阵','prepare')}
  </div>
  ${btn('team',`<span class="teamFaces">${row()}</span><strong>换人 ${chevron}</strong>`,'crew mapTeam')}
  ${modeOption()}`
}
const boardPage=()=>step==='plan'||skin==='c'&&step==='home'
const defaultMode=()=>skin==='a'||skin==='c'&&step==='plan'
function toast(s){
 const o=$('#message')
 o.textContent=s;o.classList.toggle("visible",!!s)
 clearTimeout(dimTimer)
 if(s)dimTimer=setTimeout(()=>o.classList.remove('visible'),2200)
}
function close(){sheet.innerHTML='';sheet.className=''}
function drawer(title,html,cl=""){
 sheet.className='visible '+cl
 sheet.innerHTML=`<div role="dialog" aria-modal="true" aria-label="${title}" class="dialog">
  <div class="dialogTop"><h2>${title}</h2>${btn("close","×","close",'aria-label="关闭"')}</div>${html}</div>`
}
function choose(showTrial=trial){
 const names=showTrial?trialNames:chapterNames
 const cards=names.map((s,i)=>btn('pick',image('leaf'+(showTrial?trialPlaces[i]:i+1)+'.jpg')+`<span><small>${showTrial?'试炼':'主线'} · ${two(i+1)}</small><b>${s}</b></span>${chevron}`,'chapter '+(chapter===i+1&&trial===showTrial?'picked':''),`data-id="${i+1}" data-trial="${+showTrial}"`)).join('')
 drawer("选关",`<div class="switchRow">${btn('mainline','主线关卡',!showTrial?'on':'')+btn('try','特殊试炼',showTrial?'on':'')}</div><div class="chapters">${cards}</div>`)
}
function teamPage(){
 drawer("换侠客",`<div class="explain">先选上面要换的人，再点下面的头像。</div><div class="slots">${temp.map((h,i)=>btn('slot',portrait(h)+heroes[h],i===slot?'picked':'','data-id="'+i+'"')).join('')}</div>
 <div class="heroes">${Object.keys(heroes).map(h=>btn("swap",portrait(h)+heroes[h],temp.includes(+h)?"chosen":"","data-id="+h)).join('')}</div>
 <div class="finish">${startBtn('确定队伍','confirmTeam')}</div>`,'teamDialog')
}
function guide(){
 const data=[
 ['Atlas','选关','选一个渡口。船灯不灭，守完 18 波就赢。'],
 ['Knight','放侠客',skin==='a'?'进场时已安排两名侠客。拖动他们就能换位置。':'点「自动布阵」，或把侠客拖到敌人经过的路边。'],
 ['Sword','开战','点「开始第 1 波」。侠客会自动攻击，拦住上船的敌人。']]
 drawer("怎么玩",`<div class="lessons">${data.map(([img,title,msg])=>`<div>${icon(img)}<b>${title}</b><span>${msg}</span></div>`).join('')}</div>${btn('close','知道了','plainDone')}`,'infoDialog')
}
function chapterTitle(){
 return btn('choose',`<small>${levelTag()}</small><strong>${title()}</strong><span class="chooser">选关</span>${chevron}`,'titleChoice','aria-label="切换关卡"')
}
function header(title,middle,end){
 return `<div class="fightbar"><div>${title}</div><div>${middle}</div><div>${end}</div></div>`
}
function money(w){return `<span class="fund">${icon('Coin')}<b>${w.silver}</b> 两</span>`}
function recruitCards(){
 const w=scene.workshop
 return team.map((id,i)=>{
  const h=scene.heroes.findIndex(u=>+u.pid===id), cost=w.fee(i)
  const ready=h>=0, poor=!ready&&cost>w.silver
  const job=game.__require("BrushSchools").school(id)
  const tip=ready?'已上阵':(cost?cost+' 两':'免费')
  return btn('unit',portrait(id)+`<div class="unitInfo"><b>${heroes[id]}</b><small>${job.name}</small></div><em>${tip}</em>`,'unit '+(ready?'deployed ':'')+(i===focus?'focused ':'')+(poor?'poor':''),'data-id="'+i+'"')
 }).join('')
}
function actionArea(){
 const n=scene.heroes.length
 const undo=btn('undo',"撤销","undo",scene.workshop.undoable?'':'disabled')
 const go=startBtn(n?'开始第 1 波':'自动布阵',n?'go':'auto')
 return `<div class="command">${undo}${go}</div>`
}
function cue(){
 if(focus!==-1)return '选中'+heroes[team[focus]]+'，点路边放下'
 return scene.heroes.length?'拖动侠客换位置':'拖动头像上阵，或点自动布阵'
}
function markers(){
 const p=project(scene.boat)
 const entries=scene.routePoints.map(p=>p[0])
 const left=entries.sort((a,b)=>a.x-b.x||b.y-a.y)[0]
 const point=project(left)
 const flag=(k,c,x,y)=>`<span class="pinNote ${k}" style="left:${x}px;top:${y}px">${c}</span>`
 return flag('goal','保护船灯',p.x,p.y-84)+flag('enemy','敌人从这里来',Math.min(skin==='c'?1330:985,Math.max(106,point.x)),Math.max(101,point.y-82))
}
function boardUI(){
 const w=scene.workshop, n=scene.heroes.length
 let headerRow='',side='',under=''
 if(skin==='a'){
   headerRow=header(navBack('主页')+chapterTitle(),lead(),money(w)+modeOption())
   side=`<aside class="squad"><div class="squadHeader">出战侠客${btn('team','换人'+chevron,'change')}</div><div class="cards">${recruitCards()}</div>${actionArea()}</aside>`
   under=`<div class="strip">${n?'<b>已布阵 '+n+' 人</b>':''}${cue()}</div>`
 }else if(skin==='b'){
   headerRow=header(navBack("地图")+chapterTitle(),lead(),modeOption())
   side=`<aside class="squad"><div class="squadHeader">招募侠客 ${money(w)}</div><div class="cards">${recruitCards()}</div>
   <div class="swapRow">${btn("team","换队员"+chevron,'change')}${btn('undo','撤销','undo',w.undoable?'':'disabled')}</div>
   ${startBtn(n?'开始第 1 波':'自动布阵',n?'go':'auto')}</aside>`
   under=`<div class="strip">${cue()}</div>`
 }else{
   headerRow=header(navBack('')+chapterTitle(),lead(),btn('team',icon('Knight')+'换人','change')+modeOption())
   under=`<div class="hand"><div class="handInfo">${money(w)}<span>${n?'上阵 '+n+' / 4':'可招 2 人'}</span></div>
    <div class="cards">${recruitCards()}</div>${actionArea()}</div>
    <div class="strip">${cue()}</div>`
 }
 return `<div class="tapField"></div>${markers()}${headerRow}${side}${under}`
}

let camera,boardKey='',drag=null,handledTap=false
// Touch browsers dispatch a second hit test for click after the board has been redrawn.
document.addEventListener('pointerdown',()=>{handledTap=false},true)
function dispose(){
 ++stamp
 if(game){try{game.cc?.game.pause()}catch{}}
 world.className=''
 world.replaceChildren()
 boardKey='';game=scene=null
}
function project(p){
 return {x:camera.x+(p.x+218)*camera.scale,y:camera.y-(p.y-24)*camera.pitch}
}
function unproject(pt){
 return game.cc.v2((pt.x-camera.x)/camera.scale-218,24-(pt.y-camera.y)/camera.pitch)
}
function frame(){
 // Preserve the workshop coordinates and place the same world behind three different layouts.
 const s=scene
 camera=skin==='c'?{x:720,y:302,scale:1.11,pitch:.877}:{x:550,y:351,scale:1.015,pitch:.953}
 const {x,y,scale,pitch}=camera
 s.atelier.root.opacity=0
 s.scroll.framePaper(false)
 s.canvas.setScale(scale,pitch)
 s.canvas.setPosition(x-720+218*scale,360-y-24*pitch)
 s.painting.setPosition(-s.canvas.x/scale,-s.canvas.y/pitch)
 s.painting.setContentSize(1440/scale,720/pitch)
}
function busy(){
 ui.innerHTML=`<div class="waiting">${image('routeLamp.png')}<b>${title()}</b><span>正在准备战场…</span></div>`
}
async function mount(auto){
 const key=JSON.stringify([chapter,trial,team,skin])
 if(scene?.heroes?.length&&skin==="c"&&step==="home")dispose()
 if(scene&&boardKey===key&&scene.workshop?.open){
    if(auto&&!scene.heroes.length)scene.workshop.recommend()
    frame();world.className="show";ui.innerHTML=boardUI()
    return
 }
 dispose()
 const id=stamp
 busy()
 const pause=ms=>new Promise(done=>setTimeout(done,ms))
 const wait=async(fn,label)=>{
    const end=Date.now()+25000
    while(stamp===id&&!fn()){
     if(Date.now()>end)throw Error(label)
     await pause(55)
    }
    if(stamp!==id)throw Error("cancelled")
 }
 try{
  const iframe=document.createElement('iframe')
  iframe.src='play/index.html'
  iframe.title='墨渡 · 独立离线试玩'
  iframe.setAttribute("tabindex","-1")
  world.appendChild(iframe)
  const win=game=iframe.contentWindow
  await wait(()=>win.__require&&win.cc?.find&&win.cc.find("Canvas/lineBtn")?.activeInHierarchy&&win.__require("AssetManager").default.getPrefab('awardPanel'),"启动游戏")
  const mod=name=>win.__require(name).default
  mod("PlayerManager").initOutLine()
  const data=win.__require("BrushTypes"),book=data.books[locationIndex()-1]
  const plan={chapter:locationIndex(),team:[...team],rivers:true,pact:"none"}
  if(trial)plan.trial=data.trials[chapter-1].id
  mod("GameUtils").loadScene({name:"pve",type:1,mapId:String(book.mapId),waveId:String(book.waveId),customData:{brush:plan}})
  const current=()=>mod("GameManager").getFM()?.brush
  await wait(()=>current()?.workshop?.open&&current().atelier?.root&&current().scroll?.terrace&&current().painting?.getComponent(win.cc.Sprite)?.spriteFrame,"加载地图")
  const s=scene=current()
  if(auto)s.workshop.recommend()
  frame()
  await pause(300)
  if(id!==stamp)return
  world.className='show'
  boardKey=key
  ui.innerHTML=boardUI()
 }catch(e){
    if(id!==stamp)return
    console.warn(e)
    dispose()
    ui.innerHTML=`<div class="waiting"><b>战场未载入</b><span>请检查本地试玩服务是否在运行</span>${btn("retry","重新载入","plainDone")}</div>`
 }
}
function go(){
 if(!scene||!scene.workshop.open)return
 const err=scene.workshop.go()
 if(err)return toast(err)
 ui.innerHTML=''
 mode='playing'
 world.className="show playing"
 stage.classList.add("playing")
 ui.style.display='none'
 const id=stamp
 const watch=()=>{
   if(id!==stamp||mode!=='playing')return
   if(game?.cc?.director?.getScene()?.name==='main'){setView(skin,'home');return}
   setTimeout(watch,600)
 }
 watch()
}
function paint(){
 if(!scene||!scene.workshop.open)return
 ui.innerHTML=boardUI()
}
function recruit(i,point){
 if(!scene?.workshop?.open)return
 const id=team[i],w=scene.workshop
 const h=scene.heroes.findIndex(actor=>+actor.pid===id),p=unproject(point)
 const error=h>=0?w.move(h,p):w.recruit(i,p)
 if(error){toast(error);return}
 focus=-1;paint()
}
function select(i){
 const id=team[i],w=scene.workshop
 const k=scene.heroes.findIndex(h=>+h.pid===id)
 if(k>=0){
   const role=game.__require("BrushSchools").school(id)
   const chosen=scene.schools.branches[k],price=w.trainCost(k)
   const choices=role.branches.map((move,b)=>btn("train",`<strong>${move.name}</strong><span>${move.desc}</span>${chosen?(chosen===b+1?'已升级':'未选择'):'升级 · '+price+' 两'}`,'training',`data-id="${k}" data-branch="${b+1}" ${chosen?'disabled':''}`)).join("")
   drawer(heroes[id]+' · '+role.name,`<div class="studyHead">${portrait(id)}<span>${role.desc}</span>${money(w)}</div><div class="skills">${choices}</div><div class="explain">拖动场上的侠客可以换位置</div>`,'infoDialog')
   return
 }
 if(w.silver<w.fee(i))return toast('再赚 '+(w.fee(i)-w.silver)+' 两就能招募')
 focus=focus===i?-1:i
 paint()
}
function xy(event){
 const bounds=stage.getBoundingClientRect()
 return {x:(event.clientX-bounds.left)*1440/bounds.width,y:(event.clientY-bounds.top)*720/bounds.height}
}
function near(point){
 const p=unproject(point)
 return scene.heroes.findIndex(h=>Math.hypot(h.node.x-p.x,h.node.y-p.y)<45)
}
function release(){
 drag?.ghost?.remove();drag=null
}
ui.addEventListener("pointerdown",e=>{
 if(mode!=='preview'||!boardPage()||!scene?.workshop?.open||e.button>0)return
 const unit=e.target.closest('.unit')
 if(!unit&&!e.target.closest('.tapField'))return
 const p=xy(e),h=near(p),actor=h>=0?team.indexOf(+scene.heroes[h].pid):-1
 const index=unit?+unit.dataset.id:actor>=0?actor:focus
 drag={p,index,actor,from:!!unit,pointer:e.pointerId}
 ui.setPointerCapture(e.pointerId)
 e.preventDefault()
})
ui.addEventListener("pointermove",e=>{
 if(!drag||drag.pointer!==e.pointerId||drag.index===-1)return
 const p=xy(e)
 if(!drag.ghost&&Math.hypot(p.x-drag.p.x,p.y-drag.p.y)>11){
  const g=document.createElement('div');g.className='ghost';g.innerHTML=portrait(team[drag.index])
  stage.append(g);drag.ghost=g
 }
 if(drag.ghost){drag.ghost.style.left=p.x+'px';drag.ghost.style.top=p.y+'px'}
})
ui.addEventListener("pointercancel",release)
ui.addEventListener("pointerup",e=>{
 if(!drag||drag.pointer!==e.pointerId)return
 handledTap=true
 const {index,actor,from,ghost}=drag,p=xy(e)
 release()
 if(!scene?.workshop?.open)return
 if(index<0){if(!scene.heroes.length)toast('先点侠客头像，再点战场上的位置');return}
 if(!ghost&&(from||actor>=0&&focus===-1))select(index)
 else recruit(!ghost&&focus!==-1?focus:index,p)
})
function grid(){
 overview.innerHTML=`<div class="index">
 <div class="axis"><b>方案</b><b>开始页</b><b>主页</b><b>布阵</b></div>
 ${modes.map((t,i)=>`<div class="axis group">
 <div><strong>${t.toUpperCase()}</strong><span>${labels[i]}</span></div>
 ${screens.map((p,j)=>btn('view',`<img src="shots/${t}-${p}.jpg" alt="${labels[i]}">`,'shotBtn',`data-skin="${t}" data-page="${p}"`)).join('')}
 </div>`).join('')}</div>`
}
function fit(){
 const m=stage.parentNode
 stage.style.transform=`scale(${Math.min(m.clientWidth/1440,m.clientHeight/720)})`
}
function setView(t,p){
 close();release();toast('');focus=-1
 if(mode==='playing'||t==='overview')dispose()
 mode='preview'
 if(t==='overview'){
  document.body.classList.add('overview')
  grid()
  document.querySelectorAll('header [aria-pressed]').forEach(b=>b.setAttribute('aria-pressed','false'))
  const here=location.href.split('#')[0]
  history.replaceState(null,'',here+'#overview')
  $('#caption').textContent='点任一画面进入对应体验'
  return
 }
 document.body.classList.remove("overview")
 overview.innerHTML=''
 skin=modes.includes(t)?t:'a';step=screens.includes(p)?p:'start'
 history.replaceState(null,'','#'+skin+'-'+step)
 stage.className=skin+' '+step+(boardPage()?' prepare':'')
 ui.style.display=''
 document.querySelectorAll('button[data-theme],button[data-step]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.theme===skin||b.dataset.step===step)))
 $('#caption').textContent=explain[modes.indexOf(skin)]
 fit()
 if(boardPage())mount(defaultMode())
 else{
   dispose()
   ui.innerHTML=step==='start'?opening():skin==='a'?harbor():mapHome()
 }
}
function next(i,d,list){return list[(list.indexOf(i)+d+list.length)%list.length]}
document.addEventListener('click',e=>{
 if(handledTap&&e.detail){handledTap=false;return}
 const b=e.target.closest('button')
 if(e.target===sheet){close();return}
 if(!b||b.disabled)return
 if(b.dataset.theme)return setView(b.dataset.theme,step)
 if(b.dataset.step)return setView(skin,b.dataset.step)
 const act=b.dataset.act,i=Number(b.dataset.id)
 switch(act){
  case "full":if(document.fullscreenElement)document.exitFullscreen();else if(document.body.requestFullscreen)document.body.requestFullscreen().catch(()=>{});return
  case "view":return setView(b.dataset.skin,b.dataset.page)
  case "overview":return setView("overview")
  case "begin":return setView(skin,"home")
  case "back":return setView(skin,step==='plan'&&skin!=='c'?"home":"start")
  case "prepare":return setView(skin,'plan')
  case "retry":return setView(skin,step)
  case "pick":trial=!!Number(b.dataset.trial);chapter=i;return setView(skin,step)
  case "dest":chapter=i;return setView(skin,"home")
  case "choose":return choose()
  case "mainline":return choose(false)
  case "try":return choose(true)
  case "trials":return choose(!trial)
  case "close":return close()
  case "team":temp=[...team];slot=0;return teamPage()
  case "slot":slot=i;return teamPage()
  case "swap":{
   const prev=temp.indexOf(i)
   if(prev!==-1)temp[prev]=temp[slot]
   temp[slot]=i;slot=(slot+1)%team.length
   return teamPage()
  }
  case "confirmTeam":team=temp.slice();return setView(skin,step)
  case "auto":{
    const warning=scene.workshop.recommend()
    if(warning)return toast(warning)
    focus=-1
    if(skin==='c')return setView('c','plan')
    return paint()
  }
  case "undo":
   scene.workshop.undo();focus=-1
   if(skin==='c'&&!scene.heroes.length)return setView('c','home')
   return paint()
  case "go":return go()
  case "exitGame":return setView(skin,"home")
  case "train":{
    const err=scene.workshop.train(i,Number(b.dataset.branch))
    if(err)return toast(err)
    close();paint();toast('升级成功');return
  }
  case "unit":if(e.detail===0)select(i);return
  case "help":return guide()
 }
})
window.addEventListener("resize",fit)
window.addEventListener("hashchange",()=>setView(...location.hash.slice(1).split('-')))
document.addEventListener("fullscreenchange",fit)
window.addEventListener("keydown",e=>{
 if(e.key==='Escape'){if(sheet.innerHTML)close();else if(mode==='playing')setView(skin,'home');return}
 if(sheet.innerHTML||mode==='playing')return
 if(e.key==="ArrowLeft"||e.key==="ArrowRight")setView(next(skin,e.key==="ArrowLeft"?-1:1,modes),step)
 if(e.key==="ArrowUp"||e.key==="ArrowDown")setView(skin,next(step,e.key==="ArrowUp"?-1:1,screens))
 if(modes.includes(e.key.toLowerCase()))setView(e.key.toLowerCase(),step)
})
if(location.search.includes('shot'))document.body.classList.add('shot')
setView(...location.hash.slice(1).split('-'))

