// Shen Zhaohong. Her peony sleeve is painted across the overskirt in the
// resting pose. Separate those layers at the ivory seam, fill the revealed
// lining and let the sleeve lag behind the free wrist.
module.exports=function shen(brush,p,n){
    const {c,at,path,line,body,part,link,stance,towards,add,mix,dist,unit,skin,cream}=brush
    const {hip,hip0,tilt,torso,key,step,weight}=stance(p,n,118,[155,110],-132)
    const grip=key(7,178,150),off=key(10,148,120),wind=p[12]
    const [toe,heel]=step(141,347,136)
    const direction=mix(69,p[9],weight),red='#b1322b',black='#302123'
    const blade=111*unit
    // Bring the point up to the toe line on the low preparation.
    grip[1]=Math.min(grip[1],-4-blade*Math.sin(direction*Math.PI/180))
    for(const [sole,s] of [[heel,-1],[toe,1]]){
        const knee=towards(hip,sole,.48)
        knee[0]+=weight*(s>0?31:12)
        link(hip,knee,d=>{
            path('M-5 -21L'+[d+12,-23,d+12,19,-5,19]+'Z',black)
            line('M-2 -13L'+[d,-18],cream,2)
        })
        link(knee,[sole[0]-s*7,sole[1]-13],d=>{
            path('M-8 -14Q-16 5 -4 15L'+[d,10,d,-10]+'Z',skin)
            path('M-8 -19L'+[d*.6,-12,d*.51,13,-8,21]+'Z',black)
            line('M-4 -14L'+[d*.52,-9,d*.45,12],cream,3)
        })
        at(sole,0,()=>{
            c.scale(s,1)
            path('M-16 -19Q-9 -23 -2 -14L17 -4Q18 0 10 0H-17Z',black)
            line('M-13 -16Q-6 -6 13 -3',cream,2.8)
        })
    }
    const drop=Math.min(1,(-hip[1]-5)/232)
    // Dark underskirt with its gold edging, visible only as the knee opens.
    at(hip,0,()=>{
        const dx=toe[0]-hip[0],h=-hip[1]
        path('M-22 -4Q-50 76 -113 '+(h*.76)+'Q-46 '+(h*.85)+' '+[dx*.64,h*.63]+'L'+[dx*.75+13,h*.45,10,1]+'Z',red)
        path('M-4 -2Q-30 70 -67 '+(h*.75)+'L'+[dx*.66,h*.61,dx*.70+12,h*.46,6,-2]+'Z',black)
        line('M6 5L'+[dx*.72+6,h*.45,dx*.59,h*.59,-46,h*.75],cream,3)
    })
    body('M136 113L145 115L145 138L163 138L179 269L173 312L132 323L73 348H22L28 280L53 279L93 223L123 201Z',
        hip0,hip,wind*.22+weight*6,1,drop)
    body('M151 138L170 135L173 202L185 298L121 312L143 223Z',hip0,hip,-weight*18,1,drop)
    at(hip,tilt,()=>{
        path('M-9 -2L6 1L18 42L2 36L-13 46Z',red)
        line('M-1 0L-8 38M3 3L14 39',cream,4)
    })
    const neck=torso(140,56)
    body('M0 20L75 34L104 33L107 48L99 103L58 190L45 235H0Z',[103,29],torso(103,29),wind*.44)
    function sleeve(s,g,front){
        const e=towards(s,g,.5)
        e[1]+=Math.max(0,1-dist(s,g)/130)*48+6
        e[0]+=(front?-1:1)*12
        link(s,e,d=>{
            path('M-5 -13Q18 -16 '+[d+5,-11,d+9,5,d,14]+'L-4 14Q-19 7 -5 -13Z',red)
            line('M13 -13Q8 4 15 14M24 -13Q20 0 26 14',cream,2.8)
        })
        link(e,g,d=>{
            path('M-10 -10Q-4 -17 '+[d+1,-8]+'L'+[d,8]+'Q-7 17 -10 6Z',red)
            line('M'+[d-9,-9,d-13,9],cream,3)
        })
        if(front){
            // The cuff retains the original flower and follows the elbow,
            // not the angle of the sword.
            const cuff=towards(e,g,.84)
            const fall=Math.min(1,(-cuff[1]-8)/157)
            body('M118 109L130 112L143 115L118 231L56 275L36 262L63 188L76 168L68 156Z',
                [140,118],cuff,wind*.16,1,fall)
            body('M145 115Q163 115 166 136L159 137L144 125Z',[146,119],g,weight*104)
        }else{
            at(towards(e,g,.78),wind*.22,()=>{
                const h=Math.max(34,Math.min(112,-g[1]-6))
                c.scale(.76,.45+.47*weight)
                path('M-12 -7L15 0Q5 42 '+[-32,h,-57,h*.8,-12,-7]+'Z',black)
                path('M-10 -4L-3 -2Q-7 36 '+[-29,h-9,-47,h*.8,-10,-4]+'Z',red)
                line('M11 4Q8 42 '+[-32,h-4],cream,3)
                line('M-6 5Q-12 40 '+[-31,h-15],cream,2)
            })
        }
    }
    sleeve(torso(162,80),grip,false)
    body('M108 32L144 27L154 64L176 72L170 114L148 118L141 113L118 87Z',hip0,hip,tilt)
    body('M75 0H160V54H147L131 65L113 57L98 36L76 42Z',[140,56],neck,p[13])
    sleeve(torso(124,86),off,true)
    // The suspended silk is not rigidly attached to the direction of cut.
    const knot=add(grip,direction+23,27)
    part('sword','M10 39H19L26 117H3Z',[14,41],knot,wind*.72)
    part('sword','M3 1L18 0L25 21L33 33L26 45L69 151L62 153L20 51L4 40L8 27Z',
        [13,15],grip,direction-69,1.10,1.12)
    return {grip,tip:add(grip,direction,blade)}
}
