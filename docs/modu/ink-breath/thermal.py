"""A single uninterrupted 6 s grid battle. Use in offline debug builds only."""
from pathlib import Path
import json,os,sys,wave,subprocess
import numpy as np
out=Path(__file__).resolve().parent
sys.path.insert(0,str(out.parent/'ink-strike'))
os.environ.setdefault('INK_AFTER','http://127.0.0.1:18942')
os.environ.setdefault('INK_BEFORE','http://127.0.0.1:18941')
import compare
from compare import cache,get_ffmpeg_exe
compare.ids[0]=[10006,10010,10017,10019]
compare.frames=360
a=compare.run
a=a[:a.index('    const strike=')] + """
    stats.effects={}
    stats.wheels=0
    stats.live=0
    stats.layers=0
    stats.palms=[]
    stats.seen=new Set()
    stats.peakLit=0
    stats.gamePath=[]
    if(fx.tide) {
        wrap(fx,'wheel',()=>stats.wheels++)
        wrap(fx.tide,'bind',(ok,sp,kind)=>{if(ok)count(stats.effects,__require('InkTide').TideKind[kind])})
    }
    const strike=()=>{
        if(index===4 || index===126 || index===254)pack(index===4?9:7)
        if(index===11)fire(0,100062,cc.v2(35,-45))
        if(index===39)fire(2,100172,cc.v2(338,72))
        if(index===31)fire(1,100102,cc.v2(97,24))
        if(index===52)fire(3,100192,cc.v2(155,-18))
        if(index===191)fire(2,100172,cc.v2(312,89))
        if(index===185)fire(0,100062,cc.v2(42,-62))
        if(index===293)fire(2,100172,cc.v2(310,28))
    }
""" + a[a.index('    window.captured='):]
a=a.replace("id:'50003'","id:['50001','50022','50003','50021','50002'][i%5]").replace('scene===3?5:2','7')
a=a.replace('-25+i%5*56, -24+Math.floor(i/5)*64','48+i%4*62, -61+Math.floor(i/4)*57+(i%3)*13')
a=a.replace('scratch.width=820;scratch.height=450','scratch.width=c.width;scratch.height=c.height')
a=a.replace('ctx.drawImage(c,0,c.height*.19,c.width*820/1200,c.height*.6,0,0,820,450)','ctx.drawImage(c,0,0)')
a=a.replace('            stats.draws.push','''            for(const [node,m] of fx.tide.live){
                if(m.cue.y===8 && !stats.seen.has(m)){
                    stats.palms.push([index,node.width,node.height])
                    stats.seen.add(m)
                }
            }
            stats.gamePath.push(s.monsters.map(m=>[m.node.x,m.node.y]))
            if(fx.tide){
                stats.live=Math.max(stats.live,fx.tide.live.size)
                stats.layers=Math.max(stats.layers,fx.active.filter(o=>o.node.name==='ink-wheel').length)
                stats.peakLit=Math.max(stats.peakLit,fx.surface.live.size)
            }
            stats.draws.push''')
compare.run=a
with compare.sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
    for label in os.environ.get('BUILD_RUN','before after').split():
        dest=cache/f'{label}.json'
        if not dest.exists():
            dest.write_text(json.dumps(compare.capture(browser,label,0,True)))
    browser.close()
if os.environ.get('BUILD_RUN')=='before':sys.exit()
old,run=[json.loads((cache/f'{k}.json').read_text()) for k in ('before','after')]
print(run['effects'],run['live'],run['wheels'],run['layers'],run['bullets'])
for field in ('gamePath','hp','bullets','hits'):
    assert old[field]==run[field],field
assert run['live']<=32 and run['wheels']==5 and run['layers']==5
assert all(k in run['effects'] for k in ('Cinder','Spark','Cold','Wheel','Gate','Spirit','Jet','Palm','Comet','Gilded'))
summary={k:run[k] for k in ('bullets','angles','voices','effects','wheels','layers','live','peakLit','peak','hits','ms','draws','size')}
summary['palms']=run['palms']
assert len(run['palms']) and all(v[1:]==[128,88] for v in run['palms'])
summary['verifiedFrames']=len(run['gamePath'])
summary['lineup']=compare.ids[0]
(out/'thermal.json').write_text(json.dumps(summary,indent=2))
mix=np.zeros(compare.frames*400)
for idx,key,gain in run['clips']:
    with wave.open(str(out.parents[2]/'assets/resources/inkFx/foley'/(key+'.wav')),'rb') as f:
        samples=np.frombuffer(f.readframes(f.getnframes()),dtype='<i2')
        part=mix[idx*400:idx*400+len(samples)]
        part+=samples[:len(part)]*gain
mix[-800:]*=np.linspace(1,0,800)
with wave.open(str(cache/'live.wav'),'wb') as f:
    f.setparams((1,2,24000,0,'NONE',''))
    f.writeframes(np.int16(np.tanh(mix/24000)*28500).tobytes())
ff=get_ffmpeg_exe()
subprocess.run([ff,'-hide_banner','-loglevel','error','-y','-framerate','60','-i',str(cache/'after0-%03d.jpg'),
    '-i',str(cache/'live.wav'),'-c:v','libx264','-crf','17','-pix_fmt','yuv420p','-c:a','aac','-b:a','112k',
    '-movflags','+faststart',str(out/'thermal.mp4')],check=True)
