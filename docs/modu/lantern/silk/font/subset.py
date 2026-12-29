"""At the project root pass LXGWWenKai-Medium.ttf, release 1.530."""
import hashlib
import json
import os
import sys
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

source = Path(sys.argv[1])
assert hashlib.sha256(source.read_bytes()).hexdigest() == 'f4b8a34d1f838fe411540cb7c97b1c384ac9738a876c4104500bc42508b2312a'
dest = Path('assets/resources/inkStage/FerryKai.ttf')
uid = '7d85f48e-1dbb-4693-8d89-a0402ec070e9'
# Static client copy only. Player names and chat remain in device fonts.
paths = list(Path('assets/scripts/app/module').rglob('*.ts'))
# Preserve the glyphs for the server-provided encounter names and hints.
paths += list(Path('test/fixtures/shanhai').glob('*.ts'))
paths.append(Path('test/fixtures/shanhai/ShanhaiExpansion.json'))
server = Path(os.environ.get('DUE_SERVER', '../due-server')) / 'internal/pvp/luban'
if server.is_dir():
    paths += [server / f'tb{name}.json' for name in ('storybeast', 'storystage', 'practice', 'duelset')]
weekly = server.parent.parent / "onboarding/luban/tbweeklytask.json"
if weekly.is_file():
    paths.append(weekly)
paths += list(Path('assets/resources/prefab').rglob('*.prefab'))
paths += list(Path('assets/res/scene').glob('*.fire'))
paths += list(Path('assets/resources/json').glob('*.json'))
letters = set(''.join(map(chr,range(32,127)))+'×％，。！？「」·…')
if dest.exists():
    # Saved matches retain earlier versions of server hints.
    letters.update(map(chr, TTFont(dest).getBestCmap()))
for file in paths:
    letters.update(c for c in file.read_text(encoding='utf-8') if c.isprintable())
font = TTFont(source, recalcTimestamp=False)
supported = set(map(chr, font.getBestCmap()))
missing = ''.join(sorted(c for c in letters-supported if '\u4e00' <= c <= '\u9fff'))
assert not missing, missing
options = subset.Options()
options.name_IDs += [8,9,11,13,14]
subset_font = subset.Subsetter(options=options)
subset_font.populate(text=''.join(sorted(letters & supported)))
subset_font.subset(font)
names = {1:'Ferry Kai',3:'FerryKai-Regular-1',4:'Ferry Kai Regular',6:'FerryKai-Regular',16:'Ferry Kai',17:'Regular',2:'Regular'}
for record in font['name'].names:
    if record.nameID in names:
        record.string = names[record.nameID].encode(record.getEncoding())
font.save(dest)
meta = dict(ver='1.1.2', uuid=uid, importer='ttf-font', subMetas={})
Path(str(dest)+'.meta').write_text(json.dumps(meta,indent=2))
inv = Path('docs/modu/stage/inventory.json')
manifest = json.loads(inv.read_text())
manifest['inkStage/FerryKai.ttf'] = dict(source='../lantern/silk/font/subset.py', uuid=[uid],
    referencedBy=['main','login','pve','titledLayer','bookLayer','mapLayer','BrushUi'])
manifest['inkStage/FerryPixel.ttf']['referencedBy'] = []
inv.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
print(len(font.getBestCmap()), 'codepoints', dest.stat().st_size, 'bytes')
