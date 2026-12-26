import {clamp,ease,InkScene} from "./HuntInk"

// Positive chapter numbers in this file. They are neither duel hero IDs
// nor raid skin IDs. Each beat has its own carry, lift and shoulder turn.
type Force=[number,number,number]
type Score={
    lead:[number,number,number,number] // body 1,2 and spell 0,1 (ms before first contact)
    strokes:[number,number,number] // poses 4,5,6 in fractions of the full attack
    force:Force[]
    stops:number[]
}
export const moves:Record<number,Score>={
    3:{lead:[388,225,203,102],strokes:[.26,.64,1],force:[[23,-8,9],[13,39,16]],stops:[57,94]},
    4:{lead:[402,303,141,77],strokes:[.13,.47,1],force:[[16,13,5],[5,-24,12]],stops:[42,101]},
    7:{lead:[366,197,226,99],strokes:[.33,.66,1],force:[[19,-5,8],[-7,11,-6],[-18,6,-7],[26,23,15]],stops:[37,21,46,73]},
    9:{lead:[348,242,392,217],strokes:[.24,.50,.94],force:[[-11,3,-6],[-5,18,-8],[33,10,12]],stops:[32,62,80]},
    10:{lead:[408,284,191,82],strokes:[.50,.72,1],force:[[13,-8,5],[29,12,13],[6,-32,15]],stops:[50,46,92]},
    11:{lead:[327,157,173,72],strokes:[.25,.5,.87],force:[[5,2,3],[8,9,7],[3,-6,-5],[11,8,8],[22,18,14]],stops:[19,23,26,60]},
    12:{lead:[374,249,301,184],strokes:[.28,.66,1],force:[[10,7,3],[9,-8,6],[-4,4,-5],[17,-18,11]],stops:[28,17,25,61]},
    13:{lead:[351,209,259,153],strokes:[.37,.53,1],force:[[11,-6,6],[31,2,13],[23,30,17]],stops:[37,73,82]},
    14:{lead:[377,238,312,126],strokes:[.33,.71,1],force:[[-21,8,-9],[25,-17,14]],stops:[48,89]},
    15:{lead:[351,221,281,130],strokes:[.31,.58,1],force:[[9,9,3],[3,18,-4],[22,23,7],[15,-13,13]],stops:[22,24,42,69]},
    16:{lead:[412,261,253,112],strokes:[.23,.50,.97],force:[[7,14,6],[-11,2,-9],[21,17,11]],stops:[39,30,71]},
    17:{lead:[338,184,236,147],strokes:[.38,.8,1],force:[[-26,5,-7],[5,-22,11]],stops:[58,98]},
    18:{lead:[359,253,250,137],strokes:[.20,.60,1],force:[[2,-7,4],[8,-4,6],[-5,1,-6],[6,-10,6],[-9,4,-5],[12,-16,13]],stops:[19,21,30,64]},
    19:{lead:[408,175,192,94],strokes:[.24,.50,.89],force:[[11,4,6],[-10,10,-5],[12,-2,7],[-7,9,-3],[7,-20,11]],stops:[15,18,24,54]},
    20:{lead:[382,215,340,180],strokes:[.30,.57,1],force:[[2,12,4],[-8,18,-6],[16,32,10]],stops:[26,44,71]},
    21:{lead:[352,236,438,295],strokes:[.27,.54,1],force:[[-18,26,-8],[21,-19,12]],stops:[44,100]},
    22:{lead:[414,223,236,121],strokes:[.25,.49,.95],force:[[8,2,4],[-14,11,-7],[11,0,6],[-9,5,-5],[28,7,12]],stops:[28,18,34,66]},
    23:{lead:[390,232,364,166],strokes:[.28,.53,.92],force:[[8,-5,3],[3,13,-6],[11,36,13]],stops:[43,49,87]},
    24:{lead:[355,261,247,98],strokes:[.34,.68,1],force:[[-13,8,-5],[18,19,6],[10,11,5],[15,-23,13]],stops:[24,32,48,80]},
    25:{lead:[398,169,298,168],strokes:[.18,.52,1],force:[[6,6,3],[-4,3,-4],[7,-7,6],[5,9,-4],[-7,-5,4],[24,-3,14]],stops:[21,23,33,75]},
    26:{lead:[328,175,381,200],strokes:[.36,.72,1],force:[[-27,15,-9],[9,-30,17]],stops:[67,107]},
    27:{lead:[426,283,225,120],strokes:[.22,.59,1],force:[[6,9,3],[-6,12,-3],[8,16,6],[-8,4,-5],[4,9,3],[18,-16,11]],stops:[22,28,23,66]},
    28:{lead:[403,232,305,137],strokes:[.33,.67,1],force:[[4,15,4],[12,10,8],[-8,16,-6],[24,-15,14]],stops:[39,30,49,85]},
    29:{lead:[390,240,306,154],strokes:[.27,.52,.91],force:[[9,-5,4],[-14,12,-5],[36,4,16]],stops:[47,54,81]},
    30:{lead:[404,289,424,214],strokes:[.26,.55,1],force:[[5,-6,6],[7,-3,4],[13,19,8],[-4,7,-6],[14,-28,13]],stops:[20,25,40,92]}
}

