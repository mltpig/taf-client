"""Render every playable hero using the real launch entry point and two unmodified battle builds."""
import json,os,sys,hashlib
from pathlib import Path
out=Path(__file__).resolve().parent
report_dir=Path(os.getenv('INK_REPORT',out))
root=out.parents[2]
os.environ.setdefault('INK_BEFORE','http://127.0.0.1:18941')
os.environ.setdefault('INK_AFTER','http://127.0.0.1:18942')
import capture as compare
from capture import cache
read=lambda k:json.loads((root/f'assets/resources/json/static_{k}.json').read_text())
heroes=read('hero')
skills=read('skill')
lineup=sorted(int(k) for k in heroes)
assert len(lineup)==32
compare.ids=[[10001,10002,10003,10004],[10006,10007,10010,10011],
    [10017,10018,10019,10030],[10023,10024,10025,10027],[10029,10021,10009,10030]]
assert len(set(sum(compare.ids,[])))==19
compare.frames=300
a=compare.run
a=a[:a.index('    const strike=')] + """
    const rows=ids.map(id=>mod('HeroManager').getHeroDataById(id))
    const emit=(i,main)=>{
        const row=rows[i], id=Number(main?row.initiativeSkill:row.normalSkill)
        if(!id)return
        const actor=s.heros.find(h=>+h.pid===ids[i])
        const d=actor._addition.getSkillData(String(id))
        const m=s.monsters.filter(m=>m && !m.isDead)
        if(!m.length)return
        const enemy=m.reduce((prev,b)=>Math.abs(b.node.x-25)<Math.abs(prev.node.x-25)?b:prev)
        const ally=s.heros.find(h=>h!==actor)
        let target=JSON.parse(d.campType)[0]===0?(d.dragType===7?actor:ally):enemy
        if (d.type!==1 && d.type!==11) target=cc.v2(target.node.x,target.node.y)
        if (d.type===4||d.type===9)target=cc.v2(310,15)
        actor.addLaunchStart(String(id),target)
    }
    stats.path=[];stats.casts={};stats.resolved={};stats.owners={};stats.live=0;stats.stale=0
    stats.traits={};stats.support={};stats.kinds={};stats.missing=[];stats.finePeak=0;stats.rigid=0
    stats.drawings={};stats.inkMoves={};stats.contactMoves={};stats.activeForms=0
    if(fx.wake.trail?.forms){
        const forms=fx.wake.trail?.forms
        wrap(forms,'draw',(_,b)=>count(stats.inkMoves,b.skill))
        wrap(forms,'contact',(_,g,b)=>count(stats.contactMoves,b.skill))
    }
    wrap(fx,'cast',(_,id)=>count(stats.casts,id))
    if(fx.tide.installBreath){
        const choose=__require('InkBreath').score
        const expect=ids.map(id=>[id,rows[ids.indexOf(id)].normalSkill,rows[ids.indexOf(id)].initiativeSkill])
        for(const [who,n,a] of expect)for(const id of [n,a])if(+id && choose(+id)?.owner!==who)stats.missing.push(id)
        wrap(fx,'invoke',(_,b,p,dir,id)=>count(stats.resolved,id))
        wrap(fx,'assist',(_,id)=>count(stats.support,id))
        wrap(fx,'traitCue',(_,id)=>count(stats.traits,id))
        wrap(fx.tide,'bind',(ok,sp,kind,seed,b)=>{
            if(ok&&b){
                count(stats.owners,b.owner)
                count(stats.kinds,__require('InkTide').TideKind[kind])
            }
        })
    }
    stats.screen={};stats.beats={};stats.placed={};stats.visiblePaint={};stats.livePaint=0;stats.recycled=0
    const theatre=fx.wake.theatre
    if(theatre?.curtain)wrap(theatre.curtain,'tick',()=>{
        const c=theatre.curtain
        if(c.sprite?.node.active&&c.sprite?.spriteFrame)count(stats.screen,c.key||'baseline')
    })
    if(theatre){
        wrap(theatre,'place',(_,d)=>{count(stats.beats,d.skill);count(stats.placed,d.skill+'/'+d.beat)})
        wrap(theatre,'sample',(_,e)=>{
            if(e.node.opacity>2&&e.node.active&&e.sprite.spriteFrame?.getRect().width>1 && [theatre.tex,fx.tide.extra].includes(e.sprite.spriteFrame.getTexture())){
                count(stats.visiblePaint,e.design.skill)
                const b=__require('InkBreath').score(e.design.skill)
                if(b){count(stats.owners,b.owner);count(stats.drawings,b.owner)}
                count(stats.inkMoves,e.design.key)
                stats.livePaint=Math.max(stats.livePaint,theatre.active.length)
            }
        })
    }
    const strike=()=>{
        if(index===3||index===104||index===203)pack(index===3?8:5)
        for(let i=0;i<4;i++){
            if(index===9+63*i)emit(i,false)
            if(index===27+63*i)emit(i,true)
        }
    }
""" + a[a.index('    window.captured='):]
a=a.replace("id:'50003'","id:['50003','50002','50001','50021'][i%4]").replace('scene===3?5:2','8')
a=a.replace('-25+i%5*56, -24+Math.floor(i/5)*64','20+i%4*54,-41+Math.floor(i/4)*70')
a=a.replace('scratch.width=820;scratch.height=450','scratch.width=864;scratch.height=432')
a=a.replace('ctx.drawImage(c,0,c.height*.19,c.width*820/1200,c.height*.6,0,0,820,450)','ctx.drawImage(c,68,146,762,381,0,0,864,432)')
a=a.replace('            stats.draws.push','''            if(fx.wake.trail?.forms)stats.activeForms=Math.max(stats.activeForms,fx.wake.trail?.forms.live.size)
            stats.path.push(s.monsters.map(m=>[m.node.x,m.node.y]))
            stats.live=Math.max(stats.live,fx.tide.live.size)
            let beams=0
            for(const b of s.bullets)if(+b.data.type===11){
                beams++
                if(b.aniNode.getComponent(cc.Sprite).type===cc.Sprite.Type.SLICED)stats.rigid++
            }
            stats.finePeak=Math.max(stats.finePeak,beams)
            for(const [node,l] of fx.tide.live)if((!fx.active.some(s=>s.node===node)&&!s.bullets.some(b=>b.aniNode===node))||
                !l.sprite.spriteFrame||![fx.tide.tex,fx.tide.extra].includes(l.sprite.spriteFrame.getTexture()))stats.stale++
            stats.draws.push''')
