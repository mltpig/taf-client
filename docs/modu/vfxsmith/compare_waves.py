"""Frames from two separate Cocos builds. Crop and caption outside the battlefield."""
from pathlib import Path
import sys,json
out=Path(__file__).resolve().parent
sys.path.insert(0,str(out.parent/'ink-breath'))
from render import run,draw,paper,brass,muted,teal,encode,cache,read,box
names=read(out.parents[2]/'assets/resources/json/static_hero.json')
heroes=sorted(map(int,names))
parts=[(0,3,34,'追踪剑气'),(1,4,46,'范围落点'),(2,4,42,'贯穿'),(21,4,47,'青金剑气'),
       (9,3,70,'延迟霜爆'),(3,3,34,'瞬发'),(6,39,84,'风卷千重'),(15,39,84,'六雁齐飞'),(25,39,111,'八影同行')]
record=[];listing=[];elapsed=0
for order,(i,start,end,label) in enumerate(parts):
    before,after=[read(cache/f'{k}{i}.json') for k in ('before','after')]
    for k in ['casts','pulses','bullets','contact','hp','hits','path','supplement']:
        assert before[k]==after[k],(k,i)
    name=names[str(heroes[i])]['name']
    caption='  ·  '.join([name,label])
    src=[]
    for k in ('before','after'):
        src+=['-framerate',30,'-start_number',start,'-i',cache/f'{k}{i}-%03d.jpg']
    crop="crop=490:300:320:180,scale=686:420:flags=neighbor"
    overlay=[draw('调整前',26,20,25,muted),draw('调整后',732,20,25,brass),draw(caption,'(700-text_w)/2',20,24,paper),draw('0.5 ×',1280,22,21,brass)]
    graph=f'[0:v]{crop},pad=702:420:0:0:0x{teal}[a];[1:v]{crop}[b];[a][b]hstack,pad=1388:484:0:64:0x{teal},'+','.join(overlay)
    # Keep the stage area free of freeze frames, markers, and interpolation.
    file=cache/f'cut-{i}.mp4'
    run(*src,'-filter_complex',graph,'-frames:v',end-start,*encode,file)
    listing.append("file '"+str(file)+"'")
    record.append(dict(hero=heroes[i],caption=caption,start=elapsed/30,range=[start,end-1],hitFrames=sorted(set(t[0] for t in after['contact'] if start<=t[0]<end))))
    elapsed+=end-start
playlist=cache/'cuts.txt'
playlist.write_text('\n'.join(listing))
run('-f','concat','-safe',0,'-i',playlist,'-c:v','copy','-movflags','+faststart',out/'waves.mp4')
(out/'waves.json').write_text(json.dumps(record,indent=2,ensure_ascii=False))
print('A/B',elapsed,'frames')

first=record[0]['hitFrames'][0]-record[0]['range'][0]
keep='+'.join(f'eq(n,{i})' for i in range(first,first+3))
run('-i',out/'waves.mp4','-vf',f"select='{keep}',scale=864:-1,tile=1x3",'-frames:v',1,out/'contact.png')
