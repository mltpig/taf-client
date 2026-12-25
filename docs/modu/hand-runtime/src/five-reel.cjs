// The two left strips are stage-aligned reference art. The right strip is
// cropped from record.py, retaining all timings from the Creator combat loop.
const {chromium}=require('playwright-core')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {spawn}=require('node:child_process'),{once}=require('node:events')
const [input,shots]=process.argv.slice(2)
const home=path.resolve(__dirname,'..')
const info=require(path.resolve(input,'manifest.json')).items[0]
const src=(p,t='png')=>'data:image/'+t+';base64,'+fs.readFileSync(p).toString('base64')
const events=require(path.resolve(shots,'after6.json'))
const keys=['sickle','sickle2','sickle3','sickle4','sickle5']
const baked=require(home+'/baked.json')
assert.equal(info.sha256,baked.combo.sha256)
assert.equal(events.frameTableHash,require(home+'/check.json').frameTableHash)
const timing=keys.map(k=>[events.rendered[k].first,events.rendered[k].last,baked.clips[k].first,baked.clips[k].last])
assert.deepEqual(timing.map(t=>t[0]),Array.from(new Set(events.contact.filter(e=>e[1]===100072).map(e=>e[0]))))
const first=timing[0][0]-11,last=timing.at(-1)[1]+10
async function main(){
    const browser=await chromium.launch({channel:'chrome'})
    try{
        const page=await browser.newPage()
        await page.evaluate(async ({sheets,timing})=>{
            const c=document.createElement('canvas');c.width=1440;c.height=778
            const g=c.getContext('2d')
            const load=async url=>{const i=new Image();i.src=url;await i.decode();return i}
            const refs=await Promise.all(sheets.map(load))
            const labels=['破风','交锋','回挑','环扫','落潮']
            const ink='#142b2e',gold='#dfba76',chalk='#f8f3e7',aqua='#8be2d2'
            function fill(x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h)}
            function text(s,x,y,size,col,weight=500,fam='PingFang SC'){
                g.fillStyle=col;g.font=weight+' '+size+'px "'+fam+'", sans-serif';g.fillText(s,x,y)
            }
            window.render=async({f,url,slow})=>{
                const active=timing.findLastIndex(([start])=>f>=start)
                let k=-1
                if(active!==-1){
                    const [a,b,l,r]=timing[active]
                    k=Math.round(l+(r-l)*Math.min(1,(f-a)/(b-a)))
                }
                fill(0,0,1440,778,ink)
                text('墨 渡',35,60,34,gold,600,'Songti SC')
                fill(150,30,1,35,'#69847d')
                text('顾雁行   ·   风卷千重',179,61,36,chalk,600,'Songti SC')
                text('五段剑式',566,58,23,aqua)
                text(slow?'四分之一速':'实战原速',1268,59,23,gold)
                const photo=await load(url)
                g.imageSmoothingEnabled=true
                g.drawImage(photo,288,165,526,294,438,102,970,542)
                for(let i=0;i<2;i++){
                    const y=102+i*276,col=i?aqua:chalk
                    fill(32,y,386,266,'#111920')
                    text(i?'彩墨试色':'原包动作',48,y+36,21,col,500)
                    if(k>=0){
                        g.imageSmoothingEnabled=false
                        g.drawImage(refs[i],k%6*240,Math.floor(k/6)*148,240,148,32,y+20,386,238)
                    }
                }
                fill(438,102,196,45,ink);text('写意手绘   /   实战',454,132,21,chalk)
                for(let j=0;j<5;j++){
                    const x=438+195*j,now=active===j,colour=now?gold:'#99b2ac'
                    fill(x,670,183,now?4:1,colour)
                    text('0'+(j+1),x,723,20,colour)
                    text(labels[j],x+44,726,now?32:28,now?chalk:colour,600,'Songti SC')
                }
                text('左侧按五个动作对齐',32,693,21,chalk)
                text('右侧保留战斗判定节奏',32,730,20,'#a2b9b3')
                return c.toDataURL('image/png').split(',')[1]
            }
        },{sheets:[src(path.join(input,info.directory,info.png)),src(path.join(input,'colour-brush-jade/sheet.png'))],timing})
        const video=spawn(process.env.FFMPEG||'ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate','30','-i','pipe:0',
           '-c:v','libx264','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',home+'/five.mp4'],{stdio:['pipe','ignore','inherit']})
        const finish=once(video,'exit')
        try{
            for(const slow of [false,true]){
                for(let f=first;f<=last;f+=slow?1:2){
                    const file=path.join(shots,'after6-'+String(f).padStart(3,'0')+'.jpg')
                    const png=Buffer.from(await page.evaluate(o=>window.render(o),{url:src(file,'jpeg'),f,slow}),'base64')
                    for(let i=0;i<(slow?2:1);i++)if(!video.stdin.write(png))await once(video.stdin,'drain')
                }
            }
        }finally{video.stdin.end()}
        assert.equal((await finish)[0],0)
        console.log('Verified and filmed five contacts:',timing)
    }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
