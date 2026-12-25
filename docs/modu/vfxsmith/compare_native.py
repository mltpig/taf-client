"""One captured canvas pixel per output pixel, with labels above each pair."""
import os,json,sys
from pathlib import Path
out=Path(__file__).resolve().parent
sys.path.insert(0,str(out.parent/'ink-breath'))
from render import run,draw,brass,muted,teal,encode,cache,read
fire=Path(os.environ['INK_FIRE'])
records=[];listing=[];elapsed=0
for index,(i,title,start,end) in enumerate([
    ('','三轮流火  ·  命中与消散',0,150),
    (5,'三轮流火  ·  红阵细节',36,150),
    (9,'寒梅十落  ·  雪幕',38,146),
    (27,'惊蛰  ·  落雷',38,116),
    (22,'四叠瘴  ·  虚空坍缩',38,156)]):
    dest=cache/f'native-{index}.mp4'
    src=[]
    if i!='':
        a,b=[read(cache/f'{name}{i}.json') for name in ('before','after')]
        for key in ['casts','pulses','support','contact','hp','path','supplement']:
            assert [s for n,s in enumerate(a[key]) if (n if key=='path' else s[0])<end]==[s for n,s in enumerate(b[key]) if (n if key=='path' else s[0])<end],(key,i)
    for name in ['before','after']:
        src+=['-framerate',30,'-start_number',start,'-i',(fire if i=='' else cache)/f'{name}{i}-%03d.jpg']
    crop='crop=604:340:148:272' if i=='' else 'crop=604:340:222:140'
    labels=[draw('调整前',18,17,22,muted),draw('调整后',640,17,22,brass),
            draw(title,'(604-text_w)/2+28',17,22),draw('0.5 ×',1128,17,22,brass)]
    graph=f'[0:v]{crop},pad=620:340:0:0:0x{teal}[a];[1:v]{crop}[b];[a][b]hstack,pad=1224:398:0:58:0x{teal},'+','.join(labels)
    run(*src,'-filter_complex',graph,'-frames:v',end-start,*encode,dest)
    records.append(dict(title=title,start=elapsed/30,frames=end-start))
    listing.append("file '"+str(dest)+"'")
    elapsed+=end-start
lst=cache/'native.txt';lst.write_text('\n'.join(listing))
run('-f','concat','-safe',0,'-i',lst,'-c:v','copy','-movflags','+faststart',out/'native.mp4')
run('-i',out/'native.mp4','-vf',"select='eq(n,39)+eq(n,118)+eq(n,199)',tile=1x3",'-frames:v',1,out/'native.png')
(out/'native.json').write_text(json.dumps(records,indent=2,ensure_ascii=False)+'\n')
print('native capture',elapsed,flush=True)
