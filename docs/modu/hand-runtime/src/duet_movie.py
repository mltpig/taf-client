"""Film two isolated point casts through an offline Creator Web Mobile build.

INK_AFTER points at the test build. Only a local cache directory is required.
The range, target list, per-enemy cooldown, hit numbers and overlay positions
all come from the game. No artwork is pasted over the battlefield. The
isolated Jin Li film adds the game's impact cue at the two contact frames.
"""
import argparse
import base64
import json
import os
from pathlib import Path
import subprocess
import sys

from imageio_ffmpeg import get_ffmpeg_exe
from playwright.sync_api import sync_playwright

home=Path(__file__).resolve().parents[1]
sys.dont_write_bytecode=True
sys.path.insert(0,str(home.parent/'vfxsmith'))
casts=[(10025,100252,'唐小满','彼岸花海',300),(10002,100022,'金砺','八面佛',168)]

FIXTURE=r"""
    const actor=s.heros.find(h=>+h.pid===ids[0])
    const theatre=fx.wake.theatre,skill=+actor.initiativeSkill
    const data=actor._addition.getSkillData(String(skill))
    const units=[]
    const aim=cc.v2(-14,-19)
    const layout=scene===0?[[33,48],[176,-46],[244,41],[317,-42],[377,38]]:
                           [[98,-29],[128,-83],[147,14]]
    const loc=n=>[n.x,n.y].map(v=>Math.round(v*100)/100)
    const ds=__require('Global').DS
    const hp=()=>units.map(u=>ds(u._realValue.realFight.hp))
    stats.live={skill,type:data.type,radius:JSON.parse(data.hurtRect)[0],
                extra:JSON.parse(data.extra),hold:data.effectDelay,
                times:JSON.parse(data.hurtTime),aim:loc(aim),actor:loc(actor.node)}
    stats.strokes=[];stats.pulses=[];stats.contacts=[];stats.signals=[];stats.displayed={}
    stats.casts=[];stats.loss=[];stats.sample=[];stats.travel={}
    // Isolate one input, using the normal PVE update, walk, collision and damage
    // systems. Do not let unrelated AI recasts or incoming waves enter the shot.
    s.updateMonster=()=>{}
    actor.addLaunch=()=>{}
    player._isForbidNumber=false
    wrap(fx,'cast',(_,id)=>stats.casts.push([index,id]))
    wrap(fx,'hit',(_,id,n)=>stats.contacts.push([index,units.findIndex(m=>m.node===n),id,...loc(n)]))
    wrap(fx,'pulse',(_,id,n)=>stats.pulses.push([index,id,...loc(n)]))
    wrap(theatre,'place',(a,d)=>{
        if(!a||+d.skill!==skill)return
        const n=a.node
        stats.strokes.push([index,d.key,d.beat,n.parent.name,...loc(n),n.zIndex])
    })
    const strike=()=>{
        if(index===3){
            for(const [dx,dy] of layout){
                s.createMonster({id:'50003',rate:fm.stageDatas[8].hp_rate,level:fm.stageDatas[8].lv,pathId:'80001'})
                const m=s.monsters[s.monsters.length-1],i=units.length
                m.node.setPosition(aim.x+dx,aim.y+dy)
                m.node.on('ink-hit',()=>stats.signals.push([index,i]))
                units.push(m)
            }
            stats.before=hp()
        }
        if(index===24){
            if(!theatre.tex)throw Error('Missing combat sheet')
            actor.addLaunchStart(String(skill),aim)
        }
    }
    const inspect=()=>{
        if(index<3)return
        const now=hp(),prev=stats.loss.at(-1)?.[1]||stats.before
        if(now.some((v,i)=>prev[i]!==v))stats.loss.push([index,now])
        if(index%12===0)stats.sample.push([index,...units.map(u=>loc(u.node))])
        for(const a of theatre.active){
            const {node:n,design:d}=a
            if(+d.skill!==skill||!n.activeInHierarchy||n.opacity<3||a.sprite.spriteFrame?.getRect().width<2)continue
            if(d.key==='windTip'){
                const track=stats.travel[a.wind]||(stats.travel[a.wind]=[])
                track.push([index,...loc(n),a.blows])
            }
            const clip=stats.displayed[d.key]||(stats.displayed[d.key]=[index,index,0])
            clip[1]=index
            clip[2]++
        }
    }
"""

