"""Offline head-to-head captures. Let the actual actor create every launcher."""
from pathlib import Path
import os,json,sys,hashlib
out=Path(__file__).resolve().parent
import capture as compare
from capture import cache
tables=out.parents[2]/'assets/resources/json'
heroes=json.loads((tables/'static_hero.json').read_text())
ids=sorted(map(int,heroes))
# A real ally is present for targeted boons. Use a nonattacking receiver.
compare.ids=[[k,10025] if k in (10005,10012,10013,10015,10026,10030,10031,10032,10033) else [k] for k in ids]
compare.frames=132
a=compare.run
a=a[:a.index('    const strike=')]+"""
    const hero=s.heros.find(h=>+h.pid===ids[0]),row=mod('HeroManager').getHeroDataById(ids[0])
    const other=s.heros.find(h=>h!==hero)||hero
    stats.casts=[];stats.pulses=[];stats.support=[];stats.contact=[]
    stats.writing={};stats.signatures={};stats.samples={};stats.peakInk=0;stats.path=[]
    const kinds=__require('InkTide').TideKind
    wrap(fx,'cast',(_,id,c)=>stats.casts.push([index,id,Math.round(c.x),Math.round(c.y)]))
    wrap(fx,'pulse',(_,id)=>stats.pulses.push([index,id]))
    wrap(fx,'hit',(_,id,p)=>stats.contact.push([index,id,Math.round(p.x),Math.round(p.y)]))
    wrap(fx,'assist',(_,id,p)=>stats.support.push([index,id,Math.round(p.x),Math.round(p.y)]))
    wrap(fx.tide,'bind',(ok,sp,kind,k,b)=>{if(b&&ok&&b.owner===ids[0])count(stats.writing,kinds[kind])})
    if(fx.wake.trail?.forms) {
        const art=fx.wake.trail?.forms
        wrap(art,'write',(_,node,breath,t)=>{count(stats.signatures,breath.skill);count(stats.samples,breath.owner)})
    }
    const fireRow=(id)=>{
        if(!id)return
        const d=hero._addition.getSkillData(String(id))
        const alive=s.monsters.filter(m=>!m.isDead)
        const enemy=d.type===2 && id===+row.initiativeSkill?
            alive.reduce((a,b)=>Math.abs(a.node.x-16)<Math.abs(b.node.x-16)?a:b):alive[0]
        let target=JSON.parse(d.campType)[0]===0?(d.dragType===7?hero:other):enemy
        if(d.type!==1 && d.type!==11)target=cc.v2(target.node.x,target.node.y)
        if(d.type===4||d.type===9)target=cc.v2(313,24)
        if(id===100262)target=cc.v2(-69,-15) // Aim ahead of the moving row.

        hero.addLaunchStart(String(id),target)
    }
    stats.screen={};stats.beats={};stats.placed={};stats.visiblePaint={};stats.livePaint=0;stats.recycled=0
    const theatre=fx.wake.theatre
    const shown=stats.rendered={}
    // Only count nonempty poses present in the stage after a real draw.
    // The registration of a launcher alone says nothing about visibility.
    const inspectVisible=()=>{
        const record=(key,node,sp)=>{
            const f=sp.spriteFrame
            if(!key||!f||!node.activeInHierarchy||node.opacity<=3||f.getRect().width<2)return
            const r=f.getRect()
            const clip=art.clips[key]
            const i=clip.frames.findIndex(p=>p[1]===r.x&&p[2]===r.y&&p[3]===r.width&&p[4]===r.height)
            if(i<0)throw Error('Unknown frame: '+key)
            const data=shown[key]||(shown[key]={first:index,last:index,poses:[]})
            data.last=index
            if(data.poses.indexOf(i)<0)data.poses.push(i)
        }
        for(const a of theatre.active)record(a.design.key,a.node,a.sprite)
        fx.tide.live.forEach((a,n)=>record(a.clip,n,a.sprite))
    }
    stats.rifts=[];stats.cyclones=[]
    if(theatre?.onEnemies)wrap(theatre,'onEnemies',(_,row,enemies,origin)=>{
        const live=enemies.filter(e=>cc.isValid(e,true)&&!e.isDead&&e.node.activeInHierarchy)
        const drawn=theatre.active.filter(a=>a.design===row)
        if(row.move==='cyclone'){
            const dist=e=>Math.hypot(e.node.x-origin.x,e.node.y-origin.y)
            const nearest=live.sort((a,b)=>dist(a)-dist(b)).slice(0,3)
            if(drawn.length!==nearest.length||!nearest.every(e=>drawn.some(a=>a.follow===e)))throw Error('Cyclone coverage')
            stats.cyclones.push({frame:index,living:live.length,targets:drawn.length})
            return
        }
        const correct=live.every(e=>drawn.some(a=>a.follow===e&&a.uid===e.uid&&a.node.activeInHierarchy))
        if(!correct||drawn.length!==live.length)throw Error('Rift coverage')
        stats.rifts.push({frame:index,living:live.length,cuts:drawn.length})
    })
    const qa=stats.alignment={waveStarts:0,measured:0,maxTipError:0,contactFrames:0,maxContactError:0}
    const art=__require('SmithFrames'), attacks=art.autoClips, normal=+row.normalSkill
    const isNew=art.clips.wave_red&&!!art.clips.wave_red.tip
    const scanWave=(node,key,sp)=>{
        const a=art.clips[key],r=sp.spriteFrame?.getRect()
        if(!r||!a?.tip)return
        const f=a.frames.findIndex(o=>o[1]===r.x && o[2]===r.y&&o[3]===r.width&&o[4]===r.height)
        if(f<0)throw Error('wave frame')
        qa.measured++
        qa.maxTipError=Math.max(qa.maxTipError,Math.abs(a.tip[f]/a.w-node.anchorX)*node.width)
    }
    if(isNew){
        wrap(fx.tide,'bind',(ok,sp,kind,k,b)=>{
            if(ok&&b?.skill===normal&&kind===kinds.Jet)qa.waveStarts++
        })
        wrap(fx.tide,'sample',(ok,node)=>{
            const l=fx.tide.live.get(node)
            if(ok&&l?.wave)scanWave(node,l.clip,l.sprite)
        })
    }
    if(theatre?.curtain)wrap(theatre.curtain,'tick',()=>{
        const c=theatre.curtain
        if(c.sprite?.node.active&&c.sprite?.spriteFrame)count(stats.screen,c.key||'baseline')
    })
    if(theatre){
        wrap(theatre,'place',(a,d)=>{
            count(stats.beats,d.skill);count(stats.placed,d.skill+'/'+d.beat)
            if(a&&d.beat==='swift'&&d.skill===normal)qa.waveStarts++
        })
        wrap(theatre,'sample',(_,e)=>{
            if(e.node.opacity>2&&e.node.active&&e.sprite.spriteFrame?.getRect().width>1 && [theatre.tex,fx.tide.extra].includes(e.sprite.spriteFrame.getTexture())){
                if(isNew&&e.design.move==='arc')scanWave(e.node,e.design.key,e.sprite)
                if(isNew&&e.follow&&e.design.move!=='lift'){
                    const target=e.follow.node
                    const p=e.node.convertToWorldSpaceAR(cc.v2()),q=target.convertToWorldSpaceAR(cc.v2())
                    qa.contactFrames++
                    qa.maxContactError=Math.max(qa.maxContactError,Math.hypot(p.x-q.x,p.y-q.y))
                }
                count(stats.visiblePaint,e.design.skill);count(stats.signatures,e.design.skill);count(stats.samples,e.design.key)
                stats.livePaint=Math.max(stats.livePaint,theatre.active.length)
            }
        })
    }
    const strike=()=>{
        if(index===3)pack(8)
        if(index===8)fireRow(+row.normalSkill)
        if(index===26&&ids[0]===10019){
            // Bring the opening wave into the same camera as the summoned
            // guardian, without changing the random target selector.
            s.monsters.filter(m=>m.node.x<-425).forEach((m,k)=>m.node.setPosition(94+(k%3)*57,103-123*Math.floor(k/3)))
        }
        if(index===30)fireRow(+row.initiativeSkill)
    }
""" +a[a.index('    window.captured='):]
a=a.replace('scene===3?5:2','8').replace('-25+i%5*56, -24+Math.floor(i/5)*64','6+i%4*64,-40+Math.floor(i/4)*79')
a=a.replace('scratch.width=820;scratch.height=450','scratch.width=720;scratch.height=396')
a=a.replace('ctx.drawImage(c,0,c.height*.19,c.width*820/1200,c.height*.6,0,0,820,450)','ctx.drawImage(c,103,140,720,396,0,0,720,396)')
a=a.replace('            stats.draws.push','''            inspectVisible()
            stats.path.push(s.monsters.map(m=>[m.node.x,m.node.y]))
            stats.peakInk=Math.max(stats.peakInk,fx.tide.live.size)
            stats.draws.push''')
