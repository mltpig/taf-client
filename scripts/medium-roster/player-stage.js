// All character poses and field animations come from the exported atlases.
// Party IDs are signed; never use the absolute asset key to look up a unit.
const {report,films,styles,stage,pictures} = data
const $ = id=>document.getElementById(id)
const rows = Object.fromEntries(report.heroes.map(h=>[h.id,h]))
const theme = {10035:'#ffae72',10036:'#e6adff',10037:'#95f9ae',10038:'#ffe575',10039:'#c3e9ff'}
const gold = '#ffdc8b', jade = '#77f0dc', coral = '#ff9b83', ivory = '#fff2d0'
const tint = id=>theme[Math.abs(id)] || (id>0?jade:coral)
const home = id=>id>0?0:1
const W = 1280, H = 550, TAU = Math.PI*2
const movie = $('movie').getContext('2d',{alpha:false}), viewer = $('viewer')?.getContext('2d')
movie.scale(1.5,1.5)
viewer?.scale(2,2)
const clamp = t=>Math.min(1,Math.max(0,t))
const ease = t=>{const u=clamp(t);return u*u*(3-2*u)}
const signNumber = (kind,n)=>(kind==='heal'||kind==='shield'?'+':'−')+n
const currentTargets = e=>Array.from(new Set(e.hits.map(h=>h.target)))
const winner = b=>['我方胜','敌方胜'][b.winner] || '平局'
const seats = data.seats || {1:[508,408,151],4:[305,494,141],5:[317,294,166],8:[109,283,134],9:[101,479,143]}

function seatsFor(battle) {
    const units = {}
    for (const u of battle.units) {
        const seat = report.numbers[u.cell]
        const [x,y,height] = seats[seat]
        units[u.id] = {...u,seat,x:u.id>0?x:W-x,y,height}
    }
    return units
}

function ink(c,text,x,y,size,color=ivory,script=false,align='center') {
    c.save()
    c.textBaseline='middle'
    c.textAlign=align
    c.font='600 '+size+'px '+(script?'"Kaiti SC",STKaiti,KaiTi,Ferry,"Songti SC",serif':'"PingFang SC","Microsoft YaHei",sans-serif')
    c.lineWidth=size>=26?4:3
    c.lineJoin='round'
    c.strokeStyle='#040e18e0'
    c.strokeText(text,x,y)
    c.fillStyle=color
    c.fillText(text,x,y)
    c.restore()
}

function glow(c,x,y,r,color) {
    const gradient=c.createRadialGradient(x,y,0,x,y,r)
    gradient.addColorStop(0,color)
    gradient.addColorStop(1,color.slice(0,7)+'00')
    c.fillStyle=gradient
    c.fillRect(x-r,y-r,r*2,r*2)
}

function bar(c,x,y,width,height,ratio,fill,reverse=false) {
    c.fillStyle='#031219e6'
    c.fillRect(x-1.5,y-1.5,width+3,height+3)
    c.fillStyle='#405057'
    c.fillRect(x,y,width,height)
    const length=width*clamp(ratio)
    c.fillStyle=fill
    c.fillRect(reverse?x+width-length:x,y,length,height)
}

function plate(c) {
    c.drawImage(images.back,0,-8,W,640)
    const shade=c.createLinearGradient(0,0,0,H)
    for (const [k,v] of [[0,'#03111cf5'],[.19,'#05192673'],[.48,'#09212f44'],[.78,'#0617237c'],[1,'#03131fe0']]) shade.addColorStop(k,v)
    c.fillStyle=shade
    c.fillRect(0,0,W,H)
}

function sprite(c,p,index) {
    const id=Math.abs(p.id), film=films[id]
    const [page,x,y,w,h,px,py]=film.frames[index]
    const bitmap=images[id+'_'+page], [sw,sh]=film.sizes[page], sx=bitmap.width/sw, sy=bitmap.height/sh
    const scale=p.height/film.height, dir=Math.sign(p.id)
    c.save()
    c.translate(p.x,p.y)
    c.scale(dir,1)
    c.drawImage(bitmap,x*sx,y*sy,w*sx,h*sy,-px*scale,-py*scale,w*scale,h*scale)
    c.restore()
    return contactPoint(p,index)
}

function contactPoint(p,index) {
    const film=films[Math.abs(p.id)]
    const [,,,,,px,py,,,tx,ty]=film.frames[index]
    const scale=p.height/film.height,dir=Math.sign(p.id)
    return {
        x:p.x+dir*(tx==null?p.height*.33:(tx-px)*scale),
        y:p.y+(ty==null?-p.height*.51:(ty-py)*scale)
    }
}

