// BRUSH_URL points to a local build with a local guest API. BRUSH_OUT enables
// one combat screenshot per squad and summary.json.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict')
const {gods}=require('./jade-gods.cjs')
const {chromium}=require(require.resolve('playwright-core',{paths:[
    __dirname,path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')
]}))
const url=process.env.BRUSH_URL||'http://127.0.0.1:18483/',out=process.env.BRUSH_OUT
const local=u=>['127.0.0.1','localhost','[::1]'].includes(new URL(u).hostname)
const squads=[
    {team:[10019,10002,10030,10011,10017],cells:[2,5,3,6,0]},
    {team:[10001,10010,10003,10024,10019],cells:[1,3,0,6,5]},
    {team:[10018,10004,10006,10007,10023],cells:[3,4,1,8,5]},
    {team:[10023,10009,10021,10017,10002],cells:[0,4,1,7,5]},
    {team:[10029,10025,10027,10030,10002],cells:[3,1,2,6,5]}
]

// Sample only frames that reached the screen. Walk the report independently
// so a long frame crossing an action boundary still accounts for every hit.
function observe(capture){
    const ui=window.rosterUI,{homePoint}=__require('HuntMotion')
    const {units,enemies,stage,board}=__require('ModuTables').tables
    const haloIds=units.map(u=>u.id).sort((a,b)=>a-b)
    const hurtMs=Math.max(stage[0].hurtMs,stage[0].shakeMs)
    const armature=window.dragonBones?.ArmatureDisplay||cc.js.getClassByName('dragonBones.ArmatureDisplay')
    const check=(value,message)=>{if(!value)throw Error(message)}
    const finite=v=>v&&Number.isFinite(v.x)&&Number.isFinite(v.y)
    const close=(a,b)=>finite(a)&&finite(b)&&Math.hypot(a.x-b.x,a.y-b.y)<.01
    const stats=ui.stats={frames:0,contacts:0,damage:0,casts:0,absorbed:0,actors:{},seen:[],time:0,round:0,awayFrames:0,
        columns:board[0].columns.length,lanes:board[0].lanes.length}
    const expected={},clips=new Map(),objects=new Map()
    const {originalSheet,guardSheet,fieldSheet}=__require('HuntPaper'),{crop,strips,fields}=__require('HuntSheets')
    function key(obj){
        if(!objects.has(obj))objects.set(obj,objects.size+1)
        return objects.get(obj)
    }
    function init(b,p){
        check(Object.keys(p.fighters).length===6&&p.lineup.length===6,'expected a five-on-one duel')
        const r=__require('JadeService').huntRules()
        stats.rules={rageAttack:r.rageAttack,rageHit:r.rageHit,guardSeat:r.guardSeat,heroes:r.heroes}
        for(const u of b.units){
            const {style,artId}=p.fighters[u.id]
            const row=u.id>0?units.find(r=>r.id===u.id):enemies.find(r=>r.region===b.region)
            check(artId===(u.id>0?u.id:-row.id)&&style.id===artId,'wrong actor '+u.id)
            check(row?.ultimate===u.ultimate&&row.speed===u.speed&&(row.role==='ranged')===u.ranged&&
                (u.id>0||row.cell===u.cell&&row.skin===u.skin),'server / client mismatch '+u.id)
            expected[u.id]={...u,shield:0,home:homePoint(u),contact:-Infinity}
            stats.actors[u.id]={id:u.id,artId,name:u.name,ultimate:u.ultimate,art:style.art,beats:row.beats,
                animations:[],clips:[],normal:0,major:0,portraits:0,grips:0,tips:0,stagedHits:0}
            let count=0
            for(const e of b.events)if(e.hero===u.id){
                clips.set(e,e.kind==='ultimate'?style.finisher:style.routine[count++%style.routine.length])
            }
        }
    }
    let cursor=0,hit=0,active,rendered
    function sample(s,p,b,ms){
        if(!stats.frames)init(b,p)
        check(ms>=stats.time,'clock reversed')
        stats.time=ms
        stats.frames++
        const now=ms+1e-6
        while(cursor<b.events.length&&b.events[cursor].at<=now){
            if(!active){
                active=b.events[cursor]
                stats.round=active.round
                // The cast belongs before this action, even when one frame
                // crosses the previous hit and the new action's start.
                if(active.channel?.cast)stats.casts++
                for(const u of active.channel?.state||[]){
                    const state=expected[u.id]
                    if(!state.hp&&u.hp)state.contact=-Infinity
                    Object.assign(state,u,{negative:u.negative||'',home:homePoint(u)})
                }
                expected[active.hero].rage=active.rage
                hit=0
                rendered=null
            }
            while(active.hits[hit]?.at<=now){
                const h=active.hits[hit++]
                if(hit===1){
                    if(active.heroMeter!=null)expected[active.hero].meter=active.heroMeter
                    if(active.targetMeter!=null)expected[active.target].meter=active.targetMeter
                }
                Object.assign(expected[h.target],{hp:h.hp,rage:h.rage,contact:h.at})
                expected[h.target].shield-=h.absorbed||0
                stats.absorbed+=h.absorbed||0
                stats.contacts++
                if(active.hero>0)stats.damage+=h.damage
            }
            if(now<active.end)break
            cursor++
            active=null
        }
        check(!stats.round||p.round===stats.round,'round @ '+ms)
        check(p.hits===stats.contacts&&p.damage===stats.damage,'contact count or damage @ '+ms)
        const solo=active?.kind==='ultimate'&&!p.planted
        if(!solo)check(p.cutIn===-1&&p.blackout===0&&!p.rift?.root.active&&!p.cast?.root.active,
            'solo leaked into ordinary play @ '+ms)
        for(const {id} of b.units){
            const f=p.fighters[id],a=f.action,r=stats.actors[id],tag=id+' @ '+ms
            const state=expected[id],home=state.home
            check(f.hp===state.hp&&f.rage===state.rage&&f.meter===(state.meter??0),'HP / rage / meter '+tag)
            check(f.cell===state.cell&&f.shield===state.shield&&(f.negative||'')===(state.negative||''),'seat / shield / status '+tag)
            check(active?.hero===id?a===active:!a,'missing or overlapping turn '+tag)
            check(finite(f.node)&&close(home,f.foot),'formation '+tag)
            if(armature)check(!f.node.getComponentsInChildren(armature).some(c=>c.enabledInHierarchy),'active armature '+tag)
            if(!f.hp)continue
            const away=Math.hypot(f.node.x-home.x,f.node.y-home.y-f.height/2)
            const evading=active?.dodge&&active.target===id&&now>active.hits[0].at-128&&now<active.hits.at(-1).at+178
            if(!a&&!evading&&now-state.contact>=hurtMs)check(away<.5,'failed to return '+tag)
            if(evading)check(away<=53,'dodge left its lane '+tag)
            if(a&&p.planted)check(away<30,'planted actor left seat '+tag+' by '+away)
            if(a&&away>2)stats.awayFrames++
            const illustrated=a&&solo&&a.hits.every(h=>h.target===a.target)
            const paper=f.paper,sprite=paper?.node.getComponent(cc.Sprite),frame=sprite?.spriteFrame
            const guard=p.cast?.pigment.receiver
            if(id<0&&active?.target===id){
                check(!guard?.active&&!guardSheet(f.artId)&&paper.node.opacity===255,'alternate boss graphic '+tag)
                check(paper.clip==='breath'||paper.clip==='flinch','wrong boss reaction '+tag)
            }
            if(solo&&active.target===id&&guard?.active){
                const reaction=guard.getComponent(cc.Sprite)
                check(reaction?.enabledInHierarchy&&reaction.spriteFrame?.getTexture()===guardSheet(f.artId)&&
                    guard.opacity>0&&paper.node.opacity===0&&guard.scaleX===1,'missing reaction '+tag)
            }else check(sprite?.enabledInHierarchy&&paper.node.opacity>0&&frame?.textureLoaded(),'missing sprite '+tag)
            if(illustrated){
                check(f.illustrated&&f.soloRain===(id===10001)&&away<.01&&paper.clip===(id===10001?f.style.finisher+'0':'breath')&&
                    paper.index===(id===10001?12:0),'caster broke guard '+tag)
                const drawing=id!==10001&&p.cast?.root.active
                check(f.node.opacity===(drawing?0:Math.round(255*(1-p.blackout))),'caster veil '+tag)
                if(drawing)check(p.cast.root.opacity===255,'ghosted actor '+tag)
            }else check(f.node.opacity>0,'hidden sprite '+tag)
            check(typeof paper.clip==='string'&&paper.clip&&Number.isInteger(paper.index)&&paper.index>=0,'bad pose '+tag)
            if(!a)continue
            check(clips.get(a)===f.clip,'wrong clip '+tag)
            if(!r.animations.includes(paper.clip))r.animations.push(paper.clip)
            if(!r.clips.includes(f.clip))r.clips.push(f.clip)
            const major=a.kind==='ultimate'
            const pose=paper.clip+'/'+paper.index,rect=frame.getRect()
            const area=[key(frame.getTexture()),rect.x,rect.y,rect.width,rect.height].join(',')
            check(rect.width>0&&rect.height>0,'empty frame '+tag)
            if(!rendered){
                rendered={id,at:a.at,pose,frame:key(frame),area,grips:0,tips:0,moved:false,planted:p.planted}
                stats.seen.push(rendered)
                r[major?'major':'normal']++
            }
            check(rendered.planted===p.planted,'stance changed mid-turn '+tag)
            if(p.cutIn>=0){
                // The report must hold before the first hit while the artwork plays.
                rendered.hold??=ms
                check(!hit&&ms===rendered.hold&&p.cutIn>=(rendered.progress??0)&&p.cutIn<=1,'cut-in timing '+tag)
                rendered.progress=p.cutIn
                const sprite=s.screen.getChildByName('inkPortrait')?.getChildByName('painting')?.getComponent(cc.Sprite)
                if(!s.fm.isPause&&sprite?.enabledInHierarchy&&sprite.node.parent.opacity>0){
                    const rect=sprite.spriteFrame.getRect()
                    const cel=[rect.x,rect.y].join(',')
                    const sequence=rendered.cels??=[]
                    if(sequence[sequence.length-1]!==cel)sequence.push(cel)
                }
                if(!s.fm.isPause&&p.cutIn>=.35&&p.cutIn<=.65){
                    const panel=s.screen.getChildByName('inkPortrait')
                    const node=panel?.getChildByName('painting'),art=node?.getComponent(cc.Sprite)
                    check(p.blackout>=.98&&art?.enabledInHierarchy&&panel.opacity>0&&node.opacity>0,'hidden portrait '+tag)
                    check(art.spriteFrame?.textureLoaded()&&art.spriteFrame.getTexture()===cc.resources.get('inkPortrait/'+f.artId,cc.Texture2D),'wrong portrait '+tag)
                    if(!rendered.portrait)r.portraits++
                    rendered.portrait=true
                }
            }else if(solo&&hit&&p.blackout>=.98)rendered.impact=true
            // Check the scene after the portrait. A slow browser may skip a
            // charge phase but must never step backwards or restart on impact.
            const rain=id===10001,stage=rain?p.rift:p.cast
            if(illustrated&&!rain&&hit&&p.blackout>=.98)
                check(stage?.root.activeInHierarchy&&stage.pigment.node===stage.root,'missing ink stage '+tag)
            if(illustrated&&p.cutIn<0&&p.blackout>=.98&&stage?.root.active){
                const blade=rain?stage.blade.pose:stage.pose
                check(finite(blade)&&Number.isFinite(blade.tipX)&&Number.isFinite(blade.tipY),'invalid drawn pose '+tag)
                const {cel}=blade,sequence=rendered.sweep??=[]
                check(Number.isInteger(cel)&&cel>=0&&cel<=3&&(!hit||cel===3),'mistimed sweep '+tag)
                if(cel!==sequence.at(-1)){
                    check(!sequence.length||cel>sequence.at(-1),'repeated swing '+tag)
                    sequence.push(cel)
                }
                const target=p.fighters[a.target],steps=rendered.casting??=[]
                if(rain){
                    const {root,seated:actor}=stage.blade,mini=actor?.node,seated=mini?.getComponent(cc.Sprite)
                    check(!root.getChildByName('shenSweep'),'oversized figure on stage '+tag)
                    check(seated?.enabledInHierarchy&&mini.opacity>0&&seated.spriteFrame?.textureLoaded()&&
                        paper.film.pages.includes(seated.spriteFrame.getTexture()),'missing or wrong paper caster '+tag)
                    const foot={x:(mini.x-target.foot.x)*s.canvas.scaleX,y:(mini.y-target.foot.y)*s.canvas.scaleY}
                    rendered.seat??=foot
                    check(close(rendered.seat,foot)&&mini.angle===0,'caster left its mark '+tag)
                    const n=actor.index,film=actor.film.data
                    check(actor.clip==='ritual'&&Number.isInteger(n)&&n>=0&&n<24,'bad ritual pose '+tag)
                    check(!steps.length||n>=steps.at(-1),'reversed ritual '+tag)
                    if(n!==steps.at(-1))steps.push(n)
                    const [page,x,y,w,h,px,py]=film.frames[film.clips.ritual[n]],rect=seated.spriteFrame.getRect()
                    check(seated.spriteFrame.getTexture()===actor.film.pages[page]&&rect.x===x&&rect.y===y&&
                        rect.width===w&&rect.height===h&&Math.abs(mini.anchorX*w-px)<.01&&Math.abs((1-mini.anchorY)*h-py)<.01,
                        'wrong ritual sprite or anchor '+tag)
                    const halo=stage.halo
                    if(halo.root.activeInHierarchy&&halo.root.opacity>100){
                        const dy=halo.root.y-mini.y,h=cc.winSize.height/s.canvas.scaleY
                        check(Math.abs(halo.root.x-mini.x)<.01&&dy>.21*h&&Math.abs(dy-halo.ring.node.width*129/384)<.09*h,
                            'paper actor missed lower halo edge '+tag)
                    }
                    if(hit&&!rendered.halo){
                        const ring=halo.ring,frame=ring.spriteFrame
                        check(halo.id===id&&halo.root.activeInHierarchy&&halo.root.opacity>0&&ring.enabledInHierarchy&&
                            ring.node.opacity>0&&frame?.textureLoaded(),'hidden or stale hero halo '+tag)
                        const rect=frame.getRect()
                        check(frame.getTexture()===cc.resources.get('inkPortrait/heroHalo',cc.Texture2D)&&
                            Math.floor((rect.x+rect.width/2)/384)+5*Math.floor((rect.y+rect.height/2)/384)===haloIds.indexOf(id),
                            'wrong halo crop '+tag)
                        rendered.halo=true
                    }
                    if(hit){
                        check(blade.release===1,'unfinished sword sweep at impact '+tag)
                        if(!rendered.bladeAtHit)r.stagedHits++
                        rendered.bladeAtHit=true
                    }
                }else{
                    const {scene:ink,pigment}=stage,{node,revision,field,contact}=pigment
                    const dir=Math.sign(id),drawing=blade.frame,sprite=node.getComponent(cc.Sprite)
                    const art=sprite?.spriteFrame,texture=originalSheet(f.artId)
                    check(blade.id===f.artId&&ink.id===f.artId&&ink.art===f.style.art,'wrong caster '+tag)
                    check(stage.root===node&&sprite?.enabledInHierarchy&&node.opacity>0&&node.width>0&&node.height>0&&
                        node.scaleX===1&&node.scaleY===1&&texture&&art?.textureLoaded()&&art.getTexture()===texture,
                        'wrong original sheet or facing '+tag)
                    check(Number.isInteger(drawing)&&drawing>=0&&drawing<12&&pigment.frame===drawing&&
                        (drawing>=5)===!!hit&&(!steps.length||drawing>=steps.at(-1)),'invalid or reversed drawing '+tag)
                    if(drawing!==steps.at(-1))steps.push(drawing)
                    // Some sheets have hand-adjusted clearances. Check the
                    // crop actually sent to the sprite and its grid cell.
                    const [x,y,w,h]=crop(f.artId,drawing),rect=art.getRect(),cols=id<0?3:4
                    const area=[rect.x,rect.y,rect.width,rect.height].join(',')
                    check(rect.x===x&&rect.y===y&&rect.width===w&&rect.height===h&&w>0&&h>0&&
                        Math.floor((x+w/2)*cols/texture.width)===drawing%cols&&
                        Math.floor((y+h/2)*4/texture.height)===Math.floor(drawing/cols),'wrong original crop '+tag)
                    const own=a.hits.filter(h=>h.kind===a.kind)
                    const latest=own.filter(h=>h.at<=now).length-1
                    const elapsed=latest<0?Infinity:now-own[latest].at
                    check(ink.hits.length===own.length&&own.every((h,i)=>ink.hits[i]===h.at-a.hits[0].at)&&
                        ink.index===latest&&ink.age===now-a.hits[0].at&&ink.dt===elapsed&&
                        Math.abs(ink.end-(now-own.at(-1).at))<.001,'wrong ink contacts '+tag)
                    if(own.length<r.beats&&now>=own.at(-1).at){
                        rendered.stopped??=drawing
                        check(rendered.stopped===drawing,'continued a clipped attack '+tag)
                    }
                    check(contact===(elapsed<104),'mistimed impact '+tag)
                    // Project the artist's original cell marks
                    // through the cropped sprite, including hand-cut gutters.
                    const project=(u,v)=>s.canvas.convertToNodeSpaceAR(node.convertToWorldSpaceAR(cc.v2(
                        ((u-x+drawing%cols*texture.width/cols)/w-node.anchorX)*node.width,(1-(v-y+Math.floor(drawing/cols)*256)/h-node.anchorY)*node.height)))
                    const strip=strips[f.artId],[mx,my]=strip.marks[Math.max(0,Math.min(4,drawing-5))]
                    const torso={x:blade.x,y:blade.y},tip={x:blade.tipX,y:blade.tipY}
                    const [seat,floor]=strip.feet[drawing]
                    check(close(project(seat,floor-strip.height*.55),torso)&&close(project(mx,my),tip)&&dir*(tip.x-torso.x)>0,
                        'misplaced original drawing '+tag)
                    const effect=fields[f.artId],page=fieldSheet(f.artId)
                    check(effect?.page&&page&&page!==texture,'missing field sheet '+tag)
                    // Two skills share opposite halves of each page, except
                    // the guardian and its converging winds on the vow page.
                    const layers=[field.back,field.front,field.spirit].filter(layer=>layer.node.active)
                    for(const layer of layers){
                        const image=layer.spriteFrame
                        check(layer.enabledInHierarchy&&image?.textureLoaded()&&image.getTexture()===page,
                            'wrong field texture '+effect.page+' '+tag)
                        const rect=image.getRect()
                        const col=Math.floor((rect.x+rect.width/2)*4/page.width)
                        const row=Math.floor((rect.y+rect.height/2)*4/page.height)
                        const guardian=f.artId===10002&&layer===field.spirit
                        const cel=row*4+col-(guardian?0:effect.offset)
                        check(rect.width>0&&rect.height>0&&col>=0&&col<4&&cel>=0&&cel<8&&
                            (guardian||cel===field.frame),'wrong field exposure '+effect.page+' '+tag)
                    }
                    if(!effect.dash){
                        check(close(project(seat,floor),home),'ranged caster left its seat '+tag)
                    }
                    if(contact){
                        check(layers.some(layer=>layer!==field.spirit&&layer.node.opacity>0)&&close(field,target.foot),
                            'field missed the target '+tag)
                        if(effect.dash&&ink.end<=effect.dash[2]){
                            const foot=project(seat+strip.marks[0][0]-strip.feet[5][0],floor)
                            check(close(foot,target.foot)&&Math.abs(tip.x-target.foot.x)<=target.height*.45,
                                'melee strike missed target '+tag)
                        }
                        if(!rendered.bladeAtHit)r.stagedHits++
                        rendered.bladeAtHit=true
                    }
                    const prev=rendered.lastCast
                    if(prev){
                        if(prev.ms===ms)check(drawing===prev.drawing&&close(prev.torso,torso)&&
                            close(prev.tip,tip)&&prev.revision===revision,'cast advanced during hit stop '+tag)
                        if(drawing===prev.drawing){
                            check(prev.area===area&&prev.revision===revision,'held drawing reloaded '+tag)
                        }else{
                            check(prev.area!==area&&revision>prev.revision,'stale original frame '+tag)
                            rendered.changed=true
                        }
                    }
                    rendered.lastCast={ms,drawing,area,torso,tip,revision}
                }
            }
            // Require distinct artwork as well as a new frame object.
            if(pose!==rendered.pose&&key(frame)!==rendered.frame&&area!==rendered.area)rendered.moved=true
            const grip=f.grip(),tip=f.tip(),actual=paper.grip(s.canvas),edge=paper.grip(s.canvas,'edge')
            check(finite(grip),'invalid grip '+tag)
            if(actual!=null){
                check(close(actual,grip),'grip drift '+tag)
                rendered.grips++
                r.grips++
            }
            if(tip!=null)check(finite(tip)&&!close(tip,grip),'invalid tip '+tag)
            if(edge!=null){
                check(close(edge,tip),'weapon drift '+tag)
                rendered.tips++
                r.tips++
            }
            if(capture&&id>0&&ms>=a.at+250&&(!ui.picture||major&&!stats.picture.major)){
                ui.picture=cc.game.canvas.toDataURL('image/png')
                stats.picture={id,ms,major}
            }
        }
    }
    function draw(){
        const s=ui.scene(),p=s?.playback,b=s?.plan?.hunt
        if(!p||!b||!s.time)return
        try{
            sample(s,p,b,s.time*1000)
            if(!s.ended)return
            check(cursor===b.events.length,'truncated replay')
            ui.done=true
        }catch(e){ui.failure=String(e.stack||e)}
        cc.director.off(cc.Director.EVENT_AFTER_DRAW,draw)
    }
    cc.director.on(cc.Director.EVENT_AFTER_DRAW,draw)
}

