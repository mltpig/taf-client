// A separate animation score for the third view. It never writes into
// battle tables or the first two images. Coordinates are on 840 x 528 paper.
(() => {
 const palettes={
    red:['#50162b','#c02819','#fb5b20','#ffe6a0'],
    fire:['#6e171c','#cb2114','#ff701b','#ffedaa'],
    rose:['#4c1029','#a41038','#f44b72','#fff1d8'],
    blush:['#601549','#c92579','#ff77a0','#ffefd8'],
    gold:['#3e2111','#ab530c','#f6ad22','#fff7c6'],
    pine:['#042f2f','#047860','#21d596','#e6ffe5'],
    blue:['#0b1636','#133f9e','#248aff','#eafdff'],
    frost:['#122c50','#145b9b','#55ceff','#f4ffff'],
    lake:['#0c2847','#0a7193','#34cfef','#e3feff'],
    purple:['#1c103d','#63269e','#ae57ff','#f1eaff'],
    lilac:['#311948','#893595','#e776ea','#fff1ff']
 }
 // sheet, first cel, pigment, maximum width, maximum height, strike, action
 const book={
    lance:['duel',0,'red',563,333,.43,'赤锋贯出，两股回旋劲缠住枪尖。'],
    dash:['duel',8,'gold',520,362,.46,'亮刃从低处疾掠，收刀时金风反卷。'],
    cut:['rank',8,'gold',619,281,.4,'长锋横切，光从刀尖向两侧迸开。'],
    brush:['pearl',8,'gold',483,328,.41,'枯笔斜挑，刃口分作数缕飞白。'],
    arc:['gale',0,'blue',526,318,.62,'三路蓝芒先张后合，在同一处穿出。'],
    roar:['gale',8,'blue',522,333,.47,'靛青气浪层叠向前，尾流散成细墨。'],
    altar:['fire',0,'fire',423,399,.56,'火种贴地游走，三重焰舌逆风翻起。'],
    sickle:['frost',0,'pine',422,392,.44,'翠色镰月掠过，边锋碎作飞叶。'],
    taiji:['sigils',0,'gold',472,395,.49,'阴阳合印，八方金气从印心升起。'],
    snow:['frost',8,'frost',448,408,.49,'霜云积势，十道寒锋交错落地。'],
    grasp:['sigils',8,'red',361,359,.51,'五痕蜷成虚爪，扣地时红墨反溅。'],
    fan:['arrows',0,'gold',542,387,.43,'六道雁羽分向展开，箭尾拖出金丝。'],
    cyclone:['arrows',8,'lake',407,423,.45,'湖蓝旋风拧紧，刃锋由下向上挑起。'],
    rain:['temple',0,'gold',445,404,.52,'金锋悬空列阵，先后穿落，余势向上溅起。'],
    laser:['temple',8,'lilac',512,367,.43,'兰紫细丝纠结成束，刹那绷直。'],
    voidCut:['dusk',0,'blue',491,391,.4,'一线划开长隙，断面一闪后闭合。'],
    barrage:['ribbon',8,'blue',514,361,.43,'灵剑错身齐发，剑尾拉出细长飞白。'],
    rift:['abyss',0,'purple',400,413,.64,'碎片向内倒卷，裂隙缩成一道白光。'],
    scroll:['abyss',8,'rose',411,393,.48,'胭脂纸带翻身舒卷，一缕灵光从中升起。'],
    delayCut:['dusk',8,'blue',479,413,.56,'两道刃痕交叉悬停，迟一拍向四方裂开。'],
    storm:['thunder',0,'blue',446,426,.39,'浓云压低，主雷贯地，支电向两侧跳开。'],
    cross:['ribbon',0,'blush',468,384,.46,'两道粉锋相交，回响散成细瓣。'],
    moon:['edge',8,'red',338,364,.56,'弯月携风前掠，月背留下一串朱痕。'],
    razor:['ward',0,'gold',415,346,.47,'三片金刃绕身交替掠过，锋口逐一闪亮。'],
    water:['ward',8,'lake',434,386,.48,'清流落下，水花翻出两道侧锋。'],
    ward:['bloom',0,'rose',399,387,.47,'一簇魂火托起护焰，火星绕心回归。'],
    bloom:['bloom',8,'blush',405,370,.57,'莲瓣从内向外绽开，花心浮起细光。'],
    rank:['rank',0,'gold',380,413,.46,'一点金芒直冲而上，余光化作金箔。']
 }
 const lines={
    // Wind-up, commitment, violent release, quiet hold and trailing ink.
    slash:[[0,0],[.12,.38],[.23,1.2],[.40,3.3],[.48,4],[.66,5.15],[.84,6.35],[1,7.15]],
    fall:[[0,0],[.15,.9],[.28,1.7],[.4,2.5],[.48,3.5],[.58,4.5],[.76,5.4],[.91,6.75],[1,7.25]],
    arc:[[0,0],[.19,1.2],[.36,2.8],[.51,3.65],[.57,4.25],[.655,5.45],[.8,6.32],[1,7.2]],
    delayCut:[[0,0],[.17,1.85],[.3,2.8],[.49,3],[.54,3.3],[.58,4.35],[.71,5],[.9,6.5],[1,7.1]],
    altar:[[0,0],[.09,1.65],[.205,4.3],[.29,5.6],[.39,6.25],[.46,7.1],[.575,9.3],[.65,10.2],[.74,11.9],[.84,13.2],[.93,14.38],[1,15.2]],
    storm:[[0,0],[.115,1],[.24,2.45],[.35,3.6],[.392,5.2],[.46,7.42],[.53,8.45],[.63,9.65],[.74,11.6],[.9,13.75],[1,15.4]],
    rift:[[0,0],[.14,1],[.32,2.2],[.48,3.5],[.60,4.1],[.66,5.4],[.79,6.1],[1,7.25]],
    veil:[[0,0],[.16,1],[.29,2.1],[.45,3.25],[.58,4.18],[.75,5.55],[.9,6.4],[1,7.1]]
 }
 const easing=(line,t)=>{
    for(let i=1;i<line.length;i++)if(t<=line[i][0]){
        const [a,b]=line[i-1],[c,d]=line[i]
        return b+(d-b)*((t-a)/(c-a))
    }
    return line[line.length-1][1]
 }
 const group=(name)=>lines[name]||(['snow','rain','grasp','water','rank','taiji'].includes(name)?lines.fall:
    ['ward','bloom','scroll','razor','cyclone','moon','laser'].includes(name)?lines.veil:lines.slash)
 const minmax=t=>Math.max(0,Math.min(1,t)),smooth=x=>x*x*(3-2*x),cos=Math.cos,sin=Math.sin,pi=Math.PI
 const seed=i=>{const x=Math.sin(i*423.57+15.3)*1965.734;return x-Math.floor(x)}
 const ease=x=>1-(1-minmax(x))**3
 const bell=x=>x<=0||x>=1?0:Math.sin(pi*x)
 function leaf(g,x,y,dx,dy,r,color,alpha){
    if(alpha<.024||r<.06)return
    const s=r/Math.max(.001,Math.hypot(dx,dy)),nx=-dy*s,ny=dx*s
    g.globalAlpha=minmax(alpha);g.fillStyle=color;g.beginPath()
    g.moveTo(x,y);g.quadraticCurveTo(x+dx*.26+nx*1.84,y+dy*.26+ny*1.84,x+dx,y+dy)
    g.quadraticCurveTo(x+dx*.48-nx*1.61,y+dy*.48-ny*1.61,x,y)
    g.fill()
 }
 // The pen travels a quadratic path while both ends taper independently.
 // The belly carries the loaded ink. A few separated dry hairs trail behind.
 function stroke(g,points,t,w,ink,tail=.56,alpha=1,offset=0,drift=0){
    const a=minmax(t-tail),b=minmax(t)
    if(b-a<.002||alpha<.02)return
    const [x,y,mx,my,ex,ey]=points
    g.fillStyle=ink;g.globalAlpha=minmax(alpha);g.beginPath()
    for(let i=0;i<=44;i++){
        const u=1-Math.abs(i/22-1),z=a+(b-a)*u,s=1-z
        const dx=s*(mx-x)+z*(ex-mx),dy=s*(my-y)+z*(ey-my)
        const rough=.9+.13*sin(z*17+drift*5)+.08*sin(z*49+1.7)
        const pressure=w*rough*(.58+u*.86)*sin(pi*u)*(i<22?1:-.78)
        const q=(offset+pressure+drift*sin(z*pi*2))/Math.max(.01,Math.hypot(dx,dy))
        const px=s*s*x+2*s*z*mx+z*z*ex-dy*q,py=s*s*y+2*s*z*my+z*z*ey+dx*q
        if(i===0)g.moveTo(px,py);else g.lineTo(px,py)
    }
    g.closePath();g.fill()
 }
 function pen(g,p,t,w,C,a=1,tail=.59){
    if(t<0||t>1+tail+.14)return
    stroke(g,p,t,w,C[0],tail,a*.86)
    stroke(g,p,t+.015,w*.71,C[1],tail*.88,a,-w*.21,1.1)
    stroke(g,p,t+.022,w*.32,C[2],tail*.82,a,-w*.49,1.8)
    stroke(g,p,t-.012,w*.125,C[3],tail*.76,a,-w*.39,1.1)
    for(let i=0;i<4;i++){
        const side=i%2?1:-1
        stroke(g,p,t-.035*i,w*(.044+.022*i),C[i%3],tail*(.67+.09*i),a*.91,
            side*w*(1.15+i*.32),1.8+i*.67)
    }
 }
 function star(g,x,y,t,size,C,axis=0){
    if(t<0||t>=1)return
    const run=size*(.7+.68*ease(t*3))*(1-t),alpha=1-t*t
    for(let i=0;i<4;i++){
      const z=axis+pi*i*.5,r=run*(i%2?.57:1)
      const dx=r*cos(z),dy=r*sin(z)
      leaf(g,x-dx*.1,y-dy*.1,dx,dy,r*.174,C[2],alpha*.8)
      leaf(g,x-dx*.1,y-dy*.1,dx*.92,dy*.92,r*.074,'#fffdec',alpha)
    }
 }
 // Analytical ballistic paths keep a scrubbed pose identical to live playback.
 function spray(g,x,y,t,spread,gravity,C,n,axis=-pi/2,fan=pi*1.03,kind='chips'){
    if(t<0||t>1.14)return
    for(let i=0;i<n;i++){
       const a=seed(i+26),b=seed(i+7),d=seed(i+36)
       const s=(t-.104*d)/(.54+.45*a)
       if(s<=0||s>=1)continue
       const z=axis+(b-.5)*fan,r=spread*(.39+.77*d)
       const dx=cos(z)*r,dy=sin(z)*r
       const q=1-(1-s)*(1-s),fall=gravity*s*s,decay=1-s*s
       const w=(.85+3.6*a)*decay
       const px=x+dx*q,py=y+dy*q+fall
       const color=i%6===0?C[0]:i%5===0?C[3]:i%2?C[1]:C[2]
       const len=(.043+.105*b)*decay
       if(kind==='petals'){
           const theta=z+s*7.9+a*6
           leaf(g,px+sin(s*8)*11,py,18*cos(theta),13*sin(theta),w*1.4,color,decay)
       }else{
           leaf(g,px,py,dx*len*.89,(dy+2*gravity*s)*len,w,color,decay)
           if(i%4===0)leaf(g,px+2,py+3,dx*len*.36,dy*len*.36,w*.38,C[3],decay)
       }
    }
 }
 function orbit(g,x,y,rx,ry,start,length,w,color,a,tilt=0){
    if(a<.01)return
    g.globalAlpha=minmax(a);g.fillStyle=color;g.beginPath()
    for(let k=0;k<=64;k++){
        const u=1-Math.abs(k/32-1),angle=start+length*u
        const width=w*(k<32?1:-.74)*sin(u*pi)*(.35+u*1.16)
        const dx=(rx+width)*cos(angle),dy=(ry+width)*sin(angle)
        const px=x+dx*cos(tilt)-dy*sin(tilt),py=y+dy*cos(tilt)+dx*sin(tilt)
        if(k===0)g.moveTo(px,py);else g.lineTo(px,py)
    }
    g.closePath();g.fill()
 }
 function fly(name,t){
    const s=smooth(minmax((t-.06)/.8))
    switch(name){
      case 'moon': return [574-s*312,272-32*sin(s*pi)]
      case 'lance': return [345+ease(t*1.85)*138,270]
      case 'dash': return [345+ease(t*1.84)*129,285-41*bell(t)]
      case 'brush': return [348+ease(t*1.73)*95,316-92*ease(t*1.53)]
      case 'roar': return [303+s*180,259]
      case 'barrage': return [338+161*s,258]
      default:return [420,264]
    }
 }
 const bottom=new Set(['altar','snow','rain','storm','rank','water','taiji','grasp','cyclone','ward','bloom'])
 // Each cel has its own drawn silhouette. Use constant scale and registration;
 // only travelling attacks have a moving centre.
 function poses(g,sheet,grid,id,t,def){
    const [name,first,,maxW,maxH]=def,N=['thunder','fire'].includes(name)?16:8
    const celFrame=easing(group(id),t),i=Math.min(N-1,Math.floor(celFrame)),u=celFrame-i
    const [x,y]=fly(id,t),bounds=grid.bounds[first/8],s=Math.min(maxW/bounds[2],maxH/bounds[3])
    const Y=bottom.has(id)?461-bounds[3]*s*.5:y
    const px=x-(bounds[0]+bounds[2]*.5)*s,py=Y-(bounds[1]+bounds[3]*.5)*s
    const fade=smooth(minmax(t/.052))*smooth(minmax((1-t)/.129))
    const tween=i>=N-1?0:smooth(minmax((u-.47)/.53))
    const paint=(pose,opacity)=>{
       if(opacity<=0)return
       const [sx,sy,sw,sh,ox,oy]=grid.cells[pose]
       g.globalAlpha=minmax(opacity*fade)
       // The spear rush leaves the first painted page at its left edge.
       // Open those three trailing filaments at different bristle lengths.
       const torn=id==='lance' && pose>=3 && pose<=5
       if(torn){
           g.save();g.beginPath();g.moveTo(840,0);g.lineTo(840,528)
           for(let j=44;j>=0;j--)g.lineTo(px+7+seed(j+5)*47,12*j)
           g.closePath();g.clip()
       }
       g.drawImage(sheet,sx,sy,sw,sh,px+ox*s,py+oy*s,sw*s,sh*s)
       if(torn)g.restore()
    }
    paint(first+i,1-tween*tween)
    if(tween>0)paint(first+i+1,1-(1-tween)**2)
    return i
 }
 function wake(g,id,t,C){
    const a=bell(t)**.5
    if(a<=0)return
    switch(id){
      case 'altar':
        for(let j=0;j<48;j++){
           const s=(t-.053-seed(82+j)*.55)/(.21+seed(10+j)*.19)
           if(s<=0||s>=1)continue
           const wind=(seed(j*17)-.5)*360
           const y=428-(209+188*seed(17+j))*s
           const x=420+wind*(.4+s*.6)+19*sin(2*s*pi+4*j)
           leaf(g,x,y,wind*.049+7*cos(2*s*pi+4*j),-6-17*seed(j),1.2+2.5*seed(j+13),
             C[j%7===0?0:j%3===0?1:2],bell(s))
        }
        for(let i=0;i<3;i++){
           const z=(t-[.04,.238,.41][i])/.39,b=bell(z),dir=i===1?-1:1
           if(b>0)pen(g,[421,442,420-dir*(205+i*26),384-i*31,420+dir*(30+i*38),202-i*53],z*1.65,9+i*3,C,b)
        }
        break
      case 'storm':
        for(let i=0;i<3;i++){
           const n=i%2?1:-1
           stroke(g,[420+n*(334-i*20),158+i*23,420+n*123,85+i*14,420,149],t*3.32-i*.08,6-i,C[i],.65,a)
        }
        break
      case 'lance':case 'dash':case 'cut':case 'barrage':case 'laser':case 'fan':case 'roar':case 'arc':{
        const count=id==='laser'?9:id==='fan'||id==='arc'||id==='barrage'?0:5
        for(let i=0;i<count;i++){
           const offset=(i-(count-1)*.5)
           const dy=offset*(id==='fan'?55:id==='laser'?18:23),z=t*(id==='laser'?2.9:2.01)
           stroke(g,[104,264+dy*.28,339,264+dy*(id==='arc'?3:1.42),777,264+dy*(id==='fan'?1.6:.16)],
              z-i*.028,1.6+i*.28,C[(i%3)],.57,.75*a)
        }
        break
      }
      case 'moon':case 'sickle':{
        const [x,y]=fly(id,t),d=id==='moon'?1:-1
        for(let i=0;i<5;i++){
          const r=(i-2)*64,b=x+d*140
          stroke(g,[b+d*104,y+r*.84,b,y+r*.78,x-d*134,y+r*.42],t*2-.06*i,
             2+seed(i+14)*3,C[i%3],.62,.8*a)
        }
        break
      }
      case 'snow':case 'rain':case 'water':case 'rank':{
        let n=id==='snow'?10:id==='rain'?7:8
        for(let i=0;i<n;i++){
          const x=420+((i+.5)/n-.5)*(id==='rank'?255:392),s=seed(i+83)
          const up=id==='rank'
          const u=(t-.11-s*.21)/.32
          const from=up?450:80+s*66, end=up?24:451
          stroke(g,[x,from,x+(up?(s-.5)*35:0),249,x+(up?(s-.5)*80:0),end],u,1+2*s,C[i%3],.51,.85*a)
        }
        break
      }
      case 'taiji':case 'ward':case 'razor':case 'cyclone':case 'scroll':case 'rift':
        for(let i=0;i<3;i++){
            const k=id==='rift'?1-ease((t-.49)/.4):ease(t*2.65)
            const rx=(194+i*20)*k,ry=rx*(id==='taiji'?.32:id==='cyclone'?.24:.71)
            const y=id==='taiji'?376:id==='cyclone'?410-i*88:279
            orbit(g,420,y,rx,ry,(id==='rift'?-t:t)*7+i*2.11,2.08,3.4+i,C[i%2],a*.83,id==='taiji'?0:id==='cyclone'?-.15:-.22)
        }
        break
      default:break
    }
 }
 function finish(g,id,t,C,hit){
    const r=t-hit,b=bell(t),[x,y]=fly(id,t)
    switch(id){
      case 'altar':{
        for(let i=0;i<3;i++){
           const z=(t-[.17,.352,.555][i])/(.33+i*.059)
           if(z<0||z>=1)continue
           const leg=i===1?-1:1
           pen(g,[420-leg*112,418,434+leg*93,488,423+leg*(149+i*34),341-i*24],z*1.72,7+i*2,C,1-z*z)
           star(g,420,443,z*4,51+i*13,C,-.07)
           spray(g,420,435,z,250+i*31,42,C,21,-pi*.5+leg*.13,1.76)
        }
        break
      }
      case 'storm':{
        const u=r/.224
        // A tapered leader and its thinner, delayed branches run along an
        // uneven, descending curve. Only the outer tips fork, never the core.
        if(u>=0&&u<1){
          for(let j=0;j<4;j++){
            const side=j%2?1:-1, fork=j>=2
            const v=(u-(fork?.17:0))/(fork?.76:1)
            if(v<0||v>=1)continue
            const x0=420+side*(fork?81:9),y0=fork?354:249
            const len=fork?132:153
            const points=[[x0,y0]]
            for(let k=1;k<=12;k++){
              const f=k/12,z=seed(23*j+k)-.5
              const dx=len*f+(z*26+sin(f*pi*4+2*j+u*6)*7)*bell(f)
              const dy=(436-y0)*f-(fork?25:11)*sin(f*pi)+(seed(j+17*k)-.5)*12*bell(f)
              points.push([x0+side*dx,y0+dy])
            }
            g.save()
            g.lineCap='round';g.lineJoin='round'
            for(let m=0;m<3;m++){
              const width=[9.2,5.6,2.63][m]*(fork?.54:1)*(1-v*.43)
              g.globalAlpha=(1-v*v)*(m===0?.54:1)
              g.strokeStyle=[C[1],C[2],'#fffef1'][m]
              for(let k=0;k<12;k++){
                const [x,y]=points[k],[xx,yy]=points[k+1]
                const z=minmax(v*7*12-k)
                if(z<=0)break
                g.lineWidth=width*(1-k*.057)
                g.beginPath();g.moveTo(x,y)
                g.quadraticCurveTo(x+(xx-x)*z*.55,y+(yy-y)*z*.25,x+(xx-x)*z,y+(yy-y)*z)
                g.stroke()
              }
            }
            g.restore()
          }
        }
        star(g,420,438,r/.141,88,C,.06)
        spray(g,418,440,r/.53,234,133,C,36)
        break
      }
      case 'lance':
        pen(g,[104,282,380,260,739,262],t*2.19,6,C,b,.81)
        star(g,681,261,r/.17,101,C)
        spray(g,668,264,r/.53,157,59,C,24,0,3.83)
        break
      case 'dash':
        pen(g,[107,359,310,79,747,223],t*2.31,14,C,b,.63)
        pen(g,[710,210,559,447,225,383],(t-.36)*2.84,9,C,b,.51)
        star(g,678,200,r/.18,89,C,-.17)
        spray(g,642,217,r/.51,157,83,C,26,-.12,3.31)
        break
      case 'cut':
        pen(g,[68,263,338,260,789,261],t*2.61,4,C,b,.71)
        star(g,650,264,r/.21,128,C)
        spray(g,651,266,r/.56,192,39,C,21,pi,1.95)
        break
      case 'brush':
        pen(g,[157,401,248,222,698,131],t*2.09,18,C,b,.68)
        spray(g,547,206,r/.58,233,90,C,38,-.52,2.84)
        break
      case 'arc':case 'fan':case 'barrage':{
        const n=id==='arc'?3:id==='fan'?6:5
        for(let i=0;i<n;i++){
            const d=i-(n-1)*.5,z=(t-.12-i*.009)/(hit-.043)
            const ey=id==='arc'?262:id==='fan'?263+d*52:258+d*58
            const target=id==='arc'?631:id==='fan'?638-Math.abs(d)*6:666
            const p=[192,255+(id==='barrage'?d*40:0),377,257+d*(id==='arc'?155:42),target,ey]
            const q=z<1?ease(z*.94):1+(z-1)*1.6,a=bell(minmax((t-.025)/(hit+.352)))
            stroke(g,p,q,3.45,C[1],.33,a*.74)
            stroke(g,p,q+.02,1.45,C[3],.29,a*.97)
            const u=(r-i*.013)/.42
            if(id!=='arc'){
               star(g,target,ey,u*3.3,26,C,.09*d)
               spray(g,target,ey,u,93,28,C,9,0,2.35)
            }
        }
        if(id==='arc'){
          star(g,631,258,r/.176,71,C,-.22)
          spray(g,631,260,r/.381,144,47,C,28,pi,2*pi)
        }
        break
      }
      case 'roar':
        for(let i=0;i<5;i++){
          const u=(t-.12-i*.095)/.55
          if(u>0&&u<1)orbit(g,129+u*446,261,40+u*95,51+u*154,-1.22,2.46,11-i,C[i%3],bell(u))
        }
        spray(g,621,262,r/.51,180,37,C,26,0,3.42)
        break
      case 'moon':case 'sickle':{
        const m=id==='moon',dir=m?-1:1
        const cx=m?x+18:x-21
        orbit(g,cx,y,141,163,(m?pi:0)-1.26+(1-t)*.23,2.5,8,C[1],b,-.21)
        orbit(g,cx+dir*8,y,139,165,(m?pi:0)-1.25,2.48,2,C[3],b,-.21)
        spray(g,cx+dir*114,y,r/.44,210,36,C,26,dir===1?0:pi,4.7,'petals')
        break
      }
      case 'snow':case 'rain':case 'water':case 'rank':{
        const n={snow:10,rain:7,water:5,rank:5}[id]
        for(let i=0;i<n;i++){
           const k=(i%2===0?1:-1)*Math.ceil(i/2),px=420+k*(id==='water'?31:id==='rain'?47:37)
           const u=t-hit-(i-n*.3)*.023
           const speed=seed(i+31)
           if(id!=='rank'){
              const v=(u+.241)/.241
              if(v>=0&&v<=1){
                 const y0=127+v*v*310,dy=id==='water'?64:98
                 leaf(g,px,y0-dy,0,dy,6*speed+1,C[1],.87)
                 leaf(g,px+1,y0-dy*.82,0,dy*.91,3*speed+1,C[3],.95)
              }
           }
           star(g,px,442,u/.114,28+32*speed,C,-.15)
           spray(g,px,444,u/.35,90+78*speed,id==='rank'?-61:118,C,7)
        }
        if(id==='rank'){
           pen(g,[420,448,415,188,419,22],(t-.15)*2.81,7,C,b)
           for(let i=0;i<11;i++)
              star(g,214+seed(i+29)*413,63+seed(i+12)*281,(r-.28*seed(i))/.27,18+21*seed(i+82),C,.19)
        }else if(id==='water'){
           for(let j of [-1,1])
             pen(g,[420,435,420+j*162,475,420+j*230,288],(r+.056)*3.6,8,C,b)
        }
        break
      }
      case 'grasp':
        for(let j=-2;j<3;j++){
           const v=(t-.18-Math.abs(j)*.034)*3.09
           pen(g,[420+j*32,160,420+j*95,250,420+j*44,421],v,7.4,C,b,.49)
        }
        star(g,420,411,r/.147,101,C,.05)
        spray(g,420,419,r/.45,244,168,C,35)
        break
      case 'voidCut':case 'delayCut':case 'cross':{
        const single=id==='voidCut',rose=id==='cross'
        const main=rose?[199,381,392,207,638,129]:[192,437,422,257,647,92]
        const off=rose?[240,109,441,304,617,389]:[244,114,432,251,608,383]
        pen(g,main,(t-.05)*3.1,10,C,b,.77)
        if(!single)pen(g,off,(t-.206)*3.3,8,C,b,.73)
        if(r>=0){
           star(g,420,260,r/.186,single?105:136,C,-.68)
           spray(g,420,260,r/.445,240,54,C,rose?36:23,0,2*pi,rose?'petals':'chips')
           for(let side of [-1,1]){
             pen(g,[420,260,420+134*side,260-87*side,420+291*side,260-208*side],r*4.3,5.4,C,b,.61)
             if(!single)pen(g,[420,260,420+135*side,260+75*side,420+259*side,260+154*side],r*4.3-.105,4.65,C,b,.53)
           }
        }
        break
      }
      case 'laser':
        for(let i=-2;i<=2;i++){
          const y=271+i*24
          pen(g,[355,258,497,270+i*17,774,y],(t-.233)*4.28-.021*i,i===0?6:2.6,C,b,1.24)
          star(g,752,y,(r-.038*i)/.18,40,C)
        }
        spray(g,739,268,r/.47,119,69,C,25,pi,2.14)
        break
      case 'rift':
        for(let i=0;i<28;i++){
           const s=(t-.115*seed(i))/.638
           if(s<0||s>=1)continue
           const d=220*(1-s*s),z=i*.72+3.14*s
           leaf(g,420+cos(z)*d,261+sin(z)*d,-sin(z)*22,cos(z)*22,2+seed(i+10)*6,C[i%3],bell(s))
        }
        star(g,420,257,r/.193,123,C,.11)
        if(r>=0)pen(g,[415,423,434,274,421,57],r*5,4.5,C,b,.46)
        break
      case 'cyclone':
        for(let j=0;j<3;j++){
           const v=(t-.15*j)/.65
           if(v<0||v>1)continue
           orbit(g,423,433-313*v,79+124*v,27+17*v,-.72+v*9,3.8,8,C[j],bell(v),-.15)
        }
        spray(g,420,427,r/.5,286,31,C,31,-pi*.5,1.25)
        break
      case 'taiji':case 'ward':case 'razor':case 'scroll':case 'bloom':{
        const n=id==='taiji'?8:id==='razor'||id==='ward'?3:id==='bloom'?7:2
        const cy=id==='taiji'?376:id==='ward'?302:id==='bloom'?332:261
        for(let j=0;j<n;j++){
           const a=j*2*pi/n+(.2+t*(id==='taiji'?1.92:id==='bloom'?1:5.4))
           const rx=158+(id==='bloom'?16:32)*b,ry=id==='taiji'?52:id==='bloom'?65:121
           if(id==='razor'||id==='ward'||id==='scroll'){
              orbit(g,420,cy,rx,ry,a,1.34,5.1,C[j%3],b*.95,-.28)
              orbit(g,420,cy,rx+4,ry+3,a+.17,1.07,1.55,C[3],b,-.28)
           }
           if(id==='taiji'||id==='bloom'||id==='razor')star(g,420+cos(a)*rx,cy+sin(a)*ry,(r+.053-j*.018)/.25,36,C,a)
        }
        spray(g,420,cy+37,r/.475,201,41,C,26,-pi/2,2.75,id==='bloom'?'petals':'chips')
        if(id==='scroll')pen(g,[303,389,519,312,420,51],(t-.13)*2.18,4.1,C,b)
        if(id==='taiji')star(g,420,cy,r/.255,103,C,-.07)
        break
      }
    }
 }
 window.Freehand={
   book,
   render(g,id,sheet,grid,t,mask){
     g.save();g.clearRect(0,0,g.canvas.width,g.canvas.height)
     g.scale(g.canvas.width/840,g.canvas.height/528)
     const def=book[id],C=palettes[def[2]]
     t=minmax(t)
     wake(g,id,t,C)
     const pose=poses(g,sheet,grid,id,t,def)
     finish(g,id,t,C,def[5])
     if(mask){
        g.globalAlpha=1;g.globalCompositeOperation='source-in';g.fillStyle='#182526';g.fillRect(0,0,840,528)
     }
     g.restore()
     return pose
   }
 }
})()
