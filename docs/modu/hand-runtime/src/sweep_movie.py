"""顾雁行 · 风卷千重. Compare two running, offline Cocos Web Mobile builds.

INK_BEFORE/INK_AFTER select the reference and current URLs. Run with an empty
temporary directory for a new recording. Completed takes can be reused.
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

home = Path(__file__).resolve().parents[1]
sys.dont_write_bytecode = True
sys.path.insert(0, str(home.parent / 'vfxsmith'))
roles = ['右下方', '左上方']
keys = ['sickle', 'sickle2', 'sickle3', 'sickle4', 'sickle5']
frames = 92

# Use the real launcher, collision sector, MP-free test input, DragonBones
# poses and HP/number code. Only control tower/monster positions and aim.
scene_js = r"""
    const actor=s.heros.find(h=>+h.pid===10007),theatre=fx.wake.theatre
    const ds=__require('Global').DS
    s.updateMonster=()=>{} // keep ambient waves out of both takes
    const dir=(scene===0?-77:154)*Math.PI/180
    const point=(r,k=0)=>cc.v2(actor.node.x+r*Math.cos(dir)-k*Math.sin(dir),
                                actor.node.y+r*Math.sin(dir)+k*Math.cos(dir))
    const units=[]
    const read=()=>units.map(m=>ds(m._realValue.realFight.hp))
    player._isForbidNumber=true
    stats.strokes=[];stats.contacts=[];stats.signals=[];stats.loss=[];stats.poses=[]
    wrap(fx,'hit',(_,id,n)=>{
        if(+id===100072)stats.contacts.push([index,units.findIndex(m=>m.node===n)])
    })
    wrap(theatre,'place',(a,d)=>{
        if(+d.skill!==100072||d.beat!=='sweep')return
        if(!a)throw Error('Missing sweep '+d.key)
        if(d.key==='sickle4')player._isForbidNumber=false // show the last pair without earlier popups
        const n=a.node
        stats.strokes.push({frame:index,key:d.key,angle:n.angle,scale:[n.scaleX,n.scaleY],
                            pos:[n.x,n.y],size:[n.width,n.height]})
    })
    const strike=()=>{
        if(index===3){
            for(const [r,k] of (scene===0?[[211,6],[240,73]]:[[125,-29],[143,31]])){
                s.createMonster({id:'50003',rate:fm.stageDatas[8].hp_rate,level:fm.stageDatas[8].lv,pathId:'80001'})
                const m=s.monsters[s.monsters.length-1],i=units.length
                m.node.setPosition(point(r,k))
                m.node.on('ink-hit',()=>stats.signals.push([index,i]))
                units.push(m)
            }
        }
        if(index===18){
            if(!theatre.tex)throw Error('Missing combat sheet')
            stats.before=read()
            actor.addLaunchStart('100072',point(320))
        }
    }
    const inspect=()=>{
        if(index>=18){
            const hp=read()
            const prev=stats.loss.at(-1)?.[1]||stats.before
            if(hp.some((v,i)=>v!==prev[i]))stats.loss.push([index,hp])
        }
        for(const a of theatre.active){
            if(+a.design.skill!==100072||a.design.key!=='sickle5'||a.node.opacity<3)continue
            const box=a.sprite.spriteFrame.getRect()
            if(box.width>1)stats.poses.push([index,box.x,box.y])
        }
    }
