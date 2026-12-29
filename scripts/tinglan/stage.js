// The standalone preview shares TinglanTrial.ts and the project film files.
const {report,styles,stage,films,pics}=data,{hero}=report
const $=id=>document.getElementById(id)
const TAU=Math.PI*2,clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>x*x*(3-2*x)
const gold='#ffda89',jade='#8effe8',paper='#fff3d4',coral='#ffab91',dark='#061722'
const images={},W=1280,H=540
const ctx=$('movie').getContext('2d'),viewer=$('viewer').getContext('2d')
ctx.setTransform(1.5,0,0,1.5,0,0);viewer.setTransform(2,0,0,2,0,0)
function ink(c,text,x,y,size,color=paper,font='system',align='center'){
    c.save();c.fillStyle=color;c.textAlign=align;c.textBaseline='middle'
    c.font='600 '+size+'px '+(font==='kai'?'"Kaiti SC",STKaiti,KaiTi,"Songti SC",serif':'"PingFang SC","Microsoft YaHei",sans-serif')
    c.shadowColor='#031220';c.shadowBlur=6;c.shadowOffsetY=2
    c.strokeStyle='#06151ec7';c.lineWidth=size>30?4:2.6;c.lineJoin='round';c.strokeText(text,x,y)
    c.fillText(text,x,y);c.restore()
}
function glow(c,x,y,r,color){
    let g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00')
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
}
function ground(c,x,y,w,h,ms,alpha,reverse=false){
    c.save();c.translate(x,y);c.scale(1,h/w);c.globalAlpha*=alpha
    glow(c,0,0,w*.53,'#22fff054')
    c.rotate(ms*(reverse?-.00047:.00022))
    c.drawImage(w<210?images.smallCircle:images.circle,-w/2,-w/2,w,w)
    c.restore()
}
function ward(c,p,alpha){
    const d=p.height*1.37
    c.save();c.translate(p.x,p.y-.49*p.height);c.scale(Math.sign(p.id),1);c.globalAlpha*=alpha
    c.drawImage(images.ward,-d*.5,-d*.5,d,d);c.restore()
}
function wave(c,x,y,w,t,alpha=1){
    if(t<0||t>=1)return
    const i=Math.min(7,Math.floor(t*8))
    c.save();c.globalAlpha*=alpha*Math.min(1,(1-t)*6,t*12)
    c.drawImage(images.wave,i%4*384,Math.floor(i/4)*512,384,512,x-w/2,y-w*1.05,w,w*512/384)
    c.restore()
}
function sparks(c,x,y,w,h,t,bright){
    c.save()
    for(let i=0;i<34;i++){
        const u=(i*.618+t)%1,dx=Math.cos(i*3.81+u*.77)*w*(.2+.7*(i%7)/6)
        c.fillStyle=i%3?gold:jade;c.globalAlpha=bright*Math.sin(Math.PI*u)
        const r=1.5+i%4*.4
        c.beginPath();c.ellipse(x+dx,y-h*u,r*.55,r*1.62,.3,0,TAU);c.fill()
    }
    c.restore()
}
function paperCel(c,p,index){
    const f=films[Math.abs(p.id)],[page,x,y,w,h,px,py,wx,wy,tx,ty]=f.frames[index]
    const s=p.height/f.height,dir=Math.sign(p.id)
    c.save();c.translate(p.x,p.y);c.scale(dir,1)
    c.drawImage(images[Math.abs(p.id)+'_'+page],x,y,w,h,-px*s,-py*s,w*s,h*s)
    c.restore()
    return {x:p.x+dir*(tx==null?p.height*.33:(tx-px)*s),y:p.y+(ty==null?-p.height*.51:(ty-py)*s)}
}
function paperIndex(p,pose){
    const seq=films[Math.abs(p.id)].clips[pose.clip]
    return seq[/breath$/i.test(pose.clip)?Math.min(seq.length-1,Math.floor(pose.t*seq.length)):Math.round(pose.t*(seq.length-1))]
}
function backdrop(c){
    c.drawImage(images.back,0,-9,W,640)
    const shade=c.createLinearGradient(0,0,0,H)
    for(const [stop,col]of [[0,'#04121fe8'],[.23,'#0a212c47'],[.51,'#03172477'],[.76,'#0717239b'],[1,'#07151ee0']])shade.addColorStop(stop,col)
    c.fillStyle=shade;c.fillRect(0,0,W,H)
}
function bar(c,x,y,w,h,ratio,fill){
    c.fillStyle='#02121efa';c.fillRect(x-1,y-1,w+2,h+2)
    c.fillStyle='#485055';c.fillRect(x,y,w,h)
    c.fillStyle=fill;c.fillRect(x,y,w*clamp(ratio),h)
}
function badge(c,p){
    const home=party[p.id],x=home.x,y=home.y-home.height-19
    ink(c,p.name,x,y-10,17,p.id===hero.id?gold:p.id>0?'#cafff7':'#ffe4d4')
    bar(c,x-43,y+2,86,5,p.hp/p.maxHp,p.id>0?'#42e2c3':'#ff806c')
    bar(c,x-43,y+9,86,2.5,p.rage/report.rageMax,'#ffc65f')
    if(p.shield)ink(c,'盾 '+p.shield,x,y-34,19,jade)
}
function hud(c,f,ms){
    const {e,open,charge,done}=f,a=party[e.hero]
    const j=f.state[hero.id]
    const label=e.kind==='awaken'?hero.spirit+' · 展开':open[0]?hero.spirit+' · 生效':'我方通灵  '+charge[0]+' / '+hero.threshold
    ink(c,label,28,29,22,jade,'kai','left')
    bar(c,27,50,213,5,charge[0]/hero.threshold,jade)
    ink(c,hero.name+'　怒 '+j.rage+' / '+report.rageMax,28,77,17,gold,'system','left')
    ink(c,'敌方通灵  '+charge[1]+' / '+hero.threshold,W-28,29,22,coral,'kai','right')
    bar(c,W-240,50,213,5,charge[1]/hero.threshold,coral)
    ink(c,'未上阵通灵师',W-28,77,16,'#e1d7c9','system','right')
    ink(c,'第 '+e.round+' 回合',W/2,23,20,paper,'kai')
    const title=done?(battle.winner===0?'我方胜':'敌方胜'):a.name+' · '+e.name
    ink(c,title,W/2,64,36,e.hero>0?gold:coral,'kai')
    const target=new Set(e.hits.map(h=>h.target))
    const tags=[]
    if(e.kind==='awaken')tags.push('通灵觉醒','全队开阵')
    if(target.size>1)tags.push('群攻 '+target.size+' 人',new Set(e.hits.map(h=>h.at)).size+' 段')
    if(e.guard)tags.push('护卫拦截')
    if(e.crit)tags.push('暴击')
    if(!done)ink(c,tags.join('  ·  '),W/2,105,19,paper)
}
function contact(c,p,hits,e,ms){
    const last=hits[hits.length-1],age=ms-last.at
    if(age>425)return
    const defense=e.defenses?.[p.id]||(e.dodge?'dodge':e.immune?'immune':e.block?'block':'')
    const dmg=hits.reduce((n,h)=>n+h.damage,0),absorb=hits.reduce((n,h)=>n+(h.absorbed||0),0)
    const msg=defense==='dodge'?'闪避':defense==='immune'?'免疫':dmg?(defense==='block'?'格挡 ':'')+'−'+dmg:''
    const x=p.x,y=p.y-p.height*.52
    if(age<155&&(last.damage||last.absorbed)){
        c.save();c.globalAlpha=1-age/155
        glow(c,x,y,55,last.absorbed?'#85fff2ee':'#ffda67e1')
        c.translate(x,y);c.rotate(.6+last.at%11)
        for(let i=0;i<8;i++){
            c.rotate(Math.PI/4);c.fillStyle=i%2?paper:gold
            c.beginPath();c.moveTo(2,-2);c.lineTo(31+age*.2+i%3*8,0);c.lineTo(2,2);c.fill()
        }
        c.restore()
    }
    c.save();c.globalAlpha=clamp((425-age)/152)
    const fy=y-29-age*.09
    if(msg)ink(c,msg,x,fy,30,e.hero>0?'#fff1a8':'#ff9f7e')
    if(absorb)ink(c,'抵消 '+absorb,x,fy+(msg?29:0),22,jade)
    c.restore()
}
function missile(c,from,to,e,ms){
    const h=e.hits[0],t=(ms-h.at+stage.shotMs)/stage.shotMs
    if(t<0||t>1)return
    const px=to.x,py=to.y-.47*to.height
    const color=e.hero===hero.id?jade:e.hero>0?'#fff0b2':'#ffc8aa'
    c.save();c.lineCap='round'
    for(let i=0;i<12;i++){
        let v=Math.max(0,t-i*.022),x=from.x+(px-from.x)*v,y=from.y+(py-from.y)*v-46*Math.sin(v*Math.PI)
        c.fillStyle=color;c.globalAlpha=1-i/12
        if(!i)glow(c,x,y,34,color+'de')
        c.beginPath();c.ellipse(x,y,11-i*.7,4-i*.28,0,0,TAU);c.fill()
    }
    c.restore()
}
function paintBattle(ms){
    const c=ctx,f=api.trialFrame(battle,ms),{e,ratio:t,prev,state,contacts,done}=f
    const active=party[e.hero],awake=e.kind==='awaken'&&!done
    const sea=e.hero===hero.id&&e.kind==='ultimate'&&!done
    const pulse=awake?Math.sin(Math.PI*t):0,formation=awake?ease(clamp((t-.28)*3.35)):f.open[0]?1:0
    backdrop(c)
    if(sea){c.fillStyle='rgba(0,11,21,'+(.08+.52*Math.sin(Math.PI*t))+')';c.fillRect(0,0,W,H)}
    if(formation){
        ground(c,295,380,617*formation,276*formation,ms,.77)
        for(const p of Object.values(party))if(p.id>0&&state[p.id].hp){
            ground(c,p.x,p.y,157*formation,53*formation,ms,.91,true)
        }
        sparks(c,295,489,298,220,ms/2450,.44+ .48*pulse)
    }
    let strikers=[]
    for(const p of Object.values(party)){
        const u=state[p.id]
        if(!u.hp&&!contacts[p.id])continue
        const pose=api.trialPose(p.id,styles[Math.abs(p.id)],f,ms,stage)
        const o={...p,...u,pose}
        if(active===p&&!done&&!awake){
            const to=party[e.target]
            const first=e.hits[0].at,last=e.hits[e.hits.length-1].at
            const d=ms<first?ease(clamp((ms-e.at)/(first-e.at)*1.21)):ease(clamp((e.end-ms)/(e.end-last)))
            if(p.ranged){o.x+=Math.sign(o.id)*(sea?39:21)*d;o.height+=sea?25*d:0}
            else{o.x+=(to.x-p.x-113*Math.sign(p.id))*d;o.y+=(to.y-p.y)*d-25*Math.sin(d*Math.PI)}
        }else if(contacts[o.id]&&u.hp){
            const last=contacts[o.id].at(-1),k=clamp((ms-last.at)/stage.hurtMs)
            if(last.damage||last.absorbed)o.x-=Math.sign(p.id)*stage.recoil*Math.sin(k*Math.PI)
        }
        strikers.push(o)
    }
    strikers.sort((a,b)=>Number(a.id===e.hero)-Number(b.id===e.hero)||a.y-b.y)
    const actor=strikers.find(p=>p.id===e.hero),to=party[e.target]
    if(awake){
        const x=actor.x,y=actor.y-actor.height*.5
        glow(c,x,y,125*pulse,'#42eee2c0')
        ground(c,x,y,201*pulse,201*pulse,ms,.61*pulse,true)
        sparks(c,x,actor.y,120,173,t*1.65,pulse)
    }
    for(const p of strikers){
        c.save()
        c.fillStyle='#010a1160';c.beginPath();c.ellipse(p.x,p.y,54,11,0,0,TAU);c.fill()
        if(p===actor&&!done)glow(c,p.x,p.y-70,117,e.hero>0?'#f7ba5449':'#ff63484b')
        if(!p.hp)c.globalAlpha*=clamp(2.5-(ms-contacts[p.id].at(-1).at)/stage.fallMs*1.6)
        p.tip=paperCel(c,p,paperIndex(p,p.pose))
        if(p.shield)ward(c,p,.92)
        c.restore()
    }
    if(!done&&!awake&&active.ranged&&!sea&&actor)missile(c,actor.tip,to,e,ms)
    if(sea){
        const reach=clamp((t-.23)*2.25)
        wave(c,325+reach*477,426,354,(t-.18)/.82,.79)
        for(const id of new Set(e.hits.map(h=>h.target))){
            const q=party[id]
            wave(c,q.x-9,q.y+13,154,(t-.35)/.65,.60)
        }
        sparks(c,904,476,334,220,t,.82)
    }
    for(const p of strikers)if(p.hp)badge(c,p)
    for(const p of strikers)if(contacts[p.id])contact(c,p,contacts[p.id],e,ms)
    if(prev?.bonus&&prev.round===e.round&&ms-prev.end<530){
        const p=party[prev.beneficiary],u=(ms-prev.end)/530
        if(p&&state[p.id].hp){
            c.save();c.globalAlpha=1-u*u
            glow(c,p.x,p.y-65,104,'#85ffe592')
            ink(c,'潮盾 +'+prev.bonus,p.x,p.y-17-u*57,28,jade);c.restore()
        }
    }
    hud(c,f,ms)
    if(done){
        c.fillStyle='#03121daa';c.fillRect(0,190,W,126)
        ink(c,battle.winner===0?'我方胜':'敌方胜',640,233,51,gold,'kai')
        ink(c,'第 '+e.round+' 回合 · 试阵结束',640,287,21)
    }
    return f
}
