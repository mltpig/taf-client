"""Compare identical Web Mobile launches before/after. No effects added in editing."""
from pathlib import Path
import json,sys
out=Path(__file__).resolve().parent
sys.path.insert(0,str(out.parent/'ink-breath'))
from render import run,draw,brass,muted,teal,encode,cache,read
parts=[
 (25,'桑寄舟','八影同行','延迟次元斩','delayCut',78,156),
 (22,'温含烟','四叠瘴','虚空坍缩','rift',75,158),
 (3,'迟星野','五更潮','兽吼声波','roar',64,123),
 (21,'裴止戈','藏锋式','灵剑齐发','barrage',53,112),
 (2,'秦听雨','十针落雨','追踪秘箭','arc',60,116),
 (1,'陆横舟','疾风快刀','拔刀斩','cut',51,93),
]
table=read(out/'atlas.json')
sources=read(out/'sources.json')
records=[];playlist=[];elapsed=0;shots=[]
start=38
for i,name,ability,move,key,still,end in parts:
    before,after=[read(cache/f'{k}{i}.json') for k in ('before','after')]
    for k in ['casts','pulses','support','contact','hp','path','supplement']:
        assert [s for n,s in enumerate(before[k]) if (n if k=='path' else s[0])<end]==[s for n,s in enumerate(after[k]) if (n if k=='path' else s[0])<end],(k,i)
    assert not after['screen']
    source=table[key]['source']
    poses=after['rendered'][key]
    assert len(poses['poses'])>=16 and poses['last']-poses['first']>=22
    assert table[key]['end']==sources[source]['frames']-1 and table[key]['start']==0
    title=name+'   ·   '+ability+'   /   '+move
    args=[]
    for k in ('before','after'):
        args+=['-framerate',30,'-start_number',start,'-i',cache/f'{k}{i}-%03d.jpg']
    overlay=[draw('调整前',23,18,23,muted),draw('调整后',744,18,23,brass),draw(title,'(702-text_w)/2+25',18,23),draw('0.5 ×',1318,18,22,brass)]
    crop='crop=562:334:260:148,scale=702:418:flags=neighbor'
    graph=f'[0:v]{crop},pad=718:418:0:0:0x{teal}[a];[1:v]{crop}[b];[a][b]hstack,pad=1420:478:0:60:0x{teal},'+','.join(overlay)
    dest=cache/f'move-{i}.mp4'
    run(*args,'-filter_complex',graph,'-frames:v',end-start,*encode,dest)
    playlist.append("file '"+str(dest)+"'")
    records.append(dict(hero=name,ability=ability,move=move,zip=sources[source]['zip'],sourceFrames=sources[source]['frames'],
       time=round(elapsed/30,2),range=[start,end-1],displayed=poses,shots=after['placed']))
    elapsed+=end-start
    shot=cache/f'move-{i}.png'
    vf=f'crop=500:278:293:164,pad=520:338:10:49:0x{teal},'+draw(title,16,14,20,brass)
    run('-i',cache/f'after{i}-{still:03d}.jpg','-vf',vf,'-frames:v',1,shot)
    shots+=['-i',shot]
run(*shots,'-filter_complex','xstack=inputs=6:layout=0_0|0_h0|0_h0+h1|w0_0|w0_h0|w0_h0+h1','-frames:v',1,out/'skills.png')
sheet=cache/'moves.txt'
sheet.write_text('\n'.join(playlist))
run('-f','concat','-safe',0,'-i',sheet,'-c:v','copy','-movflags','+faststart',out/'skills.mp4')
(out/'moves.json').write_text(json.dumps(records,indent=2,ensure_ascii=False)+'\n')
print('moves',elapsed,'frames')
