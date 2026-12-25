"""Build the local comparison from record.py (solo.py FULL_STAGE=1 REVIEW_FRAMES=164).

export INK_CAPTURE=/tmp/captures
INK_BEFORE=http://127.0.0.1:18773 python src/record.py before
INK_AFTER=http://127.0.0.1:18774 python src/record.py after
python src/replay.py "$INK_CAPTURE"                   # verify first, then publish
python src/replay.py "$INK_CAPTURE" --check           # compare event logs only
python src/replay.py --verify                         # recheck published files
python src/replay.py "$INK_CAPTURE" --before-only --out /tmp/ensemble-test
Requires imageio-ffmpeg, Pillow, Playwright and Chrome.
"""
import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TABLES = ROOT.parents[2] / 'assets/resources/json'
CASES = (0, 1, 2, 3, 5, 6, 8, 9, 10, 15, 16, 17, 19, 21, 22, 23, 25, 27, 28)
FPS, FRAMES = 60, 164
X, Y, W, H = 8, 144, 820, 422  # visible playfield, no HUD or sidebar
CHECKS = ('casts', 'support', 'contact', 'bullets', 'hp', 'supplement', 'hits', 'path',
          'pulses', 'angles', 'directions')
FAMILY = {'crescent-sword-wave': '月波形态剑气', 'calligraphy-dry-brush-slash': '飞白干刷斩',
          'homing-arcane-arrows': '魔法球', 'void-rift-slash': '空间次元斩击'}


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def digest(data):
    return hashlib.sha256(data).hexdigest()


def require(ok, message):
    if not ok:
        raise ValueError(message)


def difference(a, b, path):
    """Locate the first differing frame, target and coordinate, not just a failed digest."""
    if isinstance(a, list) and isinstance(b, list):
        for i, (u, v) in enumerate(zip(a, b)):
            if u != v:
                return difference(u, v, f'{path}[{i}]')
        return f'{path}: lengths {len(a)} vs {len(b)}'
    if isinstance(a, dict) and isinstance(b, dict):
        for k in sorted(set(a) | set(b)):
            if a.get(k) != b.get(k):
                return difference(a.get(k), b.get(k), f'{path}.{k}')
    return f'{path}: {a!r} vs {b!r}'


