// Deterministic 30 fps excerpt. Chrome paints the normal director and runs the
// same cast mixer. Queue its start/stop calls on an offline Web Audio clock
// so writing JPEGs cannot change audio timing. No independent hit timeline.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process'),{pathToFileURL}=require('node:url')
const {chromium}=require('../../medium-roster/deps.cjs')('playwright-core')
const {setup,pair}=require('./check.cjs')
const [source,out]=process.argv.slice(2),ffmpeg=process.env.FFMPEG||'ffmpeg'
// --full records the actual default four-hero match with the same audio bus.
const fps=30,full=process.argv[4]==='--full'
function recorder({fps,count,begin}){
    const audio=new OfflineAudioContext(2,count*48000/fps,48000)
    const playing=new Set(),trace=[]
    let time=0,peak=0
    // Bind native audio graph operations to Chrome. Virtualize only the
    // clock. A disconnected voice has to survive until its scheduled stop.
    window.AudioContext=class {
        state='running'
        destination=audio.destination
        resume(){return Promise.resolve()}
        createGain(){return audio.createGain()}
        createStereoPanner(){return audio.createStereoPanner()}
        createBuffer(...args){return audio.createBuffer(...args)}
        createBufferSource(){
            const src=audio.createBufferSource()
            const voice={
                connect:node=>src.connect(node),
                disconnect(){},
                playbackRate:src.playbackRate,
                set buffer(b){src.buffer=b},
                start(){
                    playing.add(voice)
                    peak=Math.max(peak,playing.size)
                    trace.push({ms:now,frame:Math.round(time*fps),length:src.buffer.length})
                    voice.end=time+src.buffer.duration/src.playbackRate.value
                    src.start(time)
                },
                stop(){playing.delete(voice);src.stop(time)}
            }
            return voice
        }
    }
    seek(begin)
    $('cast-sound').click()
    const canvas=document.createElement('canvas')
    canvas.width=W;canvas.height=H
    const c=canvas.getContext('2d')
    window.captureFrame=i=>{
        time=i/fps
        for(const source of playing)if(source.end<=time){
            playing.delete(source)
            source.onended?.()
        }
        running=true
        now=cinema.tick(i?1000/fps:0)
        cinema.paint(now,false)
        running=false
        c.drawImage($('movie'),0,0,W,H)
        return canvas.toDataURL('image/jpeg',.95).split(',')[1]
    }
    window.finishCast=async()=>{
        const buf=await audio.startRendering()
        const samples=new Int16Array(buf.length*2)
        let level=0,total=0
        for(let channel=0;channel<2;channel++){
            const pcm=buf.getChannelData(channel)
            for(let i=0;i<pcm.length;i++){
                level=Math.max(level,Math.abs(pcm[i]))
                total+=pcm[i]*pcm[i]
                samples[i*2+channel]=Math.round(pcm[i]*32767)
            }
        }
        const bytes=new Uint8Array(samples.buffer)
        let raw=''
        for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384))
        return {trace,peak,level,rms:Math.sqrt(total/samples.length),audio:btoa(raw)}
    }
}
async function render(){
    const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'cast-movie-'))
    const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']})
    try{
        const online=source.startsWith('http'),p=await browser.newPage({viewport:{width:1320,height:920},offline:!online})
        const {requests,errors}=await setup(p,online?source:pathToFileURL(source).href)
        const {battle,sky,river}=full?await p.evaluate(()=>{
            const hits=id=>[...new Set(battle.events.find(e=>e.hero===id&&e.kind==='ultimate').hits.map(h=>h.at))]
            return {battle,sky:hits(-10038),river:hits(10034)}
        }):await pair(p)
        const begin=full?0:battle.events.find(e=>e.action===21).at
        // Keep the result legible for one second without advancing battle time.
        const count=Math.ceil(((full?battle.events.at(-1).end+1000:river.at(-1)+470)-begin)*fps/1000)
        await p.evaluate(recorder,{fps,count,begin})
        for(let i=0;i<count;i++){
            const jpeg=await p.evaluate(i=>captureFrame(i),i)
            fs.writeFileSync(path.join(tmp,i+'.jpg'),Buffer.from(jpeg,'base64'))
        }
        if(full)assert(await p.evaluate(()=>cinema.current.f.done&&now===lengthMs()),'incomplete playback')
        const {trace,peak,level,rms,audio}=await p.evaluate(()=>finishCast())
        assert.deepEqual(errors,[])
        if(!online)assert.deepEqual(requests,[])
        assert(level>.05&&level<1&&rms>.002&&peak<=3)
        for(const at of sky.concat(river))assert(trace.some(q=>q.ms===at),'missing '+at)
        fs.mkdirSync(out,{recursive:true})
        const report={fps,count,begin,sky,river,peak,level,rms,trace}
        console.log({fps,count,begin,peak,level,rms,nodes:trace.length})
        fs.writeFileSync(path.join(out,full?'match-audio.json':'audio.json'),JSON.stringify(report,null,2)+'\n')
        const pcm=path.join(tmp,'sound.pcm'),wav=path.join(full?tmp:out,'cast.wav')
        fs.writeFileSync(pcm,Buffer.from(audio,'base64'))
        const run=args=>execFileSync(ffmpeg,['-loglevel','error','-y',...args],{stdio:'inherit'})
        run(['-f','s16le','-ar','48000','-ac','2','-i',pcm,wav])
        if(!full)run(['-i',wav,'-b:a','192k',path.join(out,'cast.mp3')])
        run(['-framerate',String(fps),'-i',path.join(tmp,'%d.jpg'),'-i',wav,
            '-c:v','libx264','-pix_fmt','yuv420p','-crf','16','-preset','fast','-movflags','+faststart',
            '-c:a','aac','-b:a','192k',path.join(out,full?'match.mp4':'cast.mp4')])
    }finally{await browser.close();fs.rmSync(tmp,{recursive:true,force:true})}
}
render().catch(e=>{console.error(e);process.exitCode=1})