// Strict rules for fresh guests. Migrated legacy saves are covered separately.
function verifyTurns(b,stats){
    assert.equal(b.mode,'turn')
    assert.equal(b.roundLimit,20,'fresh abyss round limit')
    assert(!('limitMs' in b))
    assert.equal(b.team.length,5)
    assert.equal(b.units.length,6)
    const god=gods[b.region]
    assert.equal(stats.actors[-1].artId,god.id)
    assert.deepEqual(b.units.filter(u=>u.id<0).map(u=>[u.id,u.skin,u.name,u.ultimate,u.cell]),
        [[-1,god.skin,god.name,god.ultimate,4]])
    const units=new Map(b.units.map(u=>[u.id,{...u,maxHP:u.hp,shield:0}]))
    const width=stats.columns
    const {board}=require('../scripts/load-modu.cjs').tables
    const {rageAttack,rageHit,guardSeat,heroes}=stats.rules
    for(const key of ['spirit','decision','strategy'])assert(!(key in b))
    assert.equal(b.spiritMax,100)
    assert.equal(stats.seen.length,b.events.length)
    const number=u=>board[0].numbers[u.cell]
    const lane=u=>Math.floor(u.cell/width)
    for(const u of units.values())if(u.id>0){
        const h=heroes.find(v=>v.id===u.id)
        assert.equal(u.hp,h.maxHp)
        assert.equal(u.speed,h.speed)
        assert.deepEqual(u.passive,h.passive)
        assert.equal(!!u.guard,h.guard&&number(u)===guardSeat)
        assert.equal(u.meter??0,u.passive.initial)
    }
    let round=0,end=0,contacts=0,queue=[]
    for(const [i,e] of b.events.entries()){
        const tag='action '+i
        const actor=units.get(e.hero),target=units.get(e.target)
        for(const key of ['tactic','channel','heroBonus','targetBonus'])assert(!(key in e))
        assert.equal(e.at,end)
        end=e.end
        if(round!==e.round){
            assert.equal(e.round,round+1)
            round=e.round
            assert(queue.every(u=>!u.hp))
            queue=[...units.values()].filter(u=>u.hp)
        }
        assert(actor.hp&&target.hp&&actor.id*target.id<0)
        assert(queue.includes(actor))
        assert(queue.every(u=>!u.hp||u.speed<actor.speed||u.speed===actor.speed&&
            (actor.id*u.id<0||number(u)>=number(actor))),'speed or seat '+tag)
        queue.splice(queue.indexOf(actor),1)
        const foes=[...units.values()].filter(u=>u.id*actor.id<0&&u.hp)
        foes.sort((a,b)=>Number(!!b.guard)-Number(!!a.guard)||
            Math.abs(lane(a)-lane(actor))-Math.abs(lane(b)-lane(actor))||
            b.cell%width-a.cell%width||number(a)-number(b))
        assert.equal(target.id,foes[0].id,'target '+tag)
        assert.equal(!!e.guard,!!target.guard)
        assert.equal(e.kind,actor.rage===b.rageMax?'ultimate':'normal')
        actor.rage=e.kind==='ultimate'?0:Math.min(b.rageMax,actor.rage+rageAttack)
        assert.equal(e.rage,actor.rage)
        const charge=(u,n,attack)=>{
            if(n===undefined)return ''
            const p=u.passive
            assert.equal(p.effect==='crit',attack)
            const total=(u.meter??0)+p.gain
            u.meter=total%b.spiritMax
            assert.equal(n,u.meter)
            return total>=b.spiritMax?p.effect:''
        }
        const effects=[charge(actor,e.heroMeter,true),charge(target,e.targetMeter,false)]
        for(const effect of ['crit','immune','dodge','block'])assert.equal(!!e[effect],effects.includes(effect))
        const missed=e.immune||e.dodge
        if(!missed)target.rage=Math.min(b.rageMax,target.rage+rageHit)
        let last=e.at
        for(const h of e.hits){
            assert(h.at>=last&&h.at<=e.end&&h.target===target.id&&target.hp>0)
            assert.equal(h.rage,target.rage)
            assert.equal(h.hp,target.hp-h.damage)
            assert.equal(!!h.damage,!missed)
            target.hp=h.hp
            last=h.at
            contacts++
        }
        if(e.hero===-1&&e.kind==='ultimate'){
            assert(e.hits.length<=god.beats&&(!target.hp||e.hits.length===god.beats),tag+' wrong beat count')
            for(const [j,h] of e.hits.entries()){
                assert.equal(h.at-e.at,510+Math.floor(290*j/Math.max(1,god.beats-1)),tag+' wrong impact')
                assert.equal(h.fx,god.fx,tag+' wrong effect')
            }
        }
        const drawn=stats.seen[i]
        assert(drawn.id===e.hero&&drawn.at===e.at,'wrong actor or start '+tag)
        if(e.kind==='ultimate'&&!drawn.planted&&e.hits.every(h=>h.target===e.target)){
            assert(!drawn.moved&&drawn.sweep?.length>=2&&drawn.bladeAtHit,'missing staged attack '+tag)
            assert(drawn.casting?.length>=4,'missing cast motion '+tag)
            if(e.hero===10001)assert(drawn.halo,'missing ritual halo '+tag)
            else assert(drawn.changed,'original drawing never changed '+tag)
        }else{
            // Only the film's own attacks use grip/edge pins. Staged turns
            // project the drawing and its tip above a hidden idle sprite.
            assert(drawn.moved,'no sprite change '+tag)
            assert(drawn.grips&&drawn.tips,'missed grip or weapon tip '+tag)
        }
        if(e.kind==='ultimate'&&!drawn.planted){
            assert(drawn.portrait&&drawn.impact,'missing portrait or dark impact '+tag)
            const count=new Set(drawn.cels).size
            assert(count>=6&&drawn.cels.length===count,'missing or repeating animation frames '+tag)
        }
    }
    assert.equal(stats.round,round)
    assert.equal(stats.contacts,contacts)
    assert.equal(stats.casts,0)
    assert.equal(end,b.durationMs)
    assert.equal(stats.absorbed,0)
    const reason=!units.get(-1).hp?'kill':b.team.every(id=>!units.get(id).hp)?'wipe':'limit'
    assert.equal(b.reason,reason)
    assert.equal(b.win,reason==='kill')
    if(reason==='limit'){
        assert.equal(round,b.roundLimit)
        assert(queue.every(u=>!u.hp),'truncated final round')
    }
    return [...units.values()].map(u=>[u.id,u.hp,u.rage])
}

