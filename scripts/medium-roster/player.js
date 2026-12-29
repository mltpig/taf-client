let battle, party, hero, moments, images={}, generation=0, ready=false
let clock=0, playing=true, speed=1, book=false, last=0
let bright=false, clipKey='awaken', clipSet=[], clipTime=0, clipPlaying=true, clipLength=0
const press=(id,active)=>$(id).setAttribute('aria-pressed',String(active))
const stamp=ms=>Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')
const duration=()=>battle.events.at(-1).end
const speeds=[1,2,4,.5]
const icons=[
    '<svg viewBox="0 0 24 24"><path d="M8 6v12M16 6v12" stroke-width="3"/></svg>',
    '<svg viewBox="0 0 24 24"><path d="M6 5v14l12-7z" fill="currentColor"/></svg>'
]
function button(parent,id,text,action) {
    const b=document.createElement('button')
    b.id=id
    b.textContent=text
    b.onclick=action
    $(parent).appendChild(b)
    return b
}
function track(id,value) {
    const control=$(id)
    control.value=value
    control.style.setProperty('--progress',100*value/Math.max(1,Number(control.max))+'%')
}
function setPlaying(on) {
    playing=on
    $('play').innerHTML=icons[on?0:1]+(on?'暂停':clock>=duration()?'重播':'继续')
}
function seek(ms,play=false) {
    clock=Math.max(0,Math.min(ms,duration()))
    setPlaying(play && clock<duration())
    if (ready && !book) refresh()
}
function toggle() {
    if (!ready) return
    if (book) hold(clipPlaying)
    else if (clock===duration()) seek(0,true)
    else setPlaying(!playing)
}
function step(dir) {
    if (!ready) return
    if (book) return jumpClip(clipIndex()+dir)
    const frame=api.rosterFrame(battle,clock)
    const index=frame.done && dir<0 ? frame.index : frame.index+dir
    seek(index<0 ? 0 : battle.events[index]?.at ?? duration())
}

function feedbackText(fx) {
    const change=fx.kind==='drain'?'怒气':fx.kind==='heal'?'气血':''
    return fx.name+' · '+party[fx.target].name+change+' '+signNumber(fx.kind,fx.amount)
}
function describe(f) {
    const {e,prev,done,contacts}=f
    if (done) return '共 '+e.round+' 回合，'+e.action+' 次独立行动'
    if (e.kind==='awaken') return party[e.hero].name+' 原地觉醒　怒气保留 '+f.state[e.hero].rage
    const notes=[]
    const gain=prev?.gains.find(g=>g.reason!=='行动')
    if (gain && clock-prev.end<500 && !Object.keys(contacts).length) {
        return '上招 · '+(gain.side?'敌方':'我方')+party[gain.source].name+'　'+gain.reason+'　通灵额外 +'+gain.amount
    }
    const n=currentTargets(e).length
    if (n>1) notes.push('群攻 '+n+' 人')
    else notes.push((e.guard?'护卫 ':'')+party[e.target].name)
    const hits=Object.values(contacts).flat()
    const total=hits.reduce((a,h)=>a+h.damage,0)
    notes.push(hits.length?'实扣 '+total:'出招中')
    for (const fx of f.effects) notes.push(feedbackText(fx))
    if (!gain && !f.effects.length && prev?.effects.length && !hits.length) {
        notes.push('上招 '+prev.effects.map(feedbackText).join('，'))
    }
    return notes.join('　')
}
const labels={gain:'通灵加速',awake:'原地觉醒',group:'五人群攻',field:'阵法触发',fall:'通灵师退场',linger:'退场后触发'}
function cueTime(key) {
    const event=moments[key]
    if (key==='field' || key==='linger') {
        const fx=event.effects.find(f=>f.side===0 && f.field)
        return fx.at-265
    }
    return event.at
}
function makeJumps() {
    const title=document.createElement('b')
    title.textContent='招式回看'
    $('jumps').replaceChildren(title)
    for (const [key,label] of Object.entries(labels)) {
        const e=moments[key]
        if (!e) continue
        const b=button('jumps',key,key==='field'?hero.procName+'触发':label,()=>seek(cueTime(key),true))
        const note=document.createElement('small')
        const time=cueTime(key)
        note.textContent=stamp(time)+'.'+Math.floor(time%1000/100)
        b.appendChild(note)
        b.title='第 '+e.round+' 回合 · '+party[e.hero].name+' · '+e.name
    }
}
function refresh() {
    const f=paintBattle(clock)
    const {e,done}=f
    track('seek',Math.round(clock))
    $('time').textContent=stamp(clock)+' / '+stamp(duration())
    $('action').textContent=done?'试阵结束 · '+winner(battle):(e.hero>0?'我方':'敌方')+'　'+party[e.hero].name+' · '+e.name
    const description=describe(f)
    $('result').textContent=description
    $('result').title=description
    $('prev').disabled=!f.index
    $('next').disabled=done
    let focus=''
    for (const key of Object.keys(labels)) {
        if (!moments[key]) continue
        const active=key==='field' || key==='linger'
            ? clock>=moments[key].effects.find(fx=>fx.side===0 && fx.field).at && clock<moments[key].end+400
            : key==='gain' ? clock>=moments.gain.at && clock<moments.gain.end+500 : e===moments[key]
        if (active && !done) focus=key
    }
    for (const key of Object.keys(labels)) if (moments[key]) press(key,key===focus)
    for (const [s,id] of battle.mediums.entries()) {
        const team=rows[Math.abs(id)], u=f.state[id]
        const status=f.open[s]?(u.hp?'已开阵':'退场留阵'):'通灵 '+f.charge[s]+'/'+team.threshold
        $('team'+s).textContent=(s?'敌方':'我方')+' · '+team.spirit
        $('meter'+s).textContent=status+(u.hp?'　怒 '+u.rage:'')
    }
}