def record(browser,cache,case):
    os.environ['INK_CAPTURE']=str(cache)
    import capture
    capture.cache=cache
    capture.ids=[[c[0]] for c in casts]
    capture.frames=casts[case][-1]
    original=capture.run
    code=original[:original.index('    const fire=')]+FIXTURE+original[original.index('    window.captured='):]
    code=code.replace('s.towers[[2,1,0,3][i]]','s.towers[1]')
    code=code.replace('const stats={size:', 'const stats={sounds:[],size:')
    code=code.replace('stats.draws.push(cc.renderer.drawCalls)','inspect();stats.draws.push(cc.renderer.drawCalls)')
    code=code.replace('scratch.width=820;scratch.height=450','scratch.width=1360;scratch.height=810')
    code=code.replace('ctx.drawImage(c,0,c.height*.19,c.width*820/1200,c.height*.6,0,0,820,450)',
                      'ctx.drawImage(c,288,209,1360,810,0,0,1360,810)')
    code=code.replace("toDataURL('image/jpeg',.95)","toDataURL('image/jpeg',.98)")
    capture.run=code
    origin=browser.new_page
    def page(**kwargs):
        kwargs['viewport']=dict(width=2400,height=1500)
        return origin(**kwargs)
    browser.new_page=page
    try:
        take=capture.capture(browser,'after',case,True)
        (cache/f'after{case}.json').write_text(json.dumps(take))
        return take
    finally:
        browser.new_page=origin
        capture.run=original

def check(case,t,require_art=True):
    hero,skill,name,title,_=casts[case]
    live=t['live']
    assert live['skill']==skill and live['type']==6 and live['radius']==(125,96)[case], live
    assert t['casts']==[[24,skill]], t['casts']
    direct=[[f,m] for f,m,i,*_ in t['contacts'] if i==skill]
    assert len(direct)==len(t['contacts'])
    assert sorted([[f,m] for f,m,*_ in t['contacts']])==sorted(t['signals'])
    assert all(i==skill and point==live['aim'] for _,i,*point in t['pulses']),t['pulses']
    x0,y0=live['aim']
    assert all((x-x0)**2+(y-y0)**2 <= (live['radius']+.01)**2
               for *_,x,y in t['contacts']), t['contacts']
    # Cross-check every recipient against real before/after HP snapshots, not
    # just the art timeline. One loss per enemy and tick, no synthetic numbers.
    hp=t['before']
    changes=[]
    for f,values in t['loss']:
        for i,(old,v) in enumerate(zip(hp,values)):
            if old>v:
                changes.append([f,i])
        hp=values
    assert changes==sorted(direct), (changes,direct)
    tracks=[[f for f,i in changes if i==m] for m in range(len(hp))]
    print(name,title,'damage frames by enemy',tracks,'visible clips',t['displayed'],flush=True)
    assert t['hits']==len(changes) and all(tracks)
    if not case:
        assert live['times']==[.2] and live['extra']==[.6] and live['hold']==3.6
        assert len(set(tr[0] for tr in tracks))==len(tracks), tracks
        assert all(b-a>=36 for tr in tracks for a,b in zip(tr,tr[1:])),tracks
        assert min(tr[0] for tr in tracks)==24+12 and max(tr[-1] for tr in tracks)<24+228,tracks
    else:
        assert live['times']==[1.15]
        pulses=[f for f,*_ in t['pulses']]
        assert len(pulses)==1 and set(pulses)=={f for f,_ in changes}, pulses
        assert all(f-24==round(60*s) for f,s in zip(pulses,live['times']))
    if require_art:
        required={'higan','pistil'} if not case else {'dharma','windTip','windBreak'}
        assert required<=set(t['displayed']),t['displayed']
        assert all(t['displayed'][key][1]<casts[case][-1]-1 for key in required)
        def placements(key):
            return [[f,plane,x,y] for f,k,beat,plane,x,y,z in t['strokes'] if k==key]
        if case:
            ax,ay=live['actor']
            assert placements('dharma')==[[24,'SmithFields',ax,ay]]
            hit=pulses[0]
            assert placements('windBreak')==[[hit,'SmithContacts',x0,y0]]
            assert set(t['travel'])==set(map(str,range(8)))
            assert len(placements('windTip'))==8
            for key,track in t['travel'].items():
                assert all((f<hit)==(count==0) and (not count or (x,y)==(x0,y0))
                           for f,x,y,count in track)
                assert len({(x,y) for f,x,y,count in track if not count})>=22
                assert any(f==hit and count==1 for f,x,y,count in track)
            for preview in (58,71,77):
                pts=[(x,y) for v in t['travel'].values() for f,x,y,count in v if f==preview]
                assert len(set(pts))==8 and max(y for x,y in pts)-min(y for x,y in pts)>110
            print('Eight distinct paths converge on frame',hit,flush=True)
        else:
            assert placements('higan')==[[24,'SmithFields',x0,y0]]
            assert placements('pistil')==[[f,'SmithContacts',x,y] for f,_,_,x,y in t['contacts']]
    return dict(actor=name,title=title,changes=changes,pulses=[f for f,*_ in t['pulses']])

