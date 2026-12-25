"""python -B src/ultimate_reel.py "$INK_CAPTURE" [--assets BUILD/assets] [--check]

Cut the 19 after*.jpg takes from record.py at their original 60 Hz.
The colour strip is a legend. No colour change is applied to the footage.
Requires Chrome, Playwright and imageio-ffmpeg.
"""
import argparse
import base64
import json
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

from imageio_ffmpeg import get_ffmpeg_exe
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT.parents[2] / 'assets'
FF, FPS = get_ffmpeg_exe(), 60
# Alternate warm and cool paintings. Keep each actor on screen continuously.
ORDER = (10001, 10018, 10002, 10007, 10021, 10017, 10003, 10025, 10009, 10011,
         10010, 10006, 10023, 10030, 10024, 10004, 10019, 10027, 10029)
NAMES = dict(rouge='胭脂红', honey='琥珀金', cobalt='钴蓝', iris='藤紫', vermilion='朱橙',
             kingfisher='翠绿', lagoon='湖蓝', glacier='冰蓝', wine='绛红', marigold='明黄',
             lapisBlue='宝蓝', bronze='赤金', plum='梅紫', steel='钢青', malachite='竹青',
             persimmon='柿红', inkBlue='藏青', redGold='绯金', sakura='桃粉')
# Native playfield positions in a 1200 × 750 capture. All crops are 32:17.
# Keep the sky in tall shots and allow more room for off-axis laser targets.
CAMERA = {
    'dharma': (250,144,544),
    'bloodRain': (280,144,544), 'altar': (280,144,544), 'storm': (280,144,544),
    'laser': (186,147,640), 'cross': (186,147,640), 'delayCut': (186,147,640),
    'brush': (240,144,576), 'snow': (250,148,576), 'sickle': (270,144,544),
    'rain': (274,144,544), 'rift': (278,144,544), 'grasp': (278,144,544),
}


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def model(assets):
    source = (assets/'scripts/app/model/SmithFrames.ts').read_text(encoding='utf-8')
    def table(name):
        line = next(s for s in source.splitlines() if s.startswith('export const '+name))
        return json.loads(line.split('=',1)[1].rstrip(';'))
    return table('clipColors'), table('shades')


def plan(source, assets):
    res = assets/'resources'
    heroes, skills, native, roster = (read(res/'json'/f'{name}.json') for name in
        ('static_hero','static_skill','modu_native','modu_roster'))
    ids = sorted(heroes, key=int)
    released = {int(k) for k, v in roster.items() if v.get('ultimate')}
    if released != set(ORDER) or len(ORDER) != len(released):
        raise ValueError('Expected one take for each released hero')
    tones, palettes = model(assets)
    families = read(ROOT/'src/colours.json')['families']
    shots, builds = [], set()
    for slot in ORDER:
        key = str(slot)
        row, case = roster[key], ids.index(key)
        hero = heroes[str(row.get('costume', slot))]
        skill, clip = row['ultimate']
        title = native['moves'].get(str(skill),{}).get('name') or skills[str(skill)]['name']
        take = read(source/f'after{case}.json')
        builds.add(take['frameTableHash'])
        normal = families[str(take['runtimeNormal'])]
        tone = tones[clip]
        if tone != tones[normal['hit']] or tone != tones[normal['jet']]:
            raise ValueError(f"{slot} {clip}: the ultimate and basic attacks use different palettes")
        seen = take['palette']
        rgb = [(palettes[tone][3] >> shift) & 255 for shift in (16,8,0)]
        if (seen['normal'] != tone or seen['major'] != tone or seen['main'] != clip
                or seen['parts'].get(clip) != tone or seen['shades'] != palettes[tone]
                or seen['contactRgb'] != rgb):
            raise ValueError(f'{slot}: recording and source colours disagree')
        ramp = ['#%06x' % c for c in palettes[tone]]
        portrait = (res/'icon/hero'/f"{hero['res']}.png").read_bytes()
        cast = [f for f, k, *_ in take['casts'] if k == skill]
        art = take['rendered'].get(clip)
        if len(cast)!=1 or not art or len(art['poses'])<2:
            raise ValueError(f'{slot}: missing cast or visible {clip} frames')
        # Include the last visible secondary attack, e.g. the fifth sweep,
        # arrows in flight and the impact after the central sword falls.
        first = max(0,cast[0]-16)
        last = max(v['last'] for k,v in take['rendered'].items() if k not in (normal['jet'],normal['hit']))
        end = min(len(take['path']), max(cast[0]+88,last+10))
        if not first <= art['first'] <= art['last'] <= last < end:
            raise ValueError(f'{slot}: incomplete action')
        for f in range(first,end):
            path = source/f'after{case}-{f:03d}.jpg'
            if not path.is_file() or not path.stat().st_size:
                raise FileNotFoundError(path)
        shots.append(dict(case=case, first=first, frames=end-first, clip=clip,
                          name=hero['name'], title=title, colour=NAMES[tone], shades=ramp,
                          face='data:image/png;base64,'+base64.b64encode(portrait).decode()))
    if len(builds)!=1 or len({s['colour'] for s in shots})!=len(ORDER):
        raise ValueError('Check the capture build and the 19 signature colours')
    return shots