// Only the selected duel's two sets of field sheets and ten paper actors
// are decoded. Large gallery illustrations stay outside the battle renderer.
async function choose(id) {
    const next=report.battles.find(b=>b.mediums[0]===id)
    if (!next) throw Error('Missing battle '+id)
    const token=++generation
    ready=false
    $('loading').hidden=false
    const need=new Set(['back'])
    for (const unit of next.units) {
        const key=Math.abs(unit.id)
        for (let i=0;i<films[key].pages;++i) need.add(key+'_'+i)
        if (rows[key]) for (const kind of ['circle','wave','ward']) need.add(key+kind)
    }
    const pending={}
    await Promise.all([...need].map(async key=>{
        if (images[key]) {pending[key]=images[key];return}
        const bitmap=new Image()
        bitmap.src=pictures[key]
        await bitmap.decode()
        pending[key]=bitmap
    }))
    if (token!==generation) return
    images=pending
    battle=next
    hero=rows[id]
    party=seatsFor(next)
    moments=api.rosterMoments(next)
    document.documentElement.style.setProperty('--accent',tint(id))
    for (const h of report.heroes) press('hero'+h.id,h.id===id)
    $('formation').textContent=hero.spirit
    $('gainRule').textContent='独立行动 +'+hero.act+'，每轮首次「'+hero.trigger+'」再 +'+hero.bonus
    $('benefit').textContent=hero.benefit+'，每轮至多 '+hero.limit+' 次'+(hero.battleMax?'，每局 '+hero.battleMax+' 次':'')
    $('seek').max=duration()
    makeJumps()
    seek(battle.events[battle.events.indexOf(moments.awake)-1]?.at || 0,true)
    ready=true
    $('loading').hidden=true
    showBook(book)
}

