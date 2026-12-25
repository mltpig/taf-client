// Render the same draw lists used in the offline player, with transparent
// margins and fixed anchors. Store the 8 movement cels in playback order.
const { chromium }=require('playwright-core')
const path=require('node:path'),fs=require('node:fs')
;(async()=>{
 const out=path.join(__dirname,'night')
 fs.mkdirSync(path.join(out,'frames'),{recursive:true})
 const browser=await chromium.launch({args:['--enable-unsafe-swiftshader'],executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'})
 try{
  const page=await browser.newPage()
  page.on('pageerror',e=>console.error(e.message))
  await page.goto('file://'+path.join(__dirname,'motion.html'))
  const roster=await page.evaluate(async()=>{
   await ready
   paused=true
   const puppets=enemies.filter(e=>e.cels)
   const canvas=document.createElement('canvas'),fig=document.createElement('canvas')
   fig.width=fig.height=256
   function cel(hero,k){
    const r=parts[actors.indexOf(hero)][0],seq=celTimes(r.r)
    const t=k<4?[.036,1,10.46,7.71][k]:2.5+(seq.slice(0,k-4).reduce((n,f)=>n+f.duration,0)+seq[k-4].duration/2)/30
    draw(fig,r,t,1,hero)
    return fig
   }
   function sheet(hero){
    const seq=celTimes(parts[actors.indexOf(hero)][0].r)
    return {id:hero.id,name:hero.name,form:hero.form,rate:30,frames:Array.from({length:12},(_,k)=>({
     name:['front','side','back','recoil'][k]||'walk'+(k-3),
     x:k%4*256,y:Math.floor(k/4)*256,w:256,h:256,origin:[128,128],
     source:(k<4?k:seq[k-4].value)+1,duration:k<4?null:seq[k-4].duration
    }))}
   }
   window.plate=id=>{
    const hero=puppets.find(h=>+h.id===id)
    canvas.width=1024;canvas.height=768
    const ctx=canvas.getContext('2d')
    for(let k=0;k<12;k++)ctx.drawImage(cel(hero,k),256*(k%4),256*Math.floor(k/4))
    return canvas.toDataURL().split(',')[1]
   }
   window.poster=chapter=>{
    const selected=chapter===-2?[50031,50022].map(id=>puppets.find(h=>h.id===id)):chapter<0?puppets.slice(0,2):puppets.slice(chapter*7,chapter*7+7)
    const hero=chapter<0
    const pitch=hero?138:116
    const wide=hero?1600:1490
    const line=hero?450:169
    canvas.width=wide;canvas.height=115+line*selected.length
    const ctx=canvas.getContext('2d')
    const field=ctx.createLinearGradient(0,0,wide,canvas.height)
    field.addColorStop(0,'#ebca93');field.addColorStop(.52,'#ffedc1');field.addColorStop(1,'#e5bc82')
    ctx.fillStyle='#1a1614';ctx.fillRect(0,0,wide,canvas.height)
    ctx.fillStyle=field;ctx.fillRect(15,82,wide-30,canvas.height-97)
    function title(t,x,y,size,color='#382218',align='center'){
     ctx.fillStyle=color;ctx.textAlign=align;ctx.font='bold '+size+'px "Songti SC",serif';ctx.fillText(t,x,y)
    }
    title('墨 渡    /    夜 渡 小 祟',35,55,32,'#f0d09c','left')
    title(chapter===-2?'九尾踏云     ·     恶灵探爪':hero?'芦灯渡     ·     多面与行进':'正面     侧面     回身     受击         /         行进八帧     ·     卷'+['一','二','三','四'][chapter],wide-40,53,25,'#fce3b2','right')
    for(const [n,h] of selected.entries()){
     const y=95+n*line
     if(n){ctx.fillStyle='#a57045';ctx.fillRect(45,y-2,wide-90,1)}
     if(hero){
      title(h.form||h.name,159,y+87,36)
      title('墨祟   '+h.id,157,y+129,22,'#8d3525')
      for(let i=0;i<4;i++){
       const x=330+316*i
       ctx.drawImage(cel(h,i),x,y-4,234,234)
       title(['正面','侧面','回身','受击'][i],x+117,y+247,21)
      }
      title('行进八帧',160,y+342,25)
      for(let i=0;i<8;i++)ctx.drawImage(cel(h,i+4),309+i*156,y+264,148,148)
     }else{
      title(h.form||h.name,98,y+79,25)
      title(h.id,98,y+108,18,'#903e2a')
      for(let i=0;i<12;i++){
       ctx.drawImage(cel(h,i),165+i*107+(i>3?16:0),y+20,110,110)
      }
      ctx.fillStyle='#ad8050';ctx.fillRect(601,y+26,1,106)
     }
    }
    return canvas.toDataURL().split(',')[1]
   }
   return puppets.map(sheet)
  })
  if(roster.length!==26)throw Error('Missing enemies')
  for(const h of roster){
   const src=await page.evaluate(id=>plate(id),+h.id)
   fs.writeFileSync(path.join(out,'frames',h.id+'.png'),Buffer.from(src,'base64'))
  }
  fs.writeFileSync(path.join(out,'frames','index.json'),JSON.stringify(roster,null,2))
  for(let i=-2;i<4;i++){
   const src=await page.evaluate(i=>poster(i),i)
   fs.writeFileSync(path.join(out,i===-2?'spirits.png':i<0?'leads.png':'roll'+(i+1)+'.png'),Buffer.from(src,'base64'))
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
