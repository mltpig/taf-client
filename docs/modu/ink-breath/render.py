"""Label captured frames outside the arena. Audio uses the engine's recorded cue times and volumes."""
import json,os,subprocess,sys,wave
from pathlib import Path
import numpy as np
from imageio_ffmpeg import get_ffmpeg_exe
out=Path(__file__).resolve().parent
root=out.parents[2]
cache=Path(os.environ['INK_CAPTURE'])
font=os.getenv('INK_FONT','/System/Library/Fonts/STHeiti Medium.ttc')
paper='F3E5C8'
brass='F9B960'
muted='98A9A6'
teal='101E24'
read=lambda p:json.loads(p.read_text())
ff=get_ffmpeg_exe()
def run(*args):
    subprocess.run([ff,'-y','-loglevel','error',*map(str,args)],check=True)
def draw(text,x,y,size,color=paper,when='1'):
    return f"drawtext=fontfile='{font}':text='{text}':fontsize={size}:fontcolor=0x{color}:x={x}:y={y}:enable='{when}'"
def box(x,y,w,h,color,when='1'):
    return f"drawbox=x={x}:y={y}:w={w}:h={h}:color=0x{color}:t=fill:enable='{when}'"
def audio(events,frames,rate):
    step=24000//rate
    mix=np.zeros(frames*step)
    for idx,key,gain in events:
        with wave.open(str(root/'assets/resources/inkFx/foley'/(key+'.wav')),'rb') as f:
            assert f.getframerate()==24000 and f.getnchannels()==1
            voice=np.frombuffer(f.readframes(f.getnframes()),dtype='<i2')
            part=mix[idx*step:idx*step+len(voice)]
            part+=voice[:len(part)]*gain
    mix[-900:]*=np.linspace(1,0,900)
    file=cache/'cues.wav'
    with wave.open(str(file),'wb') as f:
        f.setparams((1,2,24000,0,'NONE',''))
        f.writeframes(np.int16(np.tanh(mix/24000)*28500).tobytes())
    return file
encode=['-c:v','libx264','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart']
aac=['-c:a','aac','-b:a','112k','-movflags','+faststart']
def roster():
    report_dir=Path(os.getenv('INK_REPORT',out))
    heroes=read(root/'assets/resources/json/static_hero.json')
    skills=read(root/'assets/resources/json/static_skill.json')
    events=[]
    clips=[]
    for i,g in enumerate(read(report_dir/'roster.json')):
        logfile=read(cache/f'after{i}.json')
        events.extend([[frame+i*300,k,v] for frame,k,v in logfile['clips']])
        filters=[f'pad=896:572:16:50:0x{teal}',draw('墨渡',21,13,24,brass),
                 draw('三十二侠客  /  普攻与招式',98,18,17),draw(f'第 0{i+1} 组   /   08',731,18,17,muted)]
        for j,h in enumerate(g['ids']):
            role=heroes[str(h)]
            skill=skills[str(role['initiativeSkill'])]['name']
            start=0 if j==0 else 9+63*j
            end=299 if j==3 else 9+63*(j+1)-1
            active=f'between(n,{start},{end})'
            x=16+216*j
            filters.extend([box(x+3,489,210,69,'20353B',active),box(x+3,489,210,3,brass,active),
              draw(str(j+1),x+22,510,28,'667774'),draw(str(j+1),x+22,510,28,brass,active),
              draw(role['name'],x+58,501,19),draw(skill,x+58,532,17,muted),draw(skill,x+58,532,17,brass,active)])
        segment=cache/f'row-{i}.mp4'
        run('-framerate',40,'-i',cache/f'after{i}-%03d.jpg','-vf',','.join(filters),*encode,segment)
        clips.append("file '"+str(segment)+"'")
    listing=cache/'clips.txt'
    listing.write_text('\n'.join(clips))
    run('-f','concat','-safe','0','-i',listing,'-i',audio(events,2400,40),'-c:v','copy',*aac,report_dir/'roster.mp4')
def duet():
    # Identical frame counts and crops on each side. No frame interpolation.
    for n,name,frames,area,width,height,title,desc in [
       (0,'thermal',360,'crop=800:374:28:156',800,374,'流火与落霜','火气上卷     ·     寒气落地散开'),
       (2,'gold',150,'crop=488:308:332:0,scale=732:462:flags=lanczos',732,462,'金甲镇渡','金雾收拢     ·     五指一现即散')]:
        width2=width*2+48
        filters=[f'pad={width2}:{height+108}:16:54:0x{teal}',
                 draw('墨渡   /   '+title,24,17,23,brass),draw(desc,'(w-text_w)/2',19,20),
                 draw('实战回放   × 0.5','w-text_w-24',20,18,muted),
                 draw('调整前',f'{16+width//2}-text_w/2',height+71,20,muted),
                 draw('气化后',f'{32+width+width//2}-text_w/2',height+71,20,brass)]
        vf=f'[0:v]{area},pad=iw+16:ih:0:0:0x{teal}[a];[1:v]{area}[b];[a][b]hstack=inputs=2:shortest=1,'+','.join(filters)
        record=read(cache/('after.json' if n==0 else 'after-gold.json'))
        run('-framerate',30,'-i',cache/f'before{n}-%03d.jpg','-framerate',30,'-i',cache/f'after{n}-%03d.jpg',
            '-i',audio(record['clips'],frames,30),'-filter_complex',vf,*encode,*aac,out/(name+'-compare.mp4'))
if __name__=='__main__':
    {'roster':roster,'compare':duet}[sys.argv[1]]()
