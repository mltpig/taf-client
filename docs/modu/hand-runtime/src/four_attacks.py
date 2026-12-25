"""Record the direct attacks in the offline Cocos scene (INK_AFTER URL).
Four simultaneous crops at 1/4 speed, or --cuts for a 1/5-speed close-up
with an explicitly marked freeze of the contact frame.
"""
import argparse
import base64, json, os, runpy, subprocess, sys, tempfile
from pathlib import Path
from imageio_ffmpeg import get_ffmpeg_exe
from playwright.sync_api import sync_playwright

home = Path(__file__).resolve().parents[1]
kit = home.parent / 'vfxsmith'
roles = [(10018, '次元斩', '骆乘风'), (10001, '次元斩', '沈照红'),
         (10006, '飞白干刷斩', '祝飞焰'), (10002, '飞白干刷斩', '金砺')]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--cuts', action='store_true', help='Compare two cuts aligned on the first wind-up')
parser.add_argument('--compare', type=Path, help='Earlier 992x488 takes for the before/after hand detail')
args = parser.parse_args()
cuts = args.cuts
if args.compare and cuts:
    parser.error('--compare uses the four-person take')
if cuts:
    roles = [roles[0], roles[-1]]
ids = sorted(map(int, json.loads((home.parents[2]/'assets/resources/json/static_hero.json').read_text())))
cases = [ids.index(k) for k, *_ in roles]
count = 72
sys.dont_write_bytecode = True
from replay import cut_summary
sys.path.insert(0, str(kit))

def record(cache):
    os.environ.update(INK_CAPTURE=str(cache), BUILD_RUN='after', REVIEW_FRAMES=str(count),
                      FULL_STAGE='1', SOLO=' '.join(map(str,cases)))
    os.environ.setdefault('INK_AFTER', 'http://127.0.0.1:19931')
    import capture
    original = capture.capture
    def normal(browser,*args):
        src = capture.run
        main = 'if(index===43)fireRow(+row.initiativeSkill)'
        assert src.count(main)==1
        capture.run = src.replace(main,'').replace('const stats={size:', 'player._isForbidNumber=false; const stats={sounds:[],size:')
        # Identify each member of the on-screen pack. Sample actual HP on
        # both sides of the attack call and again after the entire take.
        launch = 'hero.addLaunchStart(String(id),target)'
        assert capture.run.count(launch)==1
        capture.run = capture.run.replace(launch, '''const pack=s.monsters.filter(m=>!m.isDead&&m.node.x>-320)
        const hp=()=>pack.map(m=>__require('Global').DS(m._realValue.realFight.hp))
        const selected=pack.indexOf(target)
        if(pack.length!==8 || selected<0)throw Error('Expected a single target in the visible pack')
        const focus=stats.focus={selected,before:hp(),signals:[],layers:[],hits:[]}
        pack.forEach((m,i)=>m.node.on('ink-hit',()=>focus.signals.push([index,i])))
        wrap(fx,'hit',(_,skill,p)=>{
            if(+skill===id)focus.hits.push([index,pack.findIndex(m=>m.node===p)])
        })
        wrap(theatre,'place',(layer,design)=>{
            if(layer&&design.skill===id)focus.layers.push([index,design.move,pack.indexOf(layer.follow)])
        })
        hero.addLaunchStart(String(id),target)
        focus.after=hp()
        const n=fx.numbers[fx.numbers.length-1]
        if(!n||n.owner!==target.uid||n.age!==0||n.node.opacity<=0)throw Error('Number must appear on contact')
        focus.number=[index,selected,+n.label.string]
        readPack=hp''')
        capture.run = capture.run.replace('const shown=stats.rendered={}', '''const shown=stats.rendered={}
    let readPack=null
    stats.lifts=[];stats.threads=[];stats.cuts=[];stats.hands=[];stats.origins=[]
    wrap(hero,'addAtkAct',()=>{
        if(stats.casts[stats.casts.length-1]?.[1]===normal)stats.lifts.push(index)
    })
    wrap(theatre,'place',(layer,design)=>{
        if(!layer||design.skill!==normal)return
        if(design.move==='thread')stats.threads.push(index)
        if(design.move==='slash')stats.cuts.push(index)
    })''')
        capture.run = capture.run.replace('            inspectVisible()', '''            inspectVisible()
            // Check the skin assembled for this draw, independently of the attack
            // callback. The old renderer left the resting skin up for five ticks.
            const g=hero.cast.gesture
            const hand=g.armature.getSlot('turnHand'),arm=g.armature.getSlot('turnArm')
            const raised=slot=>slot?.display && slot.displayIndex>=0 && slot.visible!==false
            if(raised(hand)&&raised(arm)&&g.display.node.activeInHierarchy)
                stats.hands.push([index,g.mode,g.state.currentTime,hand.displayIndex])
            const drawn=[0,0]
            for(const a of theatre.active){
                if(a.design.skill!==normal||!a.node.activeInHierarchy||a.node.opacity<=3||
                   !(a.sprite.spriteFrame?.getRect().width>1))continue
                if(a.design.move==='thread'){
                    drawn[0]++
                    const bone='v'+hand.displayIndex+'_Prop'
                    const pin=g.armature.getBone(bone)?.globalTransformMatrix
                    if(!pin||a.grip!==g.display)throw Error('Missing grip at frame '+index)
                    const grip=g.display.node.convertToWorldSpaceAR(cc.v2(pin.tx,pin.ty))
                    const line=a.node.convertToWorldSpaceAR(cc.v2(-a.node.width*a.node.anchorX,0))
                    stats.origins.push([index,bone,Math.hypot(grip.x-line.x,grip.y-line.y)])
                }
                if(a.design.move==='slash')drawn[1]++
            }
            ;(stats.drawn||(stats.drawn=[])).push(drawn)
            if(index===frames-1)stats.focus.end=readPack()''')
        new_page = browser.new_page
        def detail(**kwargs):
            kwargs['viewport'] = {'width':2400,'height':1500}
            return new_page(**kwargs)
        browser.new_page = detail
        capture.run = capture.run.replace('scratch.width=1200;scratch.height=750',
            'scratch.width=992;scratch.height=488').replace('ctx.drawImage(c,0,0,1200,750)',
            'ctx.drawImage(c,642,426,992,488,0,0,992,488)')
        capture.run = capture.run.replace("toDataURL('image/jpeg',.95)", "toDataURL('image/png')")
        try:
            return original(browser,*args)
        finally:
            capture.run = src
            browser.new_page = new_page
    capture.capture = normal
    try:
        runpy.run_path(str(kit/'solo.py'),run_name='__main__')
    except SystemExit as e:
        if e.code: raise
    finally:
        capture.capture = original

