"""Build the local comparison from record.py (solo.py FULL_STAGE=1 REVIEW_FRAMES=184).

export INK_CAPTURE=/tmp/captures
INK_BEFORE=http://127.0.0.1:19995 python src/record.py before
INK_AFTER=http://127.0.0.1:19994 python src/record.py after
python src/replay.py "$INK_CAPTURE"                   # verify first, then publish
python src/replay.py "$INK_CAPTURE" --check           # compare event logs only
python src/replay.py --serve                          # http://127.0.0.1:19932/
python src/replay.py --verify                         # recheck published files
python src/replay.py --verify-http                    # recheck the running player
python src/replay.py "$INK_CAPTURE" --before-only --out /tmp/hand-runtime-test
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
FPS, FRAMES = 60, 184
X, Y, W, H = 8, 144, 820, 422  # visible playfield, no HUD or sidebar
FOCUS_X = 230  # same area as the player's optional close-up of the fight
CHECKS = ('casts', 'support', 'contact', 'bullets', 'hp', 'supplement', 'hits', 'path',
          'pulses', 'angles', 'directions', 'inputs', 'ballistics')
FAMILY = {'brush': '飞白干刷斩', 'voidCut': '空间次元斩击'}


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


def cut_summary(event, skill, jet, seal):
    """Lifts drive threads. Damage drives cuts, including repeated damage."""
    landed = [frame for frame, key, *_ in event['contact'] if key == skill]
    times = [frame for frame, key, *_ in event['casts'] if key == skill]
    line, cut = (event['rendered'].get(name) for name in (jet, seal))
    require(times and landed and line and cut, f'{skill}: missing contact, thread or cut')
    require(event['lifts'] == event['threads'] == times and event['cuts'] == landed,
            f'{skill}: threads or strikes mismatch')
    require(line['first'] == times[0] and cut['first'] == landed[0],
            f'{skill}: incorrect thread or cut timing')
    require(line['poses'] and len(cut['poses']) >= 2, f'{skill}: incomplete contact animation')
    placed = event['placed']
    require(placed.get(f'{skill}/swift') == len(times), f'{skill}: duplicate or missing threads')
    require(placed.get(f'{skill}/strike') == len(landed), f'{skill}: cut count differs from contacts')
    return dict(threadFrames=times, liftFrames=event['lifts'], cuts=len(landed),
                firstThread=times[0], first=landed[0], firstCut=cut['first'])


def gusts(event):
    """Five sweeps, one painting per pulse, regardless of crowd size."""
    keys = ['sickle', 'sickle2', 'sickle3', 'sickle4', 'sickle5']
    require(event['placed'].get('100072/sweep') == len(keys), 'Expected five sweeps')
    phases = []
    for key in keys:
        art = event['rendered'].get(key)
        require(art and len(art['poses']) > 1, f'Incomplete sweep animation: {key}')
        require(not phases or phases[-1]['first'] < art['first'], f'Incorrect sweep order: {key}')
        phases.append(dict(clip=key, **art))
    return phases


def moments(row, event):
    main = row['skillId']
    cast = next(v[0] for v in event['casts'] if v[1] == main)
    marks = {cast: '施放'}
    if row['normalId'] and row['wave']:
        auto = event['rendered'].get(row['wave'])
        require(auto and auto['poses'], f"{row['hero']}: no visible basic attack")
        first = auto['first']
        hits = [v for v in event['contact'] if v[1] == row['normalId']]
        if 'cut' in row:
            if first:
                marks.setdefault(first - 1, '抬手前')
            marks[first] = '抬手命中' if hits[0][0] == first else '抬手连线'
            marks.setdefault(hits[0][0], '普攻击中')
            # Keep a useful seek point in close-up if the first random
            # target was outside the visible rectangle of the zoomed view.
            inside = next((f for f, _, x, y in hits if
                           X + FOCUS_X <= 600 + x * 5/6 < X + W and Y <= 375 - y * 5/6 < Y + H), first)
            if inside != hits[0][0]:
                marks.setdefault(inside, '近景命中')
            if inside + 4 < FRAMES:
                marks.setdefault(inside + 4, '斩痕展开')
        else:
            marks[first] = '普攻'
            if hits:
                marks.setdefault(hits[0][0], '普攻击中')
    art = event['rendered'][row['clip']]
    require(art['poses'], f"{row['hero']}: empty primary clip")
    contacts = sorted({f for f, skill, *_ in event['contact'] if skill == main})
    if row.get('rain'):
        for numeral, f in zip('一二三四', row['rain']['waves']):
            marks[f] = f'第{numeral}轮'
    elif row.get('sweeps'):
        for numeral, segment in zip('一二三四五', row['sweeps']):
            marks[segment['first']] = f'第{numeral}斩'
    elif contacts:
        marks.setdefault(contacts[0], '首次接触')
        if len(contacts) > 2:
            marks.setdefault(contacts[len(contacts)//2], '连击')
        if len(contacts) > 1:
            marks.setdefault(contacts[-1], '末次接触')
    # Even buffs have a rendered animation. Do not invent a hit for them.
    last = row['sweeps'][-1]['last'] if row.get('sweeps') else art['last']
    mid = (art['first'] + last) // 2
    if len(marks) < 5 and all(abs(mid - t) >= 5 for t in marks):
        marks[mid] = '招式中段'
    if all(abs(last - t) >= 5 for t in marks):
        marks[last] = '片尾' if last == FRAMES - 1 else '收势'
    return [[label, f] for f, label in sorted(marks.items())]


def collect(folder, rehearsal, pace=False):
    heroes, skills = (read(TABLES / ('static_' + k + '.json')) for k in ['hero', 'skill'])
    flights = read(ROOT / 'src/colours.json')['families']
    ids = sorted(heroes, key=int)
    roster = read(TABLES / 'modu_roster.json')
    primary = {v['ultimate'][0]:v['ultimate'][1] for v in roster.values() if v.get('ultimate')}
    moves = read(TABLES / 'modu_native.json')['moves']
    roles = read(ROOT / 'baked.json')['roles']
    require(set(primary) == {heroes[ids[i]]['initiativeSkill'] for i in CASES},
            'Solo cases and released skill roster disagree')
    rows, errors = [], []
    for case in CASES:
        hero = heroes[ids[case]]
        if hero['id'] == 10002:
            hero = dict(hero, name=heroes['10015']['name'])
        main, normal = hero['initiativeSkill'], hero['normalSkill']
        clip = primary[main]
        old = read(folder / f'before{case}.json')
        new = old if rehearsal else read(folder / f'after{case}.json')
        rain = main == 100012 and 'bloodRain' in new['rendered']
        new_move = rain and 'bloodRain' not in old['rendered']
        compare = not pace and not rehearsal and 'palette' in old and 'palette' in new
        if main == 100012 and not rain:
            clip = 'lance'
        name = (moves.get(str(main),{}).get('name') if main != 100012 or rain else None) or skills[str(main)]['name']
        title = f"{hero['name']} · {name}"
        normal = new.get('runtimeNormal', normal)
        require(normal == old.get('runtimeNormal', hero['normalSkill']), f'{title}: different basic attacks')
        for label, event in [('before', old), ('after', new)]:
            require(event['size'] == [1200, 750] and len(event['path']) == FRAMES,
                    f'{title} {label}: expected {FRAMES} full camera frames')
            require(len(event['ballistics']) == FRAMES, f'{title}: missing projectile snapshots')
            require(event['inputs'][-1][0:2] == [43, main], f'{title}: trigger frame or skill mismatch')
            require(not event['screen'], f'{title}: unexpected screen overlay')
            if hero['id'] == 10006:
                require(any(hit[1] == main for hit in event['contact']), f'{title}: no fire contacts')
                require(event['placed'].get('100062/release') == 1 and not event['placed'].get('100062/field'),
                        f'{title}: expected a single primary cast')
            require(len(event['hp']) == event['hits'] and not event.get('bad'),
                    f'{title} {label}: incorrect ink-hit notifications')
        # Only Shen's ultimate changed gameplay. Compare the normal contacts,
        # aim and trajectories separately from that new area of damage.
        changed = [k for k in CHECKS if old[k] != new[k]]
        if new_move:
            require(set(changed) == {'contact','hp','hits','pulses','inputs','ballistics'},
                    f'{title}: unexpected changes {changed}')
            def regular(event):
                return ([row for row in event['inputs'] if row[1] == normal],
                        [row for row in event['contact'] if row[1] == normal],
                        [[b for b in frame if b[1] == normal] for frame in event['ballistics']])
            require(regular(old) == regular(new), f'{title}: changed ordinary attack')
        if rain:
            pulses = [f for f, sid in new['pulses'] if sid == main]
            wounds = [f for f, sid, *_ in new['contact'] if sid == main]
            require(len(pulses) == 4 and sorted(set(wounds)) == pulses and
                    new['placed'].get('100012/field') == 1 and new['placed'].get('100012/strike') == len(wounds),
                    'Missing rain wave or blade impact')
        for key in (() if new_move else CHECKS):
            if old[key] != new[key]:
                errors.append(difference(old[key], new[key], f'{title}.{key}'))
        if clip not in new['rendered']:
            errors.append(f'{title}: missing primary clip {clip}')
            continue
        wave = flights[str(normal)]['jet'] if normal and not rehearsal else None
        style = FAMILY[flights[str(normal)]['style']] if wave else ''
        row = dict(id=hero['id'], case=case, hero=hero['name'], skillId=main,
                   name=name, normalId=normal, family=style, clip=clip, wave=wave,
                   movie=f"movies/{hero['id']}.mp4", hits=new['hits'], oldHits=old['hits'], bullets=new['bullets'],
                   inputs=new['inputs'], projectilePositions=sum(map(len, new['ballistics'])),
                   ballisticsSHA256={k: digest(json.dumps(e['ballistics']).encode())
                                     for k, e in [('before', old), ('after', new)]},
                   casts=new['casts'], hp=new['hp'], supplement=new['supplement'],
                   angles=new['angles'], directions=new['directions'], pulses=new['pulses'],
                   contact=new['contact'], support=new['support'], positions=sum(map(len, new['path'])),
                   pathSHA256={k: digest(json.dumps(e['path']).encode())
                               for k, e in [('before', old), ('after', new)]},
                   alignment=new['alignment'], render={'before':old['rendered']['lance' if new_move else clip],
                                                      'after':new['rendered'][clip]},
                   eventSHA256={k: digest(json.dumps([e[key] for key in CHECKS],
                                                     sort_keys=True).encode())
                                for k, e in [('before', old), ('after', new)]})
        if rain:
            row['rain'] = dict(previous=skills[str(main)]['name'] if new_move else name, waves=pulses, hits=len(wounds),
                               changes=changed, previousAim=old['inputs'][-1], previousContact=old['contact'])
        if main == 100192 and not rehearsal:
            gold = new['goldRain']
            require(not new['placed'].get('100192/release') and
                    gold['rain'] == gold['smite'] == gold['direct'] and
                    gold['samples'] > 0 and gold['maxError'] < .001,
                    'Golden sword rain must follow the struck monsters')
            row['goldRain'] = gold
        if style in (FAMILY['brush'], FAMILY['voidCut']):
            row['cut'] = cut_summary(new, normal, wave, flights[str(normal)]['hit'])
            if compare:
                role, ink = roles[str(hero['id'])], new['palette']
                for side in (old,new):
                    require(side['lifts'] == side['raised'] == side['threads'] == side['cuts'] ==
                            [f for f,sid,*_ in side['contact'] if sid == normal] and
                            not side['bullets'].get(str(normal)), f'{title}: delayed or repeated hit')
                require(ink['major'] == ink['normal'] == role['tone'] and ink['main'] == clip and
                        all(ink['parts'].get(key) == role['tone'] for key in role['parts']) and
                        ink['contactRgb'] == [(ink['shades'][3] >> shift)&255 for shift in (16,8,0)],
                        f'{title}: palette does not match the skill, basic or contact')
                row['cut']['raisedFrames'] = new['raised']
                row['palette'] = ink
                row['previousTone'] = old['palette']['major']
                row['samePalette'] = old['palette'] == new['palette']
            if pace:
                require(old['lifts'] == new['lifts'], f'{title}: changed lift timing')
                require(old['threads'] == sorted(set(new['cuts'])), f'{title}: invalid prior threads')
                row['cut']['previousThreads'] = old['threads']
                row['riftTone'] = dict(before=old['riftTone'], after=new['riftTone'])
        if main == 100072 and not rehearsal:
            row['sweeps'] = gusts(new)
        row['marks'] = moments(row, new)
        row['frameTableHash'] = {k: v['frameTableHash'] for k, v in [('before', old), ('after', new)]}
        row['visibleClips'] = new['rendered']
        row['paintChecks'] = {k: v.get('paintChecks') for k, v in [('before', old), ('after', new)]}
        if wave:
            row['basic'] = new['rendered'][wave]
        row['changedClips'] = sorted(k for k in set(old['rendered']) | set(new['rendered'])
                                     if old['rendered'].get(k) != new['rendered'].get(k))
        # The two artists' sheets have different frame counts. Check visibility,
        # not pose-index identity. The gameplay log must match exactly.
        if not rehearsal:
            for segment in row.get('sweeps', [dict(clip=clip, **row['render']['after'])]):
                print(title, segment['clip'], len(segment['poses']), 'visible poses', flush=True)
        if not new_move and row['eventSHA256']['before'] != row['eventSHA256']['after']:
            errors.append(f'{title}: event serialization differs')
        rows.append(row)
    require(not errors, '\n'.join(errors))
    require(len({r['frameTableHash']['before'] for r in rows}) == 1 and
            len({r['frameTableHash']['after'] for r in rows}) == 1, 'Mixed capture builds')
    if not rehearsal:
        same_sheet = rows[0]['frameTableHash']['before'] == rows[0]['frameTableHash']['after']
        require(same_sheet == (compare or (pace and 'rain' not in rows[0])), 'Incorrect geometry for this capture')
        if compare:
            require(len({r['palette']['major'] for r in rows}) == len(rows) and
                    all(not r['changedClips'] for r in rows), 'Mixed palettes or retimed performance')
        if pace:
            for row in rows:
                require(row['riftTone'] == dict(before='violet', after='malachite'), 'Incorrect miasma ramp')
                old = row['render']['before']
                new = row['render']['after']
                require(old['first'] == new['first'] and old['last'] <= new['last'],
                        f"{row['hero']}: late onset or shorter primary art")
        expected = set(FAMILY.values())
        require({r['family'] for r in rows if r['normalId']} == expected,
                'Basic attack styles do not match the current roster')
    print('before-only rehearsal' if rehearsal else 'Verified normal attacks and recorded ultimate changes',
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
                    crops.append(im.crop((X + FOCUS_X, Y, X + W, Y + H)))
            hist = ImageChops.difference(*crops).convert('L').histogram()
            return sum(hist[12:])
        art = row['render']['after']
        last = row['sweeps'][-1]['last'] if row.get('sweeps') else art['last']
        frames = [*range(art['first'], last + 1, 3), *row['cut']['threadFrames']]
        score, peak = max((delta(i), i) for i in frames)
        # 沈照红和温含烟的原色已与角色色一致，复查这些画面的每个采样点。
        unchanged = row.get('samePalette') and int(row['id']) in (10001,10024)
        require(score == 0 if unchanged else score > 0,
                f"{row['name']}: colour comparison disagrees with the recorded palette")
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


def page(stage, rows, rehearsal, pace=False):
    data = dict(rehearsal=rehearsal, fps=FPS, frames=FRAMES, frameBase=0, source=[1200, 750],
                cropXYWH=[X, Y, W, H], sides=['before', 'before' if rehearsal else 'after'],
                sampleWindowXYWH=[X + FOCUS_X, Y, W - FOCUS_X, H],
                framesCompared=0 if rehearsal else len(rows)*FRAMES,
                sourceDescription='彩墨版实战录制' if rehearsal else '左为彩墨版，右为写意手绘版。两版均为实战录制，隐藏伤害跳字。',
                fixture='离线首关，主动技于第 43 帧触发（起始帧为 0）。三轮流火布置 6 名沉舟客，其他招式各 8 名。保留关卡刷怪。',
                castsPerSide=sum(len(row['casts']) for row in rows),
                bulletsPerSide=sum(sum(row['bullets'].values()) for row in rows),
                hitsAfter=sum(row['hits'] for row in rows), hitsBefore=sum(row['oldHits'] for row in rows),
                positionsPerSide=sum(row['positions'] for row in rows),
                projectilePositionsPerSide=sum(row['projectilePositions'] for row in rows),
                eventFields=CHECKS, eventHashFormat='sha256(json.dumps([capture[k] for k in eventFields], sort_keys=True).encode())',
                cases=rows)
    if 'palette' in rows[0]:
        data['palette'] = True
        data['sourceDescription'] = '左侧为原配色，右侧为侠客配色。两边使用相同的单体直击与大招判定，隐藏跳字。'
        data['direct'] = sum(len(row['cut']['threadFrames']) for row in rows)
    if pace:
        data['pace'] = True
        data['sourceDescription'] = '左侧命中时连线，右侧抬手即连线、命中时出斩痕。温含烟的四叠瘴由紫色改为绿色。'
        if rows[0].get('rain'):
            data['sourceDescription'] += '沈照红由一剑穿云换为血雨万剑，单独核对四轮范围伤害。'
    (stage / 'replay.json').write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
    # Embed the small table so file:// works without local HTTP services or fetch.
    fields = ('id', 'hero', 'name', 'normalId', 'family', 'movie', 'hits', 'oldHits', 'marks')
    summary = {k: data[k] for k in ['rehearsal', 'fps', 'frames']}
    summary['hiddenNumbers'] = all(all(v is not None for v in row['paintChecks'].values()) for row in rows)
    summary['cases'] = [{k: row[k] for k in fields} for row in rows]
    if data.get('palette'):
        from ultimate_reel import NAMES
        for item,row in zip(summary['cases'],rows):
            item.update(tone=NAMES[row['palette']['major']], shades=['#%06x'%s for s in row['palette']['shades']])
    template = (ROOT / 'index.html').read_text()
    if pace:
        template = template.replace('写意手绘实战', '招式节奏对照').replace('彩墨版', '调整前').replace('写意手绘', '新版')
        template = template.replace("const single = new URLSearchParams(location.search).get('view') === 'new'", "const single = new URLSearchParams(location.search).get('view') !== 'both'")
        template = template.replace('新版保留原战斗时钟，斩击按角色分别配色', '新版抬手即连线，命中时出斩痕，四叠瘴改为绿色')
    start = '<script id="recordings" type="application/json">'
    before, sep, rest = template.partition(start)
    require(sep and '</script>' in rest, 'Missing replay-data slot')
    html = before + sep + json.dumps(summary, ensure_ascii=False).replace('<', r'\u003c') + rest[rest.index('</script>'):]
    (stage / 'index.html').write_text(html)


def verify(stage, url=None):
    from imageio_ffmpeg import get_ffmpeg_exe
    from playwright.sync_api import sync_playwright
    data = read(stage / 'replay.json')
    rows = data['cases']
    require(tuple(row['case'] for row in rows) == CASES, 'Missing films')
    require(data['hitsAfter'] == sum(len(row['hp']) for row in rows), 'HP count mismatch')
    require(data['framesCompared'] == (0 if data['rehearsal'] else len(rows)*FRAMES), 'Frame count mismatch')
    for side in ['before', 'after']:
        require(len({r['frameTableHash'][side] for r in rows}) == 1, f'{side}: mixed clip tables')
    for row in rows:
        movie = stage / row['movie']
        for field in ['eventSHA256', 'pathSHA256', 'ballisticsSHA256']:
            equal = not row.get('rain',{}).get('changes') or field == 'pathSHA256'
            require((row[field]['before'] == row[field]['after']) == equal, f'{movie}: {field} differs')
        require(len(row['hp']) == row['hits'], f'{movie}: hit count mismatch')
        if not data['rehearsal']:
            if row.get('cut',{}).get('raisedFrames'):
                require(row['cut']['raisedFrames'] == row['cut']['threadFrames'] ==
                    [f for f,sid,*_ in row['contact'] if sid==row['normalId']], f'{movie}: delayed grip')
            require((row['frameTableHash']['before'] == row['frameTableHash']['after']) ==
                    bool(data.get('palette') or (data.get('pace') and not rows[0].get('rain'))),
                    f'{movie}: unexpected frame tables for this comparison')
            if data.get('pace'):
                cut = row['cut']
                require(cut['threadFrames'] == cut['liftFrames'] and
                        cut['first'] == cut['firstCut'] and row['riftTone']['after'] == 'malachite',
                        f'{movie}: incorrect gesture or miasma')
            count = row['sampleChange']['pixelsWithWeightedRGBDistanceAtLeast12']
            unchanged = row.get('samePalette') and int(row['id']) in (10001,10024)
            require(count == 0 if unchanged else count > 0, f'{movie}: inconsistent palette')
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
        tab.goto(url or (stage / 'index.html').as_uri())
        wait = tab.wait_for_function
        wait("!film.paused && film.currentTime > .02")
        tab.click('[data-rate="0.25"]')
        for row in rows:
            tab.click(f"""[data-hero="{row['id']}"]""")
            wait("""path => film.currentSrc.endsWith(path) && film.readyState>=2 && !film.paused &&
                film.currentTime>.01 && film.playbackRate===.25 && film.videoWidth===1640 &&
                film.videoHeight===422 && Math.abs(film.duration*60-184)<.1""", arg=row['movie'])
            if row.get('cut') or row.get('sweeps'):
                for label, index in row['marks']:
                    if label not in ('抬手前', '抬手命中', '抬手连线', '普攻击中', '近景命中', '斩痕展开') and not label.startswith('第'):
                        continue
                    tab.click(f'#marks [data-frame="{index}"]')
                    wait("""n => film.paused && !film.seeking && +scrub.value===n &&
                        Math.floor(film.currentTime*60)===n""", arg=index)
            tab.click('#marks button:last-of-type')
            frame = row['marks'][-1][1]
            wait("n => !film.seeking && film.paused && Math.floor(film.currentTime*60)===n", arg=frame)
        for key, offset in [('ArrowLeft', -1), ('ArrowRight', 0)]:
            tab.keyboard.press(key)
            wait("n => !film.seeking && +scrub.value===n && Math.floor(film.currentTime*60)===n",
                 arg=frame + offset)
        # Verify decoded presentation timestamps, including boundaries and a GOP crossing.
        tab.evaluate("""async () => {
            for (const n of [0, 43, 47, 48, 49, 183, 182, 84]) {
                const seen = new Promise(resolve =>
                    film.requestVideoFrameCallback((_, data) => resolve(data.mediaTime)))
                seek(n)
                const actual = Math.round(await seen * fps)
                if (actual !== n) throw Error('Expected frame ' + n + ', got ' + actual)
            }
        }""")
        tab.click('#focus')
        wait("stage.hasAttribute('data-detail') && detail.offsetWidth>0")
        tab.keyboard.press('ArrowRight')
        wait("!film.seeking && +scrub.value===85")
        tab.click('#focus')
        wait("!stage.hasAttribute('data-detail')")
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
            for style in [*sorted({r['family'] or '无普攻' for r in rows}), '全部']:
                tab.click(f'[data-filter="{style}"]')
                expected = sum(style == '全部' or style == (r['family'] or '无普攻') for r in rows)
                require(tab.locator('[data-hero]:visible').count() == expected, style)
        tab.click('[data-hero="10001"]')
        tab.click('#series')
        wait("film.currentSrc.endsWith('10002.mp4') && !film.paused")
        require(not errors, errors)
        browser.close()
    print('Decoded', FRAMES * len(rows), 'paired frames, verified', url or 'file://', 'playback, all heroes,',
          'rates, views, cues, stepping, mobile width and sequence.', flush=True)


def serve(stage,port=19932):
    """Expose only this film list. Support HTTP seeks on desktop and mobile."""
    from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
    files = {'/': 'index.html', '/index.html': 'index.html', '/replay.json': 'replay.json'}
    for item in read(stage / 'replay.json')['cases']:
        name = item['movie']
        require(re.fullmatch(r'movies/\d+\.mp4', name), 'Unexpected movie path')
        files['/' + name] = name
    types = {'.html': 'text/html; charset=utf-8', '.json': 'application/json', '.mp4': 'video/mp4'}

    class Player(BaseHTTPRequestHandler):
        def do_GET(self):
            name = files.get(self.path.split('?', 1)[0])
            if name is None or self.headers.get('Host') not in (f'127.0.0.1:{port}', f'localhost:{port}'):
                return self.send_error(404)
            path = stage / name
            size = path.stat().st_size
            start, end = 0, size - 1
            interval = re.fullmatch(r'bytes=(\d*)-(\d*)', self.headers.get('Range', ''))
            if interval:
                left, right = interval.groups()
                if left:
                    start = int(left)
                    if right:
                        end = min(end, int(right))
                elif right:
                    start = max(0, size - int(right))
                if start > end:
                    self.send_response(416)
                    self.send_header('Content-Range', f'bytes */{size}')
                    self.end_headers()
                    return
            self.send_response(206 if interval else 200)
            self.send_header('Content-Type', types[path.suffix])
            self.send_header('Cache-Control', 'no-cache')
            self.send_header('Accept-Ranges', 'bytes')
            self.send_header('Content-Length', str(end - start + 1))
            if interval:
                self.send_header('Content-Range', f'bytes {start}-{end}/{size}')
            self.end_headers()
            if self.command == 'HEAD':
                return
            try:
                with path.open('rb') as stream:
                    stream.seek(start)
                    self.wfile.write(stream.read(end - start + 1))
            except (ConnectionResetError, BrokenPipeError):
                pass  # A seek or hero switch cancels the previous stream.

        do_HEAD = do_GET

    with ThreadingHTTPServer(('127.0.0.1', port), Player) as server:
        print(f'http://127.0.0.1:{port}/', flush=True)
        server.serve_forever()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('frames', nargs='?', default=os.getenv('INK_CAPTURE'))
    parser.add_argument('--out', type=Path, default=ROOT)
    parser.add_argument('--port', type=int, default=19932)
    parser.add_argument('--pace', action='store_true', help='Compare contact-driven and gesture-driven threads')
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument('--before-only', action='store_true')
    modes.add_argument('--check', action='store_true')
    modes.add_argument('--verify', action='store_true')
    modes.add_argument('--serve', action='store_true')
    modes.add_argument('--verify-http', action='store_true')
    args = parser.parse_args()
    dest = args.out.resolve()
    if args.serve:
        serve(dest,args.port)
        return
    if args.verify or args.verify_http:
        verify(dest, f'http://127.0.0.1:{args.port}/' if args.verify_http else None)
        return
    if not args.frames:
        parser.error('Provide the full-stage frames directory or set INK_CAPTURE.')
    if args.before_only and dest.is_relative_to(ROOT.parents[2]):
        parser.error('A before-only rehearsal requires --out outside this project.')
    folder = Path(args.frames).resolve()
    if args.pace and args.before_only:
        parser.error('Timing comparison requires both captures')
    rows = collect(folder, args.before_only, args.pace)
    if args.check:
        return
    with tempfile.TemporaryDirectory(prefix='modu-hand-runtime-') as tmp:
        stage = Path(tmp)
        (stage / 'movies').mkdir()
        with ThreadPoolExecutor(max_workers=2) as workers:
            def transcode(row):
                initial = 19 if args.before_only else 18
                encode(folder, stage, row, args.before_only, row.get('crf', initial - 1) + 1)
            list(workers.map(transcode, rows))
            # Spend bits on line detail without exceeding the 40 MB film budget.
            while sum(r['bytes'] for r in rows) >= 40_000_000:
                costly = sorted(rows, key=lambda r: r['bytes'], reverse=True)[:6]
                list(workers.map(transcode, costly))
        page(stage, rows, args.before_only, args.pace)
        verify(stage)
        (dest / 'movies').mkdir(parents=True, exist_ok=True)
        for file in [r['movie'] for r in rows] + ['replay.json', 'index.html']:
            shutil.copyfile(stage / file, dest / file)
        print(dest, sum(r['bytes'] for r in rows), 'bytes')


if __name__ == '__main__':
    main()
