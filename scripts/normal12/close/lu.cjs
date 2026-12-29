// Lu Hengzhou. Cut points are local to h10015_body and h10015_hammer.
// The handle in the source is occluded by a hand: continue the short butt
// underneath the second grip before laying the two original fists on top.
module.exports=function lu(brush,p,n){
    const {c,at,path,line,body,part,link,stance,towards,add,mix,dist,unit,skin,gold}=brush
    const {hip,hip0,tilt,torso,key,step,weight}=stance(p,n,105,[130,125],-120)
    const [toe,heel]=step(165,346,110)
    const angle=mix(n>20&&p[9]>300?454:94,p[9],weight)
    const grip=key(7,52,151)
    grip[1]=Math.min(grip[1],-unit*(122*Math.sin(angle*Math.PI/180)+27*Math.abs(Math.cos(angle*Math.PI/180))))
    const span=p[12]*unit
    const near=add(grip,angle,-span*.5)
    const other=towards(torso(158,41),add(grip,angle,span*.5),weight)
    other[0]+=25*Math.sin(weight*Math.PI)
    const brown='#2d2320'
    for(const [sole,s] of [[heel,-1],[toe,1]]){
        const knee=towards(hip,sole,.55)
        knee[0]+=weight*(s<0?9:32)
        link(hip,knee,d=>{
            path('M-7 -22L'+[d+12,-25,d+22,24,-8,29]+'Z',brown)
            line('M0 -17L'+[d,-20],gold,2)
        })
        const ankle=[sole[0],sole[1]-14]
        link(knee,ankle,d=>{
            path('M-18 -23L'+[d-12,-17,d+2,-11,d,11,d-25,19,-10,24]+'Z',brown)
            line('M-12 -17L'+[d-7,-10,d-6,12,-9,19],gold,2.4)
            line('M-2 5L'+[d-8,4],gold,1.6)
        })
        at(sole,0,()=>{
            c.scale(s,1)
            body('M140 321L164 315Q166 329 190 341L170 348H141Z',[158,342],[0,0])
        })
    }
    // The black panel and ochre overskirt swing in opposite directions.
    const clothScale=Math.min(1,(-hip[1]-14)/198)
    body('M110 120L152 119L141 180L127 266L122 323L90 329L81 303L63 287L69 222Z',
        hip0,hip,weight*13+p[10]*.2,1,clothScale)
    body('M124 119L173 116L218 253L197 266L207 284L183 300L145 327L125 328L121 271L134 235Z',
        hip0,hip,-weight*12+p[10]*.08,1,clothScale)
    function arm(a,g,bias){
        const e=towards(a,g,.48)
        const curl=Math.max(0,1-dist(a,g)/135)
        const up=Math.min(1,Math.max(0,(g[1]-a[1])/69))
        e[0]+=bias*(13+21*curl-11*up)
        e[1]+=(12+43*curl)*(1-up)
        link(a,e,d=>{
            path('M-7 -21Q14 -26 25 -18L'+[d+7,-14,d+7,14]+'Q20 25 -8 20Q-30 12 -20 -9Z',skin)
            path('M-9 14Q9 21 21 12L'+[d+7,8,d+7,13]+'Q16 27 -9 14','#e6b497',null)
            line('M5 17Q19 11 20 -2M18 9L26 15')
        })
        link(e,g,d=>{
            path('M-12 12Q-22 -6 3 -14L'+[d,-10,d,10,5,15]+'Z',skin)
            path('M-2 -15Q1 -21 '+[d-5,-10,d-8,11,0,18]+'Z',brown)
            for(const t of [.17,.35,.74])line('M'+[d*t,-14]+'q6 13 0 28',gold,2.7)
        })
    }
    const crossing=weight<1||other[0]<hip[0]&&other[1]>hip[1]-76
    if(!crossing)arm(torso(153,72),other,1)
    body('M100 50L117 39L144 38L160 76L172 137L105 137L89 81Z',hip0,hip,tilt)
    const head=torso(127,42)
    body('M0 0H107V29L116 34L104 54L79 74L54 95H0Z',[103,30],torso(103,30),p[10]*.64+tilt*.2)
    body('M104 0L141 0L151 32L143 44L134 50L114 43L105 50Z',[127,42],head,p[11])
    if(crossing)arm(torso(153,72),other,1)
    arm(torso(95,71),near,-1)
    at(grip,angle,()=>{
        const end=span*.5+15
        path('M'+[-end,-8]+'H24V8H'+(-end)+'Z','#8a604b')
        line('M'+[4-end,-4]+'H25','#cc9370',1.7)
        line('M'+[4-end,-8]+'v16',gold,2)
    })
    part('hammer','M39 80L59 80L49 180L52 200L82 215V253H0V187H26Z',[49,65],grip,angle-94)
    for(const [g,rot] of [[other,mix(52,angle-(angle>300?454:94),weight)],[near,angle-94]]){
        part('hammer','M42 50Q56 49 69 61L66 78L49 76L36 67Z',[52,64],g,rot)
    }
    return {grip,tip:add(grip,angle,122*unit)}
}