def hand_comparison(page, old, current, clips, frame):
    """Crop only the two game recordings, keeping the hand and line at 2x."""
    rows=[]
    for case,clip in zip(cases,clips):
        earlier=json.loads((old/f'after{case}.json').read_text())
        assert earlier['hp']==clip['hpChanges'] and earlier['contact'][0][:2]==[frame,clip['skill']]
        rows.append(dict(hero=clip['hero'],frames=[
            base64.b64encode((base/f'after{case}-{tick:03}.jpg').read_bytes()).decode()
            for base,tick in ((old,frame),(old,13),(current,frame))]))
    data=page.evaluate("""async rows=>{
        const canvas=document.createElement('canvas')
        canvas.width=1250;canvas.height=1170
        const g=canvas.getContext('2d')
        g.fillStyle='#102126';g.fillRect(0,0,canvas.width,canvas.height)
        g.fillStyle='#f8e8cb';g.font='bold 32px "Songti SC",serif'
        g.fillText('墨渡   /   普攻抬手与连线',29,51)
        g.textAlign='right';g.font='21px "PingFang SC",sans-serif';g.fillStyle='#bdd0cc'
        g.fillText('实战局部放大  2×    /    60 帧每秒',1219,49)
        g.textAlign='center'
        for(let col=0;col<3;++col){
            g.fillStyle=col===2?'#ffce79':'#d9e1da'
            g.font='bold 24px "PingFang SC",sans-serif'
            const x=304+370*col
            g.fillText(['旧版第 8 帧','旧版第 13 帧','新版第 8 帧'][col],x,99)
            g.font='19px "PingFang SC",sans-serif'
            g.fillText(['已扣血，手未抬起','抬手时连线已淡出大半','抬手时连线并扣血'][col],x,131)
        }
        g.imageSmoothingEnabled=false
        for(let i=0;i<rows.length;++i){
            const y=156+253*i
            g.fillStyle='#f8e8cb';g.font='bold 26px "Songti SC",serif'
            g.fillText(rows[i].hero,62,y+129)
            for(let j=0;j<3;++j){
                const x=128+j*370
                const el=new Image()
                el.src='data:image/png;base64,'+rows[i].frames[j]
                await el.decode()
                if(el.width!==992||el.height!==488)throw Error('Expected 992x488 captures')
                if(j===2){g.fillStyle='#edbf71';g.fillRect(x-3,y-3,358,242)}
                g.drawImage(el,119,120,176,118,x,y,352,236)
            }
        }
        return canvas.toDataURL('image/png').split(',')[1]
    }""",rows)
    (current/'hand-compare.png').write_bytes(base64.b64decode(data))