# The portrait and the pigment samples live below the footage.
CARD = """async ({name, title, colour, shades, face, number, total})=>{
    const c=document.createElement('canvas')
    c.width=1280
    c.height=120
    const g=c.getContext('2d')
    const ink='#111c21',paper='#fff2d9',gold='#e1bd80',muted='#a7b6b6'
    const image=new Image()
    image.src=face
    await image.decode()
    function label(s,x,y,size,tint,font='Songti SC',weight=600,align='left'){
        g.fillStyle=tint
        g.font=weight+' '+size+'px "'+font+'",serif'
        g.textAlign=align
        g.fillText(s,x,y)
    }
    function line(x){g.fillStyle='#637173';g.fillRect(x,44,1,38)}
    const wash=g.createLinearGradient(0,0,830,0)
    wash.addColorStop(0,shades[0])
    wash.addColorStop(1,ink)
    g.fillStyle=wash
    g.fillRect(0,0,c.width,c.height)
    g.fillStyle=shades[2]
    g.fillRect(0,0,c.width,4)
    g.imageSmoothingQuality='high'
    g.drawImage(image,24,13,96,96)
    label(name,144,75,32,shades[5])
    line(269)
    label(title,300,79,45,paper)
    // Five adjacent swatches use the exact mid-tones from SmithFrames.
    g.save()
    g.translate(692,51)
    g.transform(1,0,-.3,1,0,0)
    for(let i=0;i<5;i++){
        g.fillStyle=shades[i+1]
        g.fillRect(i*24,0,22,25)
    }
    g.restore()
    label(colour,832,73,26,shades[5])
    label('墨 渡',1018,75,30,gold)
    line(1112)
    label(String(number).padStart(2,'0'),1140,75,32,paper,'PingFang SC',500)
    label('/  '+total,1191,73,23,muted,'PingFang SC',400)
    return c.toDataURL('image/png').split(',')[1]
}"""


def encode(source, shot, card, destination):
    x,y,w = CAMERA.get(shot['clip'], (288,166,512))
    h = w*17//32
    count = shot['frames']
    # Match cuts, no fades, no interpolation. The moving four-pixel accent
    # uses the source clock and stays outside the game canvas.
    graph = (f'[0:v]crop={w}:{h}:{x}:{y}:exact=1,scale=1280:680:flags=lanczos:'
             'in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,'
             'format=yuv420p,setsar=1,pad=1280:800:0:0[stage];'
             '[1:v]scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p[legend];'
             '[stage][legend]overlay=0:680:repeatlast=1[card];'
             f"color=c=0x{shot['shades'][3][1:]}:s=1280x4:r={FPS}[progress];"
             f'[card][progress]overlay=x=-1280+(t*{FPS}+1)*1280/{count}:y=680[out]')
    subprocess.run([FF,'-v','error','-xerror','-framerate',str(FPS),'-start_number',str(shot['first']),
                    '-start_number_range','1','-threads','2','-i',str(source/f"after{shot['case']}-%03d.jpg"),
                    '-f','image2pipe','-i','pipe:0','-filter_complex_threads','2',
                    '-filter_complex',graph,'-map','[out]','-frames:v',str(count),
                    '-fps_mode','passthrough','-an','-c:v','libx264','-threads','4','-preset','fast',
                    '-crf','14','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
                    '-video_track_timescale','60000',str(destination)],input=card,check=True)


def verify(movie, frames):
    run = subprocess.run([FF,'-v','info','-xerror','-i',str(movie),'-vf','showinfo',
                          '-fps_mode','passthrough','-f','null','-'],check=True,text=True,stderr=subprocess.PIPE)
    ticks = [int(t) for t in re.findall(r'\bn:\s*\d+\s+pts:\s*(\d+)',run.stderr)]
    if 'time_base: 1/60000' not in run.stderr or ticks != list(range(0,frames*1000,1000)):
        mismatch=next(((n,t) for n,t in enumerate(ticks) if n*1000!=t),None)
        raise ValueError(f'Expected {frames} ticks at 1000/60000, got {len(ticks)}, first mismatch {mismatch}')


def build(source, assets, check=False):
    shots = plan(source,assets)
    duration = sum(s['frames'] for s in shots)
    print(f'{len(shots)} heroes, {duration} frames, {duration/FPS:.2f}s',flush=True)
    if not 30*FPS <= duration <= 45*FPS:
        raise ValueError('Check the selected clip lengths')
    if check:
        return
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        parts, frame = [], 0
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel='chrome')
            page = browser.new_page()
            for i,shot in enumerate(shots,1):
                info = dict(shot,number=i,total=len(shots))
                print(f"{frame/FPS:5.2f}s  {shot['name']} · {shot['title']}  {shot['colour']}",flush=True)
                card = base64.b64decode(page.evaluate(CARD,info))
                encode(source,shot,card,folder/f'{i}.mp4')
                # Concat demuxer tracks absolute positions in microseconds.
                # Round boundaries once to avoid accumulating per-cut drift.
                micros=round((frame+shot['frames'])*1e6/FPS)-round(frame*1e6/FPS)
                parts.append(f"file '{i}.mp4'\nduration {micros}us\n")
                frame += shot['frames']
            browser.close()
        movie = folder/'ultimates.mp4'
        (folder/'list.txt').write_text(''.join(parts))
        subprocess.run([FF,'-v','error','-xerror','-f','concat','-i',str(folder/'list.txt'),
                        '-c','copy','-movflags','+faststart',str(movie)],check=True)
        verify(movie, duration)
        shutil.move(movie, ROOT/movie.name)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('capture',type=Path)
    parser.add_argument('--assets',type=Path,default=ASSETS)
    parser.add_argument('--check',action='store_true')
    args = parser.parse_args()
    build(args.capture,args.assets,args.check)
