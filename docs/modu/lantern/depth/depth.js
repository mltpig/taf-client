// Preview-only projection in the live Cocos renderer. Use in an isolated QA
// profile, not a release scene. Take the lane centers from the first chapter.
window.openStudy=async function(url) {
 const sheet=new Image()
 sheet.src=url
 await sheet.decode()
 const s=stage(),g=s.scroll.grid,layer=g.parent
 const seats=[[-368,68],[-293,-7],[-143,68],[7,-7]]
 for(const [i,[x,y]] of seats.entries())s.arrange(s.plan.team[i],cc.v2(x,y),1)
 s.workshop.go()
 s.fm.pauseGame()
 const cast=[[50001,0,415],[50001,0,320],[50002,0,587],[50002,1,173],[50001,1,95],[50012,2,144],[50011,3,386],[50001,3,290],[50002,3,569]]
 const parts=cast.map(([id,lane,dist],i)=>{
   const path=s.paths[lane]
   const unit=s.spawn({id,path,at:0,tag:'normal',hp:2000})
   const start=s.field.plot(path,dist)
   unit.node.setPosition(start)
   return {unit,start,dist,path,i}
 })
 s.hud.refresh()
 const heroes=s.heroes.map((unit,i)=>({unit,start:cc.v2(...seats[i]),hero:true,i}))
 const entrants=Array.from(s.scroll.entrances.values()).map(e=>({n:e.node,start:e.node.getPosition()}))
 const lamp=s.harbor.lamp
 const tiles=g.children.map(t=>({c:Math.round((t.x+668)/75),r:Math.round((218-t.y)/75),seat:t.name==='SeatCell'}))
 g.active=false
 const W=1370,H=644,px=1.45
 const plane=document.createElement('canvas')
 plane.width=Math.round(W*px);plane.height=Math.round(H*px)
 const ctx=plane.getContext('2d'),pi=Math.PI
 function paint(path,index,x,y,w,h){
   const sx=[2,316,629,943][index],sy=[2,316,629,943][path]
   ctx.drawImage(sheet,sx,sy,308,308,x,y,w,h)
 }
 function surface(name,w,h,z){
   const node=new cc.Node(name)
   layer.addChild(node,z)
   const sp=node.addComponent(cc.Sprite)
   sp.sizeMode=cc.Sprite.SizeMode.CUSTOM
   node.setContentSize(w,h)
   return (cv)=>{
    const tex=new cc.Texture2D()
    tex.initWithElement(cv)
    tex.handleLoadedTexture()
    sp.spriteFrame=new cc.SpriteFrame(tex)
    return node
   }
 }
 const place=surface('Study',W,H,-4)
 function path(points,fill,line,lw=1){
   ctx.beginPath()
   for(let i=0;i<points.length;i+=2)i?ctx.lineTo(points[i],points[i+1]):ctx.moveTo(points[i],points[i+1])
   if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
   if(line){ctx.strokeStyle=line;ctx.lineWidth=lw;ctx.stroke()}
 }
 function blob(x,y,w,h,col){
   ctx.save();ctx.translate(x,y);ctx.scale(w,h)
   const sh=ctx.createRadialGradient(0,0,0,0,0,1)
   sh.addColorStop(0,col);sh.addColorStop(.56,col);sh.addColorStop(1,'rgba(17,34,32,0)')
   ctx.fillStyle=sh;ctx.fillRect(-1,-1,2,2);ctx.restore()
 }
 let option,deck,project
 function terrain(id){
   const wet=id==='a',rock=id==='b',wood=id==='c'
   const depth=wet?5:rock?23:26
   const skew=wet?.075:rock?.12:.16,vert=wet?.94:rock?.89:.85
   const scaleY=v=>v*vert+skew*v*v/570+(wet?6:0)
   const scaleX=v=>.966+skew*v/280
   project=(x,y,up=0)=>[(x+218)*scaleX(30.5-y),scaleY(30.5-y)-up]
   ctx.setTransform(px,0,0,px,plane.width/2,plane.height/2)
   ctx.clearRect(-W/2,-H/2,W,H)
   ctx.lineJoin='round';ctx.lineCap='round'
   // Select the open water below the mountain horizon of the current plate.
   ctx.save()
   const water=ctx.createLinearGradient(0,-202,0,311)
   water.addColorStop(0,'#648a8100')
   water.addColorStop(.35,wet?'#a1c5ba60':'#507a77aa')
   water.addColorStop(.8,wet?'#75978a6e':'#335f60ba')
   water.addColorStop(1,'#659b8f00')
   ctx.fillStyle=water
   ctx.fillRect(-W/2,-202,W,518)
   ctx.globalCompositeOperation='source-atop'
   ctx.globalAlpha=.45
   paint(3,3,-685,-240,1370,564)
   ctx.globalCompositeOperation='source-over'
   ctx.restore()
   const hash=(i,k)=>Math.sin(i*32.514+k*18.79)*.5+.5
   for(let i=0;i<120;i++){
    const x=(hash(i,21)-.5)*1120,y=hash(i,8)*451-186
    path([x,y,x+5+26*hash(i,5),y-1.1,x+32+69*hash(i,2),y],i%4?'#fffce845':'#344b5024')
   }
   // Remove dry decking behind the vessel. These are the landing, not the lane.
   deck=tiles.filter(({c,r})=>!(c>=10&&r>=4))
   const occupied=(c,r)=>deck.some(t=>t.c===c&&t.r===r)
   function corners(c,r,lift=0){
    const x=-668+c*75,y=218-r*75
    const [a,b]=project(x-37.5,y+37.5,lift)
    const [d,e]=project(x+37.5,y+37.5,lift)
    const [f,h]=project(x+37.5,y-37.5,lift)
    const [j]=project(x-37.5,y-37.5,lift)
    return {a,b,d,e,f,h,j,points:[a,b,d,e,f,h,j,h]}
   }
   for(const {c,r} of deck){
    const {a,b,d,e,f,h,j,points}=corners(c,r)
    ctx.save()
    ctx.shadowBlur=wet?10:22;ctx.shadowColor=wet?'#2a534858':'#1b3637ca'
    ctx.shadowOffsetY=px*depth*1.4;ctx.shadowOffsetX=depth*.42*px
    path(points,wet?'#74988d77':'#1f3433d6')
    ctx.restore()
    if(!occupied(c,r+1)){
      const Y=h+depth
      blob((j+f)/2+8,Y+5,68,14,wet?'#133b342c':'#112e319c')
      path([j,Y-1,f,Y-1,f-6,Y+6,j+2,Y+5],'#1f393555')
      path([j+7,Y+5,j+17,Y+3,f+15,Y+3,j+35,Y+6],'#f6feefbd')
      if(wood){
       for(const x of [j+10,f-10]){
        path([x-4,h,x+4,h,x+4,Y+9,x-4,Y+10],'#4b3025','#30271f')
        path([x-2,h,x-2,Y+8],null,'#ab7044',1.6)
        path([x-13,Y+11,x+8,Y+9,x+21,Y+11],'#faf6dfa8')
       }
      }
    }
   }
   // Individual exposed front and side planes, lights above left.
   function block(c,r,lift,dz,material,v,seat){
    const {a,b,d,e,f,h,j,points}=corners(c,r,lift)
    const wall=ctx.createLinearGradient(0,h,0,h+dz)
    wall.addColorStop(0,material===2?'#915735':wet?'#80aa9b':'#768074')
    wall.addColorStop(.28,material===2?'#60402a':wet?'#5c8278':'#526058')
    wall.addColorStop(1,material===2?'#382925':wet?'#49645d':'#303e3b')
    if(a<j&&(seat||!occupied(c-1,r)))path([a,b,j,h,j,h+dz,a,b+dz],wood?'#604134':'#46594e','#202b2b',1)
    if(d>f&&(seat||!occupied(c+1,r)))path([d,e,f,h,f,h+dz,d,e+dz],wood?'#392720':'#354748','#212f2a',1)
    ctx.save()
    path([j,h-1,f,h-1,f,h+dz,j,h+dz],wall,wet?'#5b796e':'#27342d',1.25)
    ctx.clip()
    ctx.globalCompositeOperation='multiply'
    ctx.globalAlpha=.63
    paint(material,material===0?1:v,j,h,f-j,dz)
    ctx.restore()
    if(!wet&&material!==2)for(let i=0;i<4;i++){
      const x=j+(f-j)*hash(r*20+c,i)
      path([x,h,x+2,h+dz*.49,x-2,h+dz-1,x+3,h+dz*.55,x+5,h],i%2?'#a9ac8b33':'#2b352f66')
    }
    path([j+1,h+2,f-1,h+2],null,wet?'#f1e5a6':'#a5987055',1.4)
    ctx.save()
    path(points,wet?'#8faca4':wood?'#815538':'#7c8877')
    ctx.clip()
    const cut=[2,316,629,943][v],top=[2,316,629][material]
    const strips=28
    for(let k=0;k<strips;k++){
      const t=k/strips,left=a+(j-a)*t,right=d+(f-d)*t
      ctx.drawImage(sheet,cut,top+308*t,308,308/strips+.5,left,b+(h-b)*t,right-left,(h-b)/strips+.75)
    }
    if(!seat){
      ctx.fillStyle=wet?(v===3?'#93b8b37d':'#71959a42'):wood?'#6454504b':'#69867b36'
      ctx.fillRect(a-15,b-2,110,h-b+4)
    }
    ctx.restore()
    path([...points,a,b],null,wet?'#526e6da6':wood?'#4d352ad9':'#2b3f39bd',wet?1.05:1.55)
    path([a+2,b+2,d-2,e+2],null,seat?'#fff8d3':'#fffce499',1.42)
    path([a+1,b+1,j+1,h-2],null,'#fff9cf66',1.28)
    if(rock&&!seat&&hash(r,c)>.48){
      const ox=hash(r,c)> .76?j+4:f-6,oy=h-1
      for(let i=0;i<7;i++){
        const ix=ox+hash(r*14+c,i)*16-8,iy=oy+hash(c*13+r,i)*5
        path([ix-4,iy-2,ix-2,iy-4,ix,iy-3,ix+4,iy-4,ix+2,iy+1,ix-1,iy+hash(i,4)*6],i%3?'#636846b4':'#858655c2')
      }
    }
    if(wood&&material===2)path([j+2,h-2,f-1,h-2],null,'#754b30bf',1.8)
   }
   deck.sort((a,b)=>a.r-b.r||Math.abs(a.c-6)-Math.abs(b.c-6))
   for(const {c,r,seat} of deck){
     const v=((c*31+r*5+c*r)%3)
     block(c,r,0,depth,wet?0:rock?1:2,wet?((r*7+c)%5===1&&c!==0?3:(r*7+c)%3?2:0):v,false)
   }
   for(const {c,r,seat} of deck)if(seat){
     const z=wet?3:rock?9:7
     const {a,b,d,e,f,h,j,points}=corners(c,r)
     ctx.save()
     ctx.translate(z*.32,3)
     ctx.shadowBlur=12;ctx.shadowColor='#182a2699';path(points,'#1d302dea')
     ctx.restore()
     block(c,r,z,z+1,wet?0:1,3,true)
   }
   if(wood){
    function post(x,y){
      blob(x+5,y,16,5,'#371a1396')
      path([x-4,y,x-5,y-24,x+5,y-25,x+5,y], '#772e24','#412a22',1.5)
      path([x-3,y-21,x-2,y-2],null,'#e6a261',1.4)
      path([x-6,y-22,x-5,y-27,x,y-29,x+6,y-26,x+6,y-23], '#b4945a','#563c28',1.4)
      path([x-4,y-8,x+5,y-8],null,'#dda75e',2)
    }
    for(const [row,start,end,far] of [[0,2,10,true],[5,2,9,false],[1,11,12,true],[4,0,1,false]]){
     const pairs=[]
     for(let c=start;c<=end+1;c+=2){
       const p=corners(c,row);pairs.push(far?[p.a,p.b]:[p.j,p.h])
     }
     for(let i=1;i<pairs.length;i++){
       const [x,y]=pairs[i-1],[x1,y1]=pairs[i]
       ctx.beginPath();ctx.moveTo(x,y-17);ctx.quadraticCurveTo((x+x1)/2,y-1,x1,y1-17)
       ctx.strokeStyle='#4f3220';ctx.lineWidth=3.1;ctx.stroke()
       ctx.strokeStyle='#deb173';ctx.lineWidth=1.15;ctx.stroke()
     }
     pairs.forEach(p=>post(...p))
    }
   }
   const haze=ctx.createLinearGradient(0,-202,0,180)
   haze.addColorStop(0,wet?'#fffceb4b':'#fffced40')
   haze.addColorStop(.47,'#d1e3db08');haze.addColorStop(1,'#6e818007')
   ctx.globalCompositeOperation='source-atop';ctx.fillStyle=haze;ctx.fillRect(-W/2,-H/2,W,H)
   ctx.globalCompositeOperation='source-over'
 }
 const props=[...parts,...heroes]
 const shadow=document.createElement('canvas')
 shadow.width=156;shadow.height=58
 const sc=shadow.getContext('2d')
 sc.scale(1,.31)
 for(const [x,y,r,fill] of [[80,93,76,'#15232758'],[67,80,53,'#15232375'],[66,78,36,'#191e1dac']]){
   const grad=sc.createRadialGradient(x,y,0,x,y,r)
   grad.addColorStop(0,fill);grad.addColorStop(1,'#151f2200')
   sc.fillStyle=grad;sc.fillRect(0,0,156,186)
 }
 const shade=surface('Contact',79,25,-2)(shadow)
 shade.active=false
 for(const p of props){
   p.shadow=cc.instantiate(shade)
   layer.addChild(p.shadow,-2);p.shadow.active=true
   const rig=p.unit.cast
   rig.gesture.seed=(p.i*.117)%1
   if(p.hero)p.unit.faceX(p.i<2?-900:700)
   for(let j=0;j<33+p.i*2;j++){
     rig.walk(!p.hero,p.hero?0:1.8)
     rig.pose(1/25)
   }
 }
 function position(p,dist){
   const {unit,start,hero,i}=p
   const point=hero?start:s.field.plot(p.path,dist)
   const [x,y]=project(point.x,point.y,hero?(option==='b'?9:4):0)
   const scale=(hero?1:1.23)*(1-(point.y-24)*.0005)
   const dy=hero?31:Math.max(unit.cast.size*(+unit.pid===50001?.29:.39),8)
   unit.node.setPosition(x-218,24-y+dy*scale)
   unit.node.setScale(scale)
   unit.node.zIndex=18000+Math.round(y)
   p.shadow.setScale(scale*(hero?1.06:.92),scale*(hero?1.04:.82))
   p.shadow.setPosition(x-218+4*scale,24-y-2)
 }
 window.stepStudy=(t,dt)=>{
   s.time+=dt
   lamp.time=t
   lamp.lantern()
   const current=s.signals.water
   const get=s.point
   s.point=function(path,i){
     const p=get.call(s,path,i),[x,y]=project(p.x,p.y)
     return cc.v2(x-218,24-y)
   }
   s.forecastAt=s.time+.15
   s.forecasts.forEach((f,i)=>{if(!i)f.in=1+.67*Math.cos(t*2)})
   current.clear()
   s.signals.mouths()
   s.point=get
   for(const p of props){
    const stride=p.hero?0:(p.i===6?66:55)
    if(p.hero&&Math.round((t+.37*p.i)*24)%71===0)p.unit.cast.strike(0,false)
    if(!p.hero)p.unit.cast.walk(true,stride*dt)
    p.unit.cast.pose(dt)
    position(p,p.dist+stride*(t-.96))
   }
 }
 function arrange(){
   for(const {n,start} of entrants){
     const [x,y]=project(start.x,start.y)
     n.setPosition(x-218,24-y)
   }
   const get=s.point.bind(s)
   s.point=(k,i)=>{
     const p=get(k,i),[x,y]=project(p.x,p.y)
     return cc.v2(x-218,24-y)
   }
   s.forecasts.forEach((f,i)=>{if(!i)f.count=4})
   s.signals.tick(.016)
   s.point=get
   for(const p of props)position(p,p.dist)
   const [x,y]=project(s.boat.x,s.boat.y)
   lamp.river.setPosition(x-218-s.boat.x+22,24-y-s.boat.y-12)
   lamp.warning.node.setPosition(lamp.river.getPosition())
 }
 window.stageView=id=>{
   option=id
   terrain(id);arrange()
   place(plane).setPosition(-218,24)
 }
}
