// Read-only presentation for the signed MR8 trial. No replay state is accumulated.
;(function(){
    window.Modu11=window.Modu11||{}
    const clamp=t=>Math.max(0,Math.min(1,t))
    const smooth=t=>{const k=clamp(t);return k*k*(3-2*k)}
    const mix=(a,b,t)=>a+(b-a)*t
    const contact=h=>h.damage>0||h.absorbed>0
    const isLu=id=>id===10002||id===-10002
    const isShen=id=>id===10001||id===-10001
    const guarded=(e,id)=>e.guard&&e.target===id
    function cell(film,key,t){
        const strip=film.clips[key]
        return strip[Math.round(clamp(t)*(strip.length-1))]
    }
    function paper(v,p,key,t,x,y,info,aim){
        const film=v.data.film,base=cell(film,key,t),k=p.height/film.height,d=Math.sign(p.id)
        const id=aim&&base===aim.base?aim.id:base
        const [,,,,,,,gx,gy,tx,ty]=film.frames[id]
        return {x,y,tip:{x:x+d*tx*k,y:y+ty*k},motion:{
            key,id,grip:{x:x+d*gx*k,y:y+gy*k},...info
        }}
    }

    // A spark belongs to the defender as drawn at its own timestamp. Only
    // replay contacts which were already public then, including on a seek.
    function anchor(v,to,at){
        const hits=(v.f.contacts[to.id]||[]).filter(h=>h.at<=at)
        if(isLu(to.id)&&hits.length&&hits.at(-1).hp){
            const f={...v.f,contacts:{[to.id]:hits}}
            const stance=defend({...v,f,ms:at},to)
            if(stance){
                if(guarded(f.e,to.id)||f.e.defenses?.[to.id]==='block')return stance.motion.grip
                return {x:stance.x,y:stance.y-to.height*.52}
            }
        }
        return {x:to.x,y:to.y-to.height*.52}
    }

    // Pick the complete cel whose baked point is closest to the guard.
    // Reserve room for the widest follow-through before the crossing starts,
    // so that a later costume change cannot force a one-frame correction.
    function place(v,p,to,style,n,mark){
        const {film}=v.data,d=Math.sign(p.id),k=p.height/film.height
        const key=n?style.id+n:style.id+'In',base=cell(film,key,1)
        const height=(mark.y-to.y)/k
        const distance=i=>Math.abs(film.frames[i][10]-height)
        const nearest=list=>list.reduce((a,b)=>distance(a)<=distance(b)?a:b)
        let id=nearest(film.clips[key+'Aim'])
        if(n>=2){
            const reach=Math.max(...film.clips[key+'Aim'].map(i=>-film.frames[i][9]))
            const edge=to.x+d*k*(film.clearance+reach)
            const projected=v.project?v.project(edge,to.y).x:edge
            if(Math.min(edge,projected)<style.edgePad||Math.max(edge,projected)>v.W-style.edgePad)
                id=nearest(film.clips[key+'Close'])
        }
        return {x:mark.x-d*k*film.frames[id][9],id,base,mark}
    }

    // The rotation counts previous normal attacks on this side. A third-round
    // ultimate must not consume the thrust. Seeking never advances the count.
    function blade(v,p){
        const {ms,f:{e,index},data:{film,blades,reaction:r}}=v
        const from=v.party[p.id],to=v.party[e.target],dir=Math.sign(p.id)
        const big=e.kind==='ultimate'
        let normals=0
        if(!big)for(let i=0;i<index;i++){
            const prior=v.battle.events[i]
            if(prior.hero===p.id&&prior.kind==='normal')normals++
        }
        const style=blades[big?0:1+normals%(blades.length-1)],name=style.id
        const hits=e.hits.filter(h=>h.target===e.target)
        if(!hits.length)return
        const first=hits[0].at,last=hits.at(-1).at
        const lead=clamp((ms-e.at)/(first-e.at))
        const advance=smooth((lead-style.wind)/(1-style.wind))
        const progress=clamp((ms-last)/(e.end-last))
        const retreat=smooth((progress-style.returnAt)/(1-style.returnAt))
        const inbound=name+'In'
        const n=(v.f.contacts[to.id]?.length||0)-1
        const aim=i=>place(v,p,to,style,i,anchor(v,to,Math.min(ms,hits[i].at)))
        let key=inbound,t=lead,x,aimed
        if(n<0){
            // Wind-up can approach a confirmed interceptor but cannot see
            // whether the guard will block, lose a shield, or die.
            const stop=guarded(e,to.id)&&isLu(to.id)?r.step+to.height*r.guardReach:0
            aimed=place(v,p,to,style,0,{x:to.x-dir*stop,y:to.y-to.height*.52})
            x=mix(from.x,aimed.x,advance)
        }else if(ms>=last){
            key=name+'Out'+(big&&hits.length<4?hits.length:'')
            const held=Math.min(style.holdMs,(e.end-last)*.4)
            t=clamp((ms-last-held)/(e.end-last-held))
            aimed=aim(n)
            x=mix(aimed.x,from.x,retreat)
        }else{
            key=name+(n+1)
            const span=hits[n+1].at-hits[n].at,keep=Math.min(span*.5,style.holdMs)
            t=clamp((ms-hits[n].at-keep)/(span-keep))
            const a=aim(n),b=aim(n+1)
            x=mix(a.x,b.x,smooth(t))
            aimed=t<.5?a:b
        }
        const y=mix(mix(from.y,to.y,advance),from.y,retreat)-
            style.loft*Math.sin(Math.PI*(retreat||advance))
        return paper(v,p,key,t,x,y,{style,lead,advance,retreat,meet:aimed.mark.x},aimed)
    }

    // A round reset is not a break. Only the contact that exhausts the
    // published shield can start fragments. Later hits cannot restart them.
    function brokenAt(v,id){
        const {e,prev,contacts}=v.f
        if(!prev||prev.round!==e.round)return
        let left=prev.after.find(u=>u.id===id)?.shield
        if(!(left>0))return
        for(const h of contacts[id]||[]){
            if(!(h.absorbed>0))continue
            left-=h.absorbed
            if(left===0)return h.at
        }
    }
    function defend(v,p){
        const {ms,f:{e,contacts},data:{reaction:r}}=v,id=p.id,d=Math.sign(id)
        const home=v.party[id],block=e.defenses?.[id]==='block'
        const guard=guarded(e,id)
        const first=e.hits.find(h=>h.target===id)
        if(!first)return
        if(ms<first.at){
            if(!guard||first.at-ms>r.leadMs)return
            const t=1-(first.at-ms)/Math.min(r.leadMs,first.at-e.at)
            return paper(v,p,'step',t,home.x+d*r.step*smooth(t),home.y,{})
        }
        const hits=(contacts[id]||[]).filter(contact)
        if(!hits.length)return
        const crack=brokenAt(v,id),cracked=crack!=null
        const power=cracked?'crack':block?'lock':guard?'guard':'hurt'
        const span=r[power+'Ms']
        const t=(ms-(crack??hits[0].at))/span
        const age=ms-hits.at(-1).at
        const last=e.hits.findLast(h=>h.target===id)
        const recover=clamp((ms-Math.max((crack??hits[0].at)+span,last.at))/r.restMs)
        if(recover>=1)return
        const kneel=cracked||power==='hurt'
        const move=guard?r.step:0
        const jolt=r.jolt*Math.sin(Math.PI*clamp(age/r.lockMs))
        const push=power==='lock'?jolt:(kneel?r.recoil+move:r.jolt)*smooth(t*1.6)
        let key=power,u=t
        if(recover>0){key=kneel?'stand':'recover';u=recover}
        return paper(v,p,key,u,home.x+d*(move-push)*(1-smooth(recover)),home.y,{crack})
    }
    function pose(v,p){
        const {e,done,state}=v.f
        if(done||e.kind==='awaken'||!state[p.id].hp)return
        if(p.id===e.hero)return isShen(p.id)?blade(v,p):undefined
        if(isLu(p.id))return defend(v,p)
    }
    function sprite(v,p){
        if(!p.motion)return false
        const {c,data:{film},assets}=v
        const [page,x,y,w,h,fx,fy]=film.frames[p.motion.id]
        const k=p.height/film.height
        c.save()
        c.translate(p.x,p.y);c.scale(Math.sign(p.id)*k,k)
        c.drawImage(assets[page],x,y,w,h,-fx,-fy,w,h)
        c.restore()
        return true
    }

    function shape(c,color,draw){
        c.fillStyle=color;c.beginPath();draw();c.fill()
    }
    function ray(c,x,y,length,radius,color,angle){
        c.save();c.translate(x,y);c.rotate(angle)
        shape(c,color,()=>{
            c.moveTo(-length*.13,0);c.lineTo(0,-radius);c.lineTo(length,0);c.lineTo(0,radius)
        })
        c.restore()
    }
    function spark(c,x,y,k,gold,t,n){
        c.save();c.translate(x,y);c.scale(k,k)
        c.globalAlpha*=1-t*t
        const color=gold?'#ffcd61':'#ff7652'
        for(let i=0;i<7;i++){
            const a=i*2.4+n*.81,r=7+32*t*(i%3+1)*.48
            ray(c,r*Math.cos(a),r*Math.sin(a),(i%3+1)*7*(1-t),1.8,
                i%2?color:'#fff4bd',a)
        }
        c.rotate(-.42+n*1.1)
        for(let i=0;i<4;i++){
            ray(c,0,0,(i%2?18:28)*(1-t),3,'#fff9dc',i*Math.PI*.5)
        }
        c.restore()
    }
    function shards(c,p,t){
        const dir=Math.sign(p.id)
        c.save();c.translate(p.x,p.y-p.height*.5)
        c.scale(dir*p.height/150,p.height/150)
        c.globalAlpha*=clamp((1-t)*2)
        // Split the arc into uneven pieces which tumble away from the rim.
        for(let i=-4;i<=4;i++){
            const a=i*.276,dx=Math.cos(a),dy=Math.sin(a)
            const speed=30+(i*i%5)*11
            c.save()
            c.translate((48+t*speed)*dx,(65+t*speed)*dy+32*t*t)
            c.rotate(a+t*(i%2?3:-4))
            shape(c,i%2?'#49c2cbd9':'#82efe5c9',()=>{
                c.moveTo(0,-10);c.lineTo(3,8);c.lineTo(i%2?-24:-13,2);c.lineTo(-9,-4)
            })
            ray(c,0,-10,20,1.6,'#efffff',1.42)
            c.restore()
        }
        c.restore()
    }
    // Tapered ink stroke. The bright rim follows a different curve on each
    // cut. The thrust uses a narrow vanishing point instead of a full arc.
    function cut(c,style,t,n){
        const rain=style.id==='rain',rise=style.id==='rise'
        const l=style.trail*(rain&&n>=2?.64:1)
        c.save()
        c.globalAlpha*=1-t*t
        if(style.id==='thrust'){
            for(let i=-1;i<=1;i++){
                const offset=i*(11+13*t)
                ray(c,-l*.35,offset,l*.65,2,style.accent,-offset*.009)
            }
            ray(c,-l*.41,0,l*.88,5,'#ffe7ad',0)
            ray(c,-l*.43,0,l*.86,2,'#fffcea',0)
        }else{
            c.rotate(rain?[-.46,.59,-.15,.04][n%4]:rise?-1.14:.12)
            if(rain&&n%2)c.scale(-1,1)
            const bend=(rise?66:rain&&n<2?48:26)*(1+t*.32)
            for(const [w,y,col] of [[18,1,style.accent+'9c'],[8,0,'#ffb350'],[4,-1,'#fffce2'],[1,-9,style.accent]]){
                shape(c,col,()=>{
                    c.moveTo(-l*.73,bend+y)
                    c.quadraticCurveTo(-l*.14,-bend*.63+y-w,l*(.41+t*.16),bend*.21+y)
                    c.quadraticCurveTo(-l*.14,-bend*.63+y+w,-l*.73,bend+y)
                })
            }
        }
        c.restore()
    }
    function wind(v,p){
        const {c,f:{e},ms}=v,{grip,lead,style,advance,retreat}=p.motion
        const dir=Math.sign(p.id),big=style.id==='rain',pre=ms<e.hits[0].at
        c.save();c.translate(grip.x,grip.y);c.scale(dir,1)
        if(big&&pre&&lead<.87){
            const z=Math.sin(lead/.87*Math.PI)
            c.globalAlpha*=z
            for(let i=0;i<10;i++){
                const a=i*2.4+lead*2,k=(lead*2+i*.37)%1
                ray(c,Math.cos(a)*(1-k)*92,Math.sin(a)*(1-k)*71,10+k*11,1.5,
                    i%3?'#ff7852':'#ffec9e',a+Math.PI)
            }
            ray(c,0,0,z*48,2,'#fff5d5',-.33)
            ray(c,0,0,z*38,1.5,'#ffc456',2.81)
        }
        if((pre&&advance>0)||(big&&retreat>0&&retreat<1)){
            c.globalAlpha*=Math.sin(Math.PI*(pre?advance:retreat))*.74
            if(!pre)c.scale(-1,1)
            for(let i=0;i<5;i++)
                ray(c,-58-i*9,16*i-31,-style.trail*(i%2?.69:1),i%2?1:2.3,
                    i%2?'#fff1cd':style.accent,i*.057-.11)
        }
        c.restore()
    }
    function foreground(v){
        const {c,ms,f:{e,contacts,done},cast,data:{reaction:r}}=v
        if(done||!e.hits.length)return
        const actor=cast.find(p=>p.id===e.hero)
        const sword=actor?.motion?.style
        if(sword)wind(v,actor)
        for(const p of cast){
            const lu=isLu(p.id),primary=p.id===e.target
            if(!lu&&!(sword&&primary))continue
            const hits=contacts[p.id]
            if(!hits)continue
            const guard=guarded(e,p.id),blocked=e.defenses?.[p.id]==='block'
            const dir=Math.sign(e.hero),k=p.height/150
            const crack=lu?brokenAt(v,p.id):undefined
            if(crack!=null&&ms-crack<r.shardsMs)shards(c,p,(ms-crack)/r.shardsMs)
            for(const [i,h] of hits.entries()){
                if(!contact(h))continue
                const age=ms-h.at
                if(age>=Math.max(r.contactMs,sword?.glintMs||0))continue
                const {x,y:impactY}=anchor(v,v.party[p.id],h.at)
                // Keep each contact on its own decay curve. At 4x 30 fps a
                // single draw can cross several hits, including the first.
                if(sword&&primary&&age<sword.glintMs){
                    c.save();c.translate(x,impactY);c.scale(dir*k,k)
                    cut(c,sword,age/sword.glintMs,i)
                    c.restore()
                }
                if(age<r.contactMs&&(sword||lu&&(guard||blocked||h.absorbed)))
                    spark(c,x,impactY,k,blocked||h.absorbed,age/r.contactMs,i)
            }
        }
    }
    window.Modu11.motion={pose,sprite,foreground}
})()
