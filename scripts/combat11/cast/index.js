;(function(){
    'use strict'
    window.Modu11=window.Modu11||{}
    const water=10034,sky=10038,pi=Math.PI,tau=2*pi
    const clamp=t=>Math.min(1,Math.max(0,t))
    const ease=t=>clamp(t)**2*(3-2*clamp(t))
    const mix=(a,b,t)=>a+(b-a)*t
    const style=e=>e.kind==='ultimate'?Math.abs(e.hero):0
    const touch=h=>h.damage>0||h.absorbed>0
    const unit=(v,id)=>v.cast?.find(p=>p.id===id)||v.party[id]
    // Index only published contacts. Simultaneous targets share a single
    // accent, but keep their signed IDs and the exact hit object for drawing.
    function score(battle){
        const batches=new Map(),cues=[]
        let previous
        for(const e of battle.events){
            const id=style(e),byTime=[]
            batches.set(e,byTime)
            for(const h of e.hits){
                if(byTime.at(-1)?.at!==h.at)byTime.push({at:h.at,order:byTime.length,hits:[]})
                byTime.at(-1).hits.push(h)
            }
            const shields=new Map((previous?.after||battle.units).map(p=>
                [p.id,previous&&previous.round!==e.round?0:p.shield||0]))
            previous=e
            // A round reset or a smaller snapshot alone is never a break.
            function accents(h,amount){
                if(h.absorbed>0){
                    const before=shields.get(h.target)
                    if(before>0&&h.absorbed===before)cue(h.at,'crack',h.target)
                    shields.set(h.target,before-h.absorbed)
                }
                if(h.hp===0&&amount>0)cue(h.at,'kill',h.target)
            }
            function cue(at,key,target,level=1,rate=1){
                cues.push({key,at,target,level,rate})
            }
            if(e.kind==='awaken'){
                cue(e.at,'awaken',e.hero)
                continue
            }
            if(!byTime.length)continue
            const first=byTime[0].at
            const actor=Math.abs(e.hero)
            const weapon=actor===10002?'hammer':actor===10001?'blade':'arrow'
            if(id===water||id===sky)cue(e.at+(first-e.at)*.19,id===water?'surge':'charge',e.hero)
            else if(weapon!=='arrow')cue(first-(first-e.at)*.39,'swing',e.hero,.76,actor===10002?.8:1.16)
            for(const b of byTime){
                const contact=b.hits.find(h=>h.target===e.target&&touch(h))||b.hits.find(touch)
                const block=b.hits.find(h=>e.defenses?.[h.target]==='block')
                const end=b===byTime.at(-1)
                if(contact){
                    const key=id===water?(end?'crash':'foam'):id===sky?(end?'thunder':'spark'):weapon
                    const strong=e.crit&&contact.target===e.target
                    cue(b.at,key,contact.target,(strong?1:.87)*(end?1:.68),end?(strong?.92:1):.95+.075*b.order)
                }
                if(block&&b.order===0)cue(b.at,'clang',block.target)
                for(const h of b.hits)accents(h,h.damage)
            }
            for(const fx of e.effects){
                if(fx.field&&fx.kind==='shield'&&fx.amount>0)cue(fx.at,'ward',fx.target)
                if(fx.kind==='damage'&&(fx.amount>0||fx.absorbed>0)){
                    if(fx.field&&fx.reason==='thunder')cue(fx.at,'echo',fx.target)
                    accents(fx,fx.amount)
                }
            }
        }
        // One kill/break accent even on a simultaneous multi-defeat.
        const seen=new Set()
        return {batches,cues:cues.filter(q=>{
            const k=q.at+'-'+q.key
            if(seen.has(k))return false
            seen.add(k)
            return true
        })}
    }

    // A single gesture-unlocked bus survives a formation change. Sources
    // never get scheduled into the future and no cursor runs on a wall timer.
    let ctx,button,enabled=false,voices=[],clips={},track
    function stop(){
        for(const {src} of voices){src.onended=null;src.stop();src.disconnect()}
        voices=[]
    }
    function refresh(){
        if(!button)return
        button.textContent=enabled?'音效·开':'音效·关'
        button.setAttribute('aria-pressed',String(enabled))
    }
    function toggle(){
        if(enabled){stop();enabled=false}
        else{
            const Audio=window.AudioContext||window.webkitAudioContext
            if(!Audio)return
            ctx=ctx||new Audio()
            enabled=true
            ctx.resume().catch(()=>{enabled=false;refresh()})
        }
        refresh()
    }
    function start(v){
        stop()
        track=score(v.battle)
        if(typeof document==='undefined'||button)return
        const bar=document.querySelector('.play')
        if(!bar)return
        button=document.createElement('button')
        button.id='cast-sound'
        button.type='button'
        button.disabled=!(window.AudioContext||window.webkitAudioContext)
        button.onclick=toggle
        bar.insertBefore(button,bar.querySelector('#time'))
        refresh()
    }
    function sample(v,q){
        const {key}=q,{gain,priority,leadMs}=v.data.cues[key]
        if(voices.length>=v.data.voices){
            const low=voices.reduce((a,b)=>a.priority>b.priority?b:a)
            if(low.priority>priority&&low.at===q.at)return
            low.src.onended=null
            low.src.stop()
            low.src.disconnect()
            voices.splice(voices.indexOf(low),1)
        }
        if(!clips[key]){
            // mix.cjs emits fixed mono PCM16, 24 kHz. Decode synchronously
            // so that slow async callbacks cannot fire after a seek.
            const raw=atob(v.assets[key].split(',')[1])
            const buf=ctx.createBuffer(1,(raw.length-44)/2,24000),pcm=buf.getChannelData(0)
            for(let i=0;i<pcm.length;i++){
                const n=raw.charCodeAt(44+i*2)+256*raw.charCodeAt(45+i*2)
                pcm[i]=(n>32767?n-65536:n)/32768
            }
            clips[key]=buf
        }
        const src=ctx.createBufferSource(),amp=ctx.createGain()
        src.buffer=clips[key]
        src.playbackRate.value=q.rate
        amp.gain.value=q.level*gain*v.data.masterPct/10000
        src.connect(amp)
        if(ctx.createStereoPanner){
            const pan=ctx.createStereoPanner()
            pan.pan.value=(v.party[q.target].x/v.W-.5)*.82
            amp.connect(pan).connect(ctx.destination)
        }else amp.connect(ctx.destination)
        src.onended=()=>{voices=voices.filter(u=>u.src!==src)}
        voices.push({src,priority,at:q.at})
        // Trim the lead-in, not the pitch, at 2x and 4x. Impacts have
        // zero lead, and the long awaken swell still crests at half-time.
        src.start(0,leadMs*.001*(1-1/v.speed))
    }
    function sound(v){
        if(!enabled)return
        const {prevMs,ms}=v
        if(v.seek||!v.playing||ms<prevMs||ms-prevMs>v.speed*v.data.staleMs||
            ctx.state!=='running'||document.hidden){stop();return}
        if(prevMs===ms)return
        for(const q of track.cues){
            if(q.at>ms)break
            if(q.at>prevMs)sample(v,q)
        }
    }

    // Local drawing primitives. Spatial noise depends only on the reported
    // timestamp and the sample time, never on frame count or Math.random().
    function layer(c,alpha,paint){
        if(alpha<=0)return
        c.save()
        c.globalAlpha*=clamp(alpha)
        paint()
        c.restore()
    }
    const soot='#090910',paper='#fffdf3'
    function line(c,color,width){
        c.strokeStyle=color
        c.lineWidth=width
        c.stroke()
    }
    function seed(t){
        const f=Math.sin(t*43.57)*46375.57
        return f-Math.floor(f)
    }
    // Six cut brushes, drawn once at native brush resolution. Ragged edges,
    // skipped hairs and gaps stay pinned to a stroke as the camera moves.
    const brushes=[]
    function nib(k){
        const brush=document.createElement('canvas')
        brush.width=384;brush.height=104
        const c=brush.getContext('2d')
        c.translate(0,52)
        for(let j=0;j<32;j++){
            const wet=j<3,n=k*103+j*17
            c.globalAlpha=wet?.57:.31+.62*seed(n)
            c.fillStyle=c.strokeStyle=j<27?soot:paper
            const start=seed(n+1)*(wet?.03:.34),end=1-seed(n+2)*(wet?.08:.43)
            const d=(seed(n+3)-.5)*(j<27?84:42)
            c.beginPath()
            for(let i=0;i<=(wet?96:48);i++){
                const t=(i<=48?i:96-i)/48,u=mix(start,end,t)
                const pressure=(1-u)**.64*(.8+.24*Math.sin(u*9+k)+.13*Math.cos(u*27-k))
                const side=wet?(i<48?1:-1)*(19+12*seed(i*463+n))+d*.14:d
                const y=pressure*(side+2.9*seed(i*54+n))+4*Math.sin(u*9+k)
                const x=6+u*374
                if(!wet&&seed(i*41+n)<.09)c.moveTo(x,y)
                else c.lineTo(x,y)
            }
            if(wet)c.fill()
            else{c.lineWidth=.43+seed(n+5)**3*3.7;c.stroke()}
        }
        return brush
    }
    function inkStroke(c,x,y,X,Y,w,k,alpha=1){
        const distance=Math.hypot(X-x,Y-y)
        if(!w||!alpha||distance<.01)return
        const n=Math.floor(Math.abs(k))%6
        const image=brushes[n]||(brushes[n]=nib(n))
        c.save()
        c.translate(x,y)
        c.rotate(Math.atan2(Y-y,X-x))
        c.globalAlpha*=clamp(alpha)
        c.drawImage(image,-w*.11,-w,distance*1.05+w*.18,w*2)
        c.restore()
    }
    function drop(c,x,y,r,color=soot,angle=0){
        c.beginPath()
        c.ellipse(x,y,r*1.43,r,angle,0,tau)
        c.fillStyle=color
        c.fill()
    }
    function spray(c,x,y,r,t,k){
        layer(c,1-t,()=>{
            for(let i=0;i<32;i++){
                const d=seed(k+i*7),side=i%2?-1:1
                const dx=r*side*(.28+d*.83),dy=-r*(.34+seed(k+i*5)*.93)
                const u=.14+t*.86
                const px=x+dx*u,py=y+dy*u+r*t*t*.56
                const size=r*(.008+.042*seed(k+i*8)**3)*(1.18-t)
                drop(c,px,py,size,i%4?soot:paper,Math.atan2(dy+r*t,dx))
            }
        })
    }

    // Horns, split whiskers and a curling mane, drawn in the coordinate
    // system of the advancing wave. The snout points along +X.
    const paths=new Map()
    function brush(c,d,fill,stroke,width=1.5){
        if(!paths.has(d))paths.set(d,new Path2D(d))
        const p=paths.get(d)
        if(fill){c.fillStyle=fill;c.fill(p)}
        if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p)}
    }
    function dragonPortrait(c){
        const foam='#f2ffff',deep='#062e66',pearl='#8aefff'
        function wash(top,bottom,a,b,d){
            const g=c.createLinearGradient(0,top,0,bottom)
            g.addColorStop(0,a);g.addColorStop(.46,b);g.addColorStop(1,d)
            return g
        }
        const blue=wash(-42,38,'#b5ffff','#159de9','#0647a1')
        const mist=wash(-40,46,'#48d9ffb2','#066ed6df','#32c0ff93')
        const horn=wash(-70,-19,foam,'#7bfbff','#037acc')
        c.lineJoin=c.lineCap='round'
        // The mane splits like a breaking wave. Leave pockets of clear air
        // between the strands so the scrolling neck remains visible below.
        brush(c,'M-34 -14C-60 -65 -120 -35 -145 -59Q-140 -45 -97 -39Q-140 -42 -161 -16Q-134 -32 -102 -18Q-120 4 -173 -8Q-155 20 -99 10Q-120 34 -155 27Q-130 51 -100 37L-120 53Q-70 54 -41 20Z',mist)
        brush(c,'M-53 -21Q-92 -58 -143 -26C-113 -39 -96 -14 -75 -19Q-110 -16 -135 -2Q-96 -10 -79 -1Q-123 32 -158 20Q-125 40 -94 22Q-105 37 -121 44Q-83 38 -48 21Z',blue,pearl,1.3)
        brush(c,'M-52 -20Q-105 -63 -159 -19Q-136 -46 -93 -41L-111 -46Q-68 -47 -52 -20ZM-78 -12C-107 -20 -134 19 -169 -5Q-151 13 -125 7Q-137 16 -155 17C-110 20 -111 -12 -78 -12ZM-63 10C-94 18 -113 50 -151 38Q-130 51 -106 39L-117 49Z',pearl)
        brush(c,'M-65 -28Q-100 -53 -133 -33M-101 -9Q-127 3 -153 -2M-114 9Q-133 23 -168 14M-68 24Q-99 53 -136 50',null,foam,1.6)
        // Branching antlers sit behind the high swept eyebrow.
        brush(c,'M-29 -22C-46 -49 -76 -63 -114 -71L-88 -59L-121 -58Q-93 -53 -76 -53Q-56 -43 -44 -26Z',blue,pearl,1.8)
        brush(c,'M-53 -22Q-64 -36 -78 -42Q-98 -46 -119 -49L-90 -50L-112 -75Q-92 -61 -80 -57Q-85 -70 -94 -80Q-80 -76 -67 -52L-56 -47Q-59 -65 -68 -82Q-55 -73 -47 -42Q-36 -35 -31 -27Z',horn,foam,1.7)
        brush(c,'M-103 -67Q-82 -50 -63 -47L-57 -42L-81 -50ZM-64 -73L-50 -42L-52 -36Z','#168fdd')
        brush(c,'M-48 -22Q-69 -45 -96 -45L-82 -36Q-93 -41 -119 -34Q-94 -34 -78 -25L-100 -25L-80 -11L-114 -4L-78 4Q-89 21 -113 27L-68 23L-45 15Z',blue,pearl)
        // Hand-painted dragon muzzle, open lower jaw, fangs and beard.
        brush(c,'M-78 -26Q-51 -34 -35 -28L-28 -35Q-29 -26 -13 -17Q-1 -7 9 -8Q24 -15 31 -3L27 6L18 8Q3 3 -16 5Q-3 16 19 13L26 10Q23 24 -7 24Q-34 25 -52 55L-46 35Q-64 52 -90 54Q-74 41 -72 30L-101 33Q-69 10 -72 1L-92 -3L-66 -11Z',blue,foam,2.35)
        brush(c,'M-20 3Q0 -2 21 6L17 15Q-11 16 -20 3ZM-68 -13L-47 -8Q-52 1 -80 9L-60 -4ZM-54 10Q-35 9 -18 4Q-28 18 -67 30L-48 16Z',deep)
        brush(c,'M-17 6Q-4 10 11 13L-2 15Z','#396fed')
        brush(c,'M-73 -28Q-37 -41 -14 -14L5 -6L-19 -10Q-39 -24 -73 -28ZM-38 5L-15 2Q-30 11 -65 17L-49 10L-66 12ZM-2 -1L12 -8Q27 -13 29 -1L20 -4L23 1ZM-40 32Q-26 20 9 18L-3 21Q-29 24 -44 44ZM-97 31Q-82 29 -66 21L-84 31Z',pearl)
        brush(c,'M-73 -25Q-52 -30 -37 -22L-53 -23L-42 -17L-64 -19L-52 -12L-76 -12L-68 -8L-88 0L-79 -10L-88 -14L-66 -15Z','#1972c4')
        brush(c,'M10 3L17 5L11 13ZM2 5L7 4L4 9ZM-8 4L-3 4L-5 8ZM6 16L12 10L12 16ZM-13 -11L10 -6L-7 -5ZM-31 12Q-53 29 -82 30L-56 24L-65 33ZM-51 27Q-56 46 -81 49Q-63 40 -65 30Z',foam)
        brush(c,'M-44 -20Q-37 -21 -17 -9Q-30 -2 -40 -8L-43 -14L-54 -19Z M11 -4Q19 -9 23 -2L16 -2L13 0Z',deep,deep,1.5)
        brush(c,'M-42 -17Q-32 -16 -20 -10Q-37 -5 -42 -17ZM-68 -31Q-46 -32 -23 -16L-43 -24L-35 -17ZM-19 -6Q-25 1 -45 0L-36 -3ZM4 -3Q12 -8 20 -8L8 -5Z',foam)
        brush(c,'M-44 -8L-56 -1L-42 -4ZM-22 18L-10 16L-17 19ZM-84 7L-75 2L-79 9ZM-107 -8L-92 -16L-95 -11ZM-106 11L-94 2L-91 7Z',pearl)
        brush(c,'M-89 44Q-68 44 -57 29M-76 18Q-88 22 -104 20M-123 -36Q-92 -40 -72 -21M-43 8L-19 2M-4 18Q12 20 21 14',null,foam,1.3)
    }
    function dragon(c,time,image){
        // The trailing tips and detached beads move independently of the
        // rigid jaw. Every stroke is sampled from the combat clock.
        for(let i=0;i<10;i++){
            const s=i%2?-1:1,u=i*.94+time*.011
            const end=-138-i*10,y=s*(21+18*Math.sin(u)+i*2.1)
            const a=s*(55+25*Math.sin(u-.55)),b=s*(12+16*Math.cos(u))
            c.beginPath();c.moveTo(-51,0)
            c.bezierCurveTo(-99,a,end+48,b,end,y)
            c.bezierCurveTo(end+46,b+6*s,-103,a-12*s,-51,0)
            c.fillStyle=i%3?'#1d99e570':'#96f4ffb5';c.fill()
            line(c,i%2?'#71ecffac':'#177ed99d',.77)
            const drift=(i*.52+time*.003)%1
            drop(c,end-8-21*drift,y+(y-b)*.22,1.7*(1-drift),'#92f5ff',s*.21)
        }
        if(image)c.drawImage(image,-178,-88,220,150)
        else dragonPortrait(c)
        for(const side of [-1,1]){
            const sweep=side*(39+8*Math.cos(time*.017))
            c.beginPath();c.moveTo(15,0)
            c.bezierCurveTo(70,sweep*.9,6,sweep*1.4,-53,sweep*.91)
            c.quadraticCurveTo(-85,sweep*.54,-135,sweep*1.38)
            line(c,'#1474b8',3.1)
            line(c,'#ccffff',1.56)
            drop(c,-135,sweep*1.38,1.77,'#e5ffff',side*.36)
        }
        drop(c,-32,-12,2.7,'#14ecff')
        drop(c,-31,-12,1.75,'#032963',1.45)
        drop(c,-29,-13,.99,'#ffffff')
    }
    // One longitudinal coordinate for the mesh and its Canvas equivalent.
    // Sample arc length before assigning U so that crests retain their pitch
    // across lanes. The phase is absolute: a pause or seek cannot move a scale.
    function current(x0,y0,x1,y1,age,size){
        const n=64,points=[],length=x1-x0
        const lift=Math.min(1,length/470),phase=age*.008
        let arc=0
        for(let i=0;i<=n;i++){
            const u=i/n,s=Math.sin(u*pi)
            const wave=Math.sin(u*2.48*pi-phase+.75)
            const x=x0+length*u
            const y=mix(y0,y1,u)+s*s*lift*(47*wave-34)
            const width=size*(.043+.327*Math.pow(u,.66))*(1-.42*ease((u-.91)/.09))*(1+.14*s*Math.cos(phase-u*7))
            if(i)arc+=Math.hypot(x-points[i-1].x,y-points[i-1].y)
            // Only the near bend crosses in front of the paper actors.
            const front=u>.13&&u<.68&&wave>.02
            points.push({x,y,width,arc,front,nx:0,ny:0,u:0})
        }
        const phaseU=1-(age*.0024)%1
        const pitch=Math.min(1.7,1740/Math.max(1,arc))
        for(let i=0;i<=n;i++){
            const p=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(n,i+1)]
            const slope=(b.y-a.y)/(b.x-a.x)
            // Foreshortening at tight turns must not invert the strip.
            p.nx=-p.width*.47*lift*slope/Math.hypot(1,slope)
            p.ny=Math.sqrt(p.width*p.width-p.nx*p.nx)
            p.u=(p.arc*pitch+phaseU*256)/2048
        }
        return points
    }
    function paintedStrip(c,points,texture,front){
        for(let i=1;i<points.length;i++){
            const a=points[i-1],b=points[i]
            if(b.front!==front)continue
            const dx=b.x-a.x,dy=b.y-a.y
            c.save()
            c.transform(dx,dy,(a.nx+b.nx)*.5,(a.ny+b.ny)*.5,a.x,a.y)
            if(texture){
                c.drawImage(texture,a.u*texture.width,0,(b.u-a.u)*texture.width,texture.height,
                    -.035,-1,1.07,2)
            }else{
                c.fillStyle='#065dadd0';c.fillRect(-.04,-.73,1.08,1.44)
                c.fillStyle='#bdffff';c.fillRect(-.04,-.71,1.08,.18)
                c.fillStyle='#51c0ff';c.fillRect(-.04,.55,1.08,.09)
                if(Math.sin(b.u*335)>.52){
                    c.fillStyle='#078fce';c.fillRect(0,-.47,.49,.94)
                }
            }
            c.restore()
        }
    }
    function undertow(c,x,h,age,t){
        const width=9+16*Math.sin(t*pi)
        for(let i=0;i<26;i++){
            const u=(age*.0012+i*.171)%1,j=seed(i)*2-1
            const a=(7+58*seed(i+6))*Math.sin(u*pi)
            const y=h*u+j*width
            c.beginPath();c.moveTo(x*u-a,y)
            c.quadraticCurveTo(x*u,y-4*j,x*u+a,y+3*j)
            line(c,i%4?'#1399e578':'#c8faffb3',.6+seed(i)*1.8)
        }
    }
    function tide(v,front,landed){
        const {c,ms,f:{e},party,data,river}=v
        const a=unit(v,e.hero),p=party[e.target]
        if(!a||!p)return
        const dir=Math.sign(e.hero),first=e.hits[0].at,age=ms-e.at
        const t=clamp(age/Math.max(1,first-e.at)),release=ease((t-.16)*3.2)
        const primary=e.hits.find(h=>h.at===first&&h.target===e.target&&touch(h))
        const next=primary?.hp===0&&e.hits.find(h=>h.at>first)
        const stop=next?Math.min(data.waterTail,next.at-first):data.waterTail
        const fade=primary&&landed?1-ease((ms-first)/stop):1-ease((t-.81)/.19)
        const alpha=fade*ease((t-.1)*5)
        if(!alpha)return
        const span=Math.abs(p.x-a.x),flight=clamp((t-.19)/.81)**1.17
        const tipX=a.tip?dir*(a.tip.x-a.x):a.height*.35
        const tipY=a.tip?a.tip.y-a.y:-a.height*.6
        const x0=mix(tipX,-8,release),y0=mix(tipY,-17,release)
        const destY=p.y-a.y-p.height*.49
        const x=mix(mix(tipX,43,release),span-40,flight)
        const y=Math.max(132-a.y,mix(mix(tipY,-a.height*.75,release),destY,flight)-83*Math.sin(flight*pi))
        const angle=Math.max(-.57,Math.min(.57,-.32*Math.cos(pi*flight)+(destY+a.height*.6)/Math.max(1,span)*.44))
        const z=data.dragonPct/100*(.35+.73*ease((t-.2)*2.7))
        const neckX=x-96*z*Math.cos(angle),neckY=y-96*z*Math.sin(angle)
        const points=neckX-x0>8?current(x0,y0,neckX,neckY,age,Math.min(136,a.height)*release):[]
        layer(c,alpha,()=>{
            c.translate(a.x,a.y)
            c.scale(dir,1)
            if(!front)undertow(c,x,(p.y-a.y)*ease(flight)-5,age,t)
            if(points.length){
                if(!river?.draw(points,alpha,front,a.x,a.y,dir))paintedStrip(c,points,river?.texture,front)
                // Detached surf and spray share the trajectory, not the UVs.
                for(let i=0;i<4;i++){
                    if(!!(i%2)!==front)continue
                    const side=i<2?-1:1
                    c.beginPath()
                    for(let j=0;j<points.length;j++){
                        const p=points[j],u=j/(points.length-1)
                        const d=side*(.67+Math.sin(u*pi)*(.28+.33*Math.sin(age*.012-u*11+2*i)))
                        c.lineTo(p.x+p.nx*d,p.y+p.ny*d)
                    }
                    line(c,i%2?'#bdffffac':'#178dd999',i%2?1.35:3.7)
                }
                for(let i=0;i<42;i++){
                    const u=(seed(i*4)+age*.0011)%1
                    const b=points[Math.floor(u*(points.length-1))]
                    if(b.front!==front)continue
                    const r=seed(i+9),d=(i%2?1:-1)*(.8+r*.93)
                    c.beginPath()
                    c.ellipse(b.x+b.nx*d,b.y+b.ny*d,1+r*5,.55+r*1.12,
                        Math.atan2(-b.nx,b.ny)-.23,0,tau)
                    c.fillStyle=i%3?'#70ddff':'#bdffff';c.fill()
                }
            }
            // Cross behind the near column before the snout reaches it.
            // The defender one lane short of the victim must stay readable.
            const depth=front?1-ease((flight-.63)/.19):ease((flight-.56)/.18)
            layer(c,depth*ease((t-.22)*5),()=>{
                c.translate(x,y)
                c.rotate(angle)
                c.scale(z,z)
                dragon(c,age,river?.head)
            })
        })
    }
    // A crest rises behind the ankle. The broken lip passes over the
    // near toe and spreads out on the floor in the opposite direction.
    function surge(c,r,t,order,front,final,k=0){
        const lift=.6+.4*ease(t/.26),retreat=ease((t-.29)/.71)
        const scale=r/100,d=(k+order)%2?1:-1
        const spread=.83+.41*(1-(1-t)**3)
        const white='#ecffff',ice='#9ef4ff'
        c.save()
        c.lineCap=c.lineJoin='round'
        c.scale(d*scale,scale)
        if(!front){
            c.save()
            c.scale(1,.215)
            const wet=c.createRadialGradient(0,0,0,0,0,124)
            wet.addColorStop(0,'#158bdbab')
            wet.addColorStop(.65,'#1066b8ba')
            wet.addColorStop(.83,'#58e1ff98')
            wet.addColorStop(1,'#0777ce00')
            c.fillStyle=wet;c.fillRect(-124,-124,248,248)
            c.restore()
        }
        const rim=76+54*(1-(1-t)**2)
        c.beginPath()
        c.ellipse(0,0,rim,rim*.168,0,front?.12:pi+.04,front?pi-.09:tau-.14)
        line(c,'#064889a8',4.6)
        line(c,ice,1.5)
        if(front){
            c.scale(spread,1-.7*retreat)
            const g=c.createLinearGradient(0,-27,0,17)
            g.addColorStop(0,'#cffdff');g.addColorStop(.45,'#409be1');g.addColorStop(.88,'#125a9fc4');g.addColorStop(1,'#93efffe0')
            brush(c,'M-99 -14Q-67 12 -34 2Q-49 -5 -42 -16Q-31 1 -4 0C31 0 43 -23 67 -24Q55 -15 59 -9Q76 -19 97 -16Q84 -11 77 -1C52 23 -39 23 -72 6Q-84 1 -99 -14Z',g,'#0d568d',1.4)
            brush(c,'M-101 -17Q-79 -2 -60 -6L-68 -3Q-45 2 -37 -1Q-50 -9 -44 -20Q-40 -7 -20 -6L-28 -4Q-4 4 21 -9C40 -19 54 -29 73 -26Q62 -23 59 -13Q75 -21 102 -17Q78 -14 72 -3L75 -10Q53 -6 49 -1Q48 -11 55 -16Q35 -1 10 1L21 4Q-1 7 -21 3Q-56 13 -87 -3Z',white)
            brush(c,'M-65 5Q-30 14 -3 9L-16 13Q14 15 55 6Q19 22 -30 15Z M49 5L71 -5L60 5Z',ice)
        }else{
            const h=lift*(1-.76*retreat)*(final?1.18:1)
            for(const side of [-1,1]){
                c.save()
                c.scale(side*spread,h*(side>0?1:.64+.15*seed(k)))
                c.translate((side>0?1:-1)*8*retreat,0)
                const g=c.createLinearGradient(0,-97,39,11)
                g.addColorStop(0,'#daffff')
                g.addColorStop(.22,'#3bd4f5')
                g.addColorStop(.59,'#078fdb')
                g.addColorStop(.83,'#124486')
                g.addColorStop(1,'#246abbaa')
                brush(c,'M-28 0Q12 -16 28 -58C44 -102 93 -100 102 -70Q87 -79 80 -67Q72 -59 82 -55Q70 -47 60 -58Q55 -64 62 -73Q48 -66 45 -45Q40 -18 72 -38Q87 -46 107 -37Q85 -34 81 -18Q61 11 -28 0Z',g,'#084776',2)
                brush(c,'M-10 -4C35 -27 25 -79 66 -86C39 -65 32 -21 -10 -4Z M18 -8C58 -27 28 -76 68 -79Q51 -70 53 -46Q55 -21 71 -31L82 -36Q59 -11 18 -8Z','#77edffb8')
                brush(c,'M1 -5C32 -25 35 -62 44 -64Q28 -17 1 -5Z M14 -5Q47 -22 42 -43Q50 -17 14 -5Z M36 -3Q61 -9 79 -28Q71 -8 36 -3Z','#2371ba')
                brush(c,'M-32 0Q-6 -9 17 -42L10 -38Q31 -65 32 -74L33 -66C47 -103 100 -101 105 -68Q98 -74 91 -73L93 -67Q87 -72 81 -64Q77 -57 86 -56Q68 -46 59 -61Q72 -54 72 -62Q67 -60 65 -69Q77 -74 70 -79Q62 -84 55 -79L57 -84Q43 -79 38 -64L34 -68Q29 -49 23 -44L29 -47Q13 -16 -32 0Z',white)
                brush(c,'M39 -24Q55 -27 67 -37L65 -33Q89 -50 111 -36Q91 -37 88 -29L86 -33Q68 -28 66 -20L68 -27Z M79 -78Q79 -88 65 -88Q80 -95 97 -76Q86 -84 79 -78Z',ice)
                c.restore()
            }
        }
        c.restore()
        const flight=.14+.86*t
        for(let i=0;i<(front?10:23);i++){
            const n=k+order*119+i*37
            const reach=r*(.38+.65*seed(n+1))*(.88+.51*t)
            const rise=r*(.47+seed(n+3)*.56)*(i%2?.8:1)
            const x=(i%2?-1:1)*d*reach
            const y=front?r*(.07-.35*seed(n+4))*Math.sin(pi*flight):
                -rise*(.42+1.91*flight-2.23*flight*flight)
            const radius=r*(.008+.025*seed(n+5)**3)*(1-.64*t)
            drop(c,x,y,radius,i%4?white:'#32c8ff',d*(i%2?1:-1)*(1.1-t))
        }
    }

    // Load the two traced tips. The opposing strokes rise from the blades
    // and gather into a dry thunderhead. No landing before the report.
    function wind(c,a,p,pins,sign,t,front){
        if(t<=0||t>=1)return
        const rise=ease(t*2.2),u=ease((t-.20)/.64)
        const y=Math.max(77,p.y-p.height*2.32)
        const reach=Math.min(171,Math.abs(p.x-a.x)*.35,Math.min(p.x,c.canvas.width-p.x)*.63)
        const phase=Math.floor(t*14)
        layer(c,rise,()=>{
            if(pins)for(let i=0;i<pins.length;i++){
                const x=a.x+sign*pins[i][0]*a.height,b=a.y+pins[i][1]*a.height,d=sign*(i?1:-1)
                if(front){
                    const X=x+d*61*rise,Y=b-43*rise
                    inkStroke(c,x,b,X,Y,11,3+i,.62)
                    corona(c,x,b,29,23)
                    discharge(c,[[x,b],[x+d*26*rise,b-24*rise],[x+d*23*rise,b-13*rise],[X,Y]],2.8,phase+i)
                    drop(c,x,b,3.4*rise,'#fffbd2')
                }else if(u){
                    const X=mix(x,p.x-sign*.43*reach,u),Y=mix(b,y+13*i,Math.sqrt(u))
                    const arc=[[x,b]]
                    for(let j=1;j<=13;j++){
                        const s=j/13,wave=Math.sin(pi*s)*rise
                        arc.push([mix(x,X,s)+wave*16*(seed(j+phase)-.5),
                            mix(b,Y,s)+wave*((i?17:-38)+29*(seed(phase+j*7)-.5))])
                    }
                    layer(c,.76*(1-ease((t-.74)/.26)),()=>discharge(c,arc,1.35+i*.52,phase))
                }
            }
            if(!front&&u)layer(c,u,()=>{
                const x=p.x-sign*reach*.43*u
                thunderhead(c,x,y,reach*u,phase)
                const h=ease((t-.72)/.28)*Math.min(128,p.height*.84)
                if(h>1)discharge(c,[[x,y],[x+sign*h*.37,y+h*.44],[x+sign*h*.14,y+h*.39],[x+sign*h*.49,y+h]],4.2,phase)
            })
        })
    }
    // Press at a bend and lift into the next. The paper streak leaves
    // gaps at the turns, unlike a uniform outline around the whole stroke.
    function fold(c,x,y,X,Y,w,k){
        inkStroke(c,x,y,X,Y,w*2.2,k,.23)
        inkStroke(c,x,y,X,Y,w,k+1)
        inkStroke(c,x+(Y-y)*.023,y,X,Y,w*.42,k+3,.78)
        c.beginPath();c.moveTo(x,y)
        c.lineTo(mix(x,X,.42),mix(y,Y,.42)-w*.064)
        c.lineTo(mix(x,X,.87),mix(y,Y,.87))
        line(c,paper,Math.max(.65,w*.092))
    }
    // Tight white-hot core, gold edge and a translucent amber return.
    // Keep the nib pressure in a separate underpainting: a constant width
    // over the whole path would hide the dry fibres at each elbow.
    function corona(c,x,y,rx,ry){
        if(rx<.1||ry<.1)return
        c.save()
        c.translate(x,y);c.scale(rx,ry)
        const g=c.createRadialGradient(0,0,0,0,0,1)
        g.addColorStop(0,'#ffefa7')
        g.addColorStop(.19,'#ffb71fb8')
        g.addColorStop(.53,'#ff941249')
        g.addColorStop(1,'#fb7f0500')
        c.fillStyle=g;c.fillRect(-1,-1,2,2)
        c.restore()
    }
    function discharge(c,points,w,k){
        c.lineJoin='bevel'
        c.lineCap='round'
        const path=[points[0]]
        for(let i=1;i<points.length;i++){
            const [x,y]=points[i-1],[X,Y]=points[i]
            const length=Math.hypot(X-x,Y-y),n=k+97*i
            if(length>30){
                const t=.31+.28*seed(n),u=mix(x,X,t),v=mix(y,Y,t)
                const d=(seed(n+45)>.5?1:-1)*Math.min(10,.08*length)
                path.push([u-(Y-y)*d/length,v+(X-x)*d/length],[u+(X-x)*.022,v+(Y-y)*.022])
            }
            path.push(points[i])
        }
        c.beginPath()
        c.moveTo(path[0][0],path[0][1])
        for(let i=1;i<path.length;i++)c.lineTo(path[i][0],path[i][1])
        line(c,'#f5770b10',w*5.4)
        line(c,'#ff981523',w*3.3)
        line(c,'#ffac2249',w*1.92)
        // A loaded start and sharp exit distinguish the branch ends from
        // the main channel. Carry a thin split of gold off its brightest edge.
        for(let i=1;i<path.length;i++){
            const [x,y]=path[i-1],[X,Y]=path[i]
            const l=Math.hypot(X-x,Y-y)
            if(l<.1)continue
            const nx=(Y-y)/l,ny=(x-X)/l
            const r=w*(.37+.32*seed(k+i))*(1-.43*(i-1)/path.length)
            const end=i===path.length-1?.04:r*.76
            c.beginPath()
            c.moveTo(x+r*nx,y+r*ny);c.lineTo(X+end*nx,Y+end*ny)
            c.lineTo(X-end*nx,Y-end*ny);c.lineTo(x-r*nx,y-r*ny)
            c.fillStyle='#ffbe19';c.fill()
            c.beginPath();c.moveTo(x,y);c.lineTo(X,Y)
            line(c,'#fffed4',Math.max(.68,r*.76))
            if(l>30){
                const d=(seed(k+i)>.5?1:-1)*r*2.3
                c.beginPath();c.moveTo(x,y)
                c.lineTo(mix(x,X,.44)+d*nx,mix(y,Y,.44)+d*ny)
                c.lineTo(mix(x,X,.48)+d*nx*.56,mix(y,Y,.48)+d*ny*.56)
                c.lineTo(X,Y)
                line(c,'#ffe483',Math.max(.6,w*.13))
            }
        }
    }
    function thunderhead(c,x,y,reach,k){
        for(let j=0;j<8;j++){
            const d=j%2?1:-1,b=y+(seed(k+j)-.42)*43
            inkStroke(c,x-d*reach*.28,b,x+d*reach*(.58+.48*seed(j+17)),y-16+seed(j+11)*34,
                18+seed(j+2)*28,j,.52)
        }
        corona(c,x,y,reach*.94,44)
        for(const d of [1,-1]){
            const a=reach*d
            discharge(c,[[x,y],[x+a*.35,y-5],[x+a*.29,y+1],[x+a*.84,y+seed(k+d)*21-10]],1.44,k)
        }
    }
    function strike(c,p,sign,t,order,main,final,front,width=1280,height=632){
        const k=order*17+5,u=1-(1-t)**3
        const side=order%2?-1:1
        const room=Math.min(p.x,width-p.x)
        const r=Math.min(164,p.height,room*.52,(height-p.y)*2.7)*(main?1:.54)
        if(r<=0)return
        const w=r*(final?.102:.077)*(1-u*.48)
        c.save()
        c.translate(p.x,p.y);c.scale(sign*side,1)
        if(!front){
            const h=main?Math.min(p.y-74,p.height*2.62):Math.min(p.y-40,p.height*1.14)
            const lean=r*(main?.35+.47*seed(k+4):.85+.32*seed(k+4))
            const path=[[-lean,-h],[-(.33+.12*seed(k))*r,-.88*h],[-.14*r,-.74*h],[-(.38+.20*seed(k+2))*r,-.78*h],
                [(.14+.21*seed(k+6))*r,-.42*h],[-.23*r,-.49*h],[.10*r,-.16*h],[0,0]]
            if(main)thunderhead(c,-lean,-h,r*.85,k)
            for(let i=1;i<path.length;i++){
                const [x,y]=path[i-1],[X,Y]=path[i]
                inkStroke(c,x,y,X,Y,w*(i%2?4.5:2.8),k+i,.82)
                if(main&&i%2&&i<7){
                    const d=i===5?1:-1
                    const a=x+d*r*(.34+.24*seed(k+i)),b=y+h*(.094+.057*seed(k+2*i))
                    discharge(c,[[x,y],[a,b],[a-d*r*.20,b-h*.017],
                        [a+d*r*.22,b+h*.16],[a+d*r*.14,b+h*.15],
                        [a+d*r*(.2+.27*seed(k+i)),b+h*(.21+.115*seed(k+i))]],w*.27,k+i)
                    discharge(c,[[a,b],[a+d*r*.24,b+h*.014],[a+d*r*.48,b+h*.11]],w*.115,k+2*i)
                    corona(c,x,y,w*4,w*3)
                }
            }
            discharge(c,path,w,k)
            corona(c,0,-r*.08,r*.88,r*.32)
            for(let j=0;j<(main?29:8);j++){
                const n=k+j*41,x=(seed(n)-.5)*r*1.29,y=-h*seed(n+8)
                drop(c,x,y,.56+seed(n+4)**4*2.85,j%4?'#ffd148':soot,.7)
            }
        }
        // Arcs fork along the ground. The near return stays below the knees.
        const span=r*(.65+.51*u)
        for(const d of [-1,1]){
            const x=d*span*(.85+.21*seed(k+d)),y=front?(.032+.12*seed(k+d*3))*r:-r*(.19+.23*seed(k+d))
            inkStroke(c,0,0,x,y,w*1.73,k+d,.69)
            discharge(c,[[0,0],[x*.38,y*.6],[x*.29,y*.14],[x*.67,y*.72],
                [x*.49,y*.30],[x,y]],w*(front?.40:.31),k+d)
        }
        corona(c,0,0,r*.53,r*.11)
        drop(c,0,0,w*.51,'#fffadd')
        const a=front?.32:.85
        for(let i=0;i<(main?25:9);i++){
            const n=k+i*7,x=(seed(n)-.5)*span*1.84,y=-a*r*seed(n+4)*(.26+.61*u)
            const size=1.6+seed(n+8)**2*8
            c.beginPath();c.moveTo(x,y);c.lineTo(x+x*size/r,y-size*.62)
            line(c,i%4?'#ffdb68':paper,1.1+seed(n+12)**3*1.7)
        }
        c.restore()
    }
    function waterPalm(v,front){
        const {c,ms,f:{e}}=v,a=unit(v,e.hero)
        const first=e.hits[0].at,t=clamp((ms-e.at)/Math.max(1,first-e.at))
        if(front&&a.tip&&ms<=first+115){
            layer(c,ease(t*3)*(1-ease((ms-first)/115)),()=>{
                const {x,y}=a.tip
                const r=(.095+t*.14)*a.height
                for(let i=0;i<5;i++){
                    const u=i*1.28+4*t
                    c.beginPath();c.moveTo(x,y)
                    c.quadraticCurveTo(x+Math.cos(u-.94)*r*.76,y+Math.sin(u-.94)*r*.76,
                        x+Math.cos(u)*r,y+Math.sin(u)*r)
                    line(c,'#106ebb',6-i*.55);line(c,'#a6f7ff',2)
                    drop(c,x+Math.cos(u)*r,y+Math.sin(u)*r,2,paper,u)
                }
                drop(c,x,y,4,paper)
            })
        }
    }
    function waterContact(c,p,r,t,order,front,final,k){
        c.save();c.translate(p.x,p.y)
        surge(c,r,t,order,front,final,k)
        c.restore()
    }
    function contacts(beats,ms,tail){
        const layers=[]
        for(const beat of beats){
            if(beat.at>ms)break
            if(ms-beat.at<tail)layers.push(beat)
        }
        return layers
    }
    function drawCast(v,front){
        const {c,ms,f:{e,done},data}=v,id=style(e)
        if(done||!id||!e.hits.length||!v.battle.mediums.includes(e.hero))return
        const beats=track.batches.get(e)
        if(id!==water&&id!==sky){
            // Preserve the four non-sample mediums when the director hands
            // off the legacy stage. Use only already-reported targets.
            if(!front&&typeof effect==='function')for(const [key,hits] of Object.entries(v.f.contacts)){
                const p=v.party[key],r=p.height*1.57
                if(hits.some(touch))effect(c,e.hero,'wave',(ms-hits[0].at)/520,p.x,p.y,r*.75,r,.82)
            }
            return
        }
        if(id===water){
            tide(v,front,true)
            waterPalm(v,front)
        }else{
            const a=unit(v,e.hero),t=clamp((ms-e.at)/Math.max(1,beats[0].at-e.at))
            const clip=data.blades.clips[a.pose?.clip]
            const pins=clip&&data.blades.map[clip[Math.round(a.pose.t*(clip.length-1))]]
            wind(c,a,v.party[e.target],pins,Math.sign(e.hero),t,front)
        }
        const tail=id===water?data.waterTail:data.boltTail
        const visible=contacts(beats,ms,tail),latest=new Map()
        for(const b of visible)for(const h of b.hits)if(touch(h))latest.set(h.target,b)
        // A shield component and HP component may refer to the same seat
        // on one beat. They form a single mark, never two simultaneous hits.
        for(const b of visible)for(const hit of b.hits){
            if(!touch(hit)||b.hits.find(h=>h.target===hit.target&&touch(h))!==hit)continue
            const target=hit.target,next=beats[b.order+1]
            const stop=next&&hit.hp===0?Math.min(tail,next.at-b.at):tail
            if(ms-b.at>=stop)continue
            const t=(ms-b.at)/tail,fade=1-ease((ms-b.at)/stop)
            const main=target===e.target,final=b===beats.at(-1)
            const p=front?unit(v,target):v.party[target]
            if(!p)continue
            const r=Math.min(p.height,164)*(main?1:data.splashPct/100)*(.58+.035*b.order+(final?.17:0))
            const k=b.at+target
            // One solid crest per target. Keep the outgoing particles from
            // each earlier hit visible if two timestamps cross one frame.
            if(latest.get(target)!==b){
                if(front)layer(c,.42*(main?1:data.echoPct/100),()=>spray(c,p.x,p.y-8,r*.94,t,k))
                continue
            }
            layer(c,(main?1:data.echoPct/100)*fade,()=>{
                if(id===sky){
                    strike(c,p,Math.sign(e.hero),t,b.order,main,final,front,v.W,v.H)
                    return
                }
                waterContact(c,p,r,t,b.order,front,final,k)
            })
        }
    }

    // The adapter stamps effects at e.end. Draw contact and its trailing
    // path together, never send an early missile based on a future proc.
    function benefit(v,fx){
        const {ms,c,data}=v,p=unit(v,fx.target)
        const t=(ms-fx.at)/data.procTail
        if(t<0||t>=1||!p)return
        const ward=fx.field&&fx.kind==='shield'&&fx.amount>0
        const thunder=fx.field&&fx.reason==='thunder'&&(fx.amount>0||fx.absorbed>0)
        const y=p.y-p.height*.5
        if(!ward&&!thunder){
            if(typeof effect==='function'){
                const r=p.height*1.29
                effect(c,v.battle.mediums[fx.side],'ward',t,p.x,y,r,r,.79)
            }
            return
        }
        const owner=unit(v,fx.source)
        if(!owner)return
        const sourceY=owner.y-(v.f.state[fx.source].hp?owner.height*.47:4)
        layer(c,1-ease(t),()=>{
            if(fx.source!==fx.target){
                const n=32,pts=[]
                for(let i=0;i<=n;i++){
                    const u=mix(ease(t),1,i/n)
                    pts.push([mix(owner.x,p.x,u),mix(sourceY,y,u)-Math.sin(pi*u)*Math.min(94,Math.abs(owner.x-p.x)*.24)])
                }
                if(thunder){
                    for(let i=0;i<n;i+=8)fold(c,...pts[i],...pts[i+8],9,i+fx.at)
                }else{
                    c.beginPath()
                    for(const [x,y] of pts)c.lineTo(x,y)
                    line(c,'#10101880',6)
                    line(c,paper,1.4)
                    for(let j=0;j<4;j++)drop(c,...pts[(j*8+Math.floor(t*50))%32],3)
                }
            }
            if(ward){
                c.save();c.translate(p.x,y)
                const z=p.height/150*(.95+.13*Math.sin(t*pi))
                c.scale(z,z)
                brush(c,'M0 -86 Q31 -66 64 -62 Q71 29 0 82 Q-71 29 -64 -62 Q-31 -66 0 -86Z','#09091020','#101018',3)
                brush(c,'M0 -76 L55 -56 Q58 28 0 72 Q-58 28 -55 -56Z',null,'#fffdf3',1.3)
                for(let i=0;i<3;i++){
                    c.beginPath();c.ellipse(0,37-i*5,54+i*4,11+i*3,-.21,t*tau+i*2,t*tau+i*2+3.3)
                    line(c,'#fffdf3',2)
                }
                inkStroke(c,-62,-61,4,-84,11,8)
                inkStroke(c,62,-61,-4,-84,8,7)
                c.restore()
            }else{
                const x=p.x+Math.sign(fx.source)*48
                fold(c,x,y-p.height*.87,p.x-17,y-52,11,fx.at)
                fold(c,p.x-17,y-52,p.x+8,y-59,9,fx.at+3)
                fold(c,p.x+8,y-59,p.x,y,12,fx.at+1)
                spray(c,p.x,y,52,t,fx.at)
            }
        })
    }
    window.Modu11.cast={
        start,score,contacts,
        background(v){drawCast(v,false)},
        foreground(v){
            drawCast(v,true)
            for(const fx of v.f.feedback)benefit(v,fx)
            sound(v)
        },
        dispose(){stop();track=null}
    }
})()
