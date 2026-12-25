"""Check the rendered blade's world-space tip on the real Cocos damage call."""
import os,json
from pathlib import Path
import capture as c
out=Path(__file__).resolve().parent
c.ids=[[10001],[10001],[10001],[10023],[10017],[10011]]
c.frames=45
base=c.run
c.run=base[:base.index("    const strike=")]+"""
    const cases=[[68,-11,1],[-160,103,1],[221,-129,2],[370,202,1],[185,100,3],[-145,-62,2]]
    const [dx,dy,speed]=cases[scene], hero=s.heros[0], skill=+hero.normalSkill
    const {clips}=__require('SmithFrames')
    const tracker=stats.tracker={dx,dy,speed,skill,flight:0,hit:[],sparks:[],direction:[]}
    const theatre=fx.wake.theatre
    let shot,target
    const world=n=>n.convertToWorldSpaceAR(cc.v2())
    const err=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)
    // Use the actual imported frame and its padding; do not assume the
    // visible leading pixel sits at the sprite node's centre.
    const tip=b=>{
        const n=b.aniNode,l=fx.tide.live.get(n),c=clips[l.clip],r=l.sprite.spriteFrame.getRect()
        const i=c.frames.findIndex(a=>a[1]===r.x && a[2]===r.y && a[3]===r.width && a[4]===r.height)
        if(i<0||l.sprite.trim)throw Error('Missing active pose')
        const x=(c.tip[i]/c.w-n.anchorX)*n.width
        return n.convertToWorldSpaceAR(cc.v2(x,(.5-n.anchorY)*n.height))
    }
    wrap(s,'createBullet',(b,d)=>{
        if(+d.id===skill&&!shot)shot=b
    })
    wrap(fx.tide,'bind',(ok,sp,kind,k,profile)=>{
        if(ok&&profile?.skill===skill)tracker.flight++
    })
    wrap(fx,'hit',(_,id,node,crit,angle,source)=>{
        if(+id!==skill)return
        if(source!==shot.node||node!==target.node)throw Error('Different recipient')
        tracker.hit.push({frame:index,error:err(tip(shot),world(node)),dx:node.x-hero.node.x,dy:node.y-hero.node.y})
    })
    wrap(theatre,'sample',(_,a)=>{
        if(a.design.skill===skill&&a.design.beat==='strike'&&a.follow)
           tracker.sparks.push(err(world(a.node),world(a.follow.node)))
    })
    const strike=()=>{
        if(index===2){
            pack(1)
            target=s.monsters[s.monsters.length-1]
            target.node.setPosition(hero.node.x+dx,hero.node.y+dy)
            fm.setTimeScale(speed)
        }
        if(index===4){
            const aim=scene===3?cc.v2(hero.node.x+dx,hero.node.y+dy):target
            if(scene===3)target.node.setPosition(-480,-85)
            hero.addLaunchStart(String(skill),aim)
        }
        if(shot?.node?.parent&&shot.aniNode?.opacity>0&&fx.tide.live.has(shot.aniNode)){
            const edge=tip(shot),n=shot.aniNode,left=n.convertToWorldSpaceAR(cc.v2(-11,0))
            const delta=edge.sub(left),toward=world(target.node).sub(edge)
            if(toward.mag()>6&&!tracker.hit.length&&scene!==3)
                tracker.direction.push(delta.dot(toward)/(delta.mag()*toward.mag()))
        }
    }
""" +base[base.index('    window.captured='):]
with c.sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    rows=[]
    for index,group in enumerate(c.ids):
        c.frames=[24,29,22,69,13,21][index]
        row=c.capture(browser,'after',index,False)['tracker']
        print(index,row['flight'],row['hit'][:1],len(row['sparks']),row['direction'][:3])
        assert row['flight']==1,row
        if index==3:
            assert not row['hit'] and not row['sparks'],row
        else:
            assert len(row['hit'])==1 and row['hit'][0]['error']<1 and row['sparks'] and max(row['sparks'])<.2,row
            assert row['direction'] and min(row['direction'])>.95,row
        rows.append(row)
    browser.close()
    (out/'wave_test.json').write_text(json.dumps(rows,indent=2))
