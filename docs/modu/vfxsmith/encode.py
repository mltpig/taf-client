"""Render only real Web Mobile frames with labels outside the image."""
import sys,json,os
from pathlib import Path
out=Path(__file__).resolve().parent
sys.path.insert(0,str(out.parent/'ink-breath'))
from render import run,draw,paper,brass,muted,teal,encode,cache,read
tables=out.parents[2]/'assets/resources/json'
skills=read(tables/'static_skill.json')
heroes=read(tables/'static_hero.json')
ids=sorted(map(int,heroes))
descriptions={10001:'穿云直刺',10002:'拔刀提速',10003:'蓝针十发',10004:'五更兽吼',
    10006:'单阵流火',10007:'五重风刃',10009:'太极八卦印',10010:'十次霜爆',10011:'聚气碎影',
    10017:'扇形六箭',10018:'三道旋风挑斩',10019:'十五道落剑',10021:'镜光牵丝',
    10023:'逐敌裂隙斩',10024:'虚空坍缩',10025:'卷轴祈愿',10027:'延迟次元斩',
    10029:'惊蛰落雷',10030:'十面交锋'}
mode=sys.argv[1]
cases=[10023,10009,10018,10027] if mode=='new' else sorted(descriptions)
def compile_video():
    files=[];frames=0;record=[]
    for order,hero in enumerate(cases):
        i=ids.index(hero)
        info=heroes[str(hero)]
        stats=read(cache/f'after{i}.json')
        title=info['name']+'   ·   '+skills[str(info['initiativeSkill'])]['name']
        desc=descriptions[hero]
        part=cache/f'{mode}-{i}.mp4'
        if mode=='new':
            start,stop=2,155
            filt=f'crop=720:404:130:128,scale=1080:606:flags=neighbor,pad=1080:670:0:64:0x{teal}'
            rate=40
        else:
            start,stop=0,158
            filt=f'crop=720:404:146:128,pad=720:466:0:62:0x{teal}'
            rate=60
        label=f'{order+1:02}   /   {len(cases):02}'
        vf=filt+','+','.join([draw(title,19,18,24,paper),draw(desc,'(w-text_w)/2+47',19,21,brass),draw(label,'w-text_w-21',20,18,muted)])
        run('-framerate',rate,'-start_number',start,'-i',cache/f'after{i}-%03d.jpg','-vf',vf,'-frames:v',stop-start,*encode,part)
        files.append("file '"+str(part)+"'")
        record.append(dict(hero=hero,label=desc,start=round(frames/rate,3),frames=stop-start,screen=stats['screen'],shots=stats['placed']))
        frames+=stop-start
    listing=cache/f'{mode}.txt'
    listing.write_text('\n'.join(files))
    run('-f','concat','-safe',0,'-i',listing,'-c:v','copy','-movflags','+faststart',out/(mode+'.mp4'))
    (out/(mode+'.json')).write_text(json.dumps(record,indent=2,ensure_ascii=False))
    print(mode,frames,flush=True)
compile_video()
