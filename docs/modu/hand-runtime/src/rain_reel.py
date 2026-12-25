"""Build 沈照红 · 血雨万剑 from a record.py after0 capture.

python -B src/rain_reel.py "$INK_CAPTURE"
Requires imageio-ffmpeg, Playwright and Chrome. No scene recreation or
interpolation. The close-up holds each source frame for four output ticks.
"""
import argparse
import base64
from collections import Counter
import json
from pathlib import Path
import shutil
import subprocess
import tempfile

from imageio_ffmpeg import get_ffmpeg_exe
from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parents[1]
FF = get_ffmpeg_exe()
FPS, SKILL = 60, 100012
# Native playfield coordinates. Apply the same composition to 2x captures.
WIDE = (202, 144, 624, 312)
CLOSE = (274, 144, 552, 276)


def inspect(source):
    data = json.loads((source / 'after0.json').read_text())
    cast = [f for f, skill, *_ in data['casts'] if skill == SKILL]
    waves = [f for f, skill, *_ in data['pulses'] if skill == SKILL]
    contacts = Counter(f for f, skill, *_ in data['contact'] if skill == SKILL)
    damage = Counter(f for f, *_ in data['hp'])
    if len(cast) != 1 or len(waves) != 4 or waves != sorted(set(waves)) or waves[0] <= cast[0]:
        raise ValueError(f'Expected one cast and four successive waves, got {cast}, {waves}')
    if set(contacts) - set(waves) or not contacts or contacts - damage:
        raise ValueError(f'Check the recorded waves, contacts and damage for {SKILL}')
    field = data['rendered'].get('bloodRain')
    if not field or len(field['poses']) < 4 or field['first'] > waves[0] or field['last'] < waves[-1]:
        raise ValueError('The four waves must be visible in the recorded gameplay')
    if len(data['path']) <= waves[-1]:
        raise ValueError('Capture ends before the last wave')
    return cast[0], [dict(frame=f, hits=contacts[f]) for f in waves], len(data['path'])


# Only the title and the event strip are drawn here. The middle is a
# transparent 2:1 window. Both crops scale uniformly inside a 16:10 frame.
HUD = """({cast, waves, fps})=>{
    const c=document.createElement('canvas')
    c.width=1440
    c.height=900
    const g=c.getContext('2d')
    const cream='#fff0da', gold='#efc28a', soft='#bca69a', coral='#ff8d6c'
    const song='Songti SC', sans='PingFang SC'
    const grad=g.createLinearGradient(0,0,c.width,0)
    grad.addColorStop(0,'#391e21')
    grad.addColorStop(.4,'#21191b')
    grad.addColorStop(1,'#17171a')
    function rect(x,y,w,h,color){
        g.fillStyle=color;g.fillRect(x,y,w,h)
    }
    function text(t,x,y,size,color,font=sans,weight=500,align='left'){
        g.textAlign=align;g.fillStyle=color
        g.font=weight+' '+size+'px "'+font+'", serif'
        g.fillText(t,x,y)
    }
    window.card=(frame,mode)=>{
        g.clearRect(0,0,c.width,c.height)
        rect(0,0,1440,84,grad)
        rect(0,804,1440,96,'#211a1c')
        text('墨 渡',38,55,34,gold,song,600)
        rect(145,21,1,42,'#875551')
        text('血雨万剑',176,59,47,cream,song,700)
        rect(395,23,116,39,'#9e3025')
        text('沈 照 红',453,51,24,cream,song,600,'center')
        text('四轮剑雨    ·    每轮 200% 攻击力',552,54,22,soft)
        text(mode,1400,54,27,gold,sans,500,'right')
        const stage=waves.findLastIndex(w=>w.frame<=frame)
        if(mode!=='实战定格'){
            const t=Math.max(0,frame-cast)/fps
            text(frame<cast?'起势':'施放后 '+t.toFixed(2)+' 秒',1105,54,23,soft,sans,500,'right')
            rect(1130,28,1,28,'#674641')
        }
        waves.forEach(({frame:f,hits},i)=>{
            const x=36+i*346, active=stage===i, done=stage>=i
            const tone=active?cream:done?gold:soft
            const next=i===3?f+15:waves[i+1].frame
            const progress=Math.max(0,Math.min(1,(frame-f+1)/(next-f)))
            rect(x,821,330,3,'#62413d')
            if(done)rect(x,820,330*progress,5,active?coral:'#b56a51')
            text('第'+'一二三四'[i]+'轮',x,870,31,tone,song,600)
            text(((f-cast)/fps).toFixed(2)+' 秒',x+113,868,21,active?gold:soft)
            if(done)text('命中 '+hits+' 次',x+325,868,22,active?coral:tone,sans,500,'right')
        })
        return c.toDataURL('image/png').split(',')[1]
    }
}"""


