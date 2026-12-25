"""Compare matching Web Mobile captures. All labels stay outside the arena."""
from pathlib import Path
import json,sys
out=Path(__file__).resolve().parent
sys.path.insert(0,str(out.parent/'ink-breath'))
from render import run,draw,brass,muted,teal,encode,cache,read

# Hero index, name, exclusive last frame, frame for the contact sheet
parts=[
    (21,'裂隙斩  ·  每只怪物一道',92,46),
    (16,'湖蓝旋风挑斩  ·  三个目标',97,55),
    (5,'三轮流火  ·  目标点一座红阵',152,85),
    (8,'太极八卦印  ·  一印群攻',104,48),
    (10,'朱砂破  ·  移除全屏背景',104,None),
    (9,'寒梅十落  ·  移除全屏背景',104,None),
]
record=[];listing=[];elapsed=0;shots=[]
start=34
for i,label,end,still in parts:
    before,after=[read(cache/f'{k}{i}.json') for k in ('before','after')]
    for k in ['casts','pulses','bullets','support','contact','hp','hits','path','supplement']:
        assert before[k]==after[k],(k,i)
    assert not after['screen']
    args=[]
    for k in ('before','after'):
        args+=['-framerate',30,'-start_number',start,'-i',cache/f'{k}{i}-%03d.jpg']
    overlay=[draw('调整前',28,18,25,muted),draw('调整后',848,18,25,brass),
             draw(label,'(w-text_w)/2',18,24),draw('0.5 ×',1504,18,24,brass)]
    crop='crop=800:406:18:148'
    graph=f'[0:v]{crop},pad=816:406:0:0:0x{teal}[a];[1:v]{crop}[b];[a][b]hstack,pad=1616:466:0:60:0x{teal},'+','.join(overlay)
    file=cache/f'local-{i}.mp4'
    run(*args,'-filter_complex',graph,'-frames:v',end-start,*encode,file)
    listing.append("file '"+str(file)+"'")
    record.append(dict(label=label,start=elapsed/30,range=[start,end-1],before=before['screen'],after=after['screen'],
                       rifts=after['rifts'],cyclones=after['cyclones'],effects=after['placed']))
    elapsed+=end-start
    if still:
        shot=cache/f'local-{i}.png'
        vf=f'crop=514:284:284:154,pad=534:350:10:54:0x{teal},'+draw(label,15,16,21,brass)
        run('-i',cache/f'after{i}-{still:03d}.jpg','-vf',vf,'-frames:v',1,shot)
        shots+=['-i',shot]
run(*shots,'-filter_complex','xstack=inputs=4:layout=0_0|w0_0|0_h0|w0_h0','-frames:v',1,out/'local.png')
playlist=cache/'local-cuts.txt'
playlist.write_text('\n'.join(listing))
run('-f','concat','-safe',0,'-i',playlist,'-c:v','copy','-movflags','+faststart',out/'local.mp4')
(out/'local.json').write_text(json.dumps(record,indent=2,ensure_ascii=False)+'\n')
print('Local casts',elapsed,'frames')
