"""Play precisely the same offline fight in two isolated Creator builds."""
from pathlib import Path
import os,sys,json
out=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(out.parent/'vfxsmith'))
import capture as c
label=sys.argv[1]
c.ids={5:[10006],27:[10029]}
a=c.run
a=a[:a.index('    const strike=')]+"""
    const hero=s.heros.find(h=>+h.pid===ids[0]),row=mod('HeroManager').getHeroDataById(ids[0])
    stats.casts=[];stats.pulses=[];stats.contact=[];stats.beats=[];stats.path=[];stats.pose=[];stats.turns=[]
    wrap(fx,'cast',(_,id,c)=>stats.casts.push([index,id,Math.round(c.x),Math.round(c.y)]))
    wrap(fx,'pulse',(_,id)=>stats.pulses.push([index,id]))
    wrap(fx,'hit',(_,id,p)=>stats.contact.push([index,id,Math.round(p.x),Math.round(p.y)]))
    wrap(mod('InkTheatre'),'cue',(_,st,id,k,p,target)=>stats.beats.push([index,id,k,Math.round(p.x),Math.round(p.y),target&&Math.round(target.x),target&&Math.round(target.y)]))
    const strike=()=>{
        if(index===3)pack(6)
        if(index===30){
            hero.addLaunchStart(String(row.initiativeSkill),cc.v2(0,-12))
        }
    }
""" +a[a.index('    window.captured='):]
a=a.replace('scene===3?5:2','8').replace('-25+i%5*56, -24+Math.floor(i/5)*64','[-38,29,99,149,222,34][i],[-32,54,-50,73,-10,-88][i]')
a=a.replace('scratch.width=820;scratch.height=450','scratch.width=1120;scratch.height=736')
a=a.replace('ctx.drawImage(c,0,c.height*.19,c.width*820/1200,c.height*.6,0,0,820,450)','ctx.drawImage(c,c.width*.18,c.height*.124,c.width*700/1200,c.height*460/750,0,0,1120,736)')
a=a.replace('            stats.draws.push','''            stats.path.push(s.monsters.map(m=>[m.node.x,m.node.y]))
            const duet=fx.wake.theatre.duet
            if(duet&&duet.active.length&&duet.active[0].swells.length>stats.turns.length)stats.turns.push(index)
            if(duet)stats.pose.push(duet.active.map(e=>[e.id,e.frame,e.node.active,e.node.opacity]))
            stats.draws.push''')
a=a.replace("    const real=", """    const actions=mod('HurtDeal').prototype, rune=actions.addRuneHurt
    stats.supplement=[]
    let sameStrike=false
    actions.addRuneHurt=function(...args){
        sameStrike=!!args[4]
        try {return rune.apply(this,args)} finally {sameStrike=false}
    }
    const real=""").replace("if(read()<prev)stats.hp.push","if(read()<prev)(sameStrike?stats.supplement:stats.hp).push")
c.run=a
with c.sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
    issues=[]
    page=browser.new_page
    def create(**kwargs):
        kwargs.update(viewport=dict(width=1920,height=1200))
        o=page(**kwargs)
        o.on('console',lambda msg:issues.append(msg.text[:160]) if msg.type=='error' and any(k in msg.text.lower() for k in ['shader','glsl','program','duet']) else None)
        return o
    browser.new_page=create
    for i,n in enumerate([168,132]):
        c.frames=n
        case=[5,27][i]
        r=c.capture(browser,label,case,True)
        for f in range(n):
            (c.cache/f"{label}{case}-{f:03}.jpg").replace(c.cache/f"{label}{i}-{f:03}.jpg")
        assert not issues,issues[:1]
        (c.cache/f'{label}{i}.json').write_text(json.dumps(r))
        print(r['size'],r['beats'][:20],flush=True)
    browser.close()
