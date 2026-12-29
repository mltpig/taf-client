// MR8 screen overlay. All state, including visual tails, is sampled by report time.
;(function(){
    window.Modu11=window.Modu11||{}
    const side=id=>id>0?'我':'敌'
    const bound=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
    const clamp=n=>bound(n,0,1)
    const defense={immune:'免疫',dodge:'闪避',block:'格挡'}
    const sans='"PingFang SC","Microsoft YaHei",sans-serif'
    const brush='Ferry,"Kaiti SC",STKaiti,KaiTi,serif'

    // Bind the public formation choice to this report only. Changing a
    // dropdown while loading another match must never reorder an old replay.
    const initiative=new WeakMap()
    function start({battle,c,priority}){
        const choice=priority??c.canvas.ownerDocument?.getElementById('priority')?.value
        if([0,1,'0','1'].includes(choice))initiative.set(battle,Number(choice))
    }

    // MR8 builds the round queue BEFORE any action. A new cross-side speed
    // band alternates priority, even if a participant later falls. Only then
    // remove actors that have acted or have already left the field.
    function nextActors({battle,party,cfg,f,priority},limit){
        if(f.done)return {order:[],pendingCount:0,tied:[]}
        const {e,index,state}=f, acted=new Set()
        let i=index
        while(i>=0&&battle.events[i].round===e.round){
            const past=battle.events[i--]
            if(past.kind!=='awaken')acted.add(past.hero)
        }
        const opening=i<0?battle.units:battle.events[i].after
        const units=opening.filter(u=>u.hp>0).map(u=>party[u.id])
        const seat=u=>cfg.numbers[u.cell]
        units.sort((a,b)=>b.speed-a.speed||seat(a)-seat(b))
        let first=priority??initiative.get(battle)
        if(first==null){
            // A headless sampler may not supply the formation controls.
            // Infer priority only from a tie already led by the first actor.
            const lead=party[battle.events[0].hero]
            if(battle.units.some(u=>u.speed===lead.speed&&u.id*lead.id<0))first=Number(lead.id<0)
        }
        let preferred=first==null?null:(first+e.round-1)%2
        const order=[],tied=[]
        for(let j=0;j<units.length;){
            const speed=units[j].speed, band=[[],[]]
            while(j<units.length&&units[j].speed===speed){
                const id=units[j++].id
                band[Number(id<0)].push(id)
            }
            const mixed=band[0].length&&band[1].length
            const waiting=band.map(ids=>ids.filter(id=>state[id].hp>0&&!acted.has(id)))
            if(preferred==null&&waiting[0].length&&waiting[1].length)tied.push(order.length)
            const lead=preferred??0
            order.push(...waiting[lead],...waiting[1-lead])
            if(mixed&&preferred!=null)preferred=1-preferred
        }
        return {order:order.slice(0,limit),pendingCount:order.length,tied}
    }

    function receipt(v,fx){
        const {battle,f}=v
        let detail=fx.name, amount='', broken=false
        if(fx.kind==='damage'){
            detail+='追击'
            if(fx.amount)amount='−'+fx.amount
            if(fx.absorbed){
                // An end-of-round shield reset is NOT a break. Count only
                // actual mitigated points through this feedback record.
                const i=f.done?f.index:f.index-1, cast=battle.events[i], prev=battle.events[i-1]
                const before=prev?.round===cast.round?prev.after.find(u=>u.id===fx.target).shield:0
                const absorbed=cast.hits.reduce((n,h)=>n+(h.target===fx.target?h.absorbed||0:0),0)
                broken=before===absorbed+fx.absorbed
            }
        }else if(fx.kind==='heal'){
            detail+='治疗'
            amount='+'+fx.amount
        }
        else if(fx.kind==='shield')amount='盾 +'+fx.amount
        else if(fx.kind==='drain')amount='怒 −'+fx.amount
        return {source:fx.source,target:fx.target,field:fx.field,kind:fx.kind,
            at:fx.at,detail,amount,absorbed:fx.absorbed||0,broken}
    }

    // No animation clock, previous paint state, attacks or rewards in the HUD.
    // This projection is also used by the independent report audit.
    function describe(v){
        const {c,W,ms,data:{cue,layouts},cfg,battle,party,f}=v
        const {state,e,done,contacts}=f
        const layout=layouts.find(l=>l.minWidth<=(c.canvas.clientWidth||W))
        const actor=done?0:e.hero
        const settled=done?e:f.prev
        // Retire the previous cast's charge note at the first new contact.
        // A mirror can otherwise show the opposite side's identically named
        // hero scoring a bonus under the current strike.
        const gains=settled&&!Object.keys(contacts).length&&ms-settled.end<cue.feedbackMs?settled.gains:[]
        const teams=battle.mediums.map((id,i)=>{
            const field=cfg.field.find(t=>t.id===Math.abs(id))
            const active=id&&actor===id&&e.kind==='awaken'
            const out=id&&!state[id].hp
            const tag=!id?'无阵':active?'觉醒中':f.open[i]?(out?'退场留阵':'已开阵'):out?'已退场':'蓄力中'
            return {id,field:field?.name,name:id?party[id].name:'无阵',tag,opened:f.open[i],
                value:f.charge[i],rage:id&&!out?state[id].rage:null,gains:gains.filter(g=>g.side===i)}
        })
        // One running number per target. A ten-beat strike can arrive every
        // 32 ms. Each beat replaces the number at that exact contact.
        const hits=[]
        for(const list of Object.values(contacts)){
            const h=list.at(-1), id=h.target, primary=id===e.target
            if(ms-h.at>=cue.hitMs)continue
            const sum=key=>list.reduce((n,item)=>n+(item[key]||0),0)
            const absorbed=sum('absorbed')
            hits.push({target:id,at:h.at,primary,count:list.length,damage:sum('damage'),absorbed,
                guard:primary&&!!e.guard,critical:primary&&!!e.crit,
                defense:defense[e.defenses?.[id]],broken:absorbed>0&&state[id].shield===0})
        }
        const effects=f.feedback.filter(x=>ms-x.at<cue.feedbackMs).map(x=>receipt(v,x))
        return {layout,teams,actor,...nextActors(v,layout.next),hits,effects,
            round:e.round,skill:done?'终局 · '+(['我方胜','敌方胜'][battle.winner]||'平局'):e.name}
    }

    function hud(v){
        const {c,W,H,f,party,ms,project,assets,cfg,data:{cue}}=v
        const {layout:l,teams,actor,order,tied,hits,effects,round,skill}=describe(v)
        const {paper,gold,rage,ink}=cue
        const tint=id=>id>0?cue.home:cue.away
        const compact=l.minWidth===0
        const mid=W/2, top=90, edge=8
        const cast=Object.fromEntries(v.cast.map(p=>[p.id,p]))
        const point=(id,factor)=>{
            const p=cast[id]||party[id]
            return project(p.x,p.y-p.height*factor)
        }
        const tag=id=>side(id)+' '+party[id].name
        const fill=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
        function line(x,y,x2,y2,color,width=1.5){
            c.beginPath()
            c.moveTo(x,y)
            c.lineTo(x2,y2)
            c.lineWidth=width
            c.strokeStyle=color
            c.stroke()
        }
        function diamond(x,y,d,color){
            c.save()
            c.translate(x,y)
            c.rotate(Math.PI/4)
            fill(-d/2,-d/2,d,d,color)
            c.restore()
        }
        function text(value,x,y,size,color=paper,align='center',max=W,script=false,stroke=0){
            c.font='bold '+size+'px '+(script?brush:sans)
            c.textAlign=align
            c.textBaseline='middle'
            if(stroke){
                c.lineWidth=stroke
                c.strokeStyle=ink+'ee'
                c.lineJoin='round'
                c.strokeText(value,x,y,max)
            }
            c.fillStyle=color
            c.fillText(value,x,y,max)
        }
        function wash(x,y,w,h,color){
            const g=c.createLinearGradient(x,0,x+w,0)
            g.addColorStop(0,color+'00')
            g.addColorStop(.14,color+'ec')
            g.addColorStop(.86,color+'ec')
            g.addColorStop(1,color+'00')
            fill(x,y,w,h,g)
        }

        function team(t,i){
            const d=i?-1:1, col=tint(d), x=i?W:0
            const cx=x+d*(16+l.face/2), r=l.face/2, size=l.team
            const start=x+d*(l.face+28), end=x+d*l.wing
            const align=i?'right':'left', opposite=i?'left':'right'
            const width=Math.abs(end-start), max=cfg.channel[0].threshold
            const avatar=t.id&&assets[Math.abs(t.id)]
            c.save()
            c.beginPath()
            c.arc(cx,44,r,0,2*Math.PI)
            c.fillStyle=ink
            c.fill()
            c.save()
            c.clip()
            if(avatar){
                if(t.rage===null)c.globalAlpha=.48
                c.drawImage(avatar,cx-r,44-r,2*r,2*r)
            }
            c.restore()
            c.lineWidth=2.5
            c.strokeStyle=col
            c.stroke()
            c.restore()
            if(!t.id)text('空',cx,44,r,col)
            diamond(cx,44+r,7,gold)
            const title=side(d)+(compact?' ':'方 · ')+t.name
            const state=t.rage!==null?(compact?'怒 ':'怒气 ')+t.rage:t.id?'退场':''
            text(title,start,24,size,col,align,width*.62)
            text(state,end,24,size,rage,opposite,width*.36)
            let label='全队通灵'
            if(t.id && (t.opened||t.tag==='觉醒中'))label=compact?
                (t.tag==='已开阵'?t.field:t.tag):t.field+' · '+t.tag
            text(label,start,56,size,paper,align,width*.60)
            text(t.value+(compact?'':' / '+max),end,56,size,t.opened?gold:paper,opposite,width*.38)
            fill(start,75,d*width,7,'#28444d')
            fill(start,75,d*width*clamp(t.value/max),7,t.opened?gold:col)
            for(let k=1;k<4;k++)fill(start+d*width*k/4-1,75,2,7,ink)
        }

        function header(){
            const shade=c.createLinearGradient(0,0,0,top+27)
            shade.addColorStop(0,ink)
            shade.addColorStop(.66,ink+'ed')
            shade.addColorStop(1,ink+'00')
            fill(0,0,W,top+27,shade)
            teams.forEach(team)
            const span=W-2*l.wing-34, size=l.order
            const stripe=compact?size*3.3:size*4.5
            const ids=actor?[actor,...order]:[]
            const pendingWidth=size*3.25
            const cell=(span-stripe-pendingWidth)/(l.next+1)
            let x=mid-(actor?span:stripe)/2
            const y=25
            text((compact?'':'第 ')+round+' 回合',x+stripe/2,y,size,paper,'center',stripe-16)
            x+=stripe
            if(actor){
                line(x+cell/2,44,mid+span/2,44,gold+'48')
                diamond(mid+span/2,44,5,gold)
            }
            for(const [i,id] of ids.entries()){
                const color=tint(id)
                if(i===1){
                    text('待行动',x+pendingWidth/2,y,size-1,paper,'center',pendingWidth-6)
                    x+=pendingWidth
                }
                if(!i){
                    fill(x+6,5,cell-12,39,color+'2a')
                    fill(x+6,43,cell-12,2,gold)
                    diamond(x+cell/2,44,6,gold)
                }else if(tied.includes(i-2)){
                    text('=',x,y,size,gold,'center',14)
                }else if(i>1){
                    line(x-5,y-6,x+1,y,gold,2.5)
                    line(x+1,y,x-5,y+6,gold,2.5)
                }
                const label=tied.includes(i-1)&&i===l.next?'双方同速':tag(id)
                text(label,x+cell/2,y,size+(i?0:2),i?color:gold,'center',cell-15)
                x+=cell
            }
            const main=hits.find(h=>h.primary)
            const more=hits.length-1
            let result=''
            if(main)result=(main.guard?'':more?'主击 ':'→ ')+tag(main.target)+(main.guard?' 护卫':'')+
                (more?(compact?' +':' · 波及 ')+more:'')
            else if(actor&&f.e.kind==='awaken')result='原地觉醒'
            const w=result?Math.min(span*.54,(result.length+1)*l.team):0
            const titleWidth=Math.min(span-w,(skill.length+.6)*l.title)
            text(skill,mid-w/2,69,l.title,actor&&f.e.kind==='normal'?paper:gold,'center',titleWidth,true,3)
            if(result)text(result,mid+titleWidth/2,69,l.team+2,main?tint(main.target):gold,'center',w-6)
        }

        // A fixed source/recipient ribbon survives the cut to the next actor.
        // Amounts belong to the separate floating layer over the recipient.
        function ribbon(){
            const notes=[]
            for(const fx of effects){
                const field=teams[Number(fx.source<0)].field
                const cause=fx.field?field+' · '+fx.detail:fx.detail
                notes.push([[tag(fx.source),tint(fx.source)],[cause,gold],['→ '+tag(fx.target),tint(fx.target)]])
            }
            if(!notes.length)for(const [i,t] of teams.entries()){
                if(!t.gains.length)continue
                const amount=t.gains.map((g,n)=>(t.gains[n-1]?.source===g.source?'':party[g.source].name+' ')+
                    g.reason+' +'+g.amount).join('  ')
                notes.push([[(i?'敌':'我')+'方通灵',i?cue.away:cue.home],[amount,paper]])
            }
            if(!notes.length)return 0
            const size=l.note, stacked=compact&&notes.length>1
            const y=H-(compact?38:31)
            const col=(W-20)/(stacked?1:notes.length)
            c.save()
            const at=effects[0]?.at??(f.done?f.e:f.prev).end
            c.globalAlpha*=clamp((cue.feedbackMs-(ms-at))/cue.fadeMs)
            for(const [i,note] of notes.entries()){
                const center=stacked?mid:10+col*(i+.5)
                c.font='bold '+size+'px '+sans
                const widths=note.map(([s])=>c.measureText(s).width)
                const total=widths.reduce((a,b)=>a+b)+size*(note.length-1)*.65
                const scale=Math.min(1,(col-60)/total)
                c.save()
                c.translate(center,y-(stacked?i*size*1.25:0))
                c.scale(scale,1)
                wash(-total*.68,-size*.73,total*1.36,1.46*size,ink)
                let x=-total/2
                for(const [j,[s,color]] of note.entries()){
                    text(s,x,0,size,color,'left',W,false,3)
                    x+=widths[j]+size*.65
                }
                c.restore()
            }
            c.restore()
            return y-size*.73-(stacked?(notes.length-1)*size*1.25:0)
        }

        // Reserve display-space rectangles after projection. A zoom may put
        // two distinct world points under one label. Avoid other labels first,
        // then favour the gaps beside the paper figures over faces or weapons.
        const used=[], faces=[]
        function overlaps(a,b){
            return Math.abs(a.x-b.x)<(a.w+b.w)/2+3 && Math.abs(a.y-b.y)<(a.h+b.h)/2+3
        }
        function place(x,y,w,h,offsets){
            const box=(dx,dy)=>({x:bound(x+dx,edge+w/2,W-edge-w/2),
                y:bound(y+dy,top+6+h/2,bottom-h/2),w,h})
            let chosen, spare
            for(const [dx,dy] of offsets){
                const b=box(dx,dy)
                if(used.some(r=>overlaps(b,r)))continue
                if(!faces.some(r=>overlaps(b,r))){chosen=b;break}
                spare=spare||b
            }
            chosen=chosen||spare
            if(!chosen){
                // Very tight camera crops can pin several anchors to an edge.
                // Search the remaining display area by nearest free row.
                let best=Infinity
                for(let row=top+6+h/2;row<=bottom-h/2;row+=h/2){
                    for(let col=edge+w/2;col<W-edge-w/2;col+=w/3){
                        const b={x:col,y:row,w,h}
                        const distance=(x-col)**2+(y-row)**2
                        if(distance<best&&!used.some(r=>overlaps(b,r))){best=distance;chosen=b}
                    }
                }
            }
            if(chosen)used.push(chosen)
            return chosen
        }

        function label(p){
            const id=p.id, u=f.state[id], active=id===actor
            const lamp=f.lamps.includes(id)
            const status=(u.shield?'盾'+u.shield:'')+(lamp?'灯':'')
            const size=l.unit, w=l.bar+(status?size*2.5:0), h=size+18
            const a=point(id,1)
            const box=place(a.x,a.y-h/2-3,w+12,h,[[0,0],[0,-h-5],[0,-2*h-10],[w+16,0],[-w-16,0],[0,h+5]])
            if(!box)return
            const {x,y}=box, color=tint(id)
            const base=y+h/2-12
            const col=active?gold:(id>0?'#b2f8ed':'#ffd1bf')
            const strength=u.rage/cfg.rageMax
            const width=compact?size*2.9:size*3.12
            const left=x-w/2
            if(Math.abs(x-a.x)>size||a.y-y>h+8){
                line(x,base+9,a.x,a.y,col+'a0')
                diamond(a.x,a.y,5,col)
            }
            c.beginPath()
            c.moveTo(left-4,y+h/2)
            c.lineTo(left-4,y-h/2+7)
            c.lineTo(left+3,y-h/2)
            c.lineTo(left+w+4,y-h/2)
            c.lineTo(left+w+4,y+h/2)
            c.fillStyle=ink+'d3'
            c.fill()
            if(active){
                fill(left-4,y-h/2,w+8,2,gold)
                diamond(left-3,y-4,8,gold)
            }
            text(p.name,left+width/2,y-5,size,col,'center',width)
            const right=left+l.bar
            text((compact?'':'怒')+u.rage,right,y-5,size-1,strength>=1?gold:'#f4ba7d','right',l.bar-width-5)
            if(status)text(status,right+3,y-5,size-1,'#a9edff','left',w-l.bar-2)
            fill(left,base,w,9,'#314754')
            fill(left,base,w*clamp(u.hp/p.maxHp),5,id>0?'#48d6b8':'#f37d66')
            fill(left,base+6,w*clamp(strength),3,strength>=1?gold:rage)
        }

        function floating(id,at,life,main,small,color,primary){
            const t=ms-at, size=primary?l.hit:l.hit-4
            const p=point(id,.48)
            const pulse=clamp(1-t/cue.impactMs)
            const titleSize=size*(1+.10*pulse)
            const subSize=l.note
            const w=Math.max(Math.min(main.length*size,size*3.7),
                Math.min(small.length,compact?5:7)*subSize)+10
            const h=size+8+(small?subSize+3:0)
            const dir=p.x<mid?1:-1
            const delta=dir*(w/2+32)
            const box=place(p.x,p.y-cue.rise*t/life,w,h,[
                [delta,0],[-delta,0],[delta,h],[-delta,h],[0,h],[0,0],[0,-h],
                [delta,-h],[-delta,-h],[0,2*h]
            ])
            if(!box)return
            const {x,y}=box
            c.save()
            c.globalAlpha*=clamp((life-t)/cue.fadeMs)
            if(Math.abs(x-p.x)>w*.6+55||Math.abs(y-p.y)>h){
                line(p.x,p.y,x,y,color+'a0')
                diamond(p.x,p.y,5,color)
            }
            if(small){
                const bottom=y+size*.53
                wash(x-w*.64,bottom-subSize*.64,w*1.28,subSize*1.28,ink)
                text(small,x,bottom,subSize,paper,'center',w-5,false,3)
            }
            text(main,x,y-(small?subSize*.55:0),titleSize,color,'center',w-4,false,5)
            c.restore()
        }

        function strikes(){
            for(const h of hits){
                const tags=[]
                if(h.critical)tags.push('暴击')
                if(h.defense)tags.push(h.defense)
                if(h.absorbed)tags.push((h.broken?'盾碎 ':'抵消 ')+h.absorbed)
                if(h.count>1&&!tags.length)tags.push(h.count+'击')
                const main=h.damage?'−'+h.damage:tags.shift()||'0'
                const color=h.damage?(h.critical?'#ffab49':actor>0?'#fff0a5':'#ff9979'):'#a6eaff'
                floating(h.target,h.at,cue.hitMs,main,tags.join(' '),color,h.primary)
            }
            for(const fx of effects){
                const resist=fx.absorbed?(fx.broken?'盾碎 ':'抵消 ')+fx.absorbed:''
                const main=fx.amount||resist||fx.detail
                const col={heal:'#a1ffb1',damage:gold,drain:'#e4b4ff',shield:'#9deaff',status:paper}
                floating(fx.target,fx.at,cue.feedbackMs,main,fx.amount?resist:'',col[fx.kind],true)
            }
        }

        header()
        const bottom=(ribbon()||H-edge)-3
        const live=Object.values(party).filter(p=>f.state[p.id].hp)
        for(const p of live)faces.push({...point(p.id,.71),w:62,h:62})
        // Placing the moving actor last keeps stationary labels at their seats.
        live.sort((a,b)=>Number(a.id===actor)-Number(b.id===actor))
        live.forEach(label)
        strikes()
    }
    window.Modu11.hud={start,describe,hud}
})()
