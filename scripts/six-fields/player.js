// The standalone package stores the exact HTTP responses by input. The two
// modes share one module, including seeking, pose sampling and field effects.
const archive=window.sixArchive, images={}, loaded=new Map()
let cfg, battle, party, now=0, previous=0, running=false, multiplier=1, ticket=0
let pick=[], lastError=''
const lengthMs=()=>battle.events.at(-1).end
const stamp=ms=>Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')
const sideName=s=>s?'敌方':'我方'
const sentence={
    guard:'首次护卫加速。开阵后，己方绝招为存活的 1 号位叠加当轮护盾。',
    crit:'首次暴击造成气血损失时加速。开阵后，暴击可引来火羽追击。',
    rage:'命中高怒敌人时加速。开阵后压低敌方怒气，已满怒者免扣。',
    heal:'有效治疗加速。普攻可救护伤员，开阵后为受击的低血量队友急救。',
    focus:'同轮两人先后打伤同一主目标时加速。开阵后集火引来落雷。',
    danger:'队友跌入危局时加速。开阵后为幸存者点灯，后续命中可触发协战。'
}
function picture(key){
    if(!loaded.has(key)){
        const img=new Image()
        img.src=pictures[key]
        loaded.set(key,img.decode().then(()=>images[key]=img))
    }
    return loaded.get(key)
}
async function playReport(pair,slot,priority,move){
    const version=cfg.channel[0].version
    if(archive){
        const block=archive.battles[[...pair,slot,priority,move].join('-')]
        const bytes=Uint8Array.from(atob(block),c=>c.charCodeAt(0))
        return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
    }
    const teams=formations(cfg,pair,slot,move)
    const res=await fetch('/api/fight',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({version,teams,priority})})
    if(!res.ok)throw Error('对战请求失败 '+res.status)
    return res.json()
}
// Display the same frozen table that produced the report. Do not infer the
// proc count from animations (a mark, an extinguished lamp and a hit differ).
function fieldDetails(h){
    const f=cfg.field.find(v=>v.id===h.id), percent=n=>n/100+'%'
    const limits='每轮至多 '+f.duelMax+' 次'+(f.battleMax?'，每局至多 '+f.battleMax+' 次':'')+'。'
    const extra='按主击实扣气血的 '+percent(f.directBP)+' 追击，最多 '+f.damage+' 点。'
    const effect={
        guard:f.seat+' 号位获得最大气血 '+percent(f.shieldBP)+' 的当轮盾。',
        crit:'追加 '+f.damage+' 点火羽伤害，可被护盾吸收。',
        rage:'命中前至少 '+f.gateRage+' 怒，命中后未满怒则扣 '+f.drain+' 怒。同目标随后 '+f.resistRounds+' 轮免扣。',
        heal:'血量不高于 '+percent(f.hpBP)+' 时，回复最大气血的 '+percent(f.healBP)+'。普攻另可治疗 '+percent(f.normalHealBP)+'，每局至多 '+f.normalMax+' 次。',
        focus:extra,
        danger:'队友跌至 '+percent(f.hpBP)+' 血量或以下仍存活时点灯。'+extra
    }
    const info=document.createElement('details'),summary=document.createElement('summary')
    summary.textContent='查看招式与阵法数值'
    info.append(summary)
    for(const line of [
        '气血 '+h.hp+'　速度 '+h.speed+'　初怒 '+h.rage+'　被动「'+h.passive+'」',
        h.normalName+' × '+h.normal+'。'+h.ultimate+' 单敌每段 × '+h.damage+'，共 '+h.beats+' 段。五人时整招总额为单敌的 '+percent(cfg.spread[4].totalBP)+'。',
        effect[f.trigger]+limits
    ]){
        const p=document.createElement('p')
        p.textContent=line
        info.append(p)
    }
    info.dataset.medium=h.id
    return info
}
function note(side){
    const node=$('note'+side),h=rows[pick[side]],u=sideName(side)
    const title=document.createElement('b'),blurb=document.createElement('p')
    title.textContent=u+' · '+(h?h.spirit:'无阵')
    blurb.textContent=h?sentence[h.trigger]:'全员照常积累通灵值，队中没有通灵师，满值也不会开阵。'
    const number=h?cfg.numbers[party[battle.mediums[side]].cell]:0
    const summary=h?h.name+' · '+number+' 号位　'+h.ultimate+' · '+h.beats+' 段':'保留原五侠'
    node.replaceChildren(title,summary,blurb)
    if(h)node.append(fieldDetails(h))
}
function marks(){
    const nav=$('marks')
    nav.replaceChildren()
    if(cinema&&(nav.hidden||!battle))return
    const add=(label,e,team,at=e?.at)=>{
        const b=document.createElement('button')
        b.textContent=label
        if(team!==undefined)b.dataset.side=team
        if(!e){b.disabled=true;b.title='本场没有触发'}else b.onclick=()=>{if(b.isConnected)seek(at,true)}
        nav.append(b)
    }
    const events=battle.events
    cinema?.chapters(nav)
    for(let i=0;i<2;i++){
        const id=battle.mediums[i],e=events.find(x=>x.hero===id && x.kind==='awaken')
        add(sideName(i)+'开阵',e,i)
        const proc=events.find(x=>x.effects.some(v=>v.side===i&&v.field&&v.kind!=='status'))
        add(sideName(i)+'阵效',proc,i,proc?.end)
    }
    add('群攻',events.find(e=>e.kind==='ultimate'&&rows[Math.abs(e.hero)]))
    add('终局',events.at(-1),undefined,lengthMs())
}
function pause(value){
    if(cinema&&!battle)value=true
    running=!value
    $('play').textContent=value?(battle&&now>=lengthMs()?'重播':'播放'):'暂停'
    previous=performance.now()
}
function draw(seeking=true){
    if(cinema&&!battle)return
    try{paintBattle(now,seeking)}
    catch(e){error(e);return}
    $('time').textContent=stamp(now)+' / '+stamp(lengthMs())
    $('seek').value=now
}
function seek(time,resume=false){
    if(!battle)return
    if(cinema&&time===0&&resume)cinema.review(false)
    now=cinema?cinema.seek(time):Math.max(0,Math.min(lengthMs(),time))
    pause(!resume||now===lengthMs())
    draw()
}
function invalidate(){
    battle=party=null
    now=0
    pause(true)
    cinema.lock()
}
function error(e){
    if(cinema)invalidate()
    else pause(true)
    lastError=e.message
    $('loading').hidden=false
    $('loading').textContent=lastError
    if(cinema&&pick.length){
        const retry=document.createElement('button')
        retry.id='retry'
        retry.textContent='重试本阵'
        retry.onclick=start
        $('loading').append(retry)
    }
    console.error(e)
}
async function start(){
    const request=++ticket
    if(cinema){
        lastError=''
        invalidate()
    }else pause(true)
    $('loading').textContent='正在准备演武…'
    $('loading').hidden=false
    try{
        for(const [s,id] of pick.entries()){
            for(const b of $(s?'away':'home').children)b.setAttribute('aria-pressed',String(+b.dataset.id===id))
        }
        const slot=+$('slot').value,peer=partner(cfg,slot),num=i=>cfg.numbers[cfg.default.cells[i]]
        for(const s of [0,1])$('move').options[s+1].text=sideName(s)+' '+num(slot)+' ↔ '+num(peer)+' 号位'
        const raw=await playReport(pick.slice(),slot,+$('priority').value,+$('move').value)
        if(ticket!==request)return
        const duel=api.sixBattle(cfg,raw)
        const files=['back']
        for(const id of new Set(duel.units.map(x=>Math.abs(x.id)))){
            for(let i=0;i<films[id].pages;i++)files.push(id+'_'+i)
            if(rows[id])files.push(id+'circle',id+'ward',id+'wave')
        }
        await Promise.all(files.map(picture))
        if(ticket!==request)return
        battle=duel
        const lineup=seatsFor(battle)
        party=cinema?cinema.layout(lineup):lineup
        cinema?.prepare()
        lastError=''
        $('seek').max=lengthMs()
        note(0);note(1)
        if(!cinema)marks()
        $('loading').hidden=true
        seek(0,true)
        if(cinema&&battle)cinema.unlock()
    }catch(e){if(ticket===request)error(e)}
}
function advance(stamp){
    if(running&&battle){
        const delta=Math.max(0,stamp-previous)*multiplier
        now=cinema?cinema.tick(delta):Math.min(lengthMs(),now+delta)
        draw(false)
        if(battle&&now===lengthMs())pause(true)
    }
    previous=stamp
    requestAnimationFrame(advance)
}
async function init(){
    await cinema?.init()
    cfg=archive?archive.config:await(await fetch('/api/config')).json()
    const rule=cfg.channel[0]
    Object.assign(report,{rageMax:cfg.rageMax,numbers:cfg.numbers,threshold:rule.threshold})
    for(const h of cfg.medium){
        const f=cfg.field.find(x=>x.id===h.id)
        rows[h.id]={...h,spirit:f.name,trigger:f.trigger,threshold:rule.threshold}
    }
    pick=cinema?[10034,10038]:cfg.medium.slice(0,2).map(h=>h.id)
    $('version').textContent=rule.version+(cinema?' · 四侠':'')+' · '+(archive?'离线战报':'本机试阵')
    $('rules').textContent='同练度试阵　独立行动 +'+rule.act+'，每回合首次达成条件 +'+rule.bonus+'，满 '+rule.threshold+' 自动开阵。上限 '+cfg.roundLimit+' 回合。'
    for(const [i,id] of cfg.default.team.entries()){
        const n=cfg.numbers[cfg.default.cells[i]]
        $('slot').add(new Option(n+' 号位 · '+cfg.names[id],i))
    }
    $('slot').value='1'
    for(const side of [0,1]){
        for(const id of [...cfg.medium.map(h=>h.id),0]){
            const el=document.createElement('button'), face=document.createElement(id?'img':'span')
            el.dataset.id=id
            if(id){face.src=pictures[id+'icon'];face.alt=''}else face.textContent='空'
            el.append(face,id?rows[id].name:'无阵')
            el.onclick=()=>{if(pick[side]!==id||lastError){pick[side]=id;start()}}
            $(side?'away':'home').append(el)
        }
    }
    $('swap').onclick=()=>{pick.reverse();if(+$('move').value)$('move').value=3-Number($('move').value);$('priority').value=1-Number($('priority').value);start()}
    $('setup').onclick=()=>{const b=$('setup');b.setAttribute('aria-expanded',String(b.getAttribute('aria-expanded')!=='true'))}
    $('slot').onchange=$('priority').onchange=$('move').onchange=start
    $('play').onclick=()=>{
        if(!battle)return
        if(now===lengthMs())return seek(0,true)
        pause(running)
        if(cinema)draw()
    }
    $('restart').onclick=()=>seek(0,true)
    $('seek').oninput=e=>seek(+e.target.value)
    $('speed').onclick=()=>{
        multiplier=multiplier===4?1:multiplier*2
        $('speed').textContent=multiplier+'×'
        if(cinema&&battle&&!running)draw()
    }
    for(const dir of [-1,1])$(dir<0?'prev':'next').onclick=()=>{
        if(!battle)return
        const i=(cinema&&now===lengthMs()?battle.events.length:api.rosterFrame(battle,now).index)+dir
        seek(battle.events[Math.max(0,i)]?.at??lengthMs())
    }
    document.addEventListener('visibilitychange',()=>{
        if(!document.hidden)return
        pause(true)
        if(cinema&&battle)draw()
    })
    if(cinema){
        window.addEventListener('resize',()=>{if(!running&&battle)draw()})
        window.addEventListener('pagehide',e=>{
            if(e.persisted){
                // Retain a paused, seekable frame for the back/forward cache.
                pause(true)
                if(battle)draw()
                return
            }
            // pagehide may precede visibilitychange or a final resize.
            // Invalidate the report and in-flight requests with the camera.
            ++ticket
            invalidate()
        })
    }
    requestAnimationFrame(advance)
    await start()
}
init().catch(error)