function skillText() {
    const h=hero
    $('stand').src=pictures[h.id+'stand']
    $('stand').alt=h.name+'图鉴造型'
    $('name').textContent=h.name
    $('traits').textContent=h.professionName+' · '+(h.role==='ranged'?'远程':'近战')+'　'+h.id
    $('stats').textContent='气血 '+h.hp+'　速度 '+h.speed+'　初怒 '+h.rage
    const normal='单体攻击，倍率 '+h.normal.toFixed(2)+'。'+(h.normalHealBP?'为气血比例最低的伤员回复最大气血的 '+h.normalHealBP/100+'%，每局至多 '+h.normalMax+' 次。':'')
    const group='消耗 '+report.rageMax+' 怒，余怒保留。攻击全体存活敌人，每人 '+h.beats+' 段。只剩一名敌人时，每段倍率 '+h.damage.toFixed(2)+'。'
    let trigger=h.trigger
    if (h.gateRage) trigger='命中怒气至少 '+h.gateRage+' 的敌人'
    if (h.trait==='danger') trigger='队友降至 '+h.hpBP/100+'% 气血或倒下'
    let extra=h.damageFlat?'，追加 '+h.damageFlat+' 点伤害':''
    if (h.drain) extra='，削怒 '+h.drain+' 后免受削怒 '+h.resistRounds+' 轮'
    if (h.healBP) extra='，气血不高于 '+h.hpBP/100+'% 时回复最大气血的 '+h.healBP/100+'%'
    const limit='每轮至多 '+h.limit+' 次'+(h.battleMax?'，每局至多 '+h.battleMax+' 次':'')+'。'
    $('skills').replaceChildren()
    for (const [heading,text] of [
        ['普攻 · '+h.normalName,normal],
        ['绝招 · '+h.ultimate,group],
        ['通灵 · '+h.spirit,h.benefit+extra+'。'+limit]
    ]) {
        const p=document.createElement('p'), b=document.createElement('b')
        b.textContent=heading
        p.append(b,text)
        $('skills').appendChild(p)
    }
    const note=document.createElement('small')
    note.textContent='每次独立行动通灵 +'+h.act+'，每轮首次「'+trigger+'」再 +'+h.bonus+'。满 '+h.threshold+' 后自动开阵，退场仍留阵。'
    $('skills').appendChild(note)
}
function showBook(open) {
    if (!ready) return
    book=open
    $('battle').hidden=book
    $('gallery').hidden=!book
    $('title').textContent=book?'侠客图鉴':'通灵试阵'
    $('modeText').textContent=book?'返回试阵':'侠客图鉴'
    $('hint').textContent=book?'空格暂停，左右键逐帧查看。':'双方各有五位侠客。空格暂停，左右键逐招查看。'
    if (book) {
        $('gallery').style.setProperty('--river','url("'+pictures.back+'")')
        skillText()
        $('clips').replaceChildren()
        const titles={
            idle:'待机',normal:hero.normalName,hurt:'受击',ultimate:hero.ultimate,fall:'退场',
            awaken:'原地觉醒',recover:'回位',circle:'法阵',ward:'阵效',wave:'群攻落点'
        }
        for (const [key,text] of Object.entries(titles)) button('clips','clip-'+key,text,()=>setClip(key))
        setClip(clipKey)
    } else {
        $('stand').removeAttribute('src')
        refresh()
    }
}

function hold(stop) {
    clipPlaying=!stop
    $('clipPlay').textContent=stop?'继续':'暂停'
}
function form(on) {
    bright=on
    setClip(clipKey==='awaken'?'idle':clipKey)
}
function setClip(key) {
    clipKey=key
    const names=api.mediumClips(bright), clips=films[hero.id].clips
    const join=stem=>[0,1,2].flatMap(i=>clips[names[stem]+i])
    const sheet=Array.from({length:12},(_,i)=>i)
    const sequences={
        idle:[clips[names.idle],stage.breathMs],normal:[join('normal'),1340],hurt:[clips[names.hurt],720],
        ultimate:[join('ultimate'),2200],fall:[clips[names.fall],1000],awaken:[clips.awaken,hero.awakenMs*1.5],
        recover:[clips[names.normal+'2'],790],circle:[sheet,1200],ward:[sheet,960],wave:[sheet,960]
    }
    ;[clipSet,clipLength]=sequences[key]
    clipTime=0
    hold(false)
    press('base',!bright && key!=='awaken')
    press('bright',bright && key!=='awaken')
    for (const el of $('clips').children) press(el.id,el.id==='clip-'+key)
    $('frameSeek').max=clipSet.length-1
    drawBook()
}
const clipIndex=()=>Math.min(clipSet.length-1,Math.floor(clipTime/clipLength*clipSet.length))
function jumpClip(i) {
    hold(true)
    const index=Math.min(clipSet.length-1,Math.max(0,i))
    clipTime=(index+.5)*clipLength/clipSet.length
    drawBook()
}

