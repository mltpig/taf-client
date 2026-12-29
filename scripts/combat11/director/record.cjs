// Deterministic silent capture of the default offline match. Requires libx264.
const {once}=require('node:events'),{spawn}=require('node:child_process')
const {pathToFileURL}=require('node:url')
const {chromium}=require('../../medium-roster/deps.cjs')('playwright-core')
const [source,dest]=process.argv.slice(2),fps=30
async function record(){
    if(!source||!dest)throw Error('node record.cjs cinema.html match.mp4')
    const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']})
    try{
        const page=await b.newPage({offline:true,viewport:{width:1320,height:930}})
        await page.goto(pathToFileURL(source).href)
        await page.waitForFunction(()=>lastError||($('loading').hidden&&battle))
        const end=await page.evaluate(async()=>{
            if(lastError)throw Error(lastError)
            await document.fonts.ready
            seek(0)
            const canvas=document.createElement('canvas')
            canvas.width=W
            canvas.height=H
            window.capture=canvas.getContext('2d',{alpha:false})
            return lengthMs()
        })
        const encoder=spawn(process.env.FFMPEG||'ffmpeg',[
            '-v','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate',String(fps),'-i','-',
            '-an','-pix_fmt','yuv420p','-vcodec','libx264','-preset','veryfast','-crf','17','-movflags','+faststart',dest
        ],{stdio:['pipe','ignore','inherit']})
        const closed=once(encoder,'close')
        await once(encoder,'spawn')
        const count=Math.ceil(fps*end/1000)
        try{
            for(let i=0;i<=count;i++){
                const jpg=await page.evaluate(dt=>{
                    now=cinema.tick(dt)
                    paintBattle(now,false)
                    capture.drawImage(movie.canvas,0,0,W,H)
                    return capture.canvas.toDataURL('image/jpeg',.96).split(',')[1]
                },i?1000/fps:0)
                if(!encoder.stdin.write(Buffer.from(jpg,'base64')))await once(encoder.stdin,'drain')
            }
        }finally{encoder.stdin.end()}
        const [code]=await closed
        if(code||!await page.evaluate(()=>cinema.current.f.done))throw Error('incomplete capture')
        console.log(dest,count+1,'frames',end,'report ms')
    }finally{await b.close()}
}
record().catch(e=>{console.error(e);process.exitCode=1})
