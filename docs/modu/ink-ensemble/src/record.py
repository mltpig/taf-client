"""Run the existing 19-hero offline fixture in a fresh Chrome profile.
Only suppress overlapping damage numbers for the two recordings."""
import os,sys,runpy
from pathlib import Path
kit=Path(__file__).resolve().parents[2]/'vfxsmith'
sys.path.insert(0,str(kit))
import capture
os.environ.update(FULL_STAGE='1',REVIEW_FRAMES='164',BUILD_RUN=sys.argv[1])
capture.run=capture.run.replace("const player=mod('PlayerManager')","""const player=mod('PlayerManager')
    player._isForbidNumber=true""").replace('const stats={size:', 'const stats={sounds:[],paintChecks:{},size:')
capture.run=capture.run.replace('            stats.peak=Math.max', '''            const check=sp=>{
                const m=sp.getMaterial(0),key=m?.effectAsset?.name||m?.effect?._name||m?.name||'unknown'
                stats.paintChecks[key]=(stats.paintChecks[key]||0)+1
            }
            for(const e of fx.wake.theatre.active)if(e.sprite.spriteFrame)check(e.sprite)
            fx.tide.live.forEach(l=>{if(l.sprite.spriteFrame)check(l.sprite)})
            stats.peak=Math.max''')
runpy.run_path(str(kit/'solo.py'),run_name='__main__')
