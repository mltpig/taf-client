"""Copy the current Creator sources for local builds without copying private
builder settings, output, plug-ins or the main project's import database.
"""
import argparse
import json
from pathlib import Path
import shutil

home = Path(__file__).resolve().parents[1]
root = home.parents[2]
proof = home.parent / 'ink-ensemble/colour-proof'
args = argparse.ArgumentParser()
args.add_argument('out', type=Path, help='New directory outside the project')
args.add_argument('--colour', action='store_true', help='Use the archived colour art and matching event adapters')
opt = args.parse_args()
out = opt.out.expanduser().resolve()
if root == out or root in out.parents or out.exists():
    args.error('Choose a new directory outside the project')
out.mkdir()
shutil.copytree(root/'assets', out/'assets')
(out/'settings').mkdir()
(out/'packages').mkdir()
for name in ['project.json','creator.d.ts','builder.example.json','tsconfig.json','jsconfig.json',
             'package.json','package-lock.json','settings/project.json','settings/creator-luacpp-support.json']:
    shutil.copyfile(root/name, out/name)
shutil.copyfile(root/'builder.example.json', out/'settings/builder.json')
if opt.colour:
    model = out/'assets/scripts/app/model'
    art = out/'assets/resources/inkFx'
    for name in ['SmithWave','InkTheatre','InkTide','InkRepertoire','InkBlade']:
        shutil.copyfile(proof/'runtime'/(name+'.ts'),model/(name+'.ts'))
    # The old performance repeats a single crescent. Accept the new pulse
    # index without changing the archived performance or the combat code.
    theatre = model/'InkTheatre.ts'
    theatre.write_text(theatre.read_text().replace('receiver?:Actor){', 'receiver?:Actor,_step?:number){', 1))
    base = model/'ActorBase.ts'
    base.write_text(''.join(line for line in base.read_text().splitlines(True) if 'InkTheatre.draw(' not in line))
    # Only the archived colour renderer needs launch-time flying art.
    # Insert its calls into this temporary copy, preserving collision code.
    for actor, guard in [('LaunchActor',''), ('LaunchMultipleActor','if(i===0)'),
                         ('LaunchRandActor','if(this.hasNum===0)')]:
        file = model/'launcher'/(actor+'.ts')
        source = file.read_text()
        if 'import InkTheatre ' not in source:
            source = 'import InkTheatre from "../InkTheatre"\n' + source
        if source.count('bullet.bulletStart()') != 1:
            raise ValueError('Review archived release adapter for ' + actor)
        file.write_text(source.replace('bullet.bulletStart()', guard+
            'InkTheatre.launchWave(this.fm.ink,this.data,bullet.targetPos)\n        bullet.bulletStart()'))
    shutil.copyfile(proof/'runtime/BrushEffects.ts',out/'assets/scripts/app/module/pve/BrushEffects.ts')
    shutil.copyfile(proof/'SmithFrames.ts',model/'SmithFrames.ts')
    shutil.copyfile(proof/'runtime/stroke.png',art/'stroke.png')
    for name in ['current.png','riverArts.png']:
        data=(proof/name).read_bytes()
        assert data[:8]==b'\x89PNG\r\n\x1a\n' and data[12:16]==b'IHDR'
        (art/name).write_bytes(data)
        meta=art/(name+'.meta')
        info=json.loads(meta.read_text())
        info.update(width=int.from_bytes(data[16:20],'big'),height=int.from_bytes(data[20:24],'big'))
        meta.write_text(json.dumps(info,indent=2)+'\n')
print(out)
