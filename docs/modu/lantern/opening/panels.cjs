// Apply only to UI prefabs. Preserve existing node ids, callbacks, radio states and data bindings.
const fs=require("node:fs")
const root="assets/resources/"
const inv=JSON.parse(fs.readFileSync("docs/modu/stage/inventory.json"))
const names=Object.fromEntries(Object.entries(inv).map(([k,v])=>[v.uuid[1],k.split("/").pop().split(".")[0]]))
const refs={}
const files={
 common:"dialogLayer tipsLayer awardPanel messageHint detaileLayer newHero propLayer titledLayer",
 set:"playLayer nameLayer",
 main:"achieveItem adLayer awardLayer bookLayer bookHeroDetail bookMonsterDetail bookRuneDetail dailyItem exchangeLayer mapLayer mapSelectLayer rankLayer signLayer",
 fight:"pveSet pveCommonResult pveResult runeSelectLayer machineSelectLayer jobLayer fightLayer defendLayer handleLayer hurtLayer"
}
function change(dir,key){
 const file=root+'prefab/'+dir+'/'+key+'.prefab',raw=fs.readFileSync(file,'utf8'),a=JSON.parse(raw)
 const comp=(n,kind)=>n._components.map(c=>a[c.__id__]).find(c=>c.__type__===kind)
 const parent=n=>a[n._parent?.__id__]
 const nodes=a.filter(n=>n.__type__==='cc.Node')
 const isResult=key==="pveCommonResult"||key==="pveResult"
 const swap=(n,sp,name)=>{
   const uuid=inv['inkStage/'+name+'.png'].uuid[1]
   refs[name]??=new Set()
   refs[name].add(key)
   const old=sp._spriteFrame.__uuid__
   sp._spriteFrame={__uuid__:uuid}
   sp._type=1;sp._sizeMode=0
   for(const b of a.filter(c=>c.__type__==='cc.Button'&&c._N$target?.__id__===sp.node.__id__)){
    for(const k of Object.keys(b))if(k.endsWith('Sprite')&&b[k]?.__uuid__===old)b[k]={__uuid__:uuid}
   }
 }
 for(const n of nodes){
  const p=parent(n),name=n._name
  if(key==='exchangeLayer'&&p?._name===key){
   const positions={tipsTxt:[-451,194],numTxt:[-244,-271],costTxt:[-10,-271],resolveBtn:[-372,-256],exchangeBtn:[385,-256],num1Btn:[-119,-190],num2Btn:[0,-190],num3Btn:[119,-190]}
   const pos=positions[name]
   if(pos)n._trs.array.splice(0,2,...pos)
   if(name==='resolveBtn'||name==='exchangeBtn')n._contentSize={...n._contentSize,width:197,height:65}
   if(name==="numTxt"||name==="costTxt")Object.assign(n._color,{r:255,g:233,b:174})
  }
  if(key==='playLayer'&&p?._name==='playLayer'){
   const positions={216:215,160:144,100:64,45:-6,220:215,157:144,95:64,32:-6,'-31':-76,'-232':-158,'-236':-158}
   const y=positions[Math.round(n._trs.array[1])]
   if(y!==undefined)n._trs.array[1]=y
   if(name.endsWith("Btn")&&name!=="codeBtn")n._contentSize.height=56
  }
  if(key==='dialogLayer'&&["okBtn","cancelBtn"].includes(name))n._contentSize.width=205
  if(key==='adLayer'&&name==='lookBtn'){n._contentSize.width=184;n._contentSize.height=60}
  const sp=comp(n,"cc.Sprite")
  if(sp?._spriteFrame){
   const old=names[sp._spriteFrame.__uuid__]
   let next
   if(old==='confirm'||old==='moonSeal')next='moonSeal'
   if(['jade','moonTab','theatreWine','lacquer'].includes(old))next='moonTab'
   if(['titleBg2','titleBg','skill_bgimage'].includes(old)&&n._contentSize.width>280)next='moonTab'
   if(key==='playLayer'&&old==='theatreWings')next="moonTab"
   if(key==='bookHeroDetail'&&old==='theatreSlip')next="moonPanel"
   if(next&&next!==old){
    swap(n,sp,next)
    if(next==="moonCard")sp._type=0
   }
  }
  const label=comp(n,"cc.Label")
  if(!label)continue
  const old=label._string
  const phrase={
   "请输入要修改的名称":"输入新名字","修改名称":"更改名字","名称:":"昵称","uid:":"编号","qq群:":"1 群","qq2群:":"2 群","复制ID":"复制编号","加入1群":"加入 1 群","加入2群":"加入 2 群","游戏版本号":"当前版本","打开社区":"游戏社区",
   "选择侠客":"2. 选侠客","选择档位":"1. 选奖励","1. 选侠客":"2. 选侠客","2. 选奖励":"1. 选奖励","先选侠客和奖励档位，再点领取。可重复领取。":"选好侠客和奖励后，点「直接领取」。",
   "点头像查看或升级侠客。获得残影即可解锁。":"点头像看技能、升级。拿到残影就能解锁。","点图标看效果。秘籍需装备，至宝自动生效。":"点图标看效果。秘籍要装备，至宝自动生效。","点头像看敌人能力":"点头像，看看敌人有什么本领",
   "获得新的侠客残影同时，会直接解锁侠客使用":"已解锁这位侠客，去队伍里就能选。",
   "兑换奖励":"领取奖励","拆解多余":"拆多余残影","历史最高波次":"最高波次","掉落预览:":"通关奖励","确认选择":"确认领取","点图标查看并选择":"点图标看效果，再点确认领取",
   "当前可觉醒侠客数量：":"可觉醒人数","每位侠客只能觉醒一次":"每人只能觉醒一次","觉醒后获得效果:":"觉醒效果","点击觉醒":"选择觉醒",
   "无墨祟时加速":"场上没敌人时加快游戏","无墨祟时依旧普攻或施法":"场上没敌人时也能攻击或放招",
   "显示伤害数字：":"伤害数字","显示特效：":"技能特效","假想敌：":"空场攻击","超级加速：":"空场加速",
   "点击查看侠客介绍":"点头像看侠客介绍","拖拽至此\n取消施法":"拖到这里\n取消放招",
   "至宝自动生效，无需装备":"至宝对全队生效，不用装备","跳过能多换 3 次":"放弃本次，多换 3 次","跳过":"跳过一次",
   "金灯点睛　·　强化已携带的秘籍":"金灯点睛 · 选一本秘籍强化","未点睛的已携带秘籍":"可强化的秘籍","未装备秘籍":"还没装备秘籍","保卫倒计时":"剩余时间",
   "开启自动":"自动放招","总计积分":"本局得分","结算波次":"打到第几波","玩法说明":"玩法帮助","非常不详细的介绍":"物品说明"
  }
  let value=phrase[old]
  if(key==="rankLayer"&&old.startsWith('只有无限挑战'))value="只有无限挑战能上榜。改名后，刷新最高波次才会显示新名字。"
  if(key==="exchangeLayer"&&name==='tipsTxt')value="先选数量，再点侠客头像，最后点「确认兑换」。\n灵魂碎片不够？拆掉满阶侠客的多余残影就能获得。"
  if(key==='exchangeLayer'&&name==='lookTxt'){
    n._contentSize.width=171;label._fontSize=25;label._N$overflow=2
  }
  if(key==="dialogLayer"&&name==="Label"){
    n._contentSize.width=183
    label._fontSize=26;label._lineHeight=35;label._N$overflow=2
  }
  if(key==='nameLayer'&&old==='确定')value='改名'
  if(isResult&&old==='退出战斗')value='回主页'
  if(isResult&&old==='继续战斗')value='再玩本关'
  if(key==="pveSet"&&old==="退出战斗")value="结束并结算"

  if(value)label._string=label._N$string=value
 }
 const changed=JSON.stringify(a,null,2)
 if(raw.trim()!==changed){fs.writeFileSync(file,changed+(raw.endsWith('\n')?'\n':''));console.log(key)}
}
for(const [dir,items] of Object.entries(files))for(const item of items.split(" "))change(dir,item)
for(const [name,screens] of Object.entries(refs)){
 const row=inv["inkStage/"+name+".png"]
 row.referencedBy=[...new Set(row.referencedBy.concat([...screens]))]
}
fs.writeFileSync('docs/modu/stage/inventory.json',JSON.stringify(inv,null,2)+'\n')
