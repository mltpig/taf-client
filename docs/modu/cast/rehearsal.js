// Read-only player for the translate/rotate tracks and weighted meshes emitted by loom.py.
// Cocos uses its own DragonBones runtime. This viewer only uses the same exported data.
const $=id=>document.getElementById(id)
let index=0,time=0,paused=false,speed=1,flip=1,showWalk=false,showBones=false,closeUp=false,separate=false
const cards=[],parts=[],actors=[...roster,...enemies]
const stage=$('stage'),buffer=document.createElement('canvas')
buffer.width=buffer.height=660
const gl=buffer.getContext('webgl',{alpha:true,preserveDrawingBuffer:true})
const program=gl.createProgram()
for(const [type,source] of [
 [gl.VERTEX_SHADER,'attribute vec4 coords;varying vec2 uv;void main(){gl_Position=vec4(coords.xy,0.,1.);uv=coords.zw;}'],
 [gl.FRAGMENT_SHADER,'precision mediump float;varying vec2 uv;uniform sampler2D sheet;uniform vec3 tint;void main(){gl_FragColor=texture2D(sheet,uv)*vec4(tint,1.);}']
]){
 const shader=gl.createShader(type)
 gl.shaderSource(shader,source);gl.compileShader(shader)
 if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
 gl.attachShader(program,shader)
}
gl.linkProgram(program)
gl.useProgram(program)
gl.enable(gl.BLEND)
gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
const tint=gl.getUniformLocation(program,'tint'),coord=gl.getAttribLocation(program,'coords')
gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
gl.enableVertexAttribArray(coord);gl.vertexAttribPointer(coord,4,gl.FLOAT,false,0,0)
async function loadBook(book){
 await Promise.all(book.pages.map(async page=>{
  const img=new Image();img.src=page.image
  await img.decode()
  page.texture=gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,page.texture)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  page.lookup=new Map(page.areas.map(a=>[a.name,a]))
  page.width=img.width;page.height=img.height
 }))
 const compressed=Uint8Array.from(atob(book.armatures),c=>c.charCodeAt(0))
 const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))
 const rigs=await new Response(stream).json()
 book.rigs=rigs.map((r,i)=>{
  const page=book.pages.length===1?book.pages[0]:book.pages[Math.floor(i/8)]
  const nodes=[],byName={}
  for(const bone of r.bone){
   const p=byName[bone.parent],x=bone.transform?.x||0,y=bone.transform?.y||0
   const b={p,x,y,name:bone.name,ox:(p?.ox||0)+x,oy:(p?.oy||0)+y}
   nodes.push(b);byName[bone.name]=b
  }
  const tracks=Object.fromEntries(r.animation.map(a=>[a.name,{...a,map:new Map(a.bone.map(b=>[byName[b.name],b]))}]))
  const views=[],cel=r.slot.some(s=>s.name==='inkPaper')
  const palette=new Map(r.slot.map(s=>[s.name,s.color]))
  for(let view=cel?0:-1;view<(cel?12:r.name.startsWith('h')?3:0);view++){
   const triangles=[],vertices=[],influence=[],ranges=[]
   for(const slot of r.skin[0].slot){
    if(!cel&&slot.name.startsWith('turn')!==(view>=0))continue
    const m=cel?(slot.name.startsWith('plume')?slot.display[0]:slot.display.find(m=>m.name.endsWith(String(view).padStart(2,'0')))):slot.display[Math.max(view,0)]
    if(!m)continue
    const area=page.lookup.get(m.name),base=vertices.length/4,first=triangles.length
    triangles.push(...m.triangles.map(v=>v+base))
    let n=0
    for(let i=0;i<m.vertices.length;i+=2){
     const links=[],count=m.weights[n++]
     for(let j=0;j<count;j++){
      const bone=nodes[m.weights[n++]],weight=m.weights[n++]
      links.push({bone,weight,x:m.vertices[i]-bone.ox,y:m.vertices[i+1]-bone.oy})
     }
     vertices.push(0,0,(area.x+m.uvs[i]*area.width)/page.width,(area.y+m.uvs[i+1]*area.height)/page.height)
     influence.push(links)
    }
    ranges.push({name:slot.name,start:base*4,end:vertices.length,first,count:m.triangles.length,color:palette.get(slot.name)})
   }
   views.push({influence,ranges,tri:new Uint16Array(triangles),v:new Float32Array(vertices)})
  }
  return {page,nodes,byName,tracks,views,cel,size:Math.max(r.aabb.width,r.aabb.height)}
 })
}
function viewAt(track,f){
 for(const key of track.slot?.find(s=>s.name==='turnHand'||s.name==='inkPaper')?.displayFrame||[]){
  if(f<key.duration)return key.value
  f-=key.duration
 }
 return -1
}
function at(track,frame,field){
 if(!track)return 0
 for(let i=0;i<track.length-1;i++){
  const a=track[i]
  if(frame<a.duration&&a.tweenEasing===undefined)return a[field]
  if(frame<a.duration)return a[field]+(track[i+1][field]-a[field])*frame/a.duration
  frame-=a.duration
 }
 return track[track.length-1][field]
}
function pose(actor,r,t,march){
 const {tracks}=r
 if(march)return ['walk',t,'行走']
 if(t<tracks.arrive.duration/30)return ['arrive',t,'登场']
 if(actor.monster){
  if(t>=10.4)return ['depart',t-10.4,'退场']
  if(t>=7.65&&t<7.65+tracks.hurt.duration/30)return ['hurt',t-7.65,'受击']
  return t<2.5?['idle',t-.2,'候势']:['walk',t-2.5,'行进']
 }
 if(t>=8.5)return ['poise',t-8.5,'定势']
 if(t>=7.65&&t<7.65+tracks.hurt.duration/30)return ['hurt',t-7.65,'受击']
 for(const [start,name] of [[6.2,'cast'],[4.75,'returnCut'],[3.9,'strike']]){
  if(!tracks[name]||t<start)continue
  const end=start+tracks[name].duration/30
  if(t<end)return [name,t-start,name==='cast'?actor.skill:'普攻']
  if(t<end+tracks.recover.duration/30)return ['recover',t-end,'回势']
 }
 return ['idle',t-tracks.arrive.duration/30,'候势']
}
function draw(canvas,part,t,dir,actor,detail=false,overlay=false){
 const {r,march}=part
 const [clip,seconds,caption]=pose(actor,r,t,march)
 const track=r.tracks[clip]
 const f=track.playTimes?Math.min(track.duration,seconds*30):seconds*30%track.duration
 for(const b of r.nodes){
  const frames=track.map.get(b),p=b.p
  const angle=(p?.angle||0)+at(frames?.rotateFrame,f,'rotate')*Math.PI/180
  b.angle=angle;b.cos=Math.cos(angle);b.sin=Math.sin(angle)
  const x=b.x+at(frames?.translateFrame,f,'x'),y=b.y+at(frames?.translateFrame,f,'y')
  b.tx=p?p.tx+p.cos*x-p.sin*y:x
  b.ty=p?p.ty+p.sin*x+p.cos*y:y
 }
 const view=viewAt(track,f),mesh=r.views[r.cel?view:view+1],prefix='v'+view+'_'
 const split=separate&&view>=0&&canvas===stage
 const zoom=!split&&(detail||closeUp&&canvas===stage&&!actor.monster)
 const active=r.nodes.filter(b=>r.cel||view<0?!/^v[0-2]_/.test(b.name):b.name.startsWith(prefix))
 const hand=b=>/^(lead|support)|_(Shoulder|Elbow|Wrist|Index|Thumb|Prop|Spare)/.test(b.name)
 const scale=(zoom?1.9:(canvas.width===canvas.height?.79:.86))/r.size
 const wrist=r.byName[prefix+'Wrist']||r.byName.leadWrist,chest=r.byName[prefix+'Chest']||r.byName.ribs
 const cx=zoom ? .72*wrist.ox+.28*chest.ox : 0
 const cy=zoom ? .72*wrist.oy+.28*chest.oy : 0
 let k=0
 for(const links of mesh.influence){
  let x=0,y=0
  for(const {bone:b,weight:w,x:lx,y:ly} of links){
   x+=(b.tx+b.cos*lx-b.sin*ly)*w
   y+=(b.ty+b.sin*lx+b.cos*ly)*w
  }
  mesh.v[k]=(x-cx)*scale*dir*2;mesh.v[k+1]=-(y-cy)*scale*2;k+=4
 }
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height
 const size=Math.min(h,buffer.height)
 if(split){
  // The exact six weighted surfaces from the skin, isolated for inspection.
  for(const [i,range] of mesh.ranges.entries()){
   const {start,end}=range
   let l=Infinity,t=-Infinity,right=-Infinity,bottom=Infinity
   for(let n=start;n<end;n+=4){
    l=Math.min(l,mesh.v[n]);right=Math.max(right,mesh.v[n])
    t=Math.max(t,mesh.v[n+1]);bottom=Math.min(bottom,mesh.v[n+1])
   }
   const k=Math.min(.56/(right-l),.67/(t-bottom))
   for(let n=start;n<end;n+=4){
    mesh.v[n]=(mesh.v[n]-(l+right)*.5)*k+(i%3-1)*.64
    mesh.v[n+1]=(mesh.v[n+1]-(t+bottom)*.5)*k+.53-Math.floor(i/3)*.91
   }
  }
 }
 gl.viewport(0,0,size,size)
 gl.clear(gl.COLOR_BUFFER_BIT)
 gl.bindTexture(gl.TEXTURE_2D,r.page.texture)
 gl.uniform3f(tint,1,1,1)
 gl.bufferData(gl.ARRAY_BUFFER,mesh.v,gl.STREAM_DRAW)
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.tri,gl.STREAM_DRAW)
 if(r.cel){
  for(const {first,count,color} of mesh.ranges){
   gl.uniform3f(tint,color.rM/100,color.gM/100,color.bM/100)
   gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,first*2)
  }
 }else gl.drawElements(gl.TRIANGLES,mesh.tri.length,gl.UNSIGNED_SHORT,0)
 ctx.clearRect(0,0,w,h)
 ctx.drawImage(buffer,0,buffer.height-size,size,size,(w-h)/2,0,h,h)
 if(canvas===stage){
  stage.dataset.angle=view
  $('credit').hidden=split
  if(r.cel)for(const b of $('sequence').querySelectorAll('button[data-cel]'))b.setAttribute('aria-pressed',+b.dataset.cel===view)
  Array.from($('views').querySelectorAll('button[data-angle]')).forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.angle)===view))
 }
 if(split){
  ctx.save();ctx.textAlign='center';ctx.font='24px serif';ctx.fillStyle='#673125'
  const labels=['身与下摆','头与发','辅手或袖口','肩肘与衣袖','道具或垂片','手腕与手指']
  labels.forEach((s,i)=>ctx.fillText(s,w*.5+(i%3-1)*h*.32,h*(.44+Math.floor(i/3)*.43)))
  ctx.restore()
 }else if(overlay||showBones&&canvas===stage){
  ctx.save();ctx.translate(w*.5,h*.5);ctx.scale(dir,1)
  const xy=(b)=>[(b.tx-cx)*h*scale,(b.ty-cy)*h*scale]
  for(const b of active){
   if(!b.p||zoom&&!hand(b))continue
   ctx.beginPath();ctx.moveTo(...xy(b.p));ctx.lineTo(...xy(b))
   ctx.strokeStyle='#142728';ctx.lineWidth=6;ctx.stroke()
   ctx.strokeStyle=hand(b)?'#ffb440':'#71fff7';ctx.lineWidth=3;ctx.stroke()
  }
  for(const b of active){
   if(zoom&&!hand(b))continue
   ctx.beginPath();ctx.arc(...xy(b),6,0,Math.PI*2)
   ctx.strokeStyle='#34191b';ctx.lineWidth=3;ctx.stroke()
   ctx.fillStyle='#ffb440';ctx.fill()
  }
  ctx.restore()
 }
 if(r.cel)return caption+'　·　'+(['正面','侧面','背面','受击'][view]||'第 '+(celTimes(r).findIndex(k=>k.value===view)+1)+' 帧')
 return caption+(view>=0?'　·　'+['正面','侧身','回身'][view]:'')
}
let group=0
const groups=[roster,enemies.filter(r=>r.type===3),enemies.filter(r=>r.type!==3)]
function setGroup(n){
 group=n
 const set=groups[n]
 for(let i=0;i<actors.length;i++)cards[i].hidden=!set.includes(actors[i])
 Array.from($('tabs').children).forEach((b,i)=>b.setAttribute('aria-pressed',n===i))
 $('count').textContent=set.length+' 位'
 select(actors.indexOf(set[n===0?9:0]));cue(0)
}
function select(i){
 index=i
 const actor=actors[index]
 cards.forEach((c,j)=>c.setAttribute('aria-pressed',j===index))
 $('name').textContent=actor.name
 $('tag').textContent=actor.pose
 $('num').textContent=actor.id+'　'+actor.skill+'　'+parts[i][0].r.nodes.length+' 骨'
 $('handline').textContent=actor.handwork||''
 $('handline').hidden=!!actor.monster
 $('hands').hidden=!!actor.monster
 $('views').hidden=!!actor.monster
 $('sequence').hidden=$('sequenceIntro').hidden=!actor.cels
 $('personIntro').hidden=!!actor.cels
 if(actor.sheet)$('sheetLink').href=actor.sheet
 $('sheet').href='views/turn'+actor.id+'.png'
 showParts(false)
 if(actor.monster)focusHand(false)
 $('march').disabled=!!actor.monster
 showWalk=false;$('march').setAttribute('aria-pressed',false)
 $('actions').replaceChildren()
 const cues=actor.monster?[['登场',0],['候势',.45],['行进',2.5],['受击',7.61],['退场',10.32]]:
  [['登场',0],['候势',1],['普攻',3.88],['绝招',6.18],['受击',7.6],['定势',8.51]]
 for(const [label,at] of cues){
  const b=document.createElement('button');b.textContent=label;b.onclick=()=>{if(at!==6.18)focusHand(false);cue(at)}
  b.disabled=label==='普攻'&&!actor.normal
  $('actions').append(b)
 }
}
function celTimes(r){return r.tracks.walk.slot.find(t=>t.name==='inkPaper').displayFrame}
function stopAt(t){
 time=t
 paused=true;$('pause').textContent='继续'
}
for(const b of $('sequence').querySelectorAll('button[data-cel]'))b.onclick=()=>stopAt([.036,1,10.46,7.71][+b.dataset.cel])
$('advance').onclick=()=>{
 const seq=celTimes(parts[index][0].r)
 const next=(seq.findIndex(k=>k.value===+stage.dataset.angle)+1)%8
 const frame=seq.slice(0,next).reduce((n,k)=>n+k.duration,0)+seq[next].duration*.5
 stopAt(2.5+frame/30)
}
function showParts(on){
 separate=on
 $('split').setAttribute('aria-pressed',on)
}
function showView(v){
 const track=parts[index][0].r.tracks.cast
 const seq=track.slot.find(s=>s.name==='turnHand').displayFrame
 let frame=0
 for(const segment of seq){
  if(segment.value===v){
   time=6.2+(frame+segment.duration/2)/30
   paused=true;$('pause').textContent='继续'
   showWalk=false;$('march').setAttribute('aria-pressed',false)
   return
  }
  frame+=segment.duration
 }
}
for(const b of $('views').querySelectorAll('button[data-angle]'))b.onclick=()=>showView(+b.dataset.angle)
$('split').onclick=()=>{
 if(!separate){
  focusHand(false)
  if(+stage.dataset.angle<0)showView(1)
  paused=true;$('pause').textContent='继续'
 }
 showParts(!separate)
}
function cue(t){showParts(false);time=t;paused=false;$('pause').textContent='暂停';showWalk=false;$('march').setAttribute('aria-pressed',false)}
$('pause').onclick=()=>{showParts(false);paused=!paused;$('pause').textContent=paused?'继续':'暂停'}
function focusHand(on){
 if(on===closeUp)return
 closeUp=on
 $('hands').setAttribute('aria-pressed',on)
 speed=on ? .5 : 1
 $('speed').textContent=speed+' ×'
 if(on)cue(6.14)
}
$('hands').onclick=()=>focusHand(!closeUp)
$('reset').onclick=()=>cue(closeUp?6.14:0)
$('speed').onclick=()=>{speed=speed===1?.5:speed===.5?.25:speed===.25?2:1;$('speed').textContent=speed+' ×'}
$('turn').onclick=()=>flip*=-1
$('march').onclick=()=>{showParts(false);focusHand(false);showWalk=!showWalk;$('march').setAttribute('aria-pressed',showWalk)}
$('bones').onclick=()=>{showParts(false);showBones=!showBones;$('bones').setAttribute('aria-pressed',showBones)}
$('seek').oninput=e=>{time=e.target.value/100;paused=true;$('pause').textContent='继续'}
onkeydown=e=>{
 if(e.target.tagName==='INPUT')return
 const set=groups[group],at=set.indexOf(actors[index])
 if(e.key==='ArrowRight'||e.key==='ArrowLeft')select(actors.indexOf(set[(at+(e.key==='ArrowRight'?1:-1)+set.length)%set.length]))
 if(e.code==='Space'){e.preventDefault();$('pause').click()}
}
let last=0,prior=-100,prevWalk=false
function tick(now){
 if(last&&!paused){
  time=(time+Math.min(100,now-last)*speed/1000)%12
  if(closeUp&&(time<6.1||time>=7.62))time=6.14
 }
 last=now
 $('credit').textContent=draw(stage,parts[index][+showWalk],time,flip,actors[index])
 $('seek').value=Math.round(time*100)
 if(now-prior>=120||prevWalk!==showWalk){
  cards.forEach((card,i)=>{
   if(card.hidden)return
   const rect=card.getBoundingClientRect()
   if(rect.bottom>0&&rect.top<innerHeight+140)draw(card.firstChild,parts[i][+showWalk],time,1,actors[i])
  })
  prior=now;prevWalk=showWalk
 }
 requestAnimationFrame(tick)
}
const ready=Promise.all(books.map(loadBook)).then(()=>{
 for(const [i,actor] of actors.entries()){
  const r=books[actor.monster?1:0].rigs[actor.monster?i-roster.length:i]
  const b=document.createElement('button'),c=document.createElement('canvas')
  c.width=c.height=220;b.append(c,actor.name);b.onclick=()=>{select(i);cue(closeUp?6.14:0)}
  $('grid').append(b);cards.push(b);parts.push([{r,march:false},{r,march:true}])
 }
 Array.from($('tabs').children).forEach((b,i)=>b.onclick=()=>setGroup(i))
 const focus={'#night':50002,'#fox':50031,'#wraith':50022}[location.hash]
 if(focus){
  setGroup(2)
  select(actors.findIndex(a=>Number(a.id)===focus))
  cue(2.5)
 }else setGroup(0)
 requestAnimationFrame(tick)
}).catch(e=>{$('credit').textContent='当前浏览器无法打开，请使用新版 Chrome';throw e})
