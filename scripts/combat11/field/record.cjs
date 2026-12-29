// Record exact samples from the disconnected cinema build. The two margins
// are chapter captions for review, outside the original 1920 x 825 stage.
const path=require('node:path'), {pathToFileURL}=require('node:url')
const {once}=require('node:events'), {spawn}=require('node:child_process')
const {chromium}=require('../../medium-roster/deps.cjs')('playwright-core')
const [file,dest]=process.argv.slice(2), fps=30
const cuts=[
    [[10034,10038],0,3300,13000,'江听澜　对　楚惊雷','通灵随行动积累。每过一档，脚下多亮一颗菱形。'],
    [[10034,10038],0,13000,18530,'回潮阵　·　奔雷阵','通灵满值后自动觉醒。阵纹从脚下展开，队友由近及远呼应。'],
    [[10034,10038],0,18530,21450,'阵内响应','常驻阵纹降低亮度。阵法实际生效时，己方半场再亮起。'],
    [[10034,10034],0,13000,17500,'江听澜　·　同招双满','双方在第 21 招同时蓄满，依次原地开阵。'],
    [[10038,10038],2,39500,41400,'楚惊雷　·　退场留阵','我方楚惊雷已经退场，奔雷阵仍可响应队友的集火。'],
    [[10035,10036],0,20800,22500,'焚羽阵　·　锁夜阵','左侧火羽与余烬，右侧月蚀与钟波。'],
    [[10037,10039],0,18700,20400,'回春阵　·　渡魂阵','左侧青叶飘落，右侧魂灯浮起。']
]
function setup(){
    const canvas=document.createElement('canvas')
    canvas.width=1920;canvas.height=1080
    const c=canvas.getContext('2d',{alpha:false})
    c.scale(1.5,1.5)
    const text=(value,x,y,px,col,align='left',kai=false)=>{
        c.fillStyle=col
        c.font='600 '+px+'px '+(kai?'Ferry,STKaiti,serif':'"PingFang SC",sans-serif')
        c.textAlign=align;c.textBaseline='middle';c.fillText(value,x,y)
    }
    const dim='#99bcbd',gold='#efcf8b'
    window.drawReview=({time,index,title,note})=>{
        seek(cinema.score.map(time))
        c.fillStyle='#071822';c.fillRect(0,0,1280,720)
        c.drawImage($('movie'),0,84,1280,550)
        c.fillStyle='#916d40'
        for(const y of [82,634])c.fillRect(0,y,1280,2)
        c.fillStyle='#963e2a';c.fillRect(28,22,64,38)
        text('墨渡',60,41,24,'#ffe6b9','center',true)
        text('六阵演武',108,41,27,dim,'left',true)
        text(title,640,41,33,gold,'center',true)
        text('MR8     /     '+(time/1000).toFixed(2)+' 秒',1252,41,19,dim,'right')
        text(String(index+1).padStart(2,'0'),32,676,25,gold)
        text(note,95,676,24,'#f9f2dc')
        for(let i=0;i<7;i++){
            c.fillStyle=i===index?gold:'#34535b'
            c.fillRect(1036+i*32,674,24,4)
        }
        return canvas.toDataURL('image/jpeg',.94).split(',')[1]
    }
}
async function main(){
    const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']})
    const stream=spawn(process.env.FFMPEG||'ffmpeg',['-loglevel','error','-y','-f','image2pipe',
        '-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-pix_fmt','yuv420p',
        '-crf','17','-preset','veryfast','-movflags','+faststart',path.resolve(dest)],{stdio:['pipe','ignore','inherit']})
    const finish=once(stream,'close')
    let count=0,loaded=''
    try {
        const page=await browser.newPage({offline:true,viewport:{width:1322,height:930}})
        await page.goto(pathToFileURL(file).href)
        await page.waitForFunction(()=>lastError||($('loading').hidden&&battle))
        await page.evaluate(async()=>{pause(true);await document.fonts.ready})
        await page.evaluate(setup)
        for(const [index,[pair,move,begin,end,title,note]] of cuts.entries()){
            if(loaded!==pair.join()){
                await page.evaluate(async({pair,move})=>{
                    pick=pair;$('slot').value=1;$('move').value=move;$('priority').value=0
                    await start();pause(true)
                    if(lastError)throw Error(lastError)
                },{pair,move})
                loaded=pair.join()
            }
            console.log((count/fps).toFixed(2),title)
            for(let j=0;j<Math.round((end-begin)*fps/1000);j++){
                const frame=await page.evaluate(input=>window.drawReview(input),
                    {time:begin+j*1000/fps,index,title,note})
                if(!stream.stdin.write(Buffer.from(frame,'base64')))await once(stream.stdin,'drain')
                count++
            }
        }
    } finally {
        stream.stdin.end()
        await browser.close()
    }
    const [code]=await finish
    if(code)throw Error('ffmpeg '+code)
    console.log(count,'frames',count/fps,'seconds')
}
main().catch(err=>{console.error(err);process.exitCode=1})
