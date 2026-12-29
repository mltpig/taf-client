"""Pack the disposable Creator project. The working assets stay unchanged."""
import gzip
import json
import sys
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(',', ':')), encoding='utf8')


def pack(root):
    root = root.resolve()
    if root.name != "source" or not root.parent.name.startswith(".online.") or (root / ".git").exists():
        raise ValueError("Pack only the temporary project created by build-online.sh")
    assets = root / 'assets'
    resources = assets / 'resources'
    source = resources / 'json'
    stages = {'static_pve_stage', 'static_special_pve_stage', 'static_special_pve_stage_2'}
    # Preserve the text asset UUID referenced by login.fire. Reuse the
    # original table metadata for stable bundle IDs across clean builds.
    for destination, names in [
        (resources / 'pveTables.json', sorted(stages)),
        (source / 'bootTables.json', sorted(p.stem for p in source.glob('*.json')
                                           if p.stem not in stages | {'modu_text'}))
    ]:
        files = [source / (name + '.json') for name in names]
        # Keep numeric literals and the key ordering of each original table.
        payload = '{' + ','.join(json.dumps(f.stem) + ':' + f.read_text(encoding='utf-8-sig') for f in files) + '}'
        assert set(json.loads(payload)) == set(names)
        destination.write_text(payload, encoding='utf8')
        for i, f in enumerate(files):
            f.unlink()
            meta = Path(str(f) + '.meta')
            if i == 0:
                meta.rename(str(destination) + '.meta')
            else:
                meta.unlink()

    # Hunt heroes keep their normal state, skill and collider components.
    # HeroActor calls InkCast.retire() before drawing any tower costumes.
    # A separate prefab keeps these dependencies out of the hunt scene.
    hero = resources / 'prefab/fight/heroItem.prefab'
    data = json.loads(hero.read_text())
    cast, = [c for c in data if all(k in c for k in ('sheet', 'players', 'costumes'))]
    cast.update(sheet=None, players=[], costumes=[])
    target = resources / 'prefab/huntHero.prefab'
    meta = json.loads(Path(str(hero) + '.meta').read_text())
    original = meta['uuid']
    meta['uuid'] = '9bcfe03d-f8b1-442d-97b2-85ad511db256'
    write_json(Path(str(target) + '.meta'), meta)
    write_json(target, json.loads(json.dumps(data).replace(original, meta['uuid'])))

    login = assets / 'res/scene/login.fire'
    scene = login.read_text(encoding='utf8')
    text = json.loads((source / 'modu_text.json').read_text(encoding='utf8'))['LoginScene']
    fontpath = resources / 'inkStage/FerryKai.ttf'
    meta = json.loads(Path(str(fontpath) + '.meta').read_text())
    original = meta['uuid']
    assert original in scene
    meta['uuid'] = '994e4857-13d3-4df9-89d0-0ffe3cd26163'
    login.write_text(scene.replace(original, meta['uuid']), encoding='utf8')
    target = fontpath.with_name('FerryLogin.ttf')
    write_json(Path(str(target) + '.meta'), meta)
    font = TTFont(fontpath, recalcTimestamp=False)
    sub = subset.Subsetter()
    sub.populate(text=scene + json.dumps(text, ensure_ascii=False) + ''.join(map(chr, range(32,127))))
    sub.subset(font)
    font.save(target)


def preload_scripts(root):
    # The engine normally discovers the project script after evaluating
    # cocos2d. Fetch both in parallel, leaving execution order unchanged.
    index = root / "index.html"
    hints = []
    # Creator adds crossorigin to the bundle script but not the engine.
    for pattern, attributes in (("cocos2d-js-min.*.js", ""), ("assets/main/index.*.js", ' crossorigin="anonymous"')):
        script, = root.glob(pattern)
        hints.append(f'<link rel="preload" as="script"{attributes} href="{script.relative_to(root).as_posix()}">')
    index.write_text(index.read_text().replace("</head>", "\n".join(hints) + "\n</head>"))


def compress(root):
    preload_scripts(root)
    for path in root.rglob("*"):
        if path.suffix in {'.js', '.json', '.css'} and path.stat().st_size >= 1024:
            Path(str(path) + '.gz').write_bytes(gzip.compress(path.read_bytes(), compresslevel=9, mtime=0))

    # Keep the native TTF path for Cocos and for servers without negotiation.
    for fontpath in root.rglob('Ferry*.ttf'):
        font = TTFont(fontpath, recalcTimestamp=False)
        font.flavor = 'woff2'
        font.save(str(fontpath) + '.woff2')


if __name__ == '__main__':
    {'pack': pack, 'compress': compress}[sys.argv[1]](Path(sys.argv[2]))
