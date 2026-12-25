// Offline only. The hero's handwork in cast/motion.json determines the silhouette.
// One shot uses one sprite: fine streaks, flying ink and sparks share its frame.
const names={
 100011:'朱穗剑气',100021:'横舟刀芒',100031:'听雨飞针',100041:'星盘月刃',100061:'掌心焰',
 100071:'雁翎枪',100091:'鎏金符',100101:'霜梅',100111:'朱笔',100171:'雁羽箭',
 100181:'流缨枪',100191:'金甲护印',100231:'御剑',100241:'香炉青烟',
 100271:'牵丝梭',100291:'惊雷拳',100301:'琵琶弦音'
}
function draw(id,p,k,w,h){
 const {createCanvas,Path2D}=require('@napi-rs/canvas')
 const canvas=createCanvas(w,h),c=canvas.getContext('2d'),a=k*Math.PI/6
 const [ink,shade,body]=p,light=p.at(-2),paper=p.at(-1)
 const sw=Math.sin(a),co=Math.cos(a)
 const css=v=>'#'+v.toString(16).padStart(6,'0')
 function fill(d,tone=body,rim=0,alpha=1){
   const s=new Path2D(d)
   c.globalAlpha=alpha
   if(rim){c.strokeStyle=css(ink);c.lineWidth=rim;c.lineJoin='round';c.stroke(s)}
   c.fillStyle=css(tone);c.fill(s)
 }
 function dot(x,y,r,tone,alpha=1){
   c.globalAlpha=alpha;c.fillStyle=css(tone)
   c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill()
 }
 function star(x,y,r,col){
   c.save();c.translate(x,y);c.scale(r/8,r/8)
   fill('M-8 0L-2 -2 0 -8 2 -2 8 0 2 2 0 8 -2 2Z',col,2)
   c.restore()
 }
 c.translate(0,h/2)
 // Splitting filaments stretch away from the tip and disappear toward the tail.
 for(let i=0;i<7;i++){
   const s=i%2?-1:1,phase=a+i*5+id
   const len=6+i*6+5*Math.sin(phase),y=s*(2+i*1.8+Math.sin(phase)*3)
   const wide=i===0?5:i===1?3:1.8
   if(id===100191||id===100301)continue
   fill('M78 0Q40 '+(y+6*co)+' '+len+' '+y+' Q40 '+(y+6*co+wide)+' 78 1Z',i===0?shade:i%3===0?ink:body,0,.78)
   dot(len-2,y+2,s===1?1.55:.92,ink,.84)
 }
 // The leading point is on y=0, facing +X. Units are atlas texels.
 switch(id){
 case 100021:
   fill('M4 20Q61 3 84 -23L72 -7 92 -4 79 5Q44 16 4 20Z',body,4)
   fill('M18 17Q62 7 82 -4L92 -4Q66 12 18 17',paper)
   fill('M42 10L61 1 71 0 53 9Z',shade)
   break
 case 100031:
   fill('M14 -1L40 -4 93 0 40 4 14 1Z',light,4)
   fill('M34 0L90 0 36 2Z',paper)
   fill('M42 -2Q15 -22 5 -10Q23 -11 41 3',body,2)
   star(69,0,5+sw, paper)
   break
 case 100041:
   c.save();c.translate(70,0);c.rotate(a/3)
   for(let i=0;i<3;i++){c.rotate(2*Math.PI/3);fill('M-5 -7Q17 -27 17 -3Q14 -11 -2 6Z',body,3)}
   c.restore()
   star(70,0,10,light);star(88,0,5,paper)
   break
 case 100061:
   fill('M10 -15Q32 -6 41 -12L35 -18Q68 -17 73 -10Q102 -4 84 11Q68 21 45 11L54 17Q39 15 26 5Q53 7 53 2Q24 0 10 -15',body,3)
   fill('M30 -10Q64 0 53 -10Q84 -12 88 0Q76 18 59 5L77 1Q44 3 30 -10',light)
   fill('M61 0Q78 -7 88 0Q74 10 61 0',paper)
   break
 case 100071:case 100181:{
   const feather=id===100071
   fill('M13 -2H63V2H13Z',light,2)
   for(const s of [-1,1]){
    c.save();c.scale(1,s)
    fill(feather?'M60 1Q39 -20 23 -18L30 -12 20 -13Q34 -2 60 1':'M59 0 Q47 -18 37 -10 T7 -15 Q24 1 38 -6 T59 0',body,2)
    c.restore()
   }
   fill(feather?'M48 0L61 -9 93 0 61 9Z':'M43 0L66 -6 93 0 66 6Z',body,4)
   fill('M56 0L64 -5 91 0Z',paper)
   break
 }
 case 100091:
   fill('M20 -10L39 -6 49 -11 90 -10 90 10 52 9 40 15 20 10 30 0Z',light,4)
   fill('M84 -5H79V5H84V-5 M73 -8V-3H67V-8H63V-3H57V-6H54V7H57V2H63V7H67V2H73V7H76V-8Z',0xb92820)
   fill('M30 6L49 -7 39 8 54 0',shade)
   break
 case 100101:
   c.save();c.translate(73,0);c.rotate(a/5)
   for(let j=0;j<5;j++){
    c.rotate(Math.PI*.4)
    fill('M0 2Q-11 -15 -2 -19L0 -17 2 -19Q12 -16 0 2',light,3)
    fill('M0 1L-4 -13 1 -8 4 -14Z',paper)
   }
   c.restore();dot(73,0,5.4,shade);dot(73,0,3.1,paper)
   for(let i=0;i<3;i++)star(23+i*13,Math.sin(a+i*2)*12,4,light)
   break
 case 100111:
   fill('M6 -9L46 -5 57 -10 52 -17Q77 -9 92 0Q75 -3 61 11L47 9 31 13 47 4 14 3Z',ink,1)
   fill('M17 -4L63 -6 52 -11Q80 -6 91 0L61 6 66 2 29 2Z',body)
   fill('M45 0L69 -4 83 0Z',paper)
   break
 case 100171:
   fill('M5 -9L24 -8 38 -2 70 -2 64 -9 93 0 64 9 70 2 38 2 24 8 5 9 13 0Z',body,3.5)
   fill('M9 0H76L71 -5 91 0 71 5 76 2H15Z',paper)
   break
 case 100191:
   fill('M47 -15L65 -10 78 -15 91 0 78 15 65 10 47 15Q59 0 47 -15Z',body,4)
   fill('M56 -10L69 -6 76 -10 85 0 76 10 69 6 56 10 62 0Z',shade)
   fill('M42 -2H73L69 -7 81 0 69 7 73 2H42Z',paper)
   star(37,0,7+1.5*co,light)
   for(let j=0;j<5;j++)dot(31-4*j,Math.sin(a+j*1.8)*8,2-j*.22,shade,.85)
   break
 case 100231:
   fill('M13 -3H35L30 -11 39 -9 44 -4 79 -5 93 0 79 5 44 4 39 9 30 11 35 3H13Z',light,4)
   fill('M36 -8L43 -4 43 5 36 8Z',body)
   fill('M46 0L77 -4 92 0Z',paper);fill('M46 0H86L78 3 46 2Z',shade)
   break
 case 100241:
   fill('M8 12Q30 -25 52 -10Q66 -24 83 -11Q103 3 80 11Q57 3 68 -7Q45 12 36 -1Q29 -5 8 12',body,3)
   fill('M17 -8Q37 13 57 -1T89 0Q82 -7 60 7T17 -8',light)
   dot(79,1,5,paper)
   break
 case 100271:
   for(let j=-1;j<=1;j++)fill('M5 '+(j*9)+'Q36 '+(j*15+5*sw)+' 70 0Q36 '+(j*15+5*sw+4)+' 5 '+(j*9),light,1.7)
   fill('M40 0L69 -12 92 0 69 12Z',body,3)
   fill('M51 0L69 -5 85 0 69 5Z',paper)
   dot(69,0,3.5,ink)
   break
 case 100291:
   fill('M10 -13L56 -9 47 -17 83 -8 93 0 72 3 79 13 27 5 39 2Z',body,4)
   fill('M29 -5L57 -4 51 -10 91 0 64 -2 73 6Z',paper)
   star(76,0,9+sw*2,light)
   break
 case 100301:
   for(let j=0;j<3;j++){
     c.save();c.translate(90-j*19,0);c.scale(.8+.15*Math.sin(j*2+a),1-j*.19)
     fill('M-19 -27Q15 0 -19 27Q2 0 -19 -27',j?body:light,2.8);c.restore()
   }
   star(34,0,6,light)
   break
 }
 // Tapered dry-brush skips and a moving glint, clipped to the silhouette.
 c.globalCompositeOperation='source-atop'
 for(let j=0;j<32;j++){
   const x=(j*29+id)%80, y=(j*11+id)%27-13
   fill('M'+x+' '+y+'l'+(7+j%12)+' -1 -7 1.5Z',j%3?ink:paper,0,.36)
 }
 c.globalAlpha=.3;c.fillStyle=css(paper)
 c.transform(1,0,-.55,1,0,0)
 c.fillRect(80-k*6,-25,4,50)
 return {w,h,buf:Buffer.from(c.getImageData(0,0,w,h).data)}
}
// Flecks belong to the same recipient-bound flash as the original contact.
function splatter(buf,w,h,frame,tint){
 const t=frame/9
 for(let i=0;i<14;i++){
  const a=i*2.399,r=(i%5+5)*(1+2.1*Math.sqrt(t)),cx=w/2+r*Math.cos(a),cy=h/2+r*Math.sin(a)
  const size=(i%4+1)*.64*(1-t*.74)
  for(let y=Math.floor(cy-size);y<=cy+size;y++)for(let x=Math.floor(cx-size);x<=cx+size;x++){
   const j=(w*y+x)*4
   if((x-cx)**2+(y-cy)**2>size*size||buf[j+3]>60)continue
   const rgb=i%2?tint:0x211719
   buf[j]=rgb>>16;buf[j+1]=rgb>>8;buf[j+2]=rgb;buf[j+3]=200*(1-t)
  }
 }
}
module.exports={names,draw,splatter}
