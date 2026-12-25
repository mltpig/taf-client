// Offline cel compositor. Source tips lie at the bottom of the three
// vertical crops. Keep contact pins fixed while cloud and rain move.
function swordRain(g,sheet,point,t,beats){
    const crops=[
        [193,8,154,584,77,583], [635,5,269,590,135,589], [1183,12,157,580,75,579],
        [4,669,525,291,259,160], [589,611,353,381,171,366], [965,723,567,257,296,239]
    ]
    const unit=x=>Math.min(1,Math.max(0,x))
    const ease=x=>1-Math.pow(1-unit(x),3)
    const hash=i=>((Math.sin(i*137.6+15.73)*1941.312)%1+1)%1
    function part(i,x,y,w,h,angle,opacity){
        if(opacity<=0)return
        const [l,top,W,H,px,py]=crops[i]
        g.save()
        g.globalAlpha=unit(opacity)
        g.translate(x,y)
        g.rotate(angle)
        g.scale(w/W,h/H)
        g.drawImage(sheet,l,top,W,H,-px,-py,W,H)
        g.restore()
    }
    // All sparks are torn from the original hand-painted impact.
    function flecks(x,y,age,reach,seed,n){
        if(age<0||age>=1)return
        g.save()
        for(let j=0;j<n;j++){
            const q=seed+j*12,k=hash(q+1),s=(j%2?1:-1)*(.18+.81*hash(q))*reach
            const dx=s*age,dy=reach*((.85+k*.6)*age*age-(1.2+k)*age)
            g.save()
            g.translate(x+dx,y+dy);g.rotate(Math.atan2(dy,dx)+Math.PI/2)
            g.globalAlpha=unit(1.3-age*1.4)
            const w=1.5+4*hash(q+5),h=(1-age)*reach*(.12+.13*k)
            g.drawImage(sheet,714,883,31,65,-w/2,-h/2,w,h)
            g.restore()
        }
        g.restore()
    }
    if(point){
        // This second layer can only be placed by HurtDeal on a real enemy.
        const x=36,y=119,a=ease(t*1.8)
        part(0,x,y,30,122-21*a,.065,1-ease(t*.92))
        part(4,x,y,26+41*a,30+46*a,-.08,1-Math.pow(t,1.3))
        part(5,x,y,44+28*a,18+6*a,0,1-t)
        flecks(x,y,t,29,5,11)
        return
    }
    const X=160,Y=236,time=t*1.5
    const open=ease(time/.23),close=unit((1.31-time)/.35)
    const pulse=Math.max(...beats.map(b=>unit(1-Math.abs(time-b)*9)))
    // Cloud breaks across the top of the rain, in two countercurrents.
    for(let j=0;j<3;j++){
        const sign=j===1?-1:1
        const x=X+(j-1)*72*open+Math.sin(time*6+j)*10
        part(3,x,69+j*8-Math.sin(3*time)*16,sign*(134+33*open),65+12*pulse,
            .09*Math.cos(j*3+time*4),(.44+.12*Math.sin(j+time*5)+pulse*.12)*open*close)
    }
    // A loose curtain of fine, tilted sword streaks runs between salvos.
    for(let i=0;i<41;i++){
        const y=(time*2.23+hash(i))%1,x=24+hash(i+50)*272
        const height=22+53*hash(i+5)
        part(2,x+8-y*13,67+y*(142+hash(i+12)*66),5+4*hash(i),height,.085,
            open*close*Math.sin(y*Math.PI)*.58)
    }
    for(let k=0;k<beats.length;k++){
        const hit=beats[k],last=k===beats.length-1,n=last?13:9
        for(let j=0;j<n;j++){
            const u=(2*j+1)/n-1,seed=k*33+j+1,dx=u*134+hash(seed)*10-5
            const depth=(hash(seed+40)-.5)*143*Math.sqrt(1-u*u)
            const x=X+dx,y=Y+depth
            // The first wave spreads, the second crosses, then the two
            // flanks converge under the central dragon sword.
            const angle=[-.10,.15,-.08,.17][k]*u+.053*(k%2?-1:1)
            const elapsed=time-hit-.064*(k===0?Math.abs(u):k===1?u:-Math.abs(u))
            const flight=.15+hash(seed+50)*.075
            if(elapsed< -flight||elapsed>.28)continue
            const a=unit(1+elapsed/flight),span=(y-68)*(1-a*a)
            const h=(77+hash(seed+24)*62)*(last?1.08:1)
            const age=unit(elapsed/.27)
            const alpha=ease(a*2)*(1-ease(age))*(depth>0?.95:.76)
            part(j%3===1?0:2,x+Math.sin(angle)*span,y-span,
                h*.26,h,angle,alpha)
            if(elapsed>=0){
                const bloom=ease(age*2.2)
                part(j%2?4:5,x,y,(24+36*bloom)*(j%2?.74:1),28+14*bloom,0,(1-age)*.95)
                flecks(x,y,age,23+hash(seed)*24,seed,5)
            }
        }
    }
    // Hold a clearly readable hilt for the last strike. The tip runs down
    // the centre of the same field rather than aiming at the caster.
    const d=time-beats[beats.length-1],rise=ease((d+.4)/.18),fall=unit(1+d/.18)
    if(rise>0){
        const fade=unit(d/.41),y=Y-135*(1-fall*fall*fall)
        part(1,X,y,85+24*fall,155+75*fall,0,rise*(1-ease(fade*.85)))
        if(d>=0){
            part(5,X,Y,126+165*ease(fade*1.9),80+40*fade,0,1-fade)
            part(4,X,Y,126+44*fade,157+64*fade,0,1-ease(fade))
            flecks(X,Y,fade,129,773,25)
        }
    }
}
