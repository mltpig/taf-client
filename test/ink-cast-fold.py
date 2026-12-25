"""Check the area of painted hand and cloth triangles through the exported cast clips.
Run from the project root using the same Python dependencies as slice.py.
"""
from pathlib import Path
import json
import numpy as np
from PIL import Image

folder = Path('assets/resources/inkCast')
regions = {}
for letter in ('','B','C','D'):
    atlas = json.loads((folder/f'paperPlayers{letter}_tex.json').read_text())
    alpha = np.asarray(Image.open(folder/atlas['imagePath']).getchannel('A'))
    assert alpha.shape == (2048,2048)
    for s in atlas['SubTexture']:
        assert s['name'] not in regions
        regions[s['name']] = (s,alpha)
assert len(regions) == 647

def surface(art, count):
    region,alpha = regions[art['name']]
    uv = np.asarray(art['uvs']).reshape(-1,2)*[region['width'],region['height']]
    faces = np.asarray(art['triangles']).reshape(-1,3)
    centers = uv[faces].mean(axis=1) + [region['x'],region['y']]
    paint = alpha[centers[:,1].astype(int), centers[:,0].astype(int)]
    xy = np.asarray(art['vertices']).reshape(-1,2)
    point = xy[:,0]+1j*xy[:,1]
    weights = iter(art['weights'])
    blend = np.zeros((len(point),count))
    for row in blend:
        for _ in range(next(weights)):
            k = next(weights)
            row[k] = next(weights)

    def area(points):
        a,b,c = points[faces].T
        return np.imag(np.conj(b-a)*(c-a))

    rest = area(point)
    # Exclude transparent margins and subpixel triangles on the boundary.
    visible = (paint>110)&(rest>2)

    def evaluate(matrices):
        v = blend @ matrices
        posed = point*v[:,0]+v[:,1]
        ratio = area(posed)[visible]/rest[visible]
        return int((ratio<.2).sum()), len(ratio)
    return evaluate


def check(rig,move):
    tracks = {t['name']:t for t in move['bone']}
    meshes = {v:[] for v in range(-1,3)}
    for slot in rig['skin'][0]['slot']:
        for i,art in enumerate(slot['display']):
            v = i if slot['name'].startswith('turn') else -1
            meshes[v].append((art['name'],surface(art,len(rig['bone']))))
    cuts = next(t for t in move['slot'] if t['name']=='turnHand')['displayFrame']
    sequence = [f['value'] for f in cuts for _ in range(f['duration'])]+[-1]
    tests = 0
    for frame in range(move['duration']+1):
        def sample(keys,field):
            if not keys:
                return 0
            key_times = np.cumsum([0]+[key['duration'] for key in keys[:-1]])
            return np.interp(frame,key_times,[key[field] for key in keys])

        matrices = []
        world = {}
        for bone in rig['bone']:
            rotate,offset,rest = world.get(bone.get('parent'),(1+0j,0j,0j))
            local = bone.get('transform',{'x':0,'y':0})
            translation = complex(local['x'],local['y'])
            rest += translation
            offset += rotate*translation
            track = tracks.get(bone['name'],{})
            rotate *= np.exp(1j*np.deg2rad(sample(track.get('rotateFrame'),'rotate')))
            world[bone['name']] = (rotate,offset,rest)
            # Root translation is identical for every point and cancels in the area.
            matrices.append((rotate,offset-rest*rotate))
        for name,mesh in meshes[sequence[frame]]:
            bad,total = mesh(np.asarray(matrices))
            assert not bad,(name,frame,bad)
            tests += total
    return tests,move['duration']+1


results = [check(rig,move) for file in sorted(folder.glob('riverPlayers*_ske.json'))
           for rig in json.loads(file.read_text())['armature']
           for move in rig['animation'] if move['name'] in ['cast','strike','returnCut']]
assert len(results)==86
print('Checked',len(results),'attack clips,',sum(f for _,f in results),'samples,',
      sum(n for n,_ in results),'painted triangle samples. No area below 20% of rest or flipped.')
