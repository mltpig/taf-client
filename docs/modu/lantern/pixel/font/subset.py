"""Run at project root with the zh_hans.ttf.woff from the Fusion Pixel release."""
import json
import pathlib
import re
import sys
from fontTools import subset
from fontTools.ttLib import TTFont

root = pathlib.Path('assets/resources')
module = pathlib.Path('assets/scripts/app/module')
uid = 'be740190-38ac-4160-8572-e4a06100e09c'
file = root / 'inkStage/FerryPixel.ttf'

# Restricted to known UI copy. Do not use on chat, nicknames or user input.
text = ''.join(map(chr, range(32, 127))) + '守渡入影主线金币灵魂碎片'
for script in ['main/MainScene', 'login/LoginScene']:
    text += ''.join(re.findall(r'"([^"\n]+)"', (module / (script + '.ts')).read_text()))
books = (module / 'pve/BrushTypes.ts').read_text()
text += ''.join(re.findall(r'name:"([^"]+)", mapId:', books))
for layer in (module / 'main').glob('*Layer.ts'):
    text += ''.join(re.findall(r'addTitleLayer_\(\{\s*name:\s*"([^"]+)"', layer.read_text()))
for scene in [*pathlib.Path('assets/res/scene').glob('*.fire'), *(root / 'prefab').rglob('*.prefab')]:
    text += ''.join(c['_string'] for c in json.loads(scene.read_text()) if c.get('_N$file') == {'__uuid__':uid})
text = ''.join(sorted(c for c in set(text) if c.isprintable()))

font = TTFont(sys.argv[1], recalcTimestamp=False)
font.flavor = None
sub = subset.Subsetter()
sub.populate(text=text)
sub.subset(font)
names = {1:'Ferry Pixel', 3:'FerryPixel-Regular-1', 4:'Ferry Pixel Regular', 6:'FerryPixel-Regular'}
for record in font['name'].names:
    if record.nameID in names:
        record.string = names[record.nameID].encode(record.getEncoding())
missing = set(text) - set(map(chr, font.getBestCmap()))
assert not missing, missing
print(len(font.getBestCmap()), 'menu glyphs')
font.save(file)
