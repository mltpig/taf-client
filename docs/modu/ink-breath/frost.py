"""Record one uninterrupted cast in the actual offline client and annotate by event frame."""
from pathlib import Path
import json,os,sys
out=Path(__file__).resolve().parent
sys.path.insert(0,str(out.parent/'ink-strike'))
os.environ.setdefault('INK_AFTER','http://127.0.0.1:18942')
import compare
from compare import cache
compare.ids[0]=[10010]
compare.frames=210
a=compare.run
a=a[:a.index('    const strike=')] + """
    stats.events=[]
    for(const tag of ['cast','field','pulse','hit'])wrap(fx,tag,(_,id,p)=>{
        if(+id===100102)stats.events.push([tag,index,Math.round(p.x),Math.round(p.y)])
    })
    const strike=()=>{
        if(index===3)pack(6)
        if(index===13)fire(0,100102,cc.v2(97,24))
    }
""" + a[a.index('    window.captured='):]
a=a.replace('scene===3?5:2','8')
a=a.replace('-25+i%5*56, -24+Math.floor(i/5)*64','18+i%3*115,-57+Math.floor(i/3)*100')
a=a.replace('scratch.width=820;scratch.height=450','scratch.width=914;scratch.height=450')
a=a.replace('ctx.drawImage(c,0,c.height*.19,c.width*820/1200,c.height*.6,0,0,820,450)','ctx.drawImage(c,0,105,914,450,0,0,914,450)')
compare.run=a
dest=cache/'frost.json'
if not dest.exists():
    with compare.sync_playwright() as p:
        browser=p.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
        snap=compare.capture(browser,'after',0,True)
        dest.write_text(json.dumps(snap))
        browser.close()
result=json.loads(dest.read_text())
events=result['events']
print(events)
assert result['bullets']['100102']==10
assert sum(e[0]=='pulse' for e in events)==10
assert any(e[0]=='hit' for e in events)
(out/'frost.json').write_text(json.dumps(dict(bullets=result['bullets'],events=events),ensure_ascii=False))
from render import draw,box,brass,teal,muted,run,audio,encode,aac
# Check that the labelled fall is the second area, and that the contact
# close-up is a real hit in this frame, not a guess from the effect lifetime.
second=[e for e in events if e[0]=='field'][1]
pulse=next(e for e in events if e[0]=='pulse' and e[2:]==second[2:])
assert second[1]==30 and pulse[1]==51 and any(e[:2]==['hit',51] for e in events)
phases=[('聚','扇前聚起一缕青气',22),('行','深蓝雾幕从天压下',43),('触','霜白只亮在受击处',53),('散','冷雾贴地，碎霜散去',64)]
panels=[]
sources=[]
labels=[draw('墨渡   /   点墨染',20,17,22,brass),draw('白凝霜    ·    寒梅十落','w-text_w-24',17,21)]
for i,(word,line,frame) in enumerate(phases):
    sources.extend(['-i',cache/f'after0-{frame:03}.jpg'])
    left,top=(444,46) if i else (286,76)
    panels.append(f'[{i}:v]crop=268:224:{left}:{top},pad=280:224:0:0:0x{teal}[p{i}]')
    x=16+280*i
    labels.extend([draw(word,x+6,302,26,brass),draw(line,x+51,308,18)])
vf=';'.join(panels)+';[p0][p1][p2][p3]hstack=inputs=4,pad=1140:352:16:56:0x'+teal+','+','.join(labels)
run(*sources,'-filter_complex',vf,'-frames:v',1,'-update',1,out/'frost.png')
# Start with real time, then repeat frames 12-77 at one fifth speed.
frames=210
events=list(result['clips'])+[(frames+(i-12)*5,k,gain) for i,k,gain in result['clips'] if 12<=i<=77]
prefix=f'pad=864:498:24:54:0x{teal},'+draw('墨渡    /    白凝霜   ·   寒梅十落',24,16,22,brass)
full='[0:v]split=2[all][part];[all]crop=816:366:10:52,'+prefix+','+draw('原速   /   全部十落','w-text_w-24',18,18,muted)+','+draw('冷气从高处沉下，落地后向两侧翻开。',25,449,20)+'[full]'
detail=[prefix,draw('慢放   /   第 2 落     × 0.2','w-text_w-24',18,18,muted)]
for (word,line,_),lo,hi in zip(phases,[0,18,39,47],[17,38,46,65]):
    detail += [draw(word,28,442,30,brass,f'between(n,{lo},{hi})'),draw(line,84,450,21,when=f'between(n,{lo},{hi})')]
close='[part]trim=start_frame=12:end_frame=78,setpts=5*(PTS-STARTPTS),crop=480:216:272:54,scale=816:366:flags=lanczos,setsar=1,'+','.join(detail)+',tpad=stop_mode=clone:stop_duration=0.067,fps=60[close]'
run('-framerate',60,'-i',cache/'after0-%03d.jpg','-i',audio(events,540,60),'-filter_complex',full+';'+close+';[full][close]concat=n=2:v=1:a=0','-t',9,*encode,*aac,out/'frost.mp4')