def reel(cache):
    from_data = json.loads((home/'src/colours.json').read_text())['families']
    clips=[]
    for (hid,label,name),case in zip(roles,cases):
        r=json.loads((cache/f'after{case}.json').read_text())
        attack=hid*10+1
        meta=from_data[str(attack)]
        assert all(row[1]!=attack+1 for row in r['casts'])
        stamps=[v[0] for v in r['contact'] if v[1]==attack]
        assert stamps and all(k in r['rendered'] for k in [meta['jet'],meta['hit']])
        lifts = [v[0] for v in r['casts'] if v[1]==attack]
        assert lifts==r['lifts']==r['threads']==[8], (hid,lifts,r['lifts'],r['threads'])
        assert stamps==r['cuts']==lifts, (hid,stamps,r['cuts'])
        f=r['focus']
        victim,frame=f['selected'],lifts[0]
        assert f['hits']==f['signals']==[[frame,victim]], (hid,f)
        assert f['layers']==[[frame,'thread',victim],[frame,'slash',victim]], (hid,f)
        delta=[a-b for a,b in zip(f['before'],f['after'])]
        assert f['end']==f['after'] and len(delta)==8
        assert [i for i,d in enumerate(delta) if d]==[victim] and delta[victim]>0, (hid,delta)
        assert r['hp']==[[frame,delta[victim]]] and r['hits']==1, (hid,r['hp'])
        assert f['number']==[frame,victim,delta[victim]],f['number']
        assert not r['bullets'] and not r['pulses'] and not r['supplement']
        shot = dict(id=hid,label=label,hero=name,skill=attack,contacts=stamps,lifts=lifts,
                    cutFrames=r['cuts'],leadFrames=stamps[0]-frame,focus=f,hpChanges=r['hp'],
                    loss=delta[victim],others=len(delta)-1,
                    hit=r['rendered'][meta['hit']])
        assert meta['style']==('voidCut' if hid in (10018,10001) else 'brush')
        shot['cut'] = cut_summary(r,attack,meta['jet'],meta['hit'])
        shot['thread'] = r['rendered'][meta['jet']]
        assert shot['hit']['last'] < count-1
        drawn = r['drawn']
        assert len(drawn)==count and drawn[frame]==[1,1], (hid,frame,drawn[frame])
        assert not any(n or k for n,k in drawn[:frame])
        assert max(n for n,_ in drawn)==max(k for _,k in drawn)==1
        hands = [t for t, *_ in r['hands']]
        lines = [t for t, (n, _) in enumerate(drawn) if n]
        assert hands and hands[0]==frame and set(lines)<=set(hands), (hid,hands,lines)
        assert lines==[t for t, *_ in r['origins']], (hid,lines,r['origins'])
        assert max(dist for _,_,dist in r['origins']) < 1, (hid,r['origins'])
        shot['hand']=dict(first=hands[0],visible=hands,pose=r['hands'][0][1:],
                          gripErrors=r['origins'])
        shot['drawn'] = drawn
        clips.append(shot)
        print(name, 'frame',frame,'target',victim,'HP',f['before'][victim],f['after'][victim],
              'loss',delta,'layers',f['layers'],flush=True)
    start=clips[0]['cut']['first']
    fps, name = (12, 'thread-cuts') if cuts else (15, 'attacks')
    end=min(count,max(c['hit']['last'] for c in clips)+12)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome')
        p=browser.new_page()
        p.evaluate("""({data,start})=>{
          const sync=data.length===2
          window.draw=async function(n,inputs){
            const canvas=document.createElement('canvas')
            const scale=sync?2:1.5
            canvas.width=1024*scale;canvas.height=sync?700:972
            const g=canvas.getContext('2d')
            g.scale(scale,scale)
            g.imageSmoothingQuality='high'
            g.fillStyle='#122026';g.fillRect(0,0,1024,648)
            g.font='22px "Songti SC",serif';g.fillStyle='#fff0cd'
            g.fillText('墨渡   /   单体普攻    ·    抬手、连线、扣血、斩痕同帧',20,33)
            g.textAlign='right';g.font='16px sans-serif';g.fillStyle='#c9b89a'
            const mode=sync&&n===start?'命中定格':sync?'实战慢放   × 0.20':'实战慢放   × 0.25'
            g.fillText(mode+'     /     第 '+String(n).padStart(2,'0')+' 帧',1003,31)
            await Promise.all(inputs.map(async (src,i)=>{
              const im=new Image();im.src='data:image/png;base64,'+src;await im.decode()
              const x=12+i%2*504,y=53+Math.floor(i/2)*298
              if(im.width!==992||im.height!==488)throw Error('Unexpected detail frame size')
              g.drawImage(im,x,y,496,244)
              const a=data[i],contact=n>=start
              const [lines,slashes]=a.drawn[n]
              g.textAlign='left';g.fillStyle='#13242b';g.font='bold 21px "Songti SC",serif'
              g.fillText(a.label,x+17,y+34)
              g.font='16px "Songti SC",serif';g.fillStyle='#50605e'
              g.fillText(a.hero,x+18,y+57)
              if(lines&&slashes){
                g.fillStyle='#a52d17';g.textAlign='right';g.font='bold 19px "Songti SC",serif'
                g.fillText(n===start?'抬手即命中':'命中',x+475,y+32)
              }
              g.textAlign='left';g.font='bold 17px "PingFang SC",sans-serif'
              g.fillStyle=contact?'#ffc681':'#adc3c2'
              g.fillText(contact?'单体扣血   −'+a.loss:'等待起手',x+17,y+273)
              g.textAlign='right';g.font='16px "PingFang SC",sans-serif';g.fillStyle='#e1e9e1'
              g.fillText(contact?'其余 '+a.others+' 只生命值不变':'场内 '+(a.others+1)+' 只怪物',x+478,y+273)
            }))
            return canvas.toDataURL('image/png').split(',')[1]
          }
        }""",dict(data=clips,start=start))
        movie=cache/(name+'.mp4')
        run=subprocess.Popen([get_ffmpeg_exe(),'-v','error','-y','-f','image2pipe','-framerate',str(fps),'-i','-',
                '-c:v','libx264','-crf','14','-pix_fmt','yuv420p','-movflags','+faststart',str(movie)],stdin=subprocess.PIPE)
        for n in range(end):
            inputs=[base64.b64encode((cache/f'after{c}-{n:03}.jpg').read_bytes()).decode() for c in cases]
            image=base64.b64decode(p.evaluate('([n,imgs])=>draw(n,imgs)',[n,inputs]))
            if n==start and not cuts:
                (cache/'attacks.png').write_bytes(image)
            for _ in range(fps if cuts and n==start else 1):
                run.stdin.write(image)
        run.stdin.close()
        assert run.wait()==0
        if args.compare:
            hand_comparison(p,args.compare,cache,clips,start)
        browser.close()
    movie.replace(home/movie.name)
    if not cuts:
        for shot in clips:
            shot['visibleAtHit']=dict(zip(('threads','slashes'),shot.pop('drawn')[start]))
        summary=dict(fps=fps,frames=end,sourceHz=60,posterFrame=start,observedFrames=count,clips=clips)
        (cache/'attacks.png').replace(home/'attacks.png')
        (home/'attacks.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n')
        if args.compare:
            (cache/'hand-compare.png').replace(home/'hand-compare.png')

if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as d:
        record(Path(d))
        reel(Path(d))
