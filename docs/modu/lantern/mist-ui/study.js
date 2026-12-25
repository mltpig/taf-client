// The three studies share the same camera, names, wave and portraits.
const art = document.querySelector('#stage')
const themes = ['a','b','c'], screens = ['home','battle','reward']
const descriptions = [
 '青岚留白　　淡青山水，金线云肩，留出更多战场。',
 '朱墨破阵　　赤日与飞白，朱笔标出当下操作。',
 '靛夜灯影　　莲纹灯幕，剪影镂边，深靛衬暖金。'
]
let skin=0, page=0
const make = (name,body='',style='')=>`<div class="${name}" style="${style}">${body}</div>`
const icon=(n)=>`<i class="glyph" style="--u:${(n%4)*100/3}%;--v:${Math.floor(n/4)*50}%"></i>`
const img=(n,cl='')=>`<img class="${cl}" alt="" draggable="false" src="img/${n}.png">`
// Atlas cut lines are kept in source pixels to retain fine hairlines at larger sizes.
const parts={
 action:[[0,80,511,201],[512,70,512,211],[1024,105,512,155]],
 plate:[[0,327,512,101],[512,325,512,110],[1024,337,512,91]],
 halo:[[58,468,407,388],[549,468,473,386],[1086,456,372,405]],
 rule:[[0,878,512,80],[512,878,512,80],[1024,878,512,80]],
 card:[[13,139,498,723],[521,139,494,723],[1025,139,498,723]]
}
function sprite(key) {
 const [x,y,w,h]=parts[key][skin], src=key==='card'?'cards':'parts'
 return make('slice '+key,`<img alt="" draggable="false" src="img/${src}.png" style="left:${-100*x/w}%;top:${-100*y/h}%;width:${153600/w}%;height:${102400/h}%">`)
}
function portrait(hero,val){
 return make('portrait',img('hero'+hero,'person')+sprite('halo')+(val?make('power',make('charge','','width:'+val+'%')):''))
}
const jump=(cl,n,body)=>`<button class="${cl}" data-jump="${n}">${body}</button>`
function lobby(){
 const money=make('currency',make('gold',icon(6)+'金币 <b>0</b>')+make('soul',icon(7)+'灵魂碎片 <b>0</b>'))
 const name=make('brand',make('word','<span>墨</span><span>渡</span>')+make('seal','沉江夜戏'))
 const chapter=make('chapter','<span>第一卷</span>　芦灯渡')
 const go=jump('start',1,sprite('action')+'<strong>开始守渡</strong>')
 const minor=make('minor',make('map',icon(4)+'选关')+make('pen',icon(5)+'执笔<small>固定阵位</small>'))
 const bottom=make('utilities',['挑战','侠客','聊天','更多'].map((label,i)=>make('utility',icon(i)+label)).join(''))
 return img(themes[skin],'field')+make('menu',money+name+chapter+go+minor+sprite('rule')+bottom)
}
const pips=()=>make('pips','<i></i>'.repeat(6))
function combat(){
 const lamp=make('lamp',sprite('plate')+img('routeLamp')+make('hp','船灯　<b>6 / 6</b>'+pips()))
 const wave=make('wave',sprite(skin===1?'plate':'action')+'<b>芦灯渡</b><em></em>第 1 / 18 波')
 const time=make('time',sprite('plate')+make('silver',icon(6)+' 76 两')+make('tempo','1×')+make('pause','<i></i><i></i>'))
 const wing=skin===2?make('screen'):''
 const team=make('team',wing+[10001,10010,10006,10007].map((hero,i)=>portrait(hero,[68,44,35,85][i])).join(''))
 const action=(n,label,tip='')=>make('cmd '+(n===8?'auto':''),(skin===1&&n===8?sprite('action'):'')+icon(n)+label+(tip?'<small>'+tip+'</small>':''))
 const commands=make('commands',(skin===1?make('screen'):wing)+action(8,'自动放招','切换手动')+action(9,'移动','每波 1 次')+action(10,'战况')+action(11,'帮助'))
 const stats=make('stats',sprite('plate')+'场上 <b>9</b><em></em>击败 <b>0</b>')
 const aim=make('aim',sprite('plate')+'<b>守住船灯</b><em></em>送阿禾回家')
 const rush=make('rush',sprite('action')+'<b>提前出怪</b><small>两波一起 +24 两</small>')
 return img('field','field')+make('hud',lamp+wave+time+team+commands+stats+aim+rush)
}
function reward(){
 const cards=[
  [10001,'沈照红','回风剑诀','飞剑来回穿刺','去时最多打 4 人','回来还能再打一次','先冻住，再打穿后排'],
  [10010,'白凝霜','踏雪无痕','减速一片敌人','寒冰覆盖地面 3 秒','敌人减速，每秒掉血','适合拦住骑兵'],
  [10010,'白凝霜','梅开二度','连续爆发 2 次','寒冰在敌群中爆开','一次比一次范围大','适合对付敌群']
 ]
 const head=make('pickTitle','选一招武学')+make('pickHint','第 1 波　·　点一张卡，教给卡上的侠客　·　放绝招时自动用这招')+make('swap',sprite('plate')+'看借招 · 用掉 1 次')
 const picks=cards.map(([id,who,name,title,line1,line2,tip])=>jump('pick',1,sprite('card')+make('owner',portrait(id)+make('who',who))+make('skill',name)+sprite('rule')+make('lead',title)+make('effect',line1+'<br>'+line2)+make('tip',tip))).join('')
 return combat()+make('overlay',head+make('picks',picks))
}
function fit(){
 const parent=art.parentNode
 art.style.transform=`scale(${Math.min(parent.clientWidth/1440,parent.clientHeight/720)})`
}
function show(){
 const [a,b]=location.hash.slice(1).split('-')
 skin=Math.max(0,themes.indexOf(a))
 page=Math.max(0,screens.indexOf(b))
 art.className=themes[skin]+' '+screens[page]
 art.innerHTML=[lobby,combat,reward][page]()
 document.querySelectorAll('nav button').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.skin===themes[skin]||btn.dataset.page===screens[page])))
 document.querySelector('#note').textContent=descriptions[skin]
 fit()
}
function goTo(a,b){location.hash=themes[(a+3)%3]+'-'+screens[(b+3)%3]}
document.addEventListener('click',e=>{
 const btn=e.target.closest('button')
 if(!btn)return
 if(btn.dataset.skin)goTo(themes.indexOf(btn.dataset.skin),page)
 if(btn.dataset.page)goTo(skin,screens.indexOf(btn.dataset.page))
 if(btn.dataset.jump)goTo(skin,+btn.dataset.jump)
})
window.addEventListener('keydown',e=>{
 if(e.key==='ArrowRight')goTo(skin+1,page)
 if(e.key==='ArrowLeft')goTo(skin-1,page)
 if(e.key==='ArrowUp')goTo(skin,page-1)
 if(e.key==='ArrowDown')goTo(skin,page+1)
 if(themes.includes(e.key.toLowerCase()))goTo(themes.indexOf(e.key.toLowerCase()),page)
})
if(location.search.includes('shot'))document.body.className='shot'
window.addEventListener('hashchange',show)
window.addEventListener('resize',fit)
show()
