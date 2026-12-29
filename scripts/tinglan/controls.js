let battle,party,clock=0,playing=true,speed=1,book=false,clipTime=0,clipPlaying=true,lit=false
let selected='觉醒',clipSet,clipLength=1,last=0,ready=false
const press=(id,on)=>$(id).setAttribute('aria-pressed',String(on))
const stamp=ms=>Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')
const duration=()=>battle.events.at(-1).end
const opening=()=>battle.events.find(e=>e.kind==='awaken')
const seaEvent=()=>battle.events.find(e=>e.hero===hero.id&&e.kind==='ultimate')
function button(parent,title,id,action){
    const el=document.createElement('button');el.id=id;el.textContent=title;el.onclick=action;$(parent).appendChild(el)
    return el
}
function choose(i){
    battle=report.battles[i];party={}
    // Each signed unit keeps its own location and state, even in mirror matches.
    const seats={8:[127,283,147],5:[364,273,137],4:[265,414,144],1:[504,399,158],9:[107,484,152]}
    for(const u of battle.units){
        const [pos,y,height]=seats[report.numbers[u.cell]]
        party[u.id]={...u,x:u.id>0?pos:W-pos,y,height}
    }
    report.battles.forEach((_,j)=>press('route'+j,i===j))
    $('seek').max=duration()
    const openingIndex=battle.events.indexOf(opening()),trigger=battle.events[openingIndex-1]
    const arrow=battle.events.find(e=>e.round===opening().round&&e.hero<0&&e.target===partyFront().id)
    const bonus=battle.events.find(e=>e.bonus)
    $('jumps').replaceChildren()
    const keys=[
        ['初次听潮',battle.events.find(e=>e.hero===hero.id&&e.kind==='normal'),'normal'],
        ['开阵前一招',trigger,'lead'],['通灵觉醒',opening(),'awake'],['首层潮盾',bonus,'shield'],
        ['五人群攻',seaEvent(),'sea'],['抵消伤害',battle.events.find(e=>e.hits.some(h=>h.absorbed)),'absorb'],
        ['江听澜受击',battle.events.find(e=>e.hits.some(h=>h.target===hero.id&&h.damage)),'hurt'],
        ['倒下后看阵',battle.events.find(e=>e.hits.some(h=>h.target===hero.id&&!h.hp)),'fall']
    ]
    for(const [label,e,key] of keys)if(e)button('jumps',label,key,()=>seek(e.at,true))
    const hp=arrow.hits.reduce((n,h)=>n+h.damage,0),blocked=arrow.hits.reduce((n,h)=>n+(h.absorbed||0),0)
    $('explain').innerHTML='<span><b>'+party[trigger.hero].name+'先动</b>'+trigger.name+'结束后开阵，'+(trigger.hero===10001?'沈照红这招赶不上阵效。':'沈照红下一招能为前排加盾。')+'</span>'+
        '<span>'+arrow.name+'打向'+partyFront().name+'　抵消 '+blocked+'　实扣 '+hp+'</span>'
    seek(trigger.at,true)
}
function partyFront(){return Object.values(party).find(u=>u.id>0&&report.numbers[u.cell]===1)}
function pause(on){playing=!on;$('play').textContent=playing?'暂停':clock>=duration()?'重播':'继续'}
function seek(ms,play=false){
    clock=Math.min(duration(),Math.max(0,ms));pause(!play||clock===duration())
    if(ready)refresh()
}
function refresh(){
    if(book)return drawBook()
    const {e,prev,done,contacts}=paintBattle(clock),actor=party[e.hero]
    $('seek').value=clock;$('time').textContent=stamp(clock)+' / '+stamp(duration())
    $('action').textContent=done?'试阵结束 · '+(battle.winner===0?'我方胜':'敌方胜'):
        (e.hero>0?'我方　':'敌方　')+actor.name+' · '+e.name
    let hint=''
    if(done)hint='共 '+e.round+' 回合，点击重播或更换 9 号位。'
    else if(e.kind==='awaken')hint=party[prev.hero].name+'出招后通灵值已满。开阵保留个人怒气。'
    else{
        const hits=Object.values(contacts).flat()
        const spent=hits.reduce((n,h)=>n+(h.absorbed||0),0),count=new Set(e.hits.map(h=>h.target)).size
        const damage=hits.reduce((n,h)=>n+h.damage,0)
        const note=count>1?'群攻 '+count+' 人':(e.guard?'护卫拦截 · ':'')+party[e.target].name
        hint=note+(hits.length?'　实扣 '+damage:'　出招中')+(spent?'　抵消 '+spent:'')
        if(prev?.bonus&&prev.round===e.round)hint+='　上招获盾 +'+prev.bonus
    }
    $('result').textContent=hint
}
function step(dir){
    const f=api.trialFrame(battle,clock),next=f.done&&dir<0?f.index:f.index+dir
    seek(next<0?0:battle.events[next]?.at??duration())
}
function showBook(show){
    if(show&&!images.stand){
        $('scroll').style.backgroundImage='url('+pics.portrait+')'
        const stand=images.stand=new Image()
        stand.onload=()=>{if(book&&!clipLength)drawBook()}
        stand.src=pics.stand
    }
    book=show;$('book').hidden=!show;$('battle').hidden=show;$('switch').hidden=show
    press('heroTab',show);press('battleTab',!show)
    if(ready)refresh()
}
function startClip(label){
    selected=label;clipTime=0
    const clips=films[hero.id].clips,prefix=lit?'bright':'tide'
    const join=stem=>[0,1,2].flatMap(i=>clips[stem+i])
    const entries={
        '立绘':[[],0],'呼吸':[lit?clips.brightBreath:clips.breath,stage.breathMs],
        '听潮':[join(prefix+'Palm'),1380],'回位':[clips[prefix+'Palm2'],780],
        '受击':[lit?clips.brightFlinch:clips.flinch,760],'倒下':[lit?clips.brightFall:clips.fall,1190],
        '万川归海':[join(prefix+'Sea'),2180],'觉醒':[clips.awaken,hero.awakenMs*1.6]
    }
    ;[clipSet,clipLength]=entries[label]
    $('timeline').hidden=!clipLength;$('transform').hidden=label==='觉醒'
    $('scrub').max=clipSet.length-1
    Array.from($('clips').children).forEach(el=>el.setAttribute('aria-pressed',String(el.textContent===label)))
    hold(false)
    if(book&&ready)drawBook()
}
function hold(value){clipPlaying=!value;$('pauseClip').textContent=value?'继续':'暂停'}
function drawBook(){
    const c=viewer,x=270,y=371,t=clamp(clipTime/clipLength)||0
    const i=Math.min(clipSet.length-1,Math.floor(t*clipSet.length))
    c.clearRect(0,0,540,425)
    glow(c,x,226,255,'#37b0b263')
    if(!clipLength){
        if(images.stand.naturalWidth)c.drawImage(images.stand,139,14,262,393)
        return
    }
    const awake=selected==='觉醒',big=selected==='万川归海'
    if((awake&&t>.26)||(!awake&&lit)){
        const k=awake?ease(clamp((t-.26)*3)):1
        ground(c,x,y,469*k,107*k,clipTime,.95)
        sparks(c,x,y,216,345,t,.7)
    }
    if(awake){
        const k=Math.sin(t*Math.PI)
        ground(c,x,174,330*k,330*k,clipTime,.6*k,true)
    }
    paperCel(c,{id:hero.id,x:big?201:x,y,height:284},clipSet[i])
    if(big)wave(c,382,y,249,(t-.3)/.7)
    $('scrub').value=i;$('clipAt').textContent=(i+1)+' / '+clipSet.length
}
function tick(time){
    const elapsed=Math.min(80,time-last);last=time
    if(book&&clipPlaying&&clipLength){
        clipTime=(clipTime+elapsed)%(clipLength+(selected==='呼吸'?0:450));drawBook()
    }
    if(!book&&playing){
        const current=battle.events.find(e=>e.end>clock)
        const pace=current?.hero===hero.id&&current.kind!=='normal'?.62:1
        clock=Math.min(duration(),clock+elapsed*speed*pace)
        if(clock===duration())pause(true)
        refresh()
    }
    requestAnimationFrame(tick)
}
async function init(){
    $('icon').src=pics.icon
    $('who').textContent=hero.professionName+' · 速度 '+hero.speed
    $('bio').innerHTML='<span>气血 '+hero.hp+'</span><span>速度 '+hero.speed+'</span><span>初始怒气 '+hero.rage+'</span>'
    $('skills').innerHTML='<p><b>普攻 · '+hero.normalName+'</b>以金环引水，远击一人。</p>'+
        '<p><b>绝招 · '+hero.ultimate+'</b>消耗 '+report.rageMax+' 怒，余怒保留。攻击所有存活敌人，每人 '+hero.beats+' 段。</p>'+
        '<p><b>通灵 · '+hero.spirit+'</b>全队通灵值满 '+hero.threshold+'，本招结束后自动开阵。阵内每次己方绝招，为存活的 1 号位叠加其最大气血 '+hero.shieldPct+'% 的当轮盾。</p>'+
        '<small>每次独立行动 +'+hero.act+'，每轮首次护卫拦截 +'+hero.guard+'。阵法在本场持续到终局。</small>'
    await Promise.all(Object.entries(pics).filter(([key])=>key!=='portrait'&&key!=='stand').map(async([key,src])=>{
        const image=images[key]=new Image();image.src=src;await image.decode()
    }))
    const small=images.smallCircle=document.createElement('canvas')
    small.width=small.height=240
    const brush=small.getContext('2d')
    brush.imageSmoothingQuality='high'
    brush.drawImage(images.circle,0,0,240,240)
    report.battles.forEach((b,i)=>{
        const u=b.units.find(p=>p.id>0&&report.numbers[p.cell]===9)
        const el=button('switch','9 位 · '+u.name,'route'+i,()=>choose(i))
        const sm=document.createElement('small');sm.textContent='速 '+u.speed;el.append(sm)
    })
    for(const s of ['立绘','呼吸','听潮','回位','受击','倒下','万川归海','觉醒']){
        button('clips',s,'clip'+s,()=>startClip(s))
    }
    $('movie').onclick=$('play').onclick=()=>clock>=duration()?seek(0,true):pause(playing)
    $('battleTab').onclick=()=>showBook(false);$('heroTab').onclick=()=>showBook(true)
    $('restart').onclick=()=>seek(0,true);$('next').onclick=()=>step(1)
    $('seek').oninput=e=>seek(+e.target.value)
    $('speed').onclick=()=>{
        speed=speed===1?2:speed===2?.5:1
        $('speed').textContent=speed+'×'
    }
    $('scrub').oninput=e=>{hold(true);clipTime=(+e.target.value+.5)/clipSet.length*clipLength;drawBook()}
    $('pauseClip').onclick=()=>hold(clipPlaying)
    $('transform').onclick=()=>{lit=!lit;press('transform',lit);startClip(selected)}
    document.addEventListener('keydown',e=>{
        if(e.target.tagName==='INPUT'||e.key===' '&&e.target.tagName==='BUTTON')return
        if(e.key===' '){e.preventDefault();book?hold(clipPlaying):$('play').click()}
        if(!book&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();step(e.key==='ArrowRight'?1:-1)}
    })
    ready=true;choose(0);startClip(selected);$('loading').hidden=true
    requestAnimationFrame(tick)
}
init().catch(e=>{$('loading').textContent='试阵载入失败，'+e.message;console.error(e)})
