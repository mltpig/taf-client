"""python -B src/pace_reel.py "$INK_CAPTURE" after record.py has captured both builds.

One 60 Hz game tick per output frame, including across cuts. The two windows
share one crop, one starting frame and one frame count. No audio is recorded.
Requires imageio-ffmpeg, Playwright and Chrome.
"""
import argparse
import base64
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

from imageio_ffmpeg import get_ffmpeg_exe
from playwright.sync_api import sync_playwright

from replay import FPS, FRAMES, ROOT, collect, read, require


# Hero slot and exclusive end. Start from game frame zero so that even a
# first-frame line before a long attack wind-up is shown in both windows.
SHOTS = (
    (10002, 142), (10021, 128), (10006, 144), (10011, 110),
    (10001, 126), (10010, 106), (10024, FRAMES),
)
FRAMING = 'crop=496:300:318:154,scale=744:450:flags=lanczos:in_range=pc:out_range=tv:' \
          'in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p'
FILTER = (f'[0:v]{FRAMING},pad=1536:696:18:98[left];[1:v]{FRAMING}[right];'
          '[left][right]overlay=774:98[pair];'
          '[2:v]scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuva420p[card];'
          '[pair][card]overlay=0:0:repeatlast=1[view];'
          f'color=c=0xfff6db:s=4x50:r={FPS},split=2[p][q];'
          '[view][p]overlay=x=94+t*{travel}:y=558[leftcursor];'
          '[leftcursor][q]overlay=x=850+t*{travel}:y=558[out]')
FF = get_ffmpeg_exe()

# The card has two transparent windows. Chapter labels stay off the playfield.
CARD = """({index, names, title, tracks, frames, advance, rift})=>{
    const c=document.createElement('canvas')
    c.width=1536
    c.height=696
    const g=c.getContext('2d')
    const ink='#13282c',gold='#ebc17a',white='#fff3da',aqua='#88dfcd',muted='#90aaa6'
    function rect(x,y,w,h,col){g.fillStyle=col;g.fillRect(x,y,w,h)}
    function text(t,x,y,size,col,font='PingFang SC',weight=500,align='left'){
        g.font=weight+' '+size+'px "'+font+'", sans-serif'
        g.fillStyle=col
        g.textAlign=align
        g.fillText(t,x,y)
    }
    rect(0,0,c.width,c.height,ink)
    text('墨 渡',24,43,32,gold,'Songti SC',600)
    rect(126,16,1,30,'#697d76')
    text(title,150,43,33,white,'Songti SC',600)
    text('普攻首条连线提前 '+advance+' 帧，命中时刻相同',590,41,23,aqua)
    text('实战原速    1×    /    每秒 60 帧',1512,41,21,white,'PingFang SC',500,'right')
    for (let i=0;i<2;i++){
        const x=18+i*756, tone=i?aqua:gold
        rect(x,61,744,37,i?'#20403e':'#323933')
        rect(x,61,5,37,tone)
        const label=i?'新版   ·   起手即连线':'旧版   ·   命中时连线'
        const hue=rift?(i?'   /   绿色瘴气':'   /   紫色瘴气'):''
        text(label+hue,x+372,88,24,tone,'PingFang SC',600,'center')
        g.clearRect(x,98,744,450)
        tracks[i].forEach((ticks,lane)=>{
            const y=570+lane*27, color=lane?white:tone
            text(lane?'命中':'连线',x+8,y+7,19,color)
            rect(x+78,y-1,648,2,'#466564')
            for (const f of ticks){
                const at=x+78+Math.round(f*648/(frames-1))
                rect(at-5,y-7,10,14,color)
            }
        })
    }
    names.forEach((name,i)=>{
        const x=18+216*i,on=index===i,tone=on?gold:muted
        rect(x,626,204,on?4:1,on?gold:'#415b57')
        text('0'+(i+1),x+8,669,18,tone)
        text(name,x+47,670,25,on?white:muted,'Songti SC',600)
    })
    return c.toDataURL().split(',')[1]
}"""