a=a.replace("    const real=", """    const actions=mod('HurtDeal').prototype, rune=actions.addRuneHurt
    stats.supplement=[]
    let sameStrike=false
    actions.addRuneHurt=function(...args){
        sameStrike=!!args[4]
        try {return rune.apply(this,args)} finally {sameStrike=false}
    }
    const real=""").replace("if(read()<prev)stats.hp.push","if(read()<prev)(sameStrike?stats.supplement:stats.hp).push")
if os.getenv("INK_RAW"):a=a.replace("toDataURL('image/jpeg',.95)","toDataURL('image/png')")
if os.getenv('FULL_STAGE'):
    # A second, full-camera take for reviewing screen transitions. Pick an
    # on-screen enemy and let the actual actors fire the same table entries.
    a=a.replace('scratch.width=720;scratch.height=396','scratch.width=1200;scratch.height=750').replace('ctx.drawImage(c,103,140,720,396,0,0,720,396)','ctx.drawImage(c,0,0,1200,750)')
    a=a.replace('d.type===2 && id===+row.initiativeSkill?', 'true?')
    a=a.replace('if(index===30)fireRow','if(index===43)fireRow')
    compare.frames=int(os.getenv('REVIEW_FRAMES','158'))
compare.run=a
cases=[int(q) for q in os.environ['SOLO'].split()] if os.getenv('SOLO') else [0,1,2,3,5,6,8,9,10,15,16,17,19,21,22,23,25,27,28]
with compare.sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
    issues=[]
    new=browser.new_page
    def ready(**kwargs):
        page=new(**kwargs)
        page.on('console',lambda msg:issues.append(msg.text[:640]) if msg.type=='error' and any(k in msg.text.lower()for k in ['shader','glsl','program'])else None)
        return page
    browser.new_page=ready
    for sc in cases:
        for label in os.environ.get('BUILD_RUN','before after').split():
            dst=cache/f'{label}{sc}.json'
            if dst.exists():continue
            r=compare.capture(browser,label,sc,True)
            assert not issues,issues[:1]
            print(ids[sc],r['writing'],r['signatures'],flush=True)
            dst.write_text(json.dumps(r))
    browser.close()
