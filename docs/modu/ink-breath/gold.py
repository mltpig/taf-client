"""Same skill, same offline wave. Track the transient palm separately from the attacks."""
import os,sys,json
from pathlib import Path
out=Path(__file__).resolve().parent
sys.path.insert(0,str(out.parent/'ink-strike'))
os.environ.setdefault('INK_BEFORE','http://127.0.0.1:18941')
os.environ.setdefault('INK_AFTER','http://127.0.0.1:18942')
import compare
from compare import cache
compare.run=compare.run.replace('    const strike=', '''    stats.palms=[]
    const tracked=new Set()
    const strike=''').replace('            stats.draws.push','''            for (const [node,a] of fx.tide.live)if(a.cue.y===8 && !tracked.has(a)){
                stats.palms.push([index,node.width,node.height])
                tracked.add(a)
            }
            stats.draws.push''').replace('c.height*.19,c.width*820/1200,c.height*.6','152,832,386').replace('scratch.width=820;scratch.height=450','scratch.width=832;scratch.height=386').replace('0,0,820,450','0,0,832,386')
with compare.sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
    for label in ['before','after']:
        dest=cache/(label+'-gold.json')
        if not dest.exists():
            dest.write_text(json.dumps(compare.capture(browser,label,2,True)))
    browser.close()
old,now=[json.loads((cache/(x+'-gold.json')).read_text()) for x in ('before','after')]
for key in ('hp','bullets','hits'):
    assert old[key]==now[key],key
assert now['palms'] and all(r[1:]==[128,88] for r in now['palms'])
assert now['bullets']['100192']==15
(out/'gold.json').write_text(json.dumps(dict(before=old['palms'],after=now['palms'],hits=now['hits'],bullets=now['bullets']),indent=2))
