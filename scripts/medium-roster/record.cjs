// Sample the exported offline Chrome replay. No artwork overlay in combat.
// Requires local ffmpeg with libx264. FFMPEG may point to an absolute binary.
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url')
const {once}=require('node:events'),{spawn}=require('node:child_process')
const {chromium}=require('./deps.cjs')('playwright-core')
const root=path.resolve(__dirname,'../../build/medium-roster'),fps=20
const movieFile=root+'/五位通灵师实录.mp4'
async function chapters(id) {
    await trial.select(id)
    trial.seek(0)
    const {gain,awake,group,field,fall,linger}=trial.moments
    const energy=gain.gains.find(g=>!g.side && g.reason!=='行动')
    const total=group.hits.reduce((s,h)=>s+h.damage,0)
    const death=[...fall.hits,...fall.effects].find(h=>h.target===id && !h.hp)
    const list=[]
    const add=(e,key,detail,begin,end,count)=>list.push({seq:e.seq,key,detail,begin,end,count})
    function benefit(e,after) {
        const fx=e.effects.find(f=>!f.side && f.field)
        const desc=party[fx.source].name+(fx.source===fx.target?'':' → '+party[fx.target].name)
        add(e,after?'退场留阵':'阵内触发',desc+'　'+fx.name+'  '+signNumber(fx.kind,fx.amount)
          +(fx.kind==='drain'?' 怒气':fx.kind==='heal'?' 气血':' 伤害'),fx.at-450,fx.at+394,38)
    }
    add(gain,'通灵加速',party[energy.source].name+' · '+energy.reason+'　通灵额外 +'+energy.amount,
        gain.at,gain.end+292,37)
    add(awake,'原地觉醒',hero.name+' · '+hero.spirit+'　开阵后保留 '+awake.after.find(u=>u.id===id).rage+' 怒气',
        awake.at,awake.end-1,48)
    add(group,'满怒群攻',hero.ultimate+'　'+currentTargets(group).length+' 人 × '+hero.beats+' 段　实扣合计 '+total,
        group.at,group.end-1,44)
    if (field!==group) benefit(field,false)
    add(fall,'通灵师退场',hero.name+' 倒下，'+hero.spirit+' 持续至终局',death.at-264,death.at+481,31)
    benefit(linger,true)
    list.sort((a,b)=>a.begin-b.begin)
    window.recordCanvas=document.createElement('canvas')
    recordCanvas.width=1920
    recordCanvas.height=1080
    return list
}
function draw({cut,offset}) {
    const time=cut.begin+(cut.end-cut.begin)*offset/(cut.count-1)
    paintBattle(time)
    const c=recordCanvas.getContext('2d',{alpha:false})
    c.fillStyle='#081823'
    c.fillRect(0,0,1920,1080)
    c.drawImage($('movie'),0,116,1920,825)
    const accent=tint(hero.id)
    c.fillStyle='#967950'
    c.fillRect(0,114,1920,2)
    c.fillRect(0,941,1920,2)
    ink(c,'墨渡  ·  通灵试阵',42,60,50,gold,true,'left')
    for (const [i,h] of report.heroes.entries()) {
        const x=615+i*270, on=hero.id===h.id
        if (on) {
            c.fillStyle=accent+'20'
            c.fillRect(x-118,0,236,114)
            c.fillStyle=accent
            c.fillRect(x-118,110,236,5)
        }
        ink(c,h.name,x,58,on?51:42,on?accent:'#9aaeb2',true,'center')
    }
    c.fillStyle=accent
    c.fillRect(42,987,6,44)
    ink(c,cut.key,76,1011,44,accent,true,'left')
    ink(c,cut.detail,385,1011,36,ivory,false,'left')
    ink(c,report.version+'   /   战报节选    '+String(cut.seq).padStart(2,'0'),1875,1011,29,'#9eb6c2',false,'right')
    return recordCanvas.toDataURL('image/jpeg',.93).split(',')[1]
}
async function record(){
    const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']})
    const encoder=spawn(process.env.FFMPEG||'ffmpeg',[
        '-hide_banner','-v','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate',String(fps),
        '-i','-','-an','-pix_fmt','yuv420p','-vcodec','libx264','-preset','veryfast','-crf','18',
        '-movflags','+faststart',movieFile
    ],{stdio:['pipe','ignore','inherit']})
    const ready=once(encoder,'close')
    let frames=0
    try {
        const page=await browser.newPage({offline:true,viewport:{width:1400,height:900}})
        await page.goto(pathToFileURL(root+'/五位通灵师试阵.html').href)
        await page.waitForFunction(()=>window.trial?.ready)
        for(const id of [10035,10036,10037,10038,10039]){
            const cuts=await page.evaluate(chapters,id)
            console.log(id,frames/fps,cuts.map(c=>c.seq))
            for(const cut of cuts)for(let offset=0;offset<cut.count;offset++){
                const jpg=Buffer.from(await page.evaluate(draw,{cut,offset}),'base64')
                if(!encoder.stdin.write(jpg))await once(encoder.stdin,'drain')
                frames++
            }
        }
    } finally {
        encoder.stdin.end()
        await browser.close()
    }
    const [status]=await ready
    if(status)throw Error('encoder exited '+status)
    console.log(movieFile,frames,'frames',frames/fps,'seconds',fs.statSync(movieFile).size,'bytes')
}
record().catch(err=>{console.error(err);process.exitCode=1})
