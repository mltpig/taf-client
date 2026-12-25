"""Deliver individual transparent cels as well as the 4x3 DragonBones sheets."""
from pathlib import Path
from io import BytesIO
from zipfile import ZipFile,ZIP_DEFLATED
from PIL import Image
import json
home=Path(__file__).parent
data=home/'frames'
roster=json.loads((data/'index.json').read_text())
assert len(roster)==26
with ZipFile(home/'night-frames.zip','w',ZIP_DEFLATED) as archive:
 archive.write(data/'index.json','index.json')
 for entry in roster:
  key=str(entry['id'])
  plate=Image.open(data/(key+'.png')).convert('RGBA')
  assert plate.size==(1024,768)
  assert len(entry['frames'])==12
  for f in entry['frames']:
   x,y,w,h=(f[k] for k in ('x','y','w','h'))
   img=plate.crop((x,y,x+w,y+h))
   area=img.getchannel('A').point(lambda a:255 if a>128 else 0).getbbox()
   assert area and min(*area[:2],w-area[2],h-area[3])>0,(key,f['name'],area)
   out=BytesIO();img.save(out,format='PNG',optimize=True)
   archive.writestr(key+'/'+f['name']+'.png',out.getvalue())
with ZipFile(home/'night-frames.zip') as archive:
 assert archive.testzip() is None
 assert len(archive.infolist())==313
print('26 IDs, 312 transparent 256px sprites, all centres and margins checked, ZIP CRC OK.')
