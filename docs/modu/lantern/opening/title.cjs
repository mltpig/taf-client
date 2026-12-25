// Export the original, unlettered background and wire the existing Cocos controls.
const fs=require('node:fs'),sharp=require('sharp')
const read=name=>JSON.parse(fs.readFileSync(name,'utf8'))
const root='assets/resources/inkStage/'
const put=(name,a,end='\n')=>fs.writeFileSync(name,JSON.stringify(a,null,2)+end)
async function pack(){
 const f=root+'login.jpg',m=read(f+'.meta'),s=m.subMetas.login
 const {width,height}=await sharp(__dirname+'/opening.png').jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile(f)
 m.width=s.width=s.rawWidth=width
 m.height=s.height=s.rawHeight=height
 put(f+'.meta',m)
 const inv='docs/modu/stage/inventory.json',book=read(inv)
 book['inkStage/login.jpg'].source='../lantern/opening/opening.png'
 for(const name of ['moonPlate','moonAction','moonSeal']){
  const row=book['inkStage/'+name+'.png']
  if(!row.referencedBy.includes('login'))row.referencedBy.push('login')
 }
 put(inv,book)
 const path='assets/res/scene/login.fire',scene=read(path)
 const node=name=>scene.find(n=>n.__type__==='cc.Node'&&n._name===name)
 const comp=(n,type)=>n._components.map(ref=>scene[ref.__id__]).find(c=>c.__type__==='cc.'+type)
 const layout=(n,x,y,width,height)=>{
    n._trs.array[0]=x;n._trs.array[1]=y
    Object.assign(n._contentSize,{width,height})
    return n
 }
 const frame=(n,key,slice=false)=>{
    const sp=comp(n,"Sprite")
    sp._spriteFrame={__uuid__:read(root+key+'.png.meta').subMetas[key].uuid}
    sp._type=slice?1:0;sp._sizeMode=0
 }
 const font=read(root+'FerryKai.ttf.meta').uuid
 const type=(n,r,g,b,size,content)=>{
    Object.assign(n._color,{r,g,b})
    const l=comp(n,'Label')
    l._fontSize=size;l._lineHeight=size+8
    if(content!==undefined)l._string=l._N$string=content
    if(n._name!=='New Label'){l._isSystemFontUsed=false;l._N$file={__uuid__:font}}
 }
 layout(node("gameBg"),0,0,1440,720)
 type(layout(node('New Label'),-12,152,404,229),255,227,166,183)
 const seal=layout(node("brandSeal"),185,152,34,109)
 frame(seal,"moonSeal",true)
 seal._opacity=255
 type(layout(node('subtitle'),0,21,454,47),255,227,175,30,'皮 影 塔 防')
 frame(layout(node("enterPlate"),0,-104,390,102),"moonPlate")
 type(layout(node("txtLoad"),0,-104,265,67),28,37,57,38,"正在加载")
 layout(node("loginBtn"),0,-104,373,82)
 // The button owns the press feedback, while LoginScene swaps plates on a network failure.
 for(const key of ['lineBtn','updateBtn']){
  const b=comp(node(key),'Button')
  b.transition=b._N$transition=3
  b.zoomScale=.96
  b.duration=.075
  for(const k of Object.keys(b))if(k.endsWith('Sprite'))b[k]=null
 }
 const line=layout(node('lineBtn'),0,-208,282,76)
 const bg=layout(scene[line._children[0].__id__],0,0,282,76)
 frame(bg,'moonAction')
 type(layout(scene[bg._children[0].__id__],0,0,194,54),255,227,166,29)
 type(layout(node('connectionHint'),0,-283,628,47),255,229,176,24)
 layout(node('updateBtn'),514,-279,244,88)
 const upt=layout(node('updateTxt'),0,0,220,66)
 frame(scene[upt._parent.__id__],'moonAction')
 type(upt,255,225,161,22)
 put(path,scene,'')
}
pack().catch(e=>{console.error(e);process.exitCode=1})
