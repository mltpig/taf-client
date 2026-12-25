"""Capture the same live Cocos frames with two builds, recording visual motion separately from combat positions."""
import json, os, sys, subprocess, hashlib
from pathlib import Path
out=Path(__file__).resolve().parent
sys.path.insert(0,str(out.parent/'ink-strike'))
os.environ.setdefault('INK_BEFORE','http://127.0.0.1:18913')
os.environ.setdefault('INK_AFTER','http://127.0.0.1:18914')
import compare
from compare import cache, get_ffmpeg_exe
compare.out=out
compare.run=compare.run.replace('    let index=0','''    let index=0
    stats.visual=[]
    stats.contactFrames=[]
    stats.paths=[]
    stats.live=0
    stats.paint=0
    stats.blade=0
    stats.status={chill:0,stun:0}
    stats.sweeps=0
    stats.models=0
    stats.paintedFrames=0
    stats.missing=0
    const trace=()=>{
        const a=s.monsters.find(a=>a===probe)
        if(a){
            const h=a.headIcon, art=h.getChildByName('inkRig')
            if(art)stats.visual.push([index,h.angle+h.scaleX*art.angle,h.x+h.scaleX*art.x,h.y+art.y])
        }
        stats.paths.push(s.monsters.map(a=>[a.node.x,a.node.y]))
        if(fx.surface){
            stats.blade=Math.max(stats.blade,fx.blade.live.size)
            for(const entry of fx.marks.values()){
                if(entry.stun !== null)stats.status[entry.stun?'stun':'chill']++
            }
            stats.paint=Math.max(stats.paint,fx.surface.live.size)
            stats.sweeps=Math.max(stats.sweeps,fx.wake.events.length)
            if(fx.surface.live.size)stats.paintedFrames++
            for(const surface of fx.surface.live.values()){
                stats.models=Math.max(stats.models,surface.parts.length)
                if(!surface.parts.length)stats.missing++
                for(const part of surface.parts){
                    if(part.sprite.getMaterial(0)!==part.applied || part.applied.effectAsset!==fx.surface.effect)stats.missing++
                }
            }
        }
        if(fx.contacts)stats.live=Math.max(stats.live,fx.contacts.size)
    }
    let probe=null
    wrap(fx,"hit",(_,id,target)=>{if(probe && probe.node===target)stats.contactFrames.push(index)})''').replace('            a.node.setPosition(-25','''            if(!i)probe=a
            a.node.setPosition(-25''').replace('            stats.draws.push','            trace();stats.draws.push')
compare.run=compare.run.replace('ctx.drawImage(c,0,c.height*.19,c.width*820/1200,c.height*.6,0,0,820,450)',
  'ctx.drawImage(c,280,185,533,292.5,0,0,820,450)')
compare.collect()
summary=[]
for sc in range(4):
    a,b=[json.loads((cache/f'{stage}{sc}.json').read_text()) for stage in ('before','after')]
    assert a['paths']==b['paths'] and a['bullets']==b['bullets'] and a['hp']==b['hp']
    assert b['live']>0 and b['paint']>0 and b['models'] and b['paintedFrames'] and not b['missing'] and b['sweeps']<=38
    if sc==0: assert b['blade']>0
    if sc==1: assert b['status']['chill']>0
    if sc==3: assert b['status']['stun']>0
    def angular(v):
        trace=v['visual']
        steps=[abs(x[1]-y[1]) for x,y in zip(trace,trace[1:]) if any(0<=y[0]-t<=5 for t in v['contactFrames'])]
        return round(max(steps),2) if steps else None
    summary.append(dict(ids=compare.ids[sc],hits=b['hits'],activeContacts=b['live'],
        bladePeak=b['blade'],statusFrames=b['status'],surfacePeak=b['paint'],sweepPeak=b['sweeps'],maxLayers=b['models'],litFrames=b['paintedFrames'],missingLayers=b['missing'],
        probeHitFrames=b['contactFrames'],peakHitAngleStep=[angular(a),angular(b)],pathHash=hashlib.sha256(json.dumps(a['paths']).encode()).hexdigest(),
        maxBrushes=[a['peak'],b['peak']],frames=[a['ms'],b['ms']],draws=[a['draws'],b['draws']]))
print(summary)
(out/'motion.json').write_text(json.dumps(summary,indent=2))
compare.render(['弧刃切过衣摆，箭尖贯穿','交替走刀，冰纹从落点蔓延','金光下压，碎墨向两侧散开','针、火、毒、雷各有着力点'])
ff=get_ffmpeg_exe()
subprocess.run([ff,'-loglevel','error','-y','-ss','0.51','-i',str(out/'impact.mp4'),'-frames:v','1',str(out/'contact.png')],check=True)