def layer(page, frame, mode):
    return base64.b64decode(page.evaluate('([n,m])=>card(n,m)', [frame, mode]))


def composite(source, page, destination, crop, first, end, repeats, label):
    still = destination.suffix == '.png'
    x, y, w, h = crop
    inputs = []
    for f in range(first, end):
        path = source / f'after0-{f:03d}.jpg'
        if not path.is_file():
            raise FileNotFoundError(path)
        inputs.append(layer(page, f, label))
    # Decode the gameplay once. Enlarge it directly from the native crop.
    filters = (f'[0:v]crop=iw*{w}/1200:ih*{h}/750:iw*{x}/1200:ih*{y}/750:exact=1,'
               'scale=1440:720:flags=lanczos:in_range=pc:in_color_matrix=bt601,'
               'format=rgb24,setsar=1,pad=1440:900:0:84[stage];'
               '[stage][1:v]overlay=format=rgb:shortest=1')
    args = [FF, '-v', 'error', '-xerror', '-threads', '2', '-framerate', str(FPS//repeats),
            '-start_number', str(first), '-start_number_range', '1', '-i', str(source/'after0-%03d.jpg'),
            '-f', 'image2pipe', '-framerate', str(FPS//repeats), '-i', 'pipe:0',
            '-filter_complex_threads', '2']
    if still:
        opts = ['-c:v', 'png', '-pix_fmt', 'rgb24', '-update', '1']
    else:
        filters += (f',tpad=stop_mode=clone:stop_duration=1,fps={FPS},'
                    'scale=out_range=tv:out_color_matrix=bt709,format=yuv420p')
        opts = ['-c:v', 'libx264', '-crf', '13', '-preset', 'fast', '-threads', '4',
                '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
                '-video_track_timescale', '60000']
    subprocess.run([*args,'-filter_complex',filters+'[video]','-map','[video]','-an',
                    '-frames:v',str((end-first)*repeats),*opts,str(destination)],
                   input=b''.join(inputs), check=True)


def build(source, poster):
    cast, waves, total = inspect(source)
    last = waves[-1]['frame']
    poster = min(last+2,total-1) if poster is None else poster
    if not waves[0]['frame'] <= poster < total:
        raise ValueError('Choose a still from the captured sword rain')
    shots = [('full', WIDE, max(0,cast-12), min(total,last+36), 1, '实战原速    1×'),
             ('detail', CLOSE, max(0,cast-6), min(total,last+30), 4, '慢放特写    ¼×')]
    print('Cast',cast,'waves',waves,'poster',poster,flush=True)
    with tempfile.TemporaryDirectory() as temp:
        folder = Path(temp)
        still, movie = folder/'blood-rain.png', folder/'blood-rain.mp4'
        parts, frames = [], 0
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel='chrome')
            page = browser.new_page()
            page.evaluate(HUD,dict(cast=cast,waves=waves,fps=FPS))
            composite(source,page,still,CLOSE,poster,poster+1,1,'实战定格')
            for name,crop,first,end,repeats,label in shots:
                count = (end-first)*repeats
                print(f'{name}  frames {first}–{end-1}  {count/FPS:.2f}s',flush=True)
                composite(source,page,folder/f'{name}.mp4',crop,first,end,repeats,label)
                parts.append(f"file '{name}.mp4'\nduration {count/FPS:.9f}\n")
                frames += count
            browser.close()
        (folder/'list.txt').write_text(''.join(parts))
        subprocess.run([FF,'-v','error','-xerror','-f','concat','-i',str(folder/'list.txt'),
                        '-c','copy','-movflags','+faststart',str(movie)],check=True)
        stats = subprocess.check_output([FF,'-v','error','-xerror','-i',str(movie),'-progress','pipe:1',
                                         '-fps_mode','passthrough','-f','null','-'],text=True)
        last_stats = dict(line.split('=',1) for line in stats.splitlines() if '=' in line)
        if int(last_stats['frame']) != frames or abs(int(last_stats['out_time_us'])-frames*1e6/FPS)>2:
            raise ValueError('Unexpected video frame count or duration')
        for path in (movie,still):
            shutil.move(path, OUT/path.name)
        print(f'{frames} frames, {frames/FPS:.3f}s, {FPS} fps')


if __name__ == '__main__':
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('capture', type=Path)
    args.add_argument('--poster-frame', type=int)
    opts = args.parse_args()
    build(opts.capture, opts.poster_frame)
