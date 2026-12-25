"""Verify the downloaded archives and unpack only the two expected resources."""
import hashlib, json, sys, zipfile
from pathlib import Path
out=Path(__file__).resolve().parent.parent
cache=Path(sys.argv[1])
cache.mkdir(exist_ok=True,parents=True)
manifest={}
for z in sorted((out/'source').glob('*.zip')):
    with zipfile.ZipFile(z) as f:
        assert f.testzip() is None
        for name in ('LICENSE.txt','NOTICE.txt'):
            assert f.read(name)==(out/name).read_bytes()
        info=json.loads(f.read(z.stem+'.json'))
        meta=info['meta']
        art=meta['pixelfx']
        assert meta['image']==z.stem+'.png' and meta['format']=='RGBA8888'
        assert art['frames']==len(info['frames']) and art['frameSize']==[info['frames'][0]['frame'][k] for k in ['w','h']]
        for frame in info['frames']:
            assert not (frame['rotated'] or frame['trimmed']) and frame['duration']>0
        key=art['id'].split('/')[-1]
        assert key not in manifest
        manifest[key]={'zip':z.name,'name':art['name'],'frames':art['frames'],'fps':art['fps'],'size':art['frameSize'],
                       'pivot':art['pivot'],'loop':art.get('loop',False),'url':'https://vfxsmith.com/effects/'+art['id']+'/',
                       'sha256':hashlib.sha256(z.read_bytes()).hexdigest()}
        for suffix in ['.png','.json']:
            (cache/(key+suffix)).write_bytes(f.read(z.stem+suffix))
assert len(manifest)==28
(out/'sources.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')
print(len(manifest),'sources',sum(v['frames'] for v in manifest.values()),'frames')