function frameIndex(id,pose) {
    const seq=films[Math.abs(id)].clips[pose.clip], t=clamp(pose.t)
    const at=/breath$/i.test(pose.clip)?Math.min(seq.length-1,Math.floor(t*seq.length)):Math.round(t*(seq.length-1))
    return seq[at]
}

// New fields use 4 × 3 sheets. The six-hero viewer also supplies explicit
// grids for the original tide field and wave. Ward is torso-centred;
// wave's registration point is the target's foot, even during recoil.
function effect(c,id,kind,t,x,y,w,h,opacity=1) {
    if (t<0 || t>=1 || opacity<=0 || w<=0) return
    const key=Math.abs(id)+kind, image=images[key]
    const [cols,lines]=data.grids?.[key] || [4,3]
    const sw=image.width/cols, sh=image.height/lines, k=Math.floor(t*cols*lines)
    c.save()
    c.globalAlpha*=opacity
    if (kind==='circle' && w<200) c.imageSmoothingQuality='high'
    c.translate(x,y)
    c.scale(Math.sign(id),1)
    c.drawImage(image,(k%cols)*sw,Math.floor(k/cols)*sh,sw,sh,-w*.5,-h*(kind==='wave'?.84:.5),w,h)
    c.restore()
}

function battlefield(c,f,ms) {
    const {e,done,ratio,state}=f
    battle.mediums.forEach((id,side)=>{
        const rising=!done && e.kind==='awaken' && e.hero===id
        const size=rising?ease((ratio-.16)/.5):Number(f.open[side])
        if (!size) return
        const x=side?W-305:305
        const t=ms%1200/1200
        effect(c,id,'circle',t,x,382,622*size,333*size,.8)
        for (const p of Object.values(party)) {
            if (home(p.id)!==side || !state[p.id].hp) continue
            effect(c,id,'circle',t,p.x,p.y,152*size,57*size,.74)
        }
        if (rising) {
            const p=party[id], a=Math.sin(ratio*Math.PI)
            c.save()
            c.globalAlpha=a
            glow(c,p.x,p.y-p.height*.54,165,tint(id)+'9c')
            effect(c,id,'ward',Math.min(.999,ratio),p.x,p.y-p.height*.53,260,260,.71)
            c.restore()
        }
    })
}

function position(p,f,ms) {
    const {e,done,state,struck}=f
    const actor=p.id===e.hero && !done
    const pose=api.rosterPose(p.id,styles[Math.abs(p.id)],f,ms,stage)
    const u={...p,...state[p.id],pose}
    if (actor && e.kind!=='awaken') {
        const to=party[e.target], first=e.hits[0].at, last=e.hits.at(-1).at
        const stretch=ms<first?ease((ms-e.at)/(first-e.at)*1.18):ease((e.end-ms)/(e.end-last))
        if (p.ranged) u.x+=Math.sign(p.id)*stage.rangedStep*stretch
        else {
            u.x+=(to.x-p.x-116*Math.sign(p.id))*stretch
            u.y+=(to.y-p.y)*stretch-stage.leap*Math.sin(stretch*Math.PI)
        }
    } else if (!actor && u.hp && struck[p.id]!=null) {
        const progress=clamp((ms-struck[p.id])/stage.hurtMs)
        u.x-=Math.sign(p.id)*stage.recoil*Math.sin(Math.PI*progress)
    }
    return u
}

function shot(c,actor,target,e,ms) {
    // Once released the shot stays on the same arc even as the weapon
    // returns to guard. Re-sample the release pose when seeking mid-shot.
    const start=Math.max(e.at,e.hits[0].at-stage.shotMs)
    const t=(ms-start)/Math.max(1,e.hits[0].at-start)
    if (t<0 || t>=1) return
    const origin=position(party[actor.id],api.rosterFrame(battle,start),start)
    const a=contactPoint(origin,frameIndex(actor.id,origin.pose)), x=a.x+(target.x-a.x)*t
    const y=a.y+(target.y-target.height*.5-a.y)*t-45*Math.sin(Math.PI*t)
    if (rows[Math.abs(actor.id)]) {
        effect(c,actor.id,'ward',.13+t*.72,x,y,55,55)
    } else {
        glow(c,x,y,24,actor.id>0?'#ffeab2f8':'#ffb69cee')
        c.fillStyle=ivory
        c.beginPath()
        c.ellipse(x,y,8,3,0,0,TAU)
        c.fill()
    }
}