// Map the server's uneven hit times onto a complete movement. A knockout
// freezes the last delivered drawing and returns without the missing blows.
export function sample(s:InkScene){
    const m=moves[s.id],{age,end,index,hits}=s
    const short=hits.length<m.force.length
    const [a,b,c,d]=m.lead
    const gap=hits[index+1]-hits[index]
    const beat=index<0?0:(index+(gap>0?s.dt/gap:0))/(m.force.length-1)
    const [second,third,fourth]=m.strokes
    let pose=age< -a?0:age< -b?1:age<0?2:beat<second?3:beat<third?4:beat<fourth?5:6
    let spell=age< -c?-1:age< -d?0:age<0?1:beat<second?2:beat<third?3:beat<fourth?4:5
    if(end>=0&&!short){
        if(end>=52)spell=6
        if(end>=113)spell=7
    }
    if(end>=126)pose=7
    const fade=1-ease((end-(short?22:150))/(short?89:82))
    return {pose,spell,beat,fade,short}
}

// All distances are in standing heights. dx runs toward the defender.
// Ground and altitude are separate so a lunging monster's shadow stays on
// its lane. Individual release points are tied to the paintings, not ticks.
export function path(s:InkScene,beat:number){
    const {age,end,id}=s
    const run=(ms:number)=>ease(1+age/ms)
    const through=(ms:number)=>run(ms)*(1-ease((end-60)/166))
    const arc=(t:number)=>4*t*(1-t)
    const wave=Math.sin(beat*Math.PI),turn=Math.sin(beat*2*Math.PI)
    const leave=1-ease((end-48)/158)
    let step=0,reach=0,lift=0,dx=0,trail=1,curve=0
    let width=2.35,base=0,offset=0,anchor=.5,behind=false,vertical=.5
    switch(id){
        case 3: // 当康 ploughs a furrow, then scoops the harvest upward.
            step=through(182);reach=.78;dx=-.19*arc(run(402))
            trail=run(203);width=2.62;behind=true;vertical=0;base=-.05
            break
        case 4: // 旋龟 ricochets off the shell rim before the heavy landing.
            step=through(278);reach=.68;lift=.34*arc(run(278))+.74*wave
            width=2.84;vertical=0;base=-.11;behind=true
            break
        case 7: // 穷奇 dives from above and hooks its prey on the way out.
            step=through(205);reach=.80;lift=.92*arc(run(205))
            dx=.18*turn;lift+=.26*beat*leave;behind=age<0||beat>.52&&beat<.93
            width=2.19;vertical=.48
            break
        case 9: // 烛龙's eyelid splits, dawn opens behind the target.
            dx=.17*run(192)*leave;trail=run(366);curve=.60
            width=2.88;vertical=.59;behind=true
            break
        case 10: // 朱厌 leads on knuckles and ends with a double heel drop.
            step=through(184);reach=.77;lift=beat>.50?1.06*arc(2*beat-1):0
            dx=.16*wave;vertical=.06;width=2.65;behind=beat<.5||beat>.86
            break
        case 11: // 狰 braces, turns broadside and whips five tails over the ridge.
            step=through(149);reach=.91;dx=-.15*turn;offset=.19*turn
            width=2.39;behind=beat<.95;vertical=.14
            break
        case 12: // 蛊雕 folds, climbs, then drives its scream down through the cloud.
            lift=.82*run(333)*leave;dx=.23*arc(run(281))+.19*wave
            trail=run(292);curve=.94;vertical=.47;width=2.23
            break
        case 13: // 驳 breaks the crossed halberds with its horn, then rears.
            step=through(208);reach=.65;lift=.44*arc(run(208))
            dx=.23*wave;vertical=.15;width=2.21;behind=beat<.46
            break
        case 14: // 猰貐 draws a wisp back from the opponent into its fangs.
            step=through(172);reach=1.18;dx=-.22*wave
            offset=-.73*wave;vertical=.45;width=1.94
            break
        case 15: // 蠃鱼 loops over a crest that breaks like a pair of wings.
            lift=.69*arc(run(351))+.48*wave
            trail=run(259);curve=-.45;vertical=.07;width=2.83;behind=true
            break
        case 16: // 赤鱬 darts up through a reflected scale; two wakes part.
            dx=.43*run(157)*leave;lift=.52*run(214)*leave-.30*turn
            trail=run(247);curve=.28;vertical=.10;width=2.61;behind=true
            break
        case 17: // 巴蛇 uncoils; the aperture closes around its victim.
            step=through(171);reach=.99;dx=.25*wave;offset=-.17*wave
            width=2.38;behind=beat<.89;vertical=.49
            break
        case 18: // 相柳 poisons three points before the ribs close.
            dx=.13*turn;trail=run(240);curve=.95
            offset=.28*turn;width=2.46;vertical=.09;behind=beat>.36
            break
        case 19: // 狌狌 vaults past the seat and reverses with a backhand.
            step=through(189);reach=.62;lift=.55*arc(run(189))+.44*wave
            dx=1.31*wave;offset=-.3*turn;width=2.06;vertical=.18
            break
        case 20: // 鹿蜀 sustains a rising ribbon of breath.
            lift=.28*arc(run(239));dx=-.09*wave;trail=run(331)
            curve=.38;vertical=.12+.26*beat;width=2.36;behind=true
            break
        case 21: // 天狗 springs up at a moon that sinks into its jaws.
            step=through(242);reach=.79;lift=1.28*arc(run(242))+.30*run(242)*leave
            width=2.19;vertical=.53+.46*(1-run(326))+.24*(1-beat);behind=true
            break
        case 22: // 讙 sends sound out and back; the returning cone hits point first.
            dx=.21*turn;trail=run(230);curve=.16
            offset=-.66*wave;width=2.14;vertical=.53
            if(beat>=.9)anchor=.17
            break
        case 23: // 肥遗's downstroke dries the ground from below.
            lift=(.58*run(306)+.25*wave)*leave;vertical=.02;width=2.58;behind=true
            break
        case 24: // 长右 hauls the tide on its chain, then claps it shut.
            step=through(233);reach=1.02;dx=.18*turn;trail=run(208)
            width=2.83;vertical=.03;behind=beat<.86||end>28
            break
        case 25: // 酸与 opens all eyes on a suspended six-spoke wheel.
            lift=.44*run(173)*leave+.25*wave;trail=run(296);curve=.48
            width=2.24;vertical=.52;behind=beat<.94
            break
        case 26: // 狍鸮 swallows a mountain, the jaws crush its silhouette.
            step=through(160);reach=1.17;dx=-.26*wave
            offset=-.51*wave;vertical=.22+.28*beat;width=2.47;behind=beat<.93
            break
        case 27: // 帝江 dances on six alternate downbeats.
            lift=.39*arc(run(275))+.27*Math.abs(Math.sin(5*Math.PI*beat))
            dx=.23*Math.sin(3*Math.PI*beat);trail=run(209);curve=.72
            width=2.13;vertical=.14;behind=true
            break
        case 28: // 陆吾 plants a paw and raises ranks of striped Kunlun peaks.
            step=through(214);reach=.92;lift=.18*arc(run(214));dx=.16*turn
            width=2.94;vertical=.08;behind=true
            break
        case 29: // 开明兽 parts the double doors, then its masks fire through them.
            step=through(254);reach=1.36;dx=.32*wave
            width=2.43;vertical=.49;behind=beat<.94||end>40
            break
        case 30: // 应龙 sails upwind; rain, breaker and bolt arrive on different beats.
            lift=(.91*run(324)-.27*turn)*leave;dx=(.38+.54*beat)*run(237)*leave
            trail=run(400);curve=1.16;vertical=.07;width=2.96;behind=true
            break
    }
    // A shortened report can stop at the apex of a jump or on the far
    // side of a pass. Bring those offsets home without another attack.
    if(s.hits.length<moves[id].force.length){
        dx*=leave
        lift*=leave
    }
    return {step,reach,lift,dx,trail,curve,width,base,offset,anchor,behind,vertical}
}