async function play(browser,formation,number){
    // No persistent profile, imported cookies or reused guest keys.
    const ctx=await browser.newContext({viewport:{width:1392,height:720},hasTouch:true,isMobile:true})
    const page=await ctx.newPage(),errors=[],requests=[]
    page.setDefaultTimeout(90000)
    page.on('pageerror',e=>errors.push(String(e.stack||e).slice(0,500)))
    page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_FAILED'))errors.push(m.text().slice(0,350))})
    page.on('request',r=>{
        if(r.method()!=='POST')return
        const endpoint=new URL(r.url()).pathname.split('/').pop()
        if(!local(r.url()))errors.push('nonlocal API '+endpoint)
        if(endpoint==='login'&&r.postDataJSON().guestKey)errors.push('reused guest')
        requests.push(endpoint)
    })
    const tap=async name=>{
        await page.waitForFunction(k=>!!rosterUI.find(k),name)
        const [x,y]=await page.evaluate(k=>{
            const p=rosterUI.find(k).convertToWorldSpaceAR(cc.v2())
            return [p.x*innerWidth/cc.winSize.width,(1-p.y/cc.winSize.height)*innerHeight]
        },name)
        await page.touchscreen.tap(x,y)
        await page.waitForTimeout(120)
    }
    const response=name=>page.waitForResponse(
        r=>r.request().method()==='POST'&&new URL(r.url()).pathname.endsWith('/jade/'+name),
        {timeout:name==='finish'?210000:90000})
    try{
        await page.addInitScript(()=>{
            if(window!==top||!/^https?:$/.test(location.protocol))return
            localStorage.setItem('modu.hunt.portraits.1','on')
        })
        await page.goto(url)
        await page.waitForFunction(()=>window.__require&&window.cc&&cc.find&&cc.find('Canvas/lineBtn')?.activeInHierarchy&&__require('AssetManager').default.getPrefab('awardPanel'))
        await page.evaluate(()=>{
            function find(name,n=cc.find('Canvas')){
                if(!n?.activeInHierarchy)return
                if(n.name===name)return n
                for(const child of n.children){const v=find(name,child);if(v)return v}
            }
            window.rosterUI={find,scene:()=>__require('GameManager').default.getFM()?.brush}
        })
        await page.waitForFunction(()=>rosterUI.find('loginBtn')&&__require('InkEvolution').onlineJade())
        await tap('loginBtn')
        await tap('turnHome')
        await page.waitForFunction(()=>!!rosterUI.find('huntMenu'))
        const confirmed=await page.evaluate(async formation=>{
            const {saveHunt,savedHunt}=__require('JadeService')
            return saveHunt({...formation,rev:savedHunt().rev})
        },formation)
        assert.deepEqual(confirmed,{...formation,rev:2})
        assert.deepEqual(await page.evaluate(()=>__require('HuntFormation').loadFormation()),confirmed)
        const tier=number===1?0:2
        await tap('huntMenu')
        const region=[0,3,1,2,4][number-1]
        await tap('region'+region)
        await tap('tier'+tier)
        await page.evaluate(observe,!!out)
        const [start,finish]=await Promise.all([response('start'),response('finish'),tap('huntStart')])
        assert(start.ok()&&finish.ok())
        const b=(await start.json()).data.battle,result=(await finish.json()).data
        assert.equal(b.mode,'turn')
        assert.equal(b.tier,tier)
        assert.equal(b.region,region)
        assert.equal(start.request().postDataJSON().loadoutRev,confirmed.rev)
        assert.equal(start.request().postDataJSON().strategy,undefined)
        assert.equal(start.request().postDataJSON().spirit,undefined)
        assert.deepEqual(b.team,formation.team)
        assert.deepEqual(b.cells,formation.cells)
        assert.equal(finish.request().postDataJSON().battleId,b.id)
        assert.equal(result.win,b.win)
        await page.waitForFunction(()=>rosterUI.failure||(rosterUI.done&&rosterUI.find('huntAgain')))
        const info=await page.evaluate(()=>{
            const ui=window.rosterUI,s=ui.scene()
            return {error:ui.failure,stats:ui.stats,plan:s.plan.hunt,win:s.won,saved:s.voyage.saved,
                pending:!!__require('JadeService').pendingBattle(),picture:ui.picture}
        })
        assert.ifError(info.error&&new Error(info.error))
        assert.deepEqual(info.plan,b)
        assert(info.saved&&!info.pending&&info.win===b.win)
        for(const name of ['login','start','finish'])assert.equal(requests.filter(r=>r===name).length,1,name)
        assert.deepEqual(errors,[])
        const {stats}=info
        verifyTurns(b,stats)
        assert(b.events.some(e=>e.guard),'no guard')
        assert(!requests.includes('command'))
        delete stats.rules
        assert(stats.seen.every(e=>!e.planted),'expected full staging for a new guest')
        delete stats.seen
        if(out){
            assert(info.picture?.startsWith('data:image/png;base64,'))
            fs.writeFileSync(path.join(out,'roster-'+number+'.png'),Buffer.from(info.picture.split(',')[1],'base64'))
        }
        console.log('Team',number,b.reason,b.durationMs+'ms',stats.frames+' frames',stats.contacts+' hits',
            Object.values(stats.actors).map(r=>r.artId+'×'+r.stagedHits).join(' '))
        return {formation,region,win:b.win,reason:b.reason,...stats}
    }catch(e){
        console.error('Team',number,'requests',requests,'errors',errors)
        throw e
    }finally{await ctx.close()}
}