if os.getenv('BUILD_RUN'):sys.exit()
result=[]
for sc in cases:
    hero=heroes[str(ids[sc])]
    old,now=[json.loads((cache/f'{label}{sc}.json').read_text()) for label in ['before','after']]
    values=['casts','support','contact','bullets','hp','supplement','hits','path','pulses']
    for key in values:
        assert old[key]==now[key],(sc,key)
    assert now['livePaint']<=76
    assert not now['screen']
    if ids[sc]==10006:
        assert now['placed']['100062/release']==1 and not now['placed'].get('100062/field')
    if ids[sc]==10009:
        assert now['placed']['100092/field']==1 and not now['placed'].get('100092/strike')
    if ids[sc]==10018:
        assert len(now['cyclones'])==1 and now['cyclones'][0]['targets']==3
    if ids[sc]==10023:
        assert len(now['rifts'])==1 and now['rifts'][0]['cuts']>=8
        assert all(k[1]!=100232 for k in now['contact'])
    metrics=now['alignment']
    assert metrics['maxTipError']<.1 and metrics['maxContactError']<.2,(sc,metrics)
    if hero['normalSkill']:
        assert metrics['measured'] and metrics['waveStarts']>0,(sc,metrics)
        assert metrics['waveStarts']<=sum(c[1]==hero['normalSkill'] for c in now['casts'])+1,(sc,metrics,now['casts'])
    for skill in [hero['normalSkill'],hero['initiativeSkill']]:
        if skill:assert str(skill) in now['signatures'],(sc,skill,now['writing'],now['signatures'])
    result.append(dict(id=ids[sc],name=hero['name'],frames=len(now['path']),main=hero['initiativeSkill'],
        action=next(v[0] for v in now['casts'] if v[1]==hero['initiativeSkill']),
        checksum=hashlib.sha256(json.dumps([now[k] for k in values]).encode()).hexdigest(),
        **{k:now[k] for k in ['rendered','alignment','screen','rifts','cyclones','beats','placed','visiblePaint','livePaint','casts','pulses','support','contact','hits','bullets','signatures','samples','writing','peakInk','ms','draws']}))
if len(result)==19:(out/'solo.json').write_text(json.dumps(result,indent=2,ensure_ascii=False))