DRAW=r"""chapters=>{
    const c=document.createElement('canvas'),g=c.getContext('2d')
    const colors=['#ff9a83','#ffcb77'],paper='#fff1cf',muted='#b8cdc8'
    const box=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)}
    function text(s,x,y,size,color=paper,align='left',song=false){
        g.fillStyle=color;g.textAlign=align
        g.font=(song?'bold ':'500 ')+size+'px "'+(song?'Songti SC':'PingFang SC')+'",sans-serif'
        g.fillText(s,x,y)
    }
    async function panel(data,k,f,poster,slow){
        const im=new Image()
        im.src='data:image/jpeg;base64,'+data
        await im.decode()
        if(im.width!==1360||im.height!==810)throw Error('Unexpected frame size')
        const {actor,title,changes,pulses}=chapters[k],accent=colors[k]
        const [x,y,w,h]=k?[153,188,1133,618]:[164,230,1056,576]
        const width=1320,height=720,margin=28
        box(0,0,width+margin*2,height+170,'#102326')
        text('墨渡',30,55,32,'#e2c083','left',true)
        box(129,26,1,32,'#627873')
        text(actor,164,55,31,paper,'left',true)
        text('·',k?257:288,55,32,accent)
        text(title,k?293:324,56,38,accent,'left',true)
        text(poster?'实战定格':(slow?'实战慢放  × 0.50':'实战原速'),1345,52,24,muted,'right')
        g.imageSmoothingQuality='high'
        g.drawImage(im,x,y,w,h,margin,84,width,height)
        box(28,833,4,29,accent)
        text(k?'八方金风，1.15 秒后合为一击':'踏入花海的敌人各自计时，受伤间隔 0.6 秒',51,856,25)
        let meter
        if(poster)meter=k?'半径 96    /    720% 攻击力':'半径 125    /    持续 3.6 秒'
        else if(f<24)meter='起势'
        else if(k)meter=f<45?'法相显形':f<74?'八风起势':f<pulses[0]?'收锋':f<pulses[0]+15?'合掌破阵':'散气'
        else meter='已命中  '+new Set(changes.filter(([n])=>n<=f).map(([,j])=>j)).size+'  名敌人'
        text(meter,1345,856,25,accent,'right')
    }
    window.frame=async ({data,k,f,slow,poster})=>{
        c.width=1376;c.height=890
        await panel(data,k,f,poster,slow)
        return c.toDataURL('image/jpeg',.99).split(',')[1]
    }
    window.still=async inputs=>{
        c.width=1376;c.height=1782
        for(let k=0;k<2;k++){
            g.save();g.translate(0,892*k)
            await panel(inputs[k],k,0,true)
            g.restore()
        }
        box(28,890,1320,2,'#5f7266')
        return c.toDataURL('image/png').split(',')[1]
    }
    window.sequence=async inputs=>{
        c.width=1592;c.height=404
        box(0,0,c.width,c.height,'#102326')
        for(let i=0;i<inputs.length;i++){
            const im=new Image(),x=12+528*i
            im.src='data:image/jpeg;base64,'+inputs[i]
            await im.decode()
            text(['八风起势','收锋','合掌破阵'][i],x+8,40,26,colors[1],'left',true)
            g.imageSmoothingQuality='high'
            g.drawImage(im,194,168,988,640,x,58,512,332)
        }
        return c.toDataURL('image/jpeg',.97).split(',')[1]
    }
}"""

