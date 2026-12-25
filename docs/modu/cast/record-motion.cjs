// Offline render of the client DragonBones data, heroes, close-ups or enemies.
const {chromium}=require('playwright-core')
const path=require('path'),{spawn}=require('child_process'),{once}=require('events')
;(async()=>{
 const spirits=process.argv.includes('--spirits')
 const night=spirits||process.argv.includes('--night'),monster=night||process.argv.includes('--monsters'),hands=process.argv.includes('--hands')
 const chapters=spirits?1:night?7:hands?8:monster?6:4,seconds=spirits?8:night?5:hands?5:monster?6:10
 const browser=await chromium.launch({args:['--enable-unsafe-swiftshader'],executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'})
 try {
  const page=await browser.newPage()
  page.on('pageerror',e=>console.error(e.message))
  await page.goto('file://'+path.join(__dirname,'motion.html'))
  await page.evaluate(async({hands,monster,night,spirits,chapters,seconds})=>{
   await ready
   paused=true
   const order=night?enemies.filter(x=>x.cels):monster?[...groups[1],...groups[2]]:roster
   const chaptersOfActors=Array.from({length:chapters},(_,i)=>{
    if(spirits)return [50031,50022].map(id=>order.find(x=>x.id===id))
    if(hands||night)return order.slice(i*4,i*4+4)
    if(!monster)return order.slice(i*8,i*8+8)
    const shelf=i<2?groups[1]:groups[2]
    return shelf.slice((i<2?i:i-2)*7,(i<2?i+1:i-1)*7)
   })
   const film=document.createElement('canvas');film.width=1600;film.height=1000
   const ctx=film.getContext('2d')
   const paper=ctx.createRadialGradient(800,450,30,800,430,965)
   paper.addColorStop(0,'#ffefc0');paper.addColorStop(.7,'#efd5a1');paper.addColorStop(1,'#d7a163')
   const figure=document.createElement('canvas');figure.width=figure.height=hands?355:390
   function title(t,x,y,size,color,align='center'){
    ctx.fillStyle=color;ctx.textAlign=align;ctx.font='bold '+size+'px "Songti SC",serif';ctx.fillText(t,x,y)
   }
   window.frame=(chapter,t)=>{
    ctx.fillStyle='#21191a';ctx.fillRect(0,0,1600,1000)
    ctx.fillStyle=paper;ctx.fillRect(25,94,1550,878)
    ctx.lineWidth=2;ctx.strokeStyle='#956438';ctx.strokeRect(33,102,1534,862)
    title(night?'墨 渡   /   夜 渡 小 祟':hands?'墨 渡   /   指 掌 与 兵 器':monster?'墨 渡   /   墨 祟 行 卷':'墨 渡   /   三 十 二 身 段',37,60,32,'#f7deb0','left')
    const label=night?(t<.6?'正面':t<1.2?'侧面':t<1.8?'回身':t<3.8?'行进':t<4.24?'受击':'回势'):hands?(t<2.5?'绝招 · 手部特写':'绝招 · 肩肘腕指'):monster?(t<.32?'登场':t<1.6?'候势':t<4.4?'行进':t<4.8?'受击':'行进'):t<.7?'登场':t<2?'候势':t<4.1?'普攻与蓄势':t<6.6?'绝招与回势':t<8.6?'定势':'行走'
    title(spirits?(t<.7?'正面':t<1.8?'侧面':t<2.5?'回身':t<5.5?'行进':t<6?'受击':t<6.6?'回势':'行进'):label,800,58,28,'#f8eac7')
    title(spirits?'九尾踏云    ·    恶灵探爪':'卷'+['一','二','三','四','五','六','七','八'][chapter]+'     '+String(chapter+1).padStart(2,'0')+' / 0'+chapters,1563,59,26,'#eac48e','right')
    const march=!monster&&t>=8.6
    const pose=monster?(t<1.6?t:t<4.4?2.6+t-1.6:7.65+(t-4.4)*.62):t<2?t:t<4.1?3.7+(t-2)*.76:t<6.6?6.14+(t-4.1)*.54:t<8.6?8.52+(t-6.6)*1.68:t-7.8
    const people=chaptersOfActors[chapter]
    for(let k=0;k<people.length;k++){
     const person=people[k],i=actors.indexOf(person)
     if(night){
      const {r}=parts[i][0]
      const x=spirits?275+k*726:62+k*385+(4-people.length)*192.5
      const tick=spirits?(t<.7?.01+t*.10:t<1.8?.2+t-.7:t<2.5?10.4+(t-1.8)*.202:t<5.5?t:t<6?7.652+(t-5.5)*.29:t<6.6?.2+t-6:2.5+(t-6.6)*.65):t<.6?.03:t<1.2?.7:t<1.8?10.47:t<3.8?2.5+(t-1.8)*.76:t<4.24?7.655+(t-3.8)*.31:1.25+t-4.24
      draw(figure,parts[i][0],tick,1,person)
      ctx.drawImage(figure,x-32,137)
      title(person.form||person.name,x+162,561,36,'#321c16')
      title(person.pose+'    '+person.id,x+162,605,23,'#8e311e')
      const steps=celTimes(r)
      let time=0
      for(const [n,f] of steps.entries()){
       const sx=x-5+n%4*87,sy=669+Math.floor(n/4)*110
       draw(figure,parts[i][0],2.5+(time+.5*f.duration)/30,1,person)
       ctx.drawImage(figure,sx,sy,87,87)
       if(tick>=2.5&&tick<7.65&&viewAt(r.tracks.walk,(tick-2.5)*30%r.tracks.walk.duration)===f.value){
        ctx.fillStyle='#b23623';ctx.fillRect(sx+17,sy+90,55,4)
       }
       time+=f.duration
      }
      continue
     }
     if(hands){
      const x=45+766*(k%2),y=110+426*Math.floor(k/2)
      const r=parts[i][0],tick=6.2+Math.min(1,(t%2.5)/2.34)*r.r.tracks.cast.duration/30
      draw(figure,r,tick,1,person)
      ctx.drawImage(figure,x+12,y-4)
      ctx.save()
      ctx.beginPath()
      ctx.arc(x+545,y+171,158,0,Math.PI*2)
      ctx.fillStyle='#ffedc3';ctx.fill();ctx.clip()
      draw(figure,r,tick,1,person,true,t>=2.5)
      ctx.drawImage(figure,x+367,y-6)
      ctx.restore()
      ctx.lineWidth=2;ctx.strokeStyle='#916134';ctx.stroke()
      title(person.name+'   ·   '+person.skill,x+379,y+359,30,'#321c16')
      title(person.handwork,x+379,y+399,24,'#812e1c')
      continue
     }
     const row=Math.floor(k/4),x=226+(k%4)*382+(row?(8-people.length)*191:0),y=104+row*426
     const tick=pose-(k%4)*.026
     draw(figure,parts[i][+march],Math.max(0,tick),1,person)
     ctx.drawImage(figure,x-195,y-22)
     title(person.form||person.name,x,y+367,32,'#321c16')
     title(person.pose+'   ·   '+person.skill,x,y+402,21,'#8e311e')
    }
    ctx.fillStyle='#ce4827';ctx.fillRect(25,90,1550*t/seconds,4)
    return film.toDataURL('image/jpeg',.93).split(',')[1]
   }
  },{hands,monster,night,spirits,chapters,seconds})
  const ff=spawn(process.env.FFMPEG||'ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate','24','-i','-','-pix_fmt','yuv420p','-c:v','libx264','-crf','18','-preset','fast','-movflags','+faststart',path.join(__dirname,spirits?'night/spirits.mp4':night?'night/sequence.mp4':hands?'hands.mp4':monster?'monsters.mp4':'motion.mp4')],{stdio:['pipe','ignore','inherit']})
  const done=once(ff,'exit')
  for(let c=0;c<chapters;c++){
   for(let n=0;n<seconds*24;n++){
    const b=Buffer.from(await page.evaluate(([c,t])=>frame(c,t),[c,n/24]),'base64')
    if(!ff.stdin.write(b))await once(ff.stdin,'drain')
   }
   console.log('finished chapter',c+1)
  }
  ff.stdin.end()
  if((await done)[0]!==0)throw Error('ffmpeg encoding failed')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