function label(c,p,f,ms) {
    const id=p.id, x=p.x, active=id===f.e.hero&&!f.done
    // Leave room for the rising headdress without moving the paper's foot.
    const lift=active && f.e.kind==='awaken'?24*Math.sin(f.ratio*Math.PI):0
    const y=p.y-p.height-17-lift
    const nameColor=active?gold:rows[Math.abs(id)]?tint(id):id>0?'#d7fff8':'#ffeadc'
    const hp=f.state[id]
    ink(c,p.name,x,y-9,18,nameColor)
    bar(c,x-44,y+3,88,5,hp.hp/p.maxHp,id>0?'#42dabb':'#ff856d')
    bar(c,x-44,y+10,88,3,hp.rage/report.rageMax,hp.rage===report.rageMax?'#fff4ac':'#fabb59')
    if (hp.shield) ink(c,'盾 '+hp.shield,x,y-32,16,jade)
    if (active) {
        c.save()
        c.translate(x-39,y-10+Math.sin(ms*.013)*1.5)
        c.fillStyle=gold
        c.beginPath()
        c.moveTo(-7,-5);c.lineTo(0,0);c.lineTo(-7,5);c.fill()
        c.restore()
    }
}

function floatHit(c,p,hits,e,ms,flash=true) {
    const age=ms-hits.at(-1).at
    if (age>=430) return
    const defense=e.defenses?.[p.id] || (e.dodge?'dodge':e.immune?'immune':e.block?'block':'')
    const total=hits.reduce((n,h)=>n+h.damage,0)
    // The engine reports the primary target's crit on the cast header.
    const prefix=({dodge:'闪避',immune:'免疫',block:'格挡 '})[defense] || (e.crit && p.id===e.target?'暴击 ':'')
    const absorbed=hits.reduce((n,h)=>n+(h.absorbed||0),0)
    const text=prefix+(total?'−'+total:'')+(absorbed?' 抵消 '+absorbed:'')
    const x=p.x, y=p.y-p.height*.5
    c.save()
    c.globalAlpha=clamp((430-age)/160)
    if (flash && total && age<132) {
        c.save()
        c.globalAlpha*=1-age/132
        glow(c,x,y,46,'#fff4bef0')
        c.restore()
    }
    if (text) ink(c,text,x,y-age*.07,28,e.hero>0?'#fff09f':'#ff9a70')
    c.restore()
}

function showFeedback(c,f,ms,cast,layer,project=(x,y)=>({x,y})) {
    const stack={}
    const current=id=>cast.find(p=>p.id===id) || party[id]
    for (const fx of f.feedback) {
        const id=battle.mediums[fx.side], target=current(fx.target)
        const t=(ms-fx.at)/600, n=stack[fx.target]||0
        stack[fx.target]=n+1
        const d=target.height*1.45
        if (layer!=='text' && fx.field && fx.kind!=='heal' && fx.source!==fx.target) {
            const p=current(fx.source)
            effect(c,id,'ward',t,p.x,p.y-p.height*.5,p.height*1.38,p.height*1.38,.9)
        }
        if (layer!=='text') effect(c,id,'ward',t,target.x,target.y-target.height*.5,d,d,n?.6:1)
        if (layer==='world') continue
        const point=project(target.x,target.y)
        const text=fx.kind==='status'?fx.name:fx.name+' '+signNumber(fx.kind,fx.amount)+(fx.absorbed?' 抵消 '+fx.absorbed:'')
        c.save()
        c.globalAlpha=clamp((1-t)*5)
        ink(c,text,point.x,point.y-19-31*n-37*t,23,fx.kind==='heal'?jade:tint(id))
        c.restore()
    }
}