# A rune can write a second HP change in the very same blow. Preserve its
# damage in the comparison, and verify the victim receives one notification.
a=a.replace("    const real=", """    const actions=mod('HurtDeal').prototype, rune=actions.addRuneHurt
    stats.supplement=[]
    let sameStrike=false
    actions.addRuneHurt=function(...args){
        sameStrike=!!args[4]
        try {return rune.apply(this,args)} finally {sameStrike=false}
    }
    const real=""").replace("if(read()<prev)stats.hp.push","if(read()<prev)(sameStrike?stats.supplement:stats.hp).push")
compare.run=a
cases=[int(x) for x in os.getenv('GROUPS_RUN','0 1 2 3 4').split()]
stages=os.getenv('BUILD_RUN','before after').split()
with compare.sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
    for sc in cases:
        for label in stages:
            dst=cache/f'{label}{sc}.json'
            if dst.exists():continue
            data=compare.capture(browser,label,sc,label=='after')
            print('group',sc,'effects',data['owners'],data['kinds'],'stale',data['stale'],'casts',data['casts'],flush=True)
            dst.write_text(json.dumps(data))
    browser.close()
if len(stages)==1:sys.exit()
report=[]
measurements=[]
for sc in cases:
    before,now=[json.loads((cache/f'{k}{sc}.json').read_text()) for k in ('before','after')]
    sample=lambda run:dict(drawCallsMedianP95=run['draws'],msMedianP95=run['ms'],frames=len(run['path']))
    measurements.append(dict(group=sc+1,before=sample(before),after=dict(**sample(now),paintPeak=now['livePaint'])))
    for field in ['hp','supplement','bullets','path','hits','casts']:
        assert before[field]==now[field],(sc,field)
    assert not now['missing'] and now['livePaint']<=76 and not now['stale'] and not now['rigid'],(sc,now['missing'],now['stale'],now['rigid'])
    if sc==4:assert now['finePeak']>0
    for who in compare.ids[sc]:
        h=heroes[str(who)]
        for n in (h['normalSkill'],h['initiativeSkill']):
            if n:assert str(n) in now['resolved'],(sc,n,now['resolved'])
        assert str(who) in now['owners'],(sc,who)
        if os.getenv('INK_REQUIRE_DRAWINGS'):assert now['drawings'].get(str(who)),(sc,who,now['drawings'])
    report.append(dict(ids=compare.ids[sc],verified=len(now['path']),additional=len(now['supplement']),digest=hashlib.sha256(json.dumps([now['hp'],now['supplement'],now['bullets'],now['path']]).encode()).hexdigest(),
        drawings=now.get('drawings',{}),
        **{k:now[k] for k in ['screen','beats','placed','visiblePaint','livePaint','inkMoves','contactMoves','activeForms','owners','kinds','hits','live','finePeak','rigid','peak','stale','casts','resolved','support','traits','ms','draws','voices']}))
if len(cases)==5:
    (report_dir/'roster.json').write_text(json.dumps(report,indent=2))
    (report_dir/'draws.json').write_text(json.dumps(measurements,indent=2)+'\n')
