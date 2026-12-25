"""Record 19 actors in isolated Web Mobile builds. Only hide damage numbers.

Set INK_CAPTURE to an empty temporary directory. Run once with "before" and
once with "after". solo.py skips existing complete captures.
"""
import hashlib
import os
import runpy
import sys
from pathlib import Path

kit = Path(__file__).resolve().parents[2] / 'vfxsmith'
sys.path.insert(0, str(kit))
sys.dont_write_bytecode = True
import capture

if len(sys.argv) != 2 or sys.argv[1] not in ('before', 'after'):
    sys.exit('Usage: python src/record.py before|after')
os.environ.update(FULL_STAGE='1', REVIEW_FRAMES='184', BUILD_RUN=sys.argv[1])
os.environ.setdefault('INK_BEFORE', 'http://127.0.0.1:19995')
os.environ.setdefault('INK_AFTER', 'http://127.0.0.1:19994')

# Instrument the shared offline scenario after solo.py has prepared it. Keep
# its RNG, wave timing, launchers, real targets, full camera and update step.
original = capture.capture
def record(browser, label, case, video):
    source = capture.run
    new_page = browser.new_page
    try:
        js = source.replace("const player=mod('PlayerManager')", """const player=mod('PlayerManager')
    player._isForbidNumber=true""")
        js = js.replace('const stats={size:', '''const tracked=new Map()
    let serial=0
    const {clips,clipColors}=__require('SmithFrames')
    const stats={frameTable:JSON.stringify(clips), riftTone:clipColors.rift,
        inputs:[],ballistics:[],paintChecks:{},sounds:[],size:''')
        js = js.replace("""count(stats.bullets,d.id)""", """count(stats.bullets,d.id)
        tracked.set(b, [++serial, +d.id])""")
        js = js.replace('hero.addLaunchStart(String(id),target)', '''const pos=target.node||target
        stats.inputs.push([index,id,pos.x,pos.y])
        hero.addLaunchStart(String(id),target)''')
        # Read the actual runtime skill ID, including the fighters that used
        # to have a zero normalSkill in the unconverted JSON. Scoped fields
        # use the radius supplied to onEnemies, unlike the early full map art.
        js = js.replace('stats.casts=[];', '''stats.runtimeNormal=+row.normalSkill;stats.casts=[]
    const rep=__require('InkRepertoire'), pigments=__require('SmithFrames').shades
    const role=stats.palette={normal:rep.toneOf(stats.runtimeNormal),
        major:rep.toneOf(+row.initiativeSkill),main:rep.majors[+row.initiativeSkill], parts:{}}
    role.shades=pigments[role.major]
    const dye=__require('InkSurface').pigment(+row.initiativeSkill)
    role.contactRgb=[dye.x,dye.y,dye.z].map(v=>Math.round(v*255));
    ''')
        js = js.replace('const record=(key,node,sp)=>{', '''const record=(key,node,sp)=>{
            role.parts[key]=clipColors[key]''')
        # Observe animation starts and visible lines independently of collisions.
        js = js.replace('const shown=stats.rendered={}', '''const shown=stats.rendered={}
    stats.lifts=[];stats.threads=[];stats.cuts=[];stats.raised=[]
    wrap(hero,'addAtkAct',()=>{
        const last=stats.casts[stats.casts.length-1]
        if(last?.[1]===stats.runtimeNormal)stats.lifts.push(index)
    })
    wrap(theatre,'place',(layer,design)=>{
        if(!layer||design.skill!==stats.runtimeNormal)return
        if(design.move==='thread'){
            stats.threads.push(index)
            const g=hero.cast.gesture,arm=g.armature
            const hand=arm.getSlot('turnHand'),upper=arm.getSlot('turnArm')
            if(layer.grip===g.display&&hand.displayIndex>=0&&hand.displayIndex===upper.displayIndex&&
                hand.display&&upper.display)stats.raised.push(index)
        }
        if(design.move==='slash')stats.cuts.push(index)
    })''')
        js = js.replace('(_,row,enemies,origin)=>{', '(_,row,enemies,origin,radius)=>{')
        js = js.replace('const live=enemies.filter(e=>', '''const live=enemies.filter(e=>
            (radius==null||Math.hypot(e.node.x-origin.x,e.node.y-origin.y)<=radius)&&''')
        # Leave a gap behind the selected fire target. The first six positions
        # include the same nearest target as the original two rows of four.
        js = js.replace('if(index===3)pack(8)', 'if(index===3)pack(ids[0]===10006?6:8)')
        if label == 'after' and capture.ids[case][0] == 10019:
            js = js.replace('const theatre=fx.wake.theatre', '''const theatre=fx.wake.theatre
    const rain=stats.goldRain={direct:[],rain:[],smite:[],samples:0,maxError:0}
    wrap(fx,'hit',(_,id,p,heavy,dir,src)=>{
        if(+id===100192&&src)rain.direct.push([index,Math.round(p.x),Math.round(p.y)])
    })
    wrap(theatre,'place',(layer,d,p)=>{
        if(d.skill!==100192)return
        if(d.beat!=='strike'||!layer?.follow||!s.monsters.includes(layer.follow)||
           layer.follow.node!==p||p===hero.node)throw Error('Gold rain must strike the actual monster')
        const event=[index,Math.round(p.x),Math.round(p.y)]
        rain[d.key].push(event)
    })
    wrap(theatre,'sample',(_,a)=>{
        if(a.design.skill!==100192||!a.follow)return
        const pos=a.node.convertToWorldSpaceAR(cc.v2())
        const target=a.follow.node.convertToWorldSpaceAR(cc.v2())
        rain.samples++
        rain.maxError=Math.max(rain.maxError,Math.hypot(pos.x-target.x,pos.y-target.y))
    })''')
        js = js.replace('            stats.peak=Math.max', '''            const check=sp=>{
                const m=sp.getMaterial(0),key=m?.effectAsset?.name||m?.effect?._name||m?.name||'unknown'
                stats.paintChecks[key]=(stats.paintChecks[key]||0)+1
            }
            for(const e of fx.wake.theatre.active)if(e.sprite.spriteFrame)check(e.sprite)
            fx.tide.live.forEach(l=>{if(l.sprite.spriteFrame)check(l.sprite)})
            const flight=[]
            for(const [b,token] of tracked){
                if(!cc.isValid(b,true)||!b.node?.activeInHierarchy){tracked.delete(b);continue}
                flight.push([...token,b.node.x,b.node.y])
            }
            stats.ballistics.push(flight)
            stats.peak=Math.max''')
        if os.getenv('INK_DOUBLE'):
            def high(**kwargs):
                kwargs['viewport'] = dict(width=2400, height=1500)
                return new_page(**kwargs)
            browser.new_page = high
            js = js.replace('scratch.width=1200;scratch.height=750','scratch.width=2400;scratch.height=1500')
            js = js.replace('ctx.drawImage(c,0,0,1200,750)','ctx.drawImage(c,0,0,2400,1500)')
            js = js.replace("toDataURL('image/jpeg',.95)", "toDataURL('image/jpeg',.99)")
        capture.run = js
        result = original(browser, label, case, video)
        if label == 'after' and capture.ids[case][0] == 10019:
            gold = result['goldRain']
            assert gold['rain'] == gold['smite'] == gold['direct']
            assert len(gold['direct']) == result['bullets']['100192']
            assert gold['samples'] and gold['maxError'] < .001
            assert all([f,100192,x,y] in result['contact'] for f,x,y in gold['rain'])
        assert result['inputs'] and len(result['ballistics']) == 184 and result['paintChecks']
        result['frameTableHash'] = hashlib.sha256(result.pop('frameTable').encode()).hexdigest()
        return result
    finally:
        capture.run = source
        browser.new_page = new_page

capture.capture = record
runpy.run_path(str(kit / 'solo.py'), run_name='__main__')
