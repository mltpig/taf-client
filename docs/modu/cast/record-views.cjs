// Render the application's actual meshes at the centre of each view interval.
const {chromium}=require('playwright-core')
const path=require('node:path'),fs=require('node:fs')
;(async()=>{
 const browser=await chromium.launch({args:['--enable-unsafe-swiftshader'],
     executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'})
 try{
  const page=await browser.newPage()
  await page.goto('file://'+path.join(__dirname,'motion.html'))
  await page.evaluate(async()=>{
   await ready
   paused=true
   const canvas=document.createElement('canvas'),fig=document.createElement('canvas')
   canvas.width=1350;canvas.height=1464
   fig.width=fig.height=328
   const ctx=canvas.getContext('2d')
   function title(label,x,y,size,color,align='center'){
    ctx.fillStyle=color;ctx.font='bold '+size+'px "Songti SC",serif';ctx.textAlign=align
    ctx.fillText(label,x,y)
   }
   const paper=ctx.createRadialGradient(690,710,40,670,710,990)
   paper.addColorStop(0,'#fff3cd');paper.addColorStop(1,'#ddb179')
   window.proof=chapter=>{
    ctx.fillStyle='#21191a';ctx.fillRect(0,0,1350,1464)
    ctx.fillStyle=paper;ctx.fillRect(17,87,1316,1360)
    title('墨 渡   /   三 面 纸 影',45,55,32,'#f8dcac','left')
    ;['正面','侧身','回身'].forEach((s,i)=>title(s,425+348*i,55,26,'#f4dcb3'))
    ctx.lineWidth=2;ctx.strokeStyle='#916134'
    const rows=chapter<0?[0,1,9,15]:Array.from({length:4},(_,i)=>chapter*4+i)
    rows.forEach((i,k)=>{
     const y=93+k*336,p=parts[i][0],hero=roster[i],move=p.r.tracks.cast
     title(hero.name,142,y+151,34,'#432012')
     title(hero.skill,142,y+195,23,'#8f321e')
     if(k)ctx.strokeRect(44,y-2,1262,.5)
     for(let v=0;v<3;v++){
      let f=0
      for(const key of move.slot.find(t=>t.name==='turnHand').displayFrame){
       if(key.value===v){f+=key.duration*.5;break}
       f+=key.duration
      }
      draw(fig,p,6.2+f/30,1,hero)
      ctx.drawImage(fig,261+348*v,y)
     }
    })
    return canvas.toDataURL().split(',')[1]
   }
  })
  const dir=path.join(__dirname,'verification/facets')
  fs.mkdirSync(dir,{recursive:true})
  for(let i=-1;i<8;i++){
   const src=await page.evaluate(i=>proof(i),i)
   fs.writeFileSync(path.join(dir,i<0?'leads.png':'turns'+(i+1)+'.png'),Buffer.from(src,'base64'))
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
