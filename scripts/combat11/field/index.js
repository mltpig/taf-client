// One sample per report time. No private clock, accumulated particles or
// pending triggers. The supplied paper clip owns every frame of the costume.
;(function(){
    window.Modu11 = window.Modu11 || {}
    const {PI, sin, cos, max, min, abs, sqrt} = Math
    const tau = 2*PI
    const clamp = t=>min(1,max(0,t))
    const mix = (a,b,t)=>a+(b-a)*t
    function ease(a,b,t) {
        const u=clamp((t-a)/(b-a))
        return u*u*(3-2*u)
    }
    const peak = (a,b,d,t)=>ease(a,b,t)*(1-ease(b,d,t))
    const sideOf = id=>Number(id<0)

    // The two entries in opened share one boundary. During the second
    // insertion f.open already includes BOTH sides. Its own expansion still
    // starts at radius zero. Only the first owner's field has settled.
    function sample(v,side) {
        const {f,ms,battle,party,cfg,data:{themes,cue,charge}}=v
        const id=battle.mediums[side]
        if (!id) return null
        const opening=!f.done && f.e.kind==='awaken' && f.e.hero===id
        const active=!opening && f.open[side]
        if (!active && !f.state[id].hp) return null
        const ratio=opening?f.ratio:0
        const value=clamp(f.charge[side]/cfg.channel[0].threshold)
        const level=charge.filter(row=>value*100>=row.pct).length-1
        const step=charge[level], prev=f.prev
        const gain=prev?.gains.some(g=>g.side===side && g.amount>0)
            ? 1-clamp((ms-prev.end)/cue.gainMs) : 0
        const theme=themes[abs(id)], key=side?'away':'home'
        const size=active?1:ease(cue.expand,cue.settle,ratio)
        const focus=peak(0,cue.focus,cue.respond,ratio)
        const flash=peak(cue.focus,cue.change,cue.respond+.08,ratio)
        const bloom=peak(cue.expand,cue.respond+.11,1,ratio)
        let pulse=0, age=0
        const lit=new Set()
        if (active) for (const fx of f.feedback) {
            if (fx.side!==side || !fx.field || fx.kind==='status' || !(fx.amount>0 || fx.absorbed>0)) continue
            const elapsed=(ms-fx.at)/cue.pulseMs
            if (elapsed<0 || elapsed>=1) continue
            // The damage recipient is on the opposite side. Emphasise the
            // actual triggering ally instead, even after the owner fell.
            if (sideOf(fx.target)===side) lit.add(fx.target)
            else {
                const cast=battle.events.find(e=>e.effects.includes(fx))
                if (cast && sideOf(cast.hero)===side) lit.add(cast.hero)
            }
            const power=1-ease(.14,1,elapsed)
            if (power>pulse) {pulse=power;age=elapsed}
        }
        const owner=party[id], feet=[]
        if (size) for (const p of Object.values(party)) {
            if (sideOf(p.id)!==side || !f.state[p.id].hp) continue
            const dx=(p.x-owner.x)/cue.rx, dy=(p.y-owner.y)/cue.ry
            const delay=min(1,sqrt(dx*dx+dy*dy)/2)
            const start=mix(cue.respond,cue.settle-.08,delay)
            const scale=active?1:ease(start,start+.11,ratio)
            if (scale>0) feet.push({p,scale,shine:max(peak(start,start+.09,1,ratio),lit.has(p.id)?pulse:0)})
        }
        return {owner,side,active,opening,ratio,level,value,step,gain,theme,cue,
            color:theme[key],team:cue[key],size,focus,flash,bloom,pulse,age,feet,
            detail:v.intensity===2?1:.68, ms,turn:tau*ms/theme.turnMs,drift:tau*ms/theme.driftMs}
    }

    // Each motif is a single brush impression. The negative space in the
    // subject is cut out of the path, so it also works on a dark background.
    const prints={
        tide:'M-39 11Q-25 8 -17 -10Q-8 -32 14 -26Q31 -19 21 -5Q19 -18 8 -13Q2 -11 3 -3Q8 10 41 3Q18 22 -4 10Q-12 5 -11 -4Q-18 14 -39 11M-2 16Q8 22 25 16Q15 26 -2 16',
        plume:'M-26 27Q-9 14 -10 -6L-5 2Q0 -23 31 -31Q23 -26 21 -12L12 -9L21 -8Q18 1 0 5L11 5Q0 14 -9 14L-25 32ZM-10 13Q5 -3 18 -21Q7 -9 -10 13',
        moon:'M-27 11Q-19 3 -18 -13L-11 -20L-5 -21L-4 -28Q1 -36 6 -27L6 -21Q18 -18 18 -10Q18 1 27 10L27 16Q0 9 -28 17ZM-14 2L-7 -17L-13 -12ZM-3 16L5 16Q7 30 0 31Q-8 28 -3 16',
        leaf:'M-30 30L-19 12Q-30 -12 34 -30Q20 -19 18 -6Q16 14 -12 15L19 -16Q-7 1 -30 30',
        bolt:'M22 -37L-2 -2L17 -7L-24 36L1 3L-23 12ZM-18 -6L-33 -1L-6 -25Z',
        lamp:'M-11 -24L-4 -25L1 -34L2 -26L13 -25L12 -20Q33 -3 12 14L12 18L2 18L0 32L-3 18L-12 18L-12 14Q-34 0 -10 -20ZM-3 -18Q-17 -2 -4 13Q-8 -1 -3 -18M4 -18Q16 0 3 13Q24 -1 4 -18'
    }
    const paths={}
    function press(c,s,x,y,k,alpha,color) {
        if(alpha<=0||!k)return
        const key=s.theme.motif
        c.save()
        c.translate(x,y);c.scale(k,k);c.rotate(-.16)
        c.fillStyle=color;c.globalAlpha=clamp(alpha)
        c.fill(paths[key]||(paths[key]=new Path2D(prints[key])),'evenodd')
        c.restore()
    }
    // Dry brush, broken hairs and a loaded heel. Map local widths onto the
    // ground plane. Offsets depend only on the seat, never on render order.
    function rub(c,x,y,r,a,ink,seed,slant) {
        if(a<=0||r<=0)return
        c.save();c.translate(x,y);c.rotate(slant);c.scale(r/100,r/100)
        c.fillStyle=ink
        for(let i=0;i<12;i++){
            const u=sin(seed*.13+i*2.62),v=cos(i*13.4+seed*3.5)
            const dy=i===0?0:13*v,h=i===0?13:i<5?4:1.1
            const left=-79+15*v,right=87+17*u
            c.globalAlpha=clamp(a*(i===0?.68:.32+.21*u))
            c.beginPath();c.moveTo(left,dy+6)
            c.bezierCurveTo(-75,dy-h,-18+u*22,dy-h*1.45,right,dy-5)
            c.quadraticCurveTo(18,dy+h*1.1,left,dy+6)
            c.fill()
        }
        c.restore()
    }
    // All paths are original vector ornaments in the same ground plane.
    // Cache immutable silhouettes only. No bitmap, character or time state.
    const cuts=new Map()
    function cut(c,d,fill,edge,width=1) {
        if (!cuts.has(d)) cuts.set(d,new Path2D(d))
        const shape=cuts.get(d)
        if (fill) {c.fillStyle=fill;c.fill(shape)}
        if (edge) {c.strokeStyle=edge;c.lineWidth=width;c.stroke(shape)}
    }
    function arc(c,x,y,rx,ry,color,width,start=0,end=tau) {
        c.beginPath()
        c.ellipse(x,y,rx,ry,0,start,end)
        c.strokeStyle=color;c.lineWidth=width;c.stroke()
    }
    function glow(c,x,y,rx,ry,color,opacity) {
        if (opacity<=0 || rx<=0 || ry<=0) return
        c.save()
        c.globalAlpha*=clamp(opacity)*.48
        c.translate(x,y);c.scale(rx,ry)
        const g=c.createRadialGradient(0,0,0,0,0,1)
        g.addColorStop(0,color);g.addColorStop(.35,color+'91');g.addColorStop(1,color+'00')
        c.fillStyle=g;c.fillRect(-1,-1,2,2)
        c.restore()
    }
    function star(c,x,y,r,color,shine) {
        c.save()
        c.translate(x,y);c.scale(r,r)
        if (shine) glow(c,0,0,2.6,2.6,shine,.68)
        cut(c,'M0 -1.65 Q.09 -.13 1 0 Q.09 .13 0 1.65 Q-.09 .13 -1 0 Q-.09 -.13 0 -1.65',color)
        c.restore()
    }
    const emblems={
        tide:'M-19 6 C-3 8 -8 -14 6 -13 Q19 -13 16 -2 C11 -10 4 -7 7 -2 Q8 1 12 -1 Q9 7 0 2 Q-7 13 -19 6 M-15 10 Q-6 13 0 7 Q8 11 18 4 Q10 15 0 11 Q-7 15 -15 10',
        bolt:'M-4 -16 L11 -16 L1 -3 L13 -3 L-10 18 L-3 4 L-13 4 Z',
        leaf:'M-12 13 C-18 -10 0 -9 15 -16 C9 1 17 11 -9 12 Q4 -3 7 -8 Q-6 0 -12 13',
        plume:'M-13 16 C-3 0 -20 -6 12 -18 L8 -9 L14 -12 Q11 -4 3 -1 L9 -2 L-5 9 L4 -8 Z',
        moon:'M7 -16 A16 16 0 1 0 15 9 A14 14 0 0 1 7 -16 M9 -9 L11 -4 L16 -2 L11 0 L9 5 L7 0 L2 -2 L7 -4 Z',
        lamp:'M-9 -11 L0 -17 L9 -11 Z M-8 -8 Q-17 -1 -7 7 L7 7 Q17 -1 8 -8 Z M-6 9 H6 L2 12 L0 18 L-2 12 Z'
    }
    function seal(c,s,x,y,scale,angle=0) {
        const {theme,color}=s
        c.save()
        c.translate(x,y);c.rotate(angle);c.scale(scale,scale)
        cut(c,emblems[theme.motif],color,theme.light,1.15)
        c.restore()
    }

    // Four beads along the leading rim. The narrow arc grows with every
    // settled gain. A new pair of orbiting wisps lifts off at three beads.
    function gather(c,s) {
        const {ms,theme,color,team,owner:p,step,level,gain,value,focus,flash,ratio,cue}=s
        const alpha=1-ease(cue.change,cue.respond,ratio)
        if (!alpha || !value) return
        const angle=tau*ms/step.orbitMs
        const ready=level===4
        const breath=ready ? .5+.5*cos(angle*2) : 0
        const r=step.radius*(1-.32*focus+.05*gain+.05*breath)
        // Keep the front beads above the next row's name plates.
        const depth=.205
        c.save()
        c.globalAlpha*=alpha
        c.translate(p.x,p.y)
        glow(c,0,-7,r*1.48,step.lift*.88+25,theme.base,.1+.07*level+.35*gain)
        c.save();c.scale(1,depth)
        c.globalAlpha*=step.opacity
        arc(c,0,0,r,r,theme.ink,9)
        arc(c,0,0,r,r,color+'80',2.4)
        arc(c,0,0,r,r,color,6,PI/2-PI*value,PI/2+PI*value)
        arc(c,0,0,r,r,theme.light,2.1,PI/2-PI*value,PI/2+PI*value)
        if (level>=2) for (let i=0;i<2;i++) {
            const a=angle+PI*i
            arc(c,0,0,r+8,r+8,team,3.2,a,a+1.38)
        }
        c.restore()
        for (let i=0;i<4;i++) {
            const a=PI/2-(i-1.5)*.70,lit=i<level
            c.save()
            c.translate(r*cos(a),r*depth*sin(a))
            if (lit) glow(c,0,0,14,13,color,.9)
            const k=(lit?1:.62)*(1+.21*breath)
            c.scale(k,k)
            cut(c,'M-5 0 L0 -7 L5 0 L0 7Z',lit?theme.light:theme.ink,lit?color:team,1.7)
            c.restore()
        }
        for (let i=0;i<step.sparks;i++) {
            const u=(ms/step.orbitMs*2+i*.618)%1
            const a=angle+i*2.4
            const x=r*cos(a)*(1-u*.34),y=r*.23*sin(a)-u*step.lift
            c.save();c.globalAlpha*=sin(PI*u)
            star(c,x,y,1.8+2*gain+breath,theme.light,color)
            c.restore()
        }
        if (level>=3) {
            c.globalAlpha*=.5+.3*breath
            for (const dir of [-1,1]) {
                c.save();c.scale(dir,1)
                const y=step.lift*(.8+.16*sin(angle))
                c.beginPath()
                c.moveTo(-r,-y)
                c.bezierCurveTo(-r*1.25,-y*.24,-r*.63,-13,21,-12)
                c.bezierCurveTo(-r*.86,-8,-r*1.31,-y*.32,-r,-y)
                c.fillStyle=color;c.fill()
                if (ready) seal(c,s,-r,-y,.44+.11*breath,.23*cos(angle))
                c.restore()
            }
            glow(c,0,-24,r,120,color,.18*breath+.5*flash)
        }
        c.restore()
    }


    // A pair of uneven brush passes follow the old compass circumference.
    // Cache the pressure profile in unit space, then tip it onto the floor.
    let edge
    function brushRim(c,rx,ry,ink,light) {
        if (!edge) {
            edge=[new Path2D(),new Path2D()]
            for(let j=0;j<18;j++){
                const path=edge[j<12?0:1]
                const begin=j*1.78,span=.77+2.54*(.5+.5*cos(17*j))
                const drift=.051*sin(41*j),weight=j%6===0?.067:.007+.017*(1+cos(12*j))
                for(let i=0;i<=64;i++){
                    const u=(i<=32?i:64-i)/32,a=begin+u*span
                    const r=1+drift+.012*cos(6*a)+.005*sin(28*a+j*4)+
                        (i<=32?1:-1)*weight*sin(PI*u)*(.54+.17*cos(32*a)+.1*sin(107*a))
                    if(!i)path.moveTo(r*cos(a),r*sin(a))
                    else path.lineTo(r*cos(a),r*sin(a))
                }
                path.closePath()
            }
        }
        c.save();c.scale(rx,ry)
        c.fillStyle=ink;c.fill(edge[0])
        c.globalAlpha*=.67;c.fillStyle=light;c.fill(edge[1])
        c.restore()
    }
    // The seal is designed on a 280-unit compass, then projected once onto
    // the floor. Counter-rotating tracery surrounds a fixed central emblem.
    function floor(c,s,x) {
        const {cue,owner,theme,color,team,turn,drift,size,bloom,pulse,age}=s
        if (!size) return
        c.save()
        c.translate(mix(owner.x,x,size),mix(owner.y,cue.y,size))
        c.scale(Math.sign(owner.id)*cue.rx*size/280,cue.ry*size/280)
        const light=max(bloom,pulse)
        c.globalAlpha*=mix(cue.restAlpha,.94,light)
        const wash=c.createRadialGradient(0,0,0,0,0,280)
        for (const [at,shade] of [[0,theme.base+'8c'],[.36,theme.ink+'bd'],[.7,theme.ink+'60'],[.92,color+'36'],[1,theme.base+'00']])
            wash.addColorStop(at,shade)
        c.fillStyle=wash;c.fillRect(-280,-280,560,560)
        brushRim(c,275,275,theme.ink,theme.light)
        arc(c,0,0,279,279,team+'59',11)
        arc(c,0,0,280,280,team,3.6)
        arc(c,0,0,267,267,theme.light,1.9)
        arc(c,0,0,249,249,color,3)
        arc(c,0,0,242,242,color,1.2)
        c.save()
        c.rotate(-turn)
        for (let i=0;i<12;i++) {
            c.rotate(PI/6)
            cut(c,'M-5 -258 L0 -264 L5 -258 L0 -252Z M11 -258 L57 -261 L89 -256 L57 -257 Z',theme.light)
            cut(c,'M-14 -280 L0 -292 L14 -280 L0 -267Z',theme.ink,team,3)
            cut(c,'M-7 -280 L0 -286 L7 -280 L0 -274Z',team)
            if (i%3===0) star(c,0,-280,8,theme.light,team)
        }
        c.restore()
        c.save()
        c.rotate(turn*.74)
        for (let i=0;i<8;i++) {
            c.rotate(PI/4)
            if (theme.motif==='tide') {
                cut(c,'M-88 -214 C-45 -231 12 -153 56 -197 C77 -224 35 -240 24 -212 C19 -196 42 -187 49 -205 Q40 -196 35 -206 C33 -222 57 -219 57 -206 C46 -157 0 -221 -88 -214',color,theme.light,1.25)
                cut(c,'M-73 -205 Q-2 -194 27 -172 Q-14 -191 -73 -205 M-51 -183 Q-20 -173 0 -149 Q-37 -171 -51 -183',theme.light)
                cut(c,'M-17 -81 Q-1 -124 69 -147 Q7 -116 7 -84 Q8 -99 25 -102 Q7 -87 7 -78 Z',color)
            } else if (theme.motif==='bolt') {
                cut(c,'M0 -235 L-40 -159 L-13 -166 L-34 -88 L32 -186 L8 -179 L26 -224Z',theme.base+'a0',color,3)
                cut(c,'M7 -223 L-23 -170 L-2 -177 L-20 -117 L20 -182 L0 -174 Z',theme.light)
                cut(c,'M38 -198 L78 -191 L76 -182 L87 -177 L59 -124 L70 -172 Z',color)
            } else if (theme.motif==='plume') {
                cut(c,'M0 -92 Q28 -124 4 -150 L19 -141 Q20 -178 -40 -228 L-47 -179 L-40 -191 Q-62 -142 -11 -113 L-21 -128 Z',theme.base+'87',color,3)
                cut(c,'M0 -92 Q-11 -143 -34 -210 Q-24 -154 0 -92 M-21 -153 Q-40 -161 -29 -180 Q-13 -173 -21 -153',theme.light)
                star(c,-26,-173,7,theme.base)
            } else if (theme.motif==='leaf') {
                cut(c,'M0 -97 Q71 -136 0 -232 Q-72 -139 0 -97 M7 -92 Q43 -105 51 -165 Q60 -114 7 -92',theme.ink+'8a',color,3)
                cut(c,'M0 -105 Q-7 -154 0 -216 Q4 -166 0 -105 M0 -133 Q7 -152 23 -161 Q21 -145 0 -133 M0 -156 Q-3 -172 -17 -179 Q-18 -165 0 -156',theme.light)
            } else if (theme.motif==='moon') {
                arc(c,0,-175,53,53,color,2.5)
                arc(c,0,-175,59,59,theme.light,1.6,turn+i,turn+i+PI)
                seal(c,s,0,-175,2.3,-turn*.74-PI/4*(i+1))
                star(c,0,-110,6,theme.light)
            } else {
                cut(c,'M-64 -170 Q0 -239 64 -170 Q4 -224 -64 -170 M-55 -136 Q0 -76 55 -136 Q0 -62 -55 -136',color)
                seal(c,s,0,-162,1.77,-turn*.74-PI/4*(i+1))
                star(c,0,-223,6,theme.light)
            }
        }
        c.restore()
        arc(c,0,0,85,85,color,2.6)
        arc(c,0,0,70,70,theme.light,1.4)
        seal(c,s,0,0,3.1)
        // A single wake follows the settled field benefit, never the attack.
        if (pulse) {
            const r=84+189*ease(0,1,age)
            c.globalAlpha*=pulse
            arc(c,0,0,r,r,color+'50',16)
            arc(c,0,0,r,r,theme.light,4)
        }
        for (let i=0;i<3;i++) {
            const a=i*tau/3+drift
            arc(c,0,0,271,271,color,4,a-.5,a)
            star(c,271*cos(a),271*sin(a),7,theme.light,color)
        }
        c.restore()
    }
    function personal(c,s,{p,scale,shine},front) {
        const {theme,color,team,turn,cue,drift}=s
        const r=cue.footRadius*scale*(1+.08*shine)
        c.save()
        c.translate(p.x,p.y)
        c.scale(Math.sign(p.id),1)
        c.globalAlpha*=mix(cue.footAlpha,1,shine)*scale
        if (front) {
            if (shine) {
                c.globalAlpha*=shine
                arc(c,0,0,r,r*.275,theme.light,2.2,.19,PI-.19)
                star(c,0,r*.275,5,theme.light,color)
            }
        } else {
            glow(c,0,0,r*1.28,r*.54,theme.base,.51)
            glow(c,0,-23,r,98,color,.73*shine)
            brushRim(c,r,r*.275,theme.ink,theme.light)
            arc(c,0,0,r,r*.275,theme.ink,5)
            arc(c,0,0,r,r*.275,color,2.2)
            arc(c,0,0,r*.85,r*.215,theme.light,1.3)
            for (let i=0;i<4;i++) {
                const a=turn*3+i*PI/2
                arc(c,0,0,r*1.09,r*.33,team,1.8,a,a+1.05)
                star(c,r*1.09*cos(a),r*.33*sin(a),3,theme.light)
            }
            if (shine) {
                c.globalAlpha*=shine
                for (const dir of [-1,1]) {
                    const y=36+24*sin(drift*2+dir)
                    seal(c,s,dir*r*.81,-y,.48,dir*.36)
                    star(c,dir*r*.68,-y-14,5,theme.light,color)
                }
            }
        }
        c.restore()
    }

    function draw(v,front) {
        const {c,W,H}=v
        for(const side of [0,1]){
            const s=sample(v,side)
            if(!s)continue
            const {owner:p,theme,step,ratio:t,focus,flash,bloom}=s
            const sign=side?-1:1, x=p.x,y=p.y
            c.save()
            try{
                c.beginPath();c.rect(side*W/2,0,W/2,H);c.clip()
                c.lineJoin='round'
                if(!front){
                    floor(c,s,(side+.5)*W/2)
                    if(!s.active)gather(c,s)
                }
                if(s.opening){
                    const rise=ease(0,.51,t),a=max(focus,flash,bloom*.76)
                    const h=min(228,p.height||180)
                    if(!front){
                        c.save();c.translate(x,y);c.scale(sign,1)
                        rub(c,-30,-h*.46*rise,1.18*h*rise,a*.8,theme.light,8,-1.1)
                        for(let i=0;i<5;i++)
                            rub(c,-42+i*8,-h*.52*rise,h*(.72+.22*sin(i))*rise,a*(i===2?1:.64),
                                i===1?theme.base:theme.ink,p.id+i,-1.22+.12*i)
                        c.restore()
                        press(c,s,x-sign*69,y-h*.71*rise,1.16*rise,a*.92,theme.light)
                        rub(c,x,y+3,128*rise,a,theme.ink,p.id,.01)
                    }
                    for(let i=front?1:0;i<step.sparks+4;i+=2){
                        const m=ease(.1+i*.011,.66+i*.021,t)
                        rub(c,x+sign*(sin(i*12.1)*54-m*83),y-h*m*(.94+.36*cos(i*7)),
                            (2+i%5)*2*a,a*(front?.55:.82),i%3?theme.ink:s.color,i,-1.22+sin(i)*.69)
                    }
                }
                for(const foot of s.feet)personal(c,s,foot,front)
            }finally{c.restore()}
        }
    }
    window.Modu11.field={floor,press,rub,background:v=>draw(v,false),foreground:v=>draw(v,true),sample}
})()