async function main(){
    assert(local(url),'Use a loopback BRUSH_URL')
    if(out)fs.mkdirSync(out,{recursive:true})
    const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
    const runs=[]
    try{
        for(const formation of squads)runs.push(await play(browser,formation,runs.length+1))
    }finally{await browser.close()}
    const actors=runs.flatMap(r=>Object.values(r.actors)),ids=new Set(actors.map(r=>r.artId)),art=new Set()
    if(out)fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify({runs},null,2))
    assert.equal(ids.size,24)
    assert.deepEqual(new Set([...ids].filter(id=>id<0)),new Set(gods.map(g=>g.id)))
    for(const id of ids){
        const samples=actors.filter(r=>r.artId===id)
        const label=id+' '+samples[0].name
        const name=samples[0].art
        assert(name&&!art.has(name),label+' missing or duplicate art '+name)
        art.add(name)
        assert(samples.some(r=>r.normal>0&&r.grips>0&&r.tips>0),label+' missing routine')
        assert(samples.some(r=>r.stagedHits&&r.portraits),label+' missing ultimate or portrait')
    }
    console.log('PASS',ids.size,'actors with staged ultimates,',art.size,'unique arts,',
        runs.length,'settled turn replays')
}
module.exports={chromium,observe,verifyTurns}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1})
