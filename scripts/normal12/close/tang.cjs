// Tang Jingzhe. The folded arm and its gold cuff occupy h10029_fist.
// Reassemble the cloth covered by that arm, then key the two hands separately.
module.exports=function tang(brush,p,n,clip){
    const {c,at,path,line,body,part,link,stance,towards,add,mix,dist,unit,ink,skin,gold}=brush
    const {hip,hip0,tilt,torso,key,step,weight}=stance(p,n,93,[131,124],-132)
    const [toe,heel]=step(129,347,116)
    const grip=key(7,131,79),off=key(10,163,164),wind=p[12]
    const direction=mix(-68,p[9],weight)
    const lunge=Math.max(0,(p[7]-57)/68)
    hip[0]+=25*lunge
    grip[0]-=19*lunge
    off[0]+=70*lunge
    off[1]-=77*lunge
    const dark='#431f22',red='#b2292d'
    // Overlap the legs at rest. The kick pleat parts when she steps forward.
    for(const [sole,s] of [[heel,-1],[toe,1]]){
        const ankle=[sole[0]-s*5,sole[1]-12]
        const knee=towards(hip,ankle,.49)
        knee[0]+=(s===1?27:4)*weight
        link(hip,knee,d=>path('M-8 -16L'+[d,-14]+'q23 14 3 27L-7 19Z',s===1?skin:dark))
        link(knee,ankle,d=>{
            path('M-10 -10Q-18 0 -11 14L'+[d,8,d,-8]+'Z',s===1?skin:dark)
            path('M'+[d*.22,-15,d*.31,0,d*.22,14,d-7,11,d+5,8,d,-7]+'Z',dark)
            line('M'+[d*.27,-11,d*.36,0,d*.27,11,d-1,6],gold,2.4)
        })
        at(sole,0,()=>{
            c.scale(s,1)
            if(s===1)body('M121 284L133 280L130 309L139 333L141 348H124L115 327Z',[130,347],[0,0],-weight*6)
            else{
                path('M-16 -25L-1 -28L7 -11L21 -3L20 0H-19Z',dark)
                line('M-12 -19L-4 -7L17 -3M-13 -6L2 -17',gold,2.8)
            }
        })
    }
    const skirt=Math.min(1,(-hip[1]-3)/220)
    body('M141 122L163 202L186 201V322L148 296L142 228L129 179Z',hip0,hip,-weight*15,1,skirt)
    at(hip,0,()=>{
        c.scale(.45+.55*weight,1)
        path('M-21 7L14 7Q21 70 50 121Q-12 113 -72 145Z',dark)
        line('M-23 9Q-30 75 -58 137Q-8 109 43 116',gold,2.3)
        line('M-8 22Q-11 55 -25 101M-6 30Q6 72 27 95',red,3)
    })
    body('M111 150L147 115L156 182L132 228L107 324L69 348H0L18 280L99 208Z',
        hip0,hip,weight*10+wind*.13,1,skirt)
    // Wide red stole and its blossom follow the arm later than the fist.
    body('M94 102L113 105L107 234L21 315H0V189L70 157L82 130Z',[100,111],torso(100,111),wind*.25,1,skirt)
    function arm(s,g,far){
        const e=towards(s,g,.5)
        const folded=Math.max(0,1-dist(s,g)/119)
        e[0]+=(far?15:-11)*folded
        e[1]+=folded*64+6
        link(s,e,d=>{
            path('M-4 -14Q19 -17 '+[d+3,-9,d+9,-4,d,10]+'L0 14Q-23 11 -13 -7Z',skin)
            path('M9 -14Q15 0 8 14L21 13Q26 0 21 -13Z',gold)
            line('M12 12L16 0L12 -12M17 12L21 0L17 -12',ink,1.2)
        })
        link(e,g,d=>{
            path('M-6 -8Q1 -12 '+[d+2,-7,d+4,2,d+1,8]+'L0 10Q-17 4 -6 -8Z',skin)
            // The cuff has a diagonal seam. Follow the forearm, not the fist.
            part('fist','M25 41L43 18L55 25L38 49Z',[48,22],[d,0],57,1,1)
        })
    }
    function hand(g,a){
        part('fist','M42 18L40 8L49 0L60 5L59 19L53 25Z',[45,22],g,a+69,1.13,1.13)
    }
    arm(torso(128,84),off,true)
    if(weight<.6)body('M154 164Q165 151 178 182L178 199L161 198Z',[161,164],off,-weight*67)
    else hand(off,-56)
    const neck=torso(107,57)
    // Keep the neck in front of the ponytail as the torso leans.
    body('M0 0H52L81 35L96 48L77 90L72 111L77 127L60 129L64 149L59 151L46 147L51 161H0Z',
        [87,44],torso(87,44),wind*.53)
    at(hip,tilt,()=>{
        path('M-27 -43Q22 -55 17 -25L13 6H-20L-27 -20Z',red)
        line('M-22 -6L15 -22M-18 -3L15 -16',gold,3)
    })
    body('M96 65L104 44L114 48L126 61L133 86L104 96L111 113L143 95L155 125L143 154L113 150L94 111L87 76Z',
        hip0,hip,tilt)
    body('M51 0H134V57H116L111 62L93 57L79 34L65 46L50 41Z',[107,57],neck,p[13])
    arm(torso(98,81),grip,false)
    const palm=clip==='fistReturn'&&n>3&&n<20
    if(palm)at(grip,direction,()=>{
        path('M-5 -8L9 -10L39 -7Q44 -5 38 -2L33 -2L41 3Q42 8 34 7L22 6L31 14Q31 19 24 16L4 9L-5 8Z',skin)
        line('M14 -4L36 -2M14 1L35 3M10 8L16 2','#ba7960',1.6)
    })
    else hand(grip,direction)
    return {grip,tip:add(grip,direction,(palm?10:17)*unit)}
}