function meters(c,f,ms,cinematic=false) {
    for (const [side,id] of battle.mediums.entries()) {
        const hero=rows[Math.abs(id)] || {name:'未上阵通灵师',spirit:'无阵',threshold:report.threshold}, u=f.state[id], color=side?coral:jade, bright=tint(id)
        const x=side?W-26:26, align=side?'right':'left', other=side?W-357:357
        const rising=f.e.kind==='awaken' && f.e.hero===id && !f.done
        const state=rising?'觉醒中':f.open[side]?(u.hp?'已开阵':'退场留阵'):'通灵'
        const head=(side?'敌方':'我方')+' · '+hero.spirit
        ink(c,head,x,31,27,color,true,align)
        ink(c,state+'  '+f.charge[side]+' / '+hero.threshold,other,32,18,ivory,false,side?'left':'right')
        bar(c,Math.min(x,other),53,331,6,f.charge[side]/hero.threshold,f.open[side]?bright:color,side===1)
        const rage=!u?'':u.hp?'怒气 '+u.rage+' / '+report.rageMax:'已退场'
        const lamp=f.lamps[side]?'　魂灯 '+(party[f.lamps[side]]?.name||f.lamps[side]):''
        ink(c,hero.name+'　'+rage+lamp,x,78,17,bright,false,align)
        const last=f.prev
        if (!last || f.done || ms-last.end>620) continue
        const gain=last.gains.filter(g=>g.side===side)
        const lit=last.lit && home(last.lit)===side
        const changes=gain.map(g=>g.reason+' +'+g.amount)
        if (lit) changes.push(party[last.lit].name+' 点灯')
        if (changes.length) ink(c,changes.join('　'),x,102,16,gold,false,align)
    }
    const {e,done}=f
    c.save()
    c.translate(640,27)
    c.strokeStyle='#e4b36bba'
    for (const side of [-1,1]) {
        c.beginPath()
        c.moveTo(side*164,0);c.lineTo(side*81,0);c.lineTo(side*76,-5)
        c.lineTo(side*71,0);c.lineTo(side*76,5);c.lineTo(side*81,0);c.stroke()
    }
    c.restore()
    ink(c,'第 '+e.round+' 回合',640,28,22,ivory,true)
    if (done) {
        ink(c,'终局 · '+winner(battle),640,72,41,gold,true)
        return
    }
    ink(c,party[e.hero].name+' · '+e.name,640,71,36,e.hero>0?gold:'#ffb99c',true)
    const count=currentTargets(e).length, tags=[]
    if (e.kind==='awaken') tags.push('原地觉醒','全队开阵')
    if (e.kind==='ultimate' && rows[Math.abs(e.hero)]) tags.push('群攻 '+count+' 人',new Set(e.hits.map(h=>h.at)).size+' 段')
    if (!cinematic || f.contacts[e.target]) {
        if (e.guard) tags.push('护卫拦截')
        if (e.crit) tags.push(count>1?'主击暴击':'暴击')
    }
    if (tags.length) ink(c,tags.join(' · '),640,108,19)
}

function impacts(c,e,ms,opacity,contacts) {
    for (const id of currentTargets(e)) {
        if (contacts && !contacts[id]?.some(h=>h.damage||h.absorbed)) continue
        const p=party[id], h=p.height*1.58
        effect(c,e.hero,'wave',(ms-e.hits[0].at+135)/540,p.x,p.y,h*.75,h,opacity)
    }
}

function paintBattle(ms,seek=true) {
    if (typeof cinema!=='undefined' && cinema) return cinema.paint(ms,seek)
    const f=api.rosterFrame(battle,ms), {e,done,state,contacts}=f
    const c=movie, caster=party[e.hero]
    const group=!done && e.kind==='ultimate' && rows[Math.abs(e.hero)]
    plate(c)
    if (group || e.kind==='awaken') {
        c.fillStyle='rgba(2,10,21,'+Math.sin(f.ratio*Math.PI)*.32+')'
        c.fillRect(0,0,W,H)
    }
    battlefield(c,f,ms)
    if (group) impacts(c,e,ms,.82)
    const cast=Object.values(party)
        .filter(p=>state[p.id].hp || ms-f.struck[p.id]<stage.fallMs+100)
        .map(p=>position(p,f,ms))
        .sort((a,b)=>Number(a.id===e.hero)-Number(b.id===e.hero)||a.y-b.y)
    let actor
    for (const p of cast) {
        c.save()
        if (p.id===e.hero && !done) {
            actor=p
            glow(c,p.x,p.y-p.height*.52,118,tint(p.id)+'50')
        }
        if (!p.hp) c.globalAlpha*=clamp(1-(ms-f.struck[p.id]-stage.fallMs)/100)
        c.fillStyle='#04101863'
        c.beginPath()
        c.ellipse(p.x,p.y,50,10,0,0,TAU)
        c.fill()
        p.tip=sprite(c,p,frameIndex(p.id,p.pose))
        c.restore()
    }
    if (actor && !group && caster.ranged && e.kind!=='awaken') shot(c,actor,party[e.target],e,ms)
    if (group) impacts(c,e,ms,.43)
    showFeedback(c,f,ms,cast)
    for (const p of Object.values(party)) if (state[p.id].hp) label(c,p,f,ms)
    for (const [id,hits] of Object.entries(contacts)) floatHit(c,party[id],hits,e,ms)
    meters(c,f,ms)
    return f
}
