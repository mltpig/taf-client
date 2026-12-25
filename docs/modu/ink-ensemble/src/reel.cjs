// Render the same three HTML canvases to a portable muted H.264 review.
// A short move is held to at least two seconds for legibility in this film.
// The browser inspector itself uses the original export duration.
const {chromium}=require('playwright-core')
const {spawn}=require('child_process'),path=require('path'),fs=require('fs'),{once}=require('events')
const home=path.resolve(__dirname,'..')
async function render(){
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 const ff=spawn(process.env.FFMPEG||'ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','-','-an','-c:v','libx264','-preset','fast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',home+'/three-styles.mp4'],{stdio:['pipe','inherit','inherit']})
 const done=once(ff,'exit')
 try{
    const p=await browser.newPage({viewport:{width:1520,height:850}})
    await p.goto('http://127.0.0.1:19928/plates.html#altar')
    await p.waitForFunction("window.Freehand && document.querySelector('#title').innerText.includes('三轮流火')")
    const order=await p.evaluate(()=>{
        const lead=['altar','storm','voidCut','fan']
        const keys=lead.concat(entries.map(r=>r[0]).filter(k=>!lead.includes(k)))
        const film=document.createElement('canvas')
        film.width=1536;film.height=506
        const g=film.getContext('2d',{alpha:false})
        window.shot=(n,idx,length)=>{
            const v=(n+.5)/length
            elapsed=total*v;frame=locate(elapsed);draw();third()
            g.fillStyle='#0d1b1c';g.fillRect(0,0,1536,506)
            g.font='600 29px "Songti SC"';g.fillStyle='#ffe9c8'
            g.fillText(q('#title').innerText,24,47)
            g.fillStyle='#aec1ba';g.font='18px "PingFang SC"'
            g.fillText('墨 渡     /     招 式 试 映       '+String(idx+1).padStart(2,'0')+'   /   28',1201,44)
            for(let i=0;i<3;i++){
                const x=24+i*500
                g.fillStyle=i===2?'#f3c18b':'#cfdfd3';g.font='21px "PingFang SC"'
                g.fillText(['01   原包','02   彩墨','03   写意手绘'][i],x,94)
                g.fillStyle='#ede6d1';g.fillRect(x,110,488,308)
                g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high'
                g.drawImage(screens[i].canvas,x,110,488,308)
            }
            g.fillStyle='#354748';g.fillRect(24,432,1488,3)
            g.fillStyle='#f1a369';g.fillRect(24,432,1488*v,3)
            g.fillStyle='#ebeddb';g.font='22px "Songti SC"';g.fillText(card[6],24,476)
            g.fillStyle='#a8bdb5';g.font='18px "PingFang SC"';g.textAlign='right'
            g.fillText('同进度对照     ·     '+(total*30/length/1000).toFixed(2)+' ×',1512,476);g.textAlign='left'
            return film.toDataURL('image/jpeg',.964).split(',')[1]
        }
        return keys
    })
    let start=0
    const cuts=[]
    for(let [i,key] of order.entries()){
        const c=await p.evaluate(async key=>{
            await choose(entries.findIndex(row=>row[0]===key));play(false)
            if(name!==key)throw Error(key)
            return {name,title:q('#title').textContent,duration:total,samples:Math.max(60,clip.ms.length,Math.ceil(total*.03))}
        },key)
        cuts.push({...c,start})
        for(let k=0;k<c.samples;k+=5){
            const batch=await p.evaluate(([i,k,n])=>Array.from({length:Math.min(5,n-k)},(_,j)=>shot(k+j,i,n)),[i,k,c.samples])
            for(const jpg of batch)if(!ff.stdin.write(Buffer.from(jpg,'base64')))await once(ff.stdin,'drain')
        }
        start+=c.samples
        console.log(i+1,key,start)
    }
    ff.stdin.end()
    const [status]=await done
    if(status!==0)throw Error('encode failed')
    fs.writeFileSync(home+'/freehand/film.json',JSON.stringify({fps:30,frames:start,cuts},null,2)+'\n')
 }finally{if(!ff.stdin.writableEnded)ff.stdin.end();await browser.close()}
}
render().catch(err=>{console.error(err);process.exitCode=1})