// The idle height ends at the skull. Crowns can use the margin above it.
// Reserve extra room for moving weapons only during an action.
function previewPose() {
    const film=films[hero.id]
    let left=0,right=0,above=0,below=0
    for (const index of clipSet) {
        const [,,,w,h,px,py]=film.frames[index]
        left=Math.max(left,px)
        right=Math.max(right,w-px)
        above=Math.max(above,py)
        below=Math.max(below,h-py)
    }
    const scale=clipKey==='idle'?305/film.height:Math.min(500/(left+right),349/(above+below),305/film.height)
    return {id:hero.id,height:scale*film.height,x:270+(left-right)*scale/2,y:364-below*scale}
}
function drawBook() {
    const c=viewer, i=clipIndex(), t=Math.min(.999,clipTime/clipLength)
    c.clearRect(0,0,540,423)
    glow(c,270,215,258,tint(hero.id)+'38')
    if (['circle','ward','wave'].includes(clipKey)) {
        const [w,h,y]={circle:[525,263,214],ward:[388,388,211],wave:[306,408,351]}[clipKey]
        effect(c,hero.id,clipKey,(i+.5)/12,270,y,w,h)
    } else {
        const p=previewPose(), rising=clipKey==='awaken'
        const ratio=rising?ease((t-.16)*2):Number(bright)
        if (ratio) effect(c,hero.id,'circle',(clipTime%1200)/1200,270,p.y,502*ratio,108*ratio,.9)
        sprite(c,p,clipSet[i])
    }
    $('frameAt').textContent=(i+1)+' / '+clipSet.length
    track('frameSeek',i)
    $('clipPrev').disabled=i===0
    $('clipNext').disabled=i===clipSet.length-1
}
function tick(now) {
    const dt=Math.min(80,now-last)
    last=now
    if (ready && book && clipPlaying) {
        const pause=['idle','circle'].includes(clipKey)?0:350
        clipTime=(clipTime+dt)%(clipLength+pause)
        drawBook()
    } else if (ready && !book && playing) {
        const e=battle.events.find(action=>action.end>clock)
        const key=e.kind==='awaken' || (e.kind==='ultimate' && rows[Math.abs(e.hero)])
        const detail=e.effects.some(fx=>fx.field && clock>=fx.at-255) || e===moments.fall || e===moments.gain
        const pace=detail?.53:key?.7:1
        clock=Math.min(duration(),clock+dt*speed*pace)
        if (clock===duration()) setPlaying(false)
        refresh()
    }
    requestAnimationFrame(tick)
}
function fail(error) {
    console.error(error)
    $('loading').hidden=false
    $('loading').textContent='载入失败，请检查离线文件是否完整。'
}
async function start() {
    $('version').textContent='本地试阵 · '+report.version+' · 服务端战报'
    for (const h of report.heroes) {
        const el=button('switch','hero'+h.id,'',()=>choose(h.id).catch(fail))
        const img=new Image(), name=document.createElement('strong'), field=document.createElement('small')
        img.alt=''
        img.src=pictures[h.id+'icon']
        name.textContent=h.name
        field.textContent=h.spirit
        el.append(img,name,field)
    }
    $('mode').onclick=()=>showBook(!book)
    $('restart').onclick=()=>seek(0,true)
    $('prev').onclick=()=>step(-1)
    $('next').onclick=()=>step(1)
    $('movie').onclick=$('play').onclick=toggle
    $('speed').onclick=()=>{
        speed=speeds[(speeds.indexOf(speed)+1)%speeds.length]
        $('speed').textContent=speed+'×'
    }
    $('seek').oninput=()=>seek(Number($('seek').value))
    $('clipPrev').onclick=()=>step(-1)
    $('clipNext').onclick=()=>step(1)
    $('clipPlay').onclick=$('viewer').onclick=toggle
    $('frameSeek').oninput=()=>jumpClip(Number($('frameSeek').value))
    $('bright').onclick=()=>form(true)
    $('base').onclick=()=>form(false)
    addEventListener('keydown',event=>{
        if (!ready || event.altKey || event.ctrlKey || event.metaKey) return
        if (event.code==='Space') toggle()
        else if (event.code==='ArrowRight') step(1)
        else if (event.code==='ArrowLeft') step(-1)
        else if (event.code==='Escape' && book) showBook(false)
        else return
        event.preventDefault()
    })
    await document.fonts.ready
    await choose(report.heroes[0].id)
    requestAnimationFrame(tick)
}
window.trial={select:choose,seek,book:showBook,get ready(){return ready},get moments(){return moments},get battle(){return battle}}
start().catch(fail)