def moments(row, event):
    main = row['skillId']
    cast = next(v[0] for v in event['casts'] if v[1] == main)
    marks = {cast: '施放'}
    if row['normalId']:
        auto = event['rendered'].get(row['wave'])
        require(auto and auto['poses'], f"{row['hero']}: no visible basic attack")
        marks[auto['first']] = '普攻'
        hit = next((v for v in event['contact'] if v[1] == row['normalId']), None)
        if hit:
            marks.setdefault(hit[0], '普攻击中')
    art = event['rendered'][row['clip']]
    require(art['poses'], f"{row['hero']}: empty primary clip")
    contacts = sorted({f for f, skill, *_ in event['contact'] if skill == main})
    if contacts:
        marks.setdefault(contacts[0], '首次接触')
        if len(contacts) > 2:
            marks.setdefault(contacts[len(contacts)//2], '连击')
        if len(contacts) > 1:
            marks.setdefault(contacts[-1], '末次接触')
    # Even buffs have a rendered animation. Do not invent a hit for them.
    mid = (art['first'] + art['last']) // 2
    if len(marks) < 5 and all(abs(mid - t) >= 5 for t in marks):
        marks[mid] = '招式中段'
    if all(abs(art['last'] - t) >= 5 for t in marks):
        marks[art['last']] = '收势'
    return [[label, f] for f, label in sorted(marks.items())]


def collect(folder, rehearsal):
    heroes, skills = (read(TABLES / ('static_' + k + '.json')) for k in ['hero', 'skill'])
    atlas = read(ROOT / 'atlas.json')
    ids = sorted(heroes, key=int)
    roster = (ROOT.parents[2] / 'assets/scripts/app/model/SmithRoster.ts').read_text()
    primary = {int(s): clip for s, clip in re.findall(r"\[\s*(\d+),\s*'(\w+)'\]", roster)}
    require(set(primary) == {heroes[ids[i]]['initiativeSkill'] for i in CASES},
            'Solo cases and released skill roster disagree')
    rows, errors = [], []
    for case in CASES:
        hero = heroes[ids[case]]
        main, normal = hero['initiativeSkill'], hero['normalSkill']
        clip = primary[main]
        title = f"{hero['name']} · {skills[str(main)]['name']}"
        old = read(folder / f'before{case}.json')
        new = old if rehearsal else read(folder / f'after{case}.json')
        for label, event in [('before', old), ('after', new)]:
            require(event['size'] == [1200, 750] and len(event['path']) == FRAMES,
                    f'{title} {label}: expected {FRAMES} full camera frames')
            require(len(event['hp']) == event['hits'] and not event.get('bad'),
                    f'{title} {label}: incorrect ink-hit notifications')
        for key in CHECKS:
            if old[key] != new[key]:
                errors.append(difference(old[key], new[key], f'{title}.{key}'))
        if clip not in new['rendered']:
            errors.append(f'{title}: missing primary clip {clip}')
            continue
        wave = ('wave_red' if normal == 100011 else 'wave_' + str(normal)) if normal else None
        style = FAMILY[atlas[wave]['source']] if normal and not rehearsal else ''
        row = dict(id=hero['id'], case=case, hero=hero['name'], skillId=main,
                   name=skills[str(main)]['name'], normalId=normal, family=style, clip=clip, wave=wave,
                   movie=f"movies/{hero['id']}.mp4", hits=new['hits'], bullets=new['bullets'],
                   casts=new['casts'], hp=new['hp'], supplement=new['supplement'],
                   angles=new['angles'], directions=new['directions'], pulses=new['pulses'],
                   contact=new['contact'], support=new['support'], positions=sum(map(len, new['path'])),
                   pathSHA256={k: digest(json.dumps(e['path']).encode())
                               for k, e in [('before', old), ('after', new)]},
                   alignment=new['alignment'], render={k: e['rendered'][clip] for k, e in
                                                      [('before', old), ('after', new)]},
                   eventSHA256={k: digest(json.dumps([e[key] for key in CHECKS],
                                                     sort_keys=True).encode())
                                for k, e in [('before', old), ('after', new)]})
        row['marks'] = moments(row, new)
        row['paintChecks'] = {k: v.get('paintChecks') for k, v in [('before', old), ('after', new)]}
        if wave:
            row['basic'] = new['rendered'][wave]
        row['changedClips'] = sorted(k for k in set(old['rendered']) | set(new['rendered'])
                                     if old['rendered'].get(k) != new['rendered'].get(k))
        if row['render']['before'] != row['render']['after']:
            a, b = row['render']['before'], row['render']['after']
            print(title, clip, 'visible poses added', sorted(set(b['poses']) - set(a['poses'])),
                  'removed', sorted(set(a['poses']) - set(b['poses'])), flush=True)
        if row['eventSHA256']['before'] != row['eventSHA256']['after']:
            errors.append(f'{title}: event serialization differs')
        rows.append(row)
    require(not errors, '\n'.join(errors))
    if not rehearsal:
        require({r['family'] for r in rows if r['normalId']} == set(FAMILY.values()),
                'Expected four basic attack styles in new captures')
    print('before-only rehearsal' if rehearsal else 'Matched ' + ', '.join(CHECKS),
          len(rows), 'heroes,', sum(r['hits'] for r in rows), 'ink-hit,',
          sum(r['positions'] for r in rows), 'monster positions', flush=True)
    return rows


def encode(folder, stage, row, rehearsal, crf):
    from imageio_ffmpeg import get_ffmpeg_exe
    from PIL import Image, ImageChops
    src = ['before', 'before' if rehearsal else 'after']
    case = row['case']
    movie = stage / row['movie']
    # Compare pixels in the playfield itself. A changed HUD alone cannot pass.
    if not rehearsal:
        def delta(i):
            crops = []
            for prefix in src:
                with Image.open(folder / f'{prefix}{case}-{i:03}.jpg') as im:
                    require(im.size == (1200, 750), f'{prefix}{case}: wrong JPEG size')
                    crops.append(im.crop((X, Y, X + W, Y + H)))
            hist = ImageChops.difference(*crops).convert('L').histogram()
            return sum(hist[12:])
        art = row['render']['after']
        frames = range(art['first'], art['last'] + 1, 3)
        score, peak = max((delta(i), i) for i in frames)
        require(score > 0, f"{row['name']}: both sides show the same playfield")
        row['sampleChange'] = dict(frame=peak, pixelsWithWeightedRGBDistanceAtLeast12=score)
        # Show an actual large visual difference as a still without inventing a hit.
        if all(abs(f - peak) > 2 for _, f in row['marks']):
            row['marks'].append(['对照帧', peak])
            row['marks'].sort(key=lambda cue: cue[1])
    command = [get_ffmpeg_exe(), '-hide_banner', '-loglevel', 'error', '-xerror', '-y']
    for side in src:
        for i in range(FRAMES):
            require((folder / f'{side}{case}-{i:03}.jpg').is_file(), f'Missing {side}{case} frame {i}')
        command += ['-threads', '2', '-framerate', str(FPS), '-start_number', '0',
                    '-i', str(folder / f'{side}{case}-%03d.jpg')]
    crop = f'crop={W}:{H}:{X}:{Y}'
    filters = (f'[0:v]{crop}[a];[1:v]{crop}[b];[a][b]hstack=shortest=1,'
               'scale=out_range=tv:in_range=pc:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p')
    command += ['-filter_complex_threads', '2', '-filter_complex', filters, '-frames:v', str(FRAMES),
                '-an', '-c:v', 'libx264', '-threads', '4', '-preset', 'slow', '-crf', str(crf),
                '-g', '48', '-colorspace', 'bt709', '-color_trc', 'bt709', '-color_primaries', 'bt709',
                '-movflags', '+faststart', str(movie)]
    subprocess.run(command, check=True)
    row['bytes'] = movie.stat().st_size
    row['sha256'] = digest(movie.read_bytes())
    row['crf'] = crf
    print(row['movie'], row['name'], row['bytes'], flush=True)


def page(stage, rows, rehearsal):
    data = dict(rehearsal=rehearsal, fps=FPS, frames=FRAMES, frameBase=0, source=[1200, 750],
                cropXYWH=[X, Y, W, H], sides=['before', 'before' if rehearsal else 'after'],
                framesCompared=0 if rehearsal else len(rows)*FRAMES,
                sourceDescription='项目像素版实战录制' if rehearsal else '左为项目像素版，右为彩墨版。两版均由实战录制。',
                hitsPerSide=sum(row['hits'] for row in rows),
                positionsPerSide=sum(row['positions'] for row in rows),
                eventFields=CHECKS, eventHashFormat='sha256(json.dumps([capture[k] for k in eventFields], sort_keys=True).encode())',
                cases=rows)
    (stage / 'replay.json').write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
    # Embed the small table so file:// works without local HTTP services or fetch.
    fields = ('id', 'hero', 'name', 'normalId', 'family', 'movie', 'hits', 'marks')
    summary = {k: data[k] for k in ['rehearsal', 'fps', 'frames']}
    summary['hiddenNumbers'] = all(all(v is not None for v in row['paintChecks'].values()) for row in rows)
    summary['cases'] = [{k: row[k] for k in fields} for row in rows]
    template = (ROOT / 'index.html').read_text()
    start = '<script id="recordings" type="application/json">'
    before, sep, rest = template.partition(start)
    require(sep and '</script>' in rest, 'Missing replay-data slot')
    html = before + sep + json.dumps(summary, ensure_ascii=False).replace('<', r'\u003c') + rest[rest.index('</script>'):]
    (stage / 'index.html').write_text(html)


def verify(stage):
    from imageio_ffmpeg import get_ffmpeg_exe
    from playwright.sync_api import sync_playwright
    data = read(stage / 'replay.json')
    rows = data['cases']
    require(len(rows) == len(CASES), 'Missing films')
    for row in rows:
        movie = stage / row['movie']
        require(digest(movie.read_bytes()) == row['sha256'], f'{movie}: incorrect digest')
        result = subprocess.run([get_ffmpeg_exe(), '-loglevel', 'error', '-xerror', '-progress',
                                 'pipe:1', '-i', str(movie), '-f', 'null', '-'],
                                capture_output=True, text=True, check=True)
        count = int(re.findall(r'^frame=(\d+)', result.stdout, re.M)[-1])
        require(count == FRAMES and not result.stderr, f'{movie}: incomplete decode ({count})')
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        tab = browser.new_page(viewport={'width': 1366, 'height': 840})
        errors = []
        tab.on('pageerror', lambda e: errors.append(str(e)))
        tab.set_default_timeout(10000)
        tab.goto((stage / 'index.html').as_uri())
        wait = tab.wait_for_function
        wait("!film.paused && film.currentTime > .02")
        tab.click('[data-rate="0.25"]')
        for row in rows:
            tab.click(f"""[data-hero="{row['id']}"]""")
            wait("""path => film.currentSrc.endsWith(path) && film.readyState>=2 && !film.paused &&
                film.currentTime>.01 && film.playbackRate===.25 && film.videoWidth===1640 &&
                film.videoHeight===422 && Math.abs(film.duration*60-164)<.1""", arg=row['movie'])
            tab.click('#marks button:last-of-type')
            frame = row['marks'][-1][1]
            wait("n => !film.seeking && film.paused && Math.floor(film.currentTime*60)===n", arg=frame)
        for key, offset in [('ArrowLeft', -1), ('ArrowRight', 0)]:
            tab.keyboard.press(key)
            wait("n => !film.seeking && +scrub.value===n && Math.floor(film.currentTime*60)===n",
                 arg=frame + offset)
        # Verify decoded presentation timestamps, including boundaries and a GOP crossing.
        tab.evaluate("""async () => {
            for (const n of [0, 43, 47, 48, 49, 163, 162, 84]) {
                const seen = new Promise(resolve =>
                    film.requestVideoFrameCallback((_, data) => resolve(data.mediaTime)))
                seek(n)
                const actual = Math.round(await seen * fps)
                if (actual !== n) throw Error('Expected frame ' + n + ', got ' + actual)
            }
        }""")
        tab.click('[data-rate="0.5"]')
        tab.keyboard.press('Space')
        wait('!film.paused && film.playbackRate===.5')
        tab.click('[data-rate="1"]')
        tab.click('[data-mode="old"]')
        tab.click('[data-mode="new"]')
        tab.set_viewport_size({'width': 375, 'height': 800})
        wait("document.body.scrollWidth<=375 && film.getBoundingClientRect().width>600")
        tab.click('[data-mode="both"]')
        wait("document.body.scrollWidth<=375 && film.getBoundingClientRect().width<=375")
        if not data['rehearsal']:
            for style in [*FAMILY.values(), '无普攻', '全部']:
                tab.get_by_text(style, exact=True).first.click()
                expected = sum(style == '全部' or style == (r['family'] or '无普攻') for r in rows)
                require(tab.locator('[data-hero]:visible').count() == expected, style)
        tab.click('[data-hero="10001"]')
        tab.click('#series')
        wait("film.currentSrc.endsWith('10002.mp4') && !film.paused")
        require(not errors, errors)
        browser.close()
    print('Decoded', FRAMES * len(rows), 'paired frames, verified file:// playback, all heroes,',
          'rates, views, cues, stepping, mobile width and sequence.', flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('frames', nargs='?', default=os.getenv('INK_CAPTURE'))
    parser.add_argument('--out', type=Path, default=ROOT)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument('--before-only', action='store_true')
    modes.add_argument('--check', action='store_true')
    modes.add_argument('--verify', action='store_true')
    args = parser.parse_args()
    dest = args.out.resolve()
    if args.verify:
        verify(dest)
        return
    if not args.frames:
        parser.error('Provide the full-stage frames directory or set INK_CAPTURE.')
    if args.before_only and dest.is_relative_to(ROOT.parents[2]):
        parser.error('A before-only rehearsal requires --out outside this project.')
    folder = Path(args.frames).resolve()
    rows = collect(folder, args.before_only)
    if args.check:
        return
    with tempfile.TemporaryDirectory(prefix='modu-ensemble-') as tmp:
        stage = Path(tmp)
        (stage / 'movies').mkdir()
        with ThreadPoolExecutor(max_workers=2) as workers:
            def transcode(row):
                initial = 19 if args.before_only else 17
                encode(folder, stage, row, args.before_only, row.get('crf', initial - 1) + 1)
            list(workers.map(transcode, rows))
            # Spend bits on line detail without exceeding the 40 MB film budget.
            while sum(r['bytes'] for r in rows) >= 40_000_000:
                costly = sorted(rows, key=lambda r: r['bytes'], reverse=True)[:6]
                list(workers.map(transcode, costly))
        page(stage, rows, args.before_only)
        verify(stage)
        (dest / 'movies').mkdir(parents=True, exist_ok=True)
        for file in [r['movie'] for r in rows] + ['replay.json', 'index.html']:
            shutil.copyfile(stage / file, dest / file)
        print(dest, sum(r['bytes'] for r in rows), 'bytes')


if __name__ == '__main__':
    main()