"""

def take(browser, cache, build, case):
    os.environ['INK_CAPTURE']=str(cache)
    import capture
    capture.cache=cache
    capture.ids=[[10007], [10007]]
    capture.frames=frames
    original=code=capture.run
    code=code[:code.index('    const fire=')]+scene_js+code[code.index('    window.captured='):]
    code=code.replace('s.towers[[2,1,0,3][i]]','s.towers[scene===0?4:5]')
    code=code.replace('const stats={size:', 'const stats={sounds:[],size:')
    code=code.replace('stats.draws.push(cc.renderer.drawCalls)','inspect();stats.draws.push(cc.renderer.drawCalls)')
    code=code.replace('scratch.width=820;scratch.height=450','scratch.width=1120;scratch.height=900')
    code=code.replace('ctx.drawImage(c,0,c.height*.19,c.width*820/1200,c.height*.6,0,0,820,450)',
                      'ctx.drawImage(c,scene===0?414:174,scene===0?300:210,1120,900,0,0,1120,900)')
    code=code.replace("toDataURL('image/jpeg',.95)","toDataURL('image/jpeg',.99)")
    capture.run=code
    new=browser.new_page
    def page(**kwargs):
        kwargs['viewport']=dict(width=2400,height=1500)
        return new(**kwargs)
    browser.new_page=page
    try:
        data=capture.capture(browser,build,case,True)
        print(build,case,data['strokes'],data['loss'],flush=True)
        (cache/f'{build}{case}.json').write_text(json.dumps(data))
    finally:
        browser.new_page=new
        capture.run=original

def collect(browser,cache):
    source={}
    for build in ('before','after'):
        for case in range(2):
            report=cache/f'{build}{case}.json'
            if not report.exists():
                take(browser,cache,build,case)
            source[build,case]=json.loads(report.read_text())
    return source

def verify(takes):
    chapter=[]
    for case,direction in enumerate(roles):
        old,new=(takes[b,case] for b in ('before','after'))
        for k in ('loss','before','contacts','signals','hp','hits','bullets','poses'):
            assert old[k]==new[k], (case,k,old[k],new[k])
        assert new['bullets']=={'100072':1} and new['hits']==10
        steps=[s['frame'] for s in new['strokes']]
        assert new['contacts']==new['signals']==[[f,i] for f in steps for i in range(2)]
        assert [s['key'] for s in new['strokes']]==keys
        assert [s['frame'] for s in old['strokes']]==steps
        assert [f for f,_ in new['loss']]==steps and new['poses'][0][0]==steps[-1]
        assert len({tuple(q[1:]) for q in new['poses']})>8
        for a,b in zip(old['strokes'],new['strokes']):
            assert a==dict(b,angle=a['angle']), (a,b)
            assert abs(b['angle'])<.001 and round(a['angle'])==[-77,-26][case]
            assert b['scale']==[1-2*case,1]
        hp=[new['before']]+[v for _,v in new['loss']]
        loss=[[round(x-y,2) for x,y in zip(a,b)] for a,b in zip(hp,hp[1:])]
        assert all(len(v)==2 and min(v)>0 for v in loss)
        assert len(set(sum(loss,[])))==1 and len(new['hp'])==10
        angle=round(old['strokes'][-1]['angle'])
        chapter.append(dict(direction=direction,steps=steps,angle=angle,damage=loss[-1][0]))
        print(direction,steps,'angle',angle,'→ 0°','target HP loss',loss,flush=True)
    return chapter

DRAW=r"""chapters=>{
    const c=document.createElement('canvas'),g=c.getContext('2d')
    const ink='#102428', light='#f9f2df', jade='#8fe6c8', dim='#afc5bc', gold='#e9be78'
    const box=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)}
    function label(s,x,y,size,color=light,align='left',song=false){
        g.fillStyle=color;g.textAlign=align
        g.font=(song?'bold ':'500 ')+size+'px "'+(song?'Songti SC':'PingFang SC')+'",sans-serif'
        g.fillText(s,x,y)
    }
    function title(caption,right){
        box(0,0,c.width,c.height,ink)
        label('墨渡',32,54,32,gold,'left',true)
        box(126,25,1,32,'#5e7a76')
        label('顾雁行   ·   风卷千重',158,55,35,light,'left',true)
        label(caption,520,53,24,jade)
        label(right,c.width-34,53,22,dim,'right')
    }
    async function decode(data){
        const im=new Image()
        im.src='data:image/jpeg;base64,'+data
        await im.decode()
        if(im.width!==1120||im.height!==900)throw Error('Unexpected camera bounds')
        return im
    }
    const result=()=>c.toDataURL('image/png').split(',')[1]
    function headers(k,y,x1,x2){
        const info=chapters[k]
        label('旧版   ·   随瞄准方向旋转 '+info.angle+'°',x1,y,23,dim)
        label('新版   ·   自上而下',x2,y,23,jade)
    }
    window.still=async data=>{
        c.width=1440;c.height=1348
        title('第五段  /  落潮','左右两图均取同一实战帧')
        const shots=await Promise.all(data.map(decode))
        for(let k=0;k<2;k++){
            const y=136+k*602
            headers(k,y-19,32,732)
            label('瞄准'+chapters[k].direction,700,y-19,21,gold,'right')
            const [x0,y0]=k?[324,80]:[334,346]
            for(let j=0;j<2;j++)g.drawImage(shots[k*2+j],x0,y0,560,440,32+j*700,y,672,528)
        }
        label('实战原图局部放大    /    保留末击跳字',32,1316,21,dim)
        label('两名目标各受五次伤害，落点与扣血时机一致',1405,1316,21,gold,'right')
        return result()
    }
    window.draw=async ({k,f,images,slow})=>{
        c.width=1552;c.height=828
        const info=chapters[k],stage=info.steps.findLastIndex(n=>f>=n)
        title('瞄准'+info.direction, '实战慢放   '+(slow?'× 0.10':'× 0.25')+'     /     第 '+f+' 帧')
        headers(k,103,32,784)
        const [x,y]=k?[271,79]:[235,205]
        const shots=await Promise.all(images.map(decode))
        for(let j=0;j<2;j++)g.drawImage(shots[j],x,y,736,596,32+j*752,122,736,596)
        const names=['破风','交锋','回挑','环扫','落潮']
        for(let i=0;i<5;i++){
            const l=32+i*181,active=i===stage
            box(l,743,160,active?4:2,active?gold:'#466460')
            label('0'+(i+1),l,789,20,active?gold:dim)
            label(names[i],l+47,792,28,active?light:dim,'left',true)
        }
        label(stage===4?'第五段   ·   两名目标各扣血 '+info.damage:
          (stage<0?'起势':'已命中 '+(stage+1)+' 段')+'   /   仅显示末击跳字',1517,789,23,stage===4?jade:dim,'right')
        return result()
    }
}"""

def render(browser,cache,chapters):
    page=browser.new_page()
    page.evaluate(DRAW,chapters)
    def inputs(case,frame):
        return [base64.b64encode((cache/f'{label}{case}-{frame:03}.jpg').read_bytes()).decode()
                for label in ('before','after')]
    def png(js,data):
        return base64.b64decode(page.evaluate(js,data))
    still=[p for k,info in enumerate(chapters) for p in inputs(k,info['steps'][-1]+6)]
    (cache/'sweep-compare.png').write_bytes(png('data=>still(data)',still))
    target=cache/'sweep-compare.mp4'
    encoder=subprocess.Popen([get_ffmpeg_exe(),'-v','error','-y','-f','image2pipe','-framerate','30',
        '-i','-','-c:v','libx264','-crf','14','-pix_fmt','yuv420p','-movflags','+faststart',str(target)],
        stdin=subprocess.PIPE)
    try:
        for k,info in enumerate(chapters):
            last=info['steps'][-1]
            for f in range(info['steps'][0]-7,frames):
                slow=last-2<=f<last+14
                data=dict(k=k,f=f,images=inputs(k,f),slow=slow)
                pic=png('d=>draw(d)',data)
                for _ in range(5 if slow else 2):
                    encoder.stdin.write(pic)
    finally:
        encoder.stdin.close()
        encoder.wait()
        page.close()
    assert encoder.returncode==0
    for path in (target,cache/'sweep-compare.png'):
        path.replace(home/path.name)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache',type=Path)
    cache=parser.parse_args().cache.resolve()
    cache.mkdir(exist_ok=True,parents=True)
    os.environ.setdefault('INK_BEFORE','http://127.0.0.1:19971/')
    os.environ.setdefault('INK_AFTER','http://127.0.0.1:19994/')
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
        try:
            render(browser,cache,verify(collect(browser,cache)))
        finally:
            browser.close()