def render(browser,cache,chapters,keyframes):
    page=browser.new_page()
    page.evaluate(DRAW,chapters)
    def read(k,f):
        return base64.b64encode((cache/f'after{k}-{f:03}.jpg').read_bytes()).decode()
    poster=page.evaluate('frames=>still(frames)',[read(k,f) for k,f in enumerate(keyframes)])
    still=cache/'duet.png'
    still.write_bytes(base64.b64decode(poster))
    def frame(k,f,slow=False,poster=False):
        return base64.b64decode(page.evaluate('data=>frame(data)',
            dict(k=k,f=f,data=read(k,f),slow=slow,poster=poster)))
    portrait=cache/'guardian.jpg'
    portrait.write_bytes(frame(1,keyframes[1],poster=True))
    sequence=cache/'guardian-motion.jpg'
    hit=chapters[1]['pulses'][0]
    sequence.write_bytes(base64.b64decode(page.evaluate('rows=>sequence(rows)',
        [read(1,f) for f in (hit-28,hit-4,hit+4)])))
    garden=cache/'higan.jpg'
    garden.write_bytes(frame(0,keyframes[0],poster=True))
    def movie(name,parts):
        path=cache/name
        with subprocess.Popen([get_ffmpeg_exe(),'-loglevel','error','-y','-f','image2pipe','-framerate','30',
            '-i','-','-c:v','libx264','-crf','14','-pix_fmt','yuv420p','-movflags','+faststart',str(path)],
            stdin=subprocess.PIPE) as run:
            for k,slow in parts:
                # At full speed include the exact contact frame 93.
                for f in range(0 if slow else k,casts[k][-1],1 if slow else 2):
                    run.stdin.write(frame(k,f,slow))
        assert run.returncode==0
        return path
    duet=movie('duet.mp4',[(0,False),(1,True)])
    guardian=movie('guardian.mp4',[(1,False),(1,True)])
    # The offline capture advances the Creator clock by hand. Sync the same
    # local clip to its two displayed frames in the normal and half-speed takes.
    dry=guardian.with_name('silent.mp4')
    guardian.replace(dry)
    first,second=[round(1000*f/30) for f in ((hit-1)//2,casts[1][-1]//2+hit)]
    subprocess.run([get_ffmpeg_exe(),'-loglevel','error','-y','-i',str(dry),'-i',
        str(home.parents[2]/'assets/resources/inkHit/fist-finish.wav'),'-filter_complex',
        f'[1:a]asplit=2[a][b];[a]adelay={first}:all=1[p];[b]adelay={second}:all=1[q];'
        '[p][q]amix=inputs=2:normalize=0,apad[sfx]','-map','0:v','-map','[sfx]',
        '-c:v','copy','-c:a','aac','-shortest','-movflags','+faststart',str(guardian)],check=True)
    higan=movie('higan.mp4',[(0,False),(0,True)])
    page.close()
    for path in [still,portrait,sequence,garden,duet,guardian,higan]:
        path.replace(home/path.name)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache',type=Path)
    parser.add_argument('--inspect',action='store_true',help='Capture and check the scene without writing a movie')
    parser.add_argument('--still',nargs=2,type=int,default=[154,75],help='Source frames for the two stills')
    args=parser.parse_args()
    cache=args.cache.resolve()
    cache.mkdir(exist_ok=True,parents=True)
    os.environ.setdefault('INK_AFTER','http://127.0.0.1:19994/')
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
        try:
            takes=[]
            for k in range(len(casts)):
                meta=cache/f'after{k}.json'
                takes.append(json.loads(meta.read_text()) if meta.exists() else record(browser,cache,k))
            chapters=[check(k,take,not args.inspect) for k,take in enumerate(takes)]
            if not args.inspect:
                render(browser,cache,chapters,args.still)
        finally:
            browser.close()
