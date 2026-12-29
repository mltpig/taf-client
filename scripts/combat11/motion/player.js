// Only the two subjects are shown. Shots from a distant caster are outside
// this crop. All time, poses and hit data still come from the full battle.
const battle=api.sixBattle(cfg,raw),party=seatsFor(battle)
const motion=window.Modu11.motion,clock=directorScore(battle,party,direction).playback()
const clips=[['横斩',2],['上挑',11],['穿刺',29],['血雨万剑',22],['挺身护卫',4],
    ['格挡硬直',1],['退步回稳',6],['潮盾碎裂',24]]
const right=$('new').getContext('2d')
let event,now,playing=false,previous=0,acc=0
function render(c,enhanced,f){
    const {e}=f
    const focus=party[e.target],ranged=party[e.hero].ranged
    const mid=ranged?focus.x:640
    // Expand the view while Shen crosses from her seat, then push into the clash.
    const frameMs=Math.min(e.hits[0].at-e.at,e.end-e.hits.at(-1).at)
    const weight=ease(Math.min(now-e.at,e.end-now)/(frameMs*.9))
    const width=ranged?412:Math.abs(e.hero)===10002?518:913-367*weight
    const zoom=c.canvas.width/width
    c.setTransform(zoom,0,0,zoom,c.canvas.width*.5-mid*zoom,c.canvas.height*.5-(focus.y-87)*zoom)
    plate(c)
    const v={c,W,H,ms:now,prevMs:now,f,battle,party,cfg,stage,api,cast:[],...pack}
    for(const id of [e.target,e.hero]){
        if(!films[Math.abs(id)])continue
        const base=position(party[id],f,now)
        const p=enhanced?{...base,...motion.pose(v,base)}:base
        v.cast.push(p)
        c.save()
        c.fillStyle='#04101880';c.beginPath();c.ellipse(p.x,p.y,50,10,0,0,TAU);c.fill()
        if(!enhanced||!motion.sprite(v,p))sprite(c,p,frameIndex(p.id,p.pose))
        c.restore()
    }
    if(enhanced)motion.foreground(v)
}
function show(t){
    now=Math.min(event.end-1,Math.max(event.at,Math.round(t)))
    const f=api.rosterFrame(battle,now),count=f.contacts[event.target]?.length||0
    render(movie,false,f);render(right,true,f)
    $('seek').value=now
    $('time').textContent=now+' ms'
    const target=party[event.target]
    const clip=party[event.hero].name+' · '+event.name+'　→　'+target.name
    const tags=count?[event.guard?'护卫':'',event.defenses[target.id]==='block'?'格挡':'',
        '第 '+count+' 段','余盾 '+f.state[target.id].shield].filter(Boolean).join('　'):''
    $('status').textContent=clip+'　'+tags
    Array.from($('hits').children).forEach((b,i)=>b.classList.toggle('active',count===i+1))
}
function play(value){
    playing=value;previous=performance.now();acc=0
    $('play').textContent=value?'暂停':'播放'
}
function go(t){play(false);show(t);clock.seek(now)}
function choose(index){
    const [label,action]=clips[index]
    event=battle.events.find(e=>e.action===action&&e.kind!=='awaken')
    Array.from($('moves').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
    $('seq').textContent='第 '+action+' 招　'+label
    $('seek').min=event.at;$('seek').max=event.end-1
    $('hits').replaceChildren()
    event.hits.forEach((h,i)=>{
        const b=document.createElement('button')
        b.textContent='第 '+(i+1)+' 段';b.onclick=()=>go(h.at)
        $('hits').append(b)
    })
    go(event.hits[label==='潮盾碎裂'?4:0].at)
}
function tick(stamp){
    if(playing){
        acc+=Math.max(0,stamp-previous)
        const step=1000/(+$('fps').value)
        if(acc>=step){
            const n=Math.floor(acc/step)
            acc-=step*n
            const next=clock.tick(n*step*(+$('speed').value))
            show(next>=event.end?clock.seek(event.at):next)
        }
    }
    previous=stamp;requestAnimationFrame(tick)
}
async function init(){
    await Promise.all([[pictures,images],[pack.assets,pack.assets]].flatMap(([src,dst])=>
        Object.entries(src).map(async([k,url])=>{
            const img=new Image();img.src=url;await img.decode();dst[k]=img
        })))
    clips.forEach(([label],i)=>{
        const button=document.createElement('button')
        button.textContent=label;button.onclick=()=>choose(i)
        $('moves').append(button)
    })
    $('play').onclick=()=>play(!playing)
    $('seek').oninput=()=>go(+$('seek').value)
    for(const [button,d] of [['back',-1],['forward',1]])$(button).onclick=()=>go(now+d*1000/(+$('fps').value))
    choose(0);requestAnimationFrame(tick)
}
init().catch(e=>{$('status').textContent=e.message;console.error(e)})