def timing(source, row, end):
    """Derive the chapter labels and both timelines from the captured events."""
    old, new = [read(source / f"{side}{row['case']}.json") for side in ('before', 'after')]
    hits = [f for f, key, *_ in new['contact'] if key == row['normalId']]
    groups = sorted(set(hits))
    require(old['cuts'] == new['cuts'] == hits, f"{row['hero']}: changed cut times")
    require(old['threads'] == groups and new['threads'] == new['lifts'] == old['lifts'],
            f"{row['hero']}: expected contact lines before and wind-up lines after")
    for take in (old,new):
        require(take['rendered'][row['wave']]['first'] == take['threads'][0],
                f"{row['hero']}: first line not visible on time")
    lead = old['threads'][0] - new['threads'][0]
    require(lead > 0 and groups[0] < end, f"{row['hero']}: missing visible lead")
    rift = row['id'] == 10024
    if rift:
        require((old['riftTone'],new['riftTone']) == ('violet','malachite'),
                'Expected purple and green versions of 四叠瘴')
    tracks = [[[f for f in lane if f < end] for lane in (take['threads'], groups)]
              for take in (old, new)]
    title = row['hero'] + '   ·   ' + (row['name'] if rift else row['family'])
    return dict(title=title, rift=rift, frames=end, advance=lead, tracks=tracks)


def cards(source, folder, rows):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        page = browser.new_page()
        names = [rows[hid]['hero'] for hid, _ in SHOTS]
        for i, (hid, end) in enumerate(SHOTS):
            row = rows[hid]
            data = page.evaluate(CARD, dict(index=i, names=names, **timing(source, row, end)))
            (folder / f"{row['case']}.png").write_bytes(base64.b64decode(data))
        browser.close()


def encode(source, folder, case, end):
    require(1 < end <= FRAMES, f'Invalid end frame for case {case}')
    inputs = []
    for side in ['before', 'after']:
        for frame in range(end):
            path = source / f'{side}{case}-{frame:03d}.jpg'
            require(path.is_file() and path.stat().st_size, f'Missing source {path}')
        inputs.extend(['-framerate', str(FPS), '-start_number', '0', '-start_number_range',
                       '1', '-threads', '2', '-i', str(source / f'{side}{case}-%03d.jpg')])
    subprocess.run([FF, '-v', 'error', '-xerror', *inputs, '-i', str(folder / f'{case}.png'),
                    '-filter_complex_threads', '2', '-filter_complex', FILTER.format(travel=648*FPS/(end-1)),
                    '-map', '[out]', '-frames:v', str(end), '-fps_mode', 'passthrough', '-an',
                    '-c:v', 'libx264', '-threads', '4', '-preset', 'fast', '-crf', '15',
                    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
                    '-video_track_timescale', '60000', str(folder / f'{case}.mp4')], check=True)


def verify(movie, frames):
    proc = subprocess.run([FF, '-v', 'info', '-xerror', '-i', str(movie), '-vf', 'showinfo',
                           '-fps_mode', 'passthrough', '-f', 'null', '-'],
                          check=True, text=True, stderr=subprocess.PIPE)
    pts = [int(n) for n in re.findall(r'\bn:\s*\d+\s+pts:\s*(\d+)', proc.stderr)]
    require('time_base: 1/60000' in proc.stderr and pts == [i*60000//FPS for i in range(frames)],
            f'Check cadence or frame count, decoded {len(pts)} of {frames}')


def build(source):
    # Use the same checks as the full replay, including hit frames, shot
    # trajectories, camera size and all five sword pulses.
    rows = {r['id']: r for r in collect(source, rehearsal=False, pace=True)}
    with tempfile.TemporaryDirectory() as temp:
        folder = Path(temp)
        cards(source, folder, rows)
        frames, parts = 0, []
        for hid, end in SHOTS:
            case = rows[hid]['case']
            print(f"{frames/FPS:5.2f}s  {rows[hid]['hero']}  0–{end-1}", flush=True)
            encode(source, folder, case, end)
            parts.append(f"file '{case}.mp4'\nduration {end/FPS:.9f}\n")
            frames += end
        (folder / 'parts.txt').write_text(''.join(parts))
        movie = folder / 'pace.mp4'
        subprocess.run([FF, '-v', 'error', '-xerror', '-f', 'concat', '-i', str(folder / 'parts.txt'),
                        '-c', 'copy', '-movflags', '+faststart', '-video_track_timescale', '60000',
                        str(movie)], check=True)
        verify(movie, frames)
        shutil.move(movie, ROOT / movie.name)
        print(f'{frames} frames at {FPS} fps, {frames/FPS:.3f}s')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('capture', type=Path)
    build(parser.parse_args().capture)
