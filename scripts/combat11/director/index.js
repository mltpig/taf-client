;(function(){
    window.Modu11=window.Modu11||{}
    function create(packages){
        const modules=window.Modu11
        const names=Object.keys(packages).filter(k=>k!=='director')
        let last=null,score,cursor
        let intensity=2
        const locked=new Set()
        function review(open){
            const button=$('review'),nav=$('marks')
            if(!button)return
            open=!!(open&&battle)
            button.setAttribute('aria-expanded',String(open))
            button.textContent=open?'收起回看':'回看 / 选招'
            nav.hidden=!open
            if(open)marks()
            else nav.replaceChildren()
        }
        // Keep formation controls (including landscape setup) live. Do not
        // enable a control that the owning module disabled on this device.
        function lock(){
            review(false)
            for(const control of document.querySelectorAll('.play button:not(#setup),#seek')){
                if(control.disabled)continue
                control.disabled=true
                locked.add(control)
            }
            $('seek').max=0
            $('seek').value=0
            $('time').textContent=''
            for(const s of [0,1])$('note'+s).replaceChildren()
            movie.clearRect(0,0,W,H)
            dispose()
        }
        function unlock(){
            for(const control of locked)control.disabled=false
            locked.clear()
        }
        async function init(){
            if(modules.loadError)throw Error(modules.loadError)
            document.body.classList.add('cinema')
            document.title='墨渡 · 四侠演武'
            const camera=document.createElement('button')
            camera.id='camera'
            const refresh=()=>camera.textContent='镜头·'+['关闭','减弱','标准'][intensity]
            camera.onclick=()=>{
                intensity=(intensity+2)%3
                refresh()
                if(last&&!running)draw()
            }
            refresh()
            $('speed').after(camera)
            const browse=document.createElement('button')
            browse.id='review'
            browse.setAttribute('aria-controls','marks')
            browse.onclick=()=>review($('marks').hidden)
            $('time').before(browse)
            lock()
            for(const k of names){
                if(!modules[k])throw Error('combat11/'+k+' 未注册')
                const assets=packages[k].assets
                await Promise.all(Object.entries(assets).map(async([key,url])=>{
                    if(url.startsWith('data:audio/'))return
                    const img=new Image()
                    img.src=url
                    try{await img.decode()}catch{throw Error('combat11/'+k+' 无法解码 '+key)}
                    assets[key]=img
                }))
            }
        }
        function chapters(nav){
            const select=document.createElement('select')
            select.id='chapters'
            select.setAttribute('aria-label','按招式回看')
            select.add(new Option('选招',''))
            for(const id of [10001,10002,...battle.mediums]){
                if(!id)continue
                const event=battle.events.find(e=>e.hero===id&&e.kind==='ultimate')
                if(event)select.add(new Option(party[id].name+' · '+event.name,event.at))
            }
            select.add(new Option('终结一招',battle.events.at(-1).at))
            select.onchange=()=>{
                if(!select.isConnected||!select.value)return
                seek(+select.value,true)
                select.selectedIndex=0
            }
            nav.append(select)
        }
        function call(k,method,v,p){
            const fn=modules[k]?.[method]
            if(!fn)return
            v.c.save()
            v.c.beginPath()
            try{
                const result=fn.call(modules[k],{...v,...packages[k]},p)
                if(result?.then)throw Error('钩子必须同步执行')
                return result
            }catch(e){throw Error('combat11/'+k+'.'+method+': '+e.message,{cause:e})}
            finally{v.c.restore();v.c.beginPath()}
        }
        function dispose(){
            const old=last
            last=score=cursor=null
            if(old)for(const k of names)call(k,'dispose',old)
        }
        // Leave room for the outer cels before the camera moves. Only the
        // stage coordinate changes. Seat, cell and signed identity stay intact.
        function layout(units){
            const {sideInset}=packages.director.data.frame
            return Object.fromEntries(Object.entries(units).map(([id,p])=>[
                id,{...p,x:Math.max(sideInset,Math.min(W-sideInset,p.x))}
            ]))
        }
        function prepare(){
            dispose()
            score=directorScore(battle,party,packages.director.data)
            cursor=score.playback()
        }
        function paint(ms,seek=true){
            const c=movie,f=api.rosterFrame(battle,ms),{e,state,done}=f
            const camera=score.camera(f,ms,intensity,W,H),prevMs=seek||!last?ms:last.ms
            const v={c,W,H,ms,prevMs,f,battle,party,cfg,stage,api,cast:[],beats:score.between(prevMs,ms),
                speed:multiplier,playing:running,seek,intensity,camera,project:camera.project}
            if(!last)for(const k of names)call(k,'start',v)
            last=v
            const group=!done&&e.kind==='ultimate'&&rows[Math.abs(e.hero)]
            const castFx=modules.cast?.background||modules.cast?.foreground
            c.save()
            try{
                c.translate(camera.dx,camera.dy)
                c.scale(camera.scale,camera.scale)
                plate(c)
                if(camera.dim){
                    c.fillStyle='rgba(2,10,21,'+camera.dim+')'
                    c.fillRect(0,0,W,H)
                }
                if(modules.field?.background)call('field','background',v)
                else battlefield(c,f,ms)
                call('cast','background',v)
                if(group&&!castFx)impacts(c,e,ms,.82,f.contacts)
                v.cast=Object.values(party)
                    .filter(p=>state[p.id].hp||ms-f.struck[p.id]<stage.fallMs+100)
                    .map(p=>{
                        const u=position(p,f,ms)
                        return {...u,...call('motion','pose',v,u)}
                    })
                    .sort((a,b)=>Number(a.id===e.hero)-Number(b.id===e.hero)||a.y-b.y)
                for(const p of v.cast){
                    c.save()
                    try{
                        if(p.id===e.hero&&!done)glow(c,p.x,p.y-p.height*.52,118,tint(p.id)+'50')
                        if(!p.hp)c.globalAlpha*=clamp(1-(ms-f.struck[p.id]-stage.fallMs)/100)
                        c.fillStyle='#04101863'
                        c.beginPath()
                        c.ellipse(p.x,p.y,50,10,0,0,TAU)
                        c.fill()
                        if(call('motion','sprite',v,p)!==true)p.tip=sprite(c,p,frameIndex(p.id,p.pose))
                    }finally{c.restore()}
                }
                const actor=v.cast.find(p=>p.id===e.hero)
                if(!done&&actor?.ranged&&!group&&e.kind!=='awaken')shot(c,actor,party[e.target],e,ms)
                if(group&&!castFx)impacts(c,e,ms,.43,f.contacts)
                for(const k of ['motion','field','cast'])call(k,'foreground',v)
                if(!modules.cast?.foreground)showFeedback(c,f,ms,v.cast,'world')
            }finally{c.restore()}
            if(modules.hud?.hud)call('hud','hud',v)
            else{
                const screen=p=>({...p,...v.project(p.x,p.y),height:p.height*camera.scale})
                showFeedback(c,f,ms,v.cast,'text',v.project)
                for(const p of Object.values(party))if(state[p.id].hp)label(c,screen(p),f,ms)
                for(const [id,hits] of Object.entries(f.contacts))
                    floatHit(c,screen(party[id]),hits,e,ms,!modules.motion?.foreground)
                meters(c,f,ms,true)
            }
            return f
        }
        return {init,layout,prepare,paint,dispose,names,chapters,review,lock,unlock,
            seek:ms=>cursor.seek(ms),tick:delta=>cursor.tick(delta),
            safeX:packages.director.data.frame.safeX,get score(){return score},get current(){return last}}
    }
    window.Modu11.director={create}
})()
