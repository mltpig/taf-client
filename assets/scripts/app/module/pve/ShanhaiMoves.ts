import {clamp,ease,InkScene} from "./HuntInk"

// Positive chapter numbers in this file. They are neither duel hero IDs
// nor raid skin IDs. Each beat has its own carry, lift and shoulder turn.
type Force=[number,number,number]
type Score={
    lead:[number,number,number,number] // body 1,2 and spell 0,1 (ms before first contact)
    strokes:[number,number,number] // poses 4,5,6 in fractions of the full attack
    force:Force[]
    stops:number[]
    insert?:Record<number,number> // contact index -> extra pose/impact pair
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
    30:{lead:[404,289,424,214],strokes:[.26,.55,1],force:[[5,-6,6],[7,-3,4],[13,19,8],[-4,7,-6],[14,-28,13]],stops:[20,25,40,92]},
    31:{lead:[416,228,217,92],strokes:[.33,.65,.99],force:[[26,7,9],[-16,13,-11],[13,-31,16]],stops:[58,32,97]},
    32:{lead:[370,247,313,149],strokes:[.27,.61,.95],force:[[-9,6,-7],[8,12,6],[-12,-7,-9],[-24,9,-12]],stops:[29,25,39,81]},
    33:{lead:[402,216,280,155],strokes:[.32,.59,.91],force:[[7,13,4],[12,-9,8],[-5,-12,-4],[15,-26,15]],stops:[27,42,31,83]},
    34:{lead:[412,144,173,69],strokes:[.22,.56,.94],force:[[21,19,11],[-22,-13,-13]],stops:[63,91]},
    35:{insert:{2:0},lead:[386,271,334,180],strokes:[.23,.49,.93],force:[[5,10,4],[-7,12,-4],[9,14,7],[-11,9,-8],[14,34,13]],stops:[21,17,23,29,80]},
    36:{lead:[385,179,238,127],strokes:[.24,.48,.90],force:[[8,-14,6],[14,-19,10],[34,8,16]],stops:[45,56,88]},
    37:{insert:{2:1,3:2},lead:[349,171,262,98],strokes:[.19,.39,.96],force:[[7,-8,3],[7,-5,3],[5,10,-6],[8,9,7],[12,4,9],[32,14,14]],stops:[20,15,23,16,29,73]},
    38:{lead:[425,208,224,90],strokes:[.21,.47,.92],force:[[24,4,9],[9,14,-7],[18,35,14]],stops:[52,31,96]},
    39:{lead:[394,245,192,74],strokes:[.25,.62,.98],force:[[34,14,12],[7,-38,18]],stops:[69,111]},
    40:{lead:[401,231,326,158],strokes:[.24,.56,.93],force:[[19,7,10],[-14,15,-8],[11,12,6],[24,-22,15]],stops:[43,35,29,88]},
    41:{lead:[434,124,175,57],strokes:[.31,.69,.98],force:[[24,-4,12],[-12,29,-14]],stops:[39,109]},
    42:{lead:[371,209,226,115],strokes:[.34,.50,.95],force:[[13,22,6],[-12,8,-8],[17,-29,17]],stops:[41,26,92]},
    43:{insert:{2:3},lead:[388,252,325,202],strokes:[.22,.46,.94],force:[[-6,8,-3],[9,-5,7],[-14,9,-6],[9,-9,8],[-25,-13,-14]],stops:[24,21,32,28,93]},
    44:{lead:[419,230,195,83],strokes:[.32,.58,.89],force:[[6,-19,9],[10,-8,-5],[22,28,12]],stops:[65,27,91]},
    45:{lead:[401,281,359,195],strokes:[.30,.65,.92],force:[[11,3,6],[-7,8,-6],[15,-13,8],[25,18,13]],stops:[25,36,46,72]},
    46:{lead:[399,242,254,106],strokes:[.31,.61,.97],force:[[21,3,9],[10,21,8],[4,11,-5],[21,-28,15]],stops:[46,39,27,95]},
    47:{lead:[421,265,340,176],strokes:[.28,.49,.91],force:[[9,19,8],[-18,-7,-11],[3,-34,13]],stops:[35,60,102]},
    48:{insert:{3:4},lead:[388,215,242,93],strokes:[.24,.49,.96],force:[[8,7,6],[-9,5,-5],[10,9,7],[-12,7,-6],[19,-33,17]],stops:[32,24,33,23,103]},
    49:{lead:[408,250,335,153],strokes:[.29,.60,.96],force:[[18,7,6],[9,17,8],[-12,12,-8],[26,-17,14]],stops:[40,45,31,88]},
    50:{insert:{3:5},lead:[432,267,388,198],strokes:[.21,.48,.98],force:[[14,-8,8],[-12,11,-7],[8,-12,6],[-17,6,-11],[39,16,18]],stops:[39,32,33,51,115]}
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
    const pair=m.insert?.[index]
    if(pair!=null)pose=spell=8+pair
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
        case 31: // 虎蛟，咬住、回绞，再以尾鳍斩落。
            step=through(201);reach=.86;lift=.46*arc(run(201))+.19*wave
            dx=-.31*wave;offset=-.20*wave;vertical=.46*(1-beat)
            width=2.47;behind=age>=0
            break
        case 32: // 猼訑，背目牵出钩索，收紧时将猎物拖回。
            dx=(.26*run(183)-.44*beat)*leave;trail=run(302);curve=.24
            width=2.14;offset=-.38*beat;vertical=.55;behind=age>=0
            break
        case 33: // 颙，翼下露目，击穿地皮后四日齐落。
            lift=(.58*run(323)+.21*wave)*leave;dx=.19*wave
            trail=run(272);curve=.85;vertical=.03;width=2.54;behind=true
            break
        case 34: // 类，双爪交错掠过同一处，回身抓落。
            step=through(133);reach=.73;dx=1.12*wave
            lift=.43*arc(run(133))+.55*wave;offset=.16*turn
            width=2.07;behind=beat>.19&&beat<.91
            break
        case 35: // 凤凰，五色翎由低向高，合成一面羽冠。
            lift=(.35*run(271)+.53*wave)*leave;dx=.28*turn
            trail=run(334);curve=.51;vertical=.20+.37*beat
            width=2.52;behind=age>=0
            break
        case 36: // 凫徯，左右足递踏，最后一次啸声送出征矛。
            lift=.27*arc(run(179))+.18*Math.max(0,turn);dx=.24*beat*leave
            trail=run(238);curve=-.29;vertical=.15+.28*beat
            width=2.4;behind=beat<.8
            break
        case 37: // 毫彘，扬背两轮攒射，最后一簇刺穿山石。
            dx=-.16*run(163)*leave-.11*Math.sin(4*Math.PI*beat)
            trail=run(255);curve=.39;offset=.25*turn
            vertical=.52-.32*beat;width=2.47;behind=age>=0
            break
        case 38: // 狡，角尖贴地冲阵，锁颈后向上挑。
            step=through(192);reach=.80;dx=.22*wave-.23*arc(run(380))
            lift=.36*beat*beat*leave;vertical=.03+.31*beat
            width=2.45;behind=age>=0
            break
        case 39: // 数斯，横踢后收膝腾空，双足落在裂口上。
            step=through(222);reach=.72;dx=.46*beat*leave
            lift=.73*arc(run(222))+1.05*wave+.37*run(222)*(1-beat)
            width=2.44;vertical=.55*(1-beat);behind=age>=0
            break
        case 40: // 英招，掠过上空再俯冲，四面旗锋交汇。
            step=through(220);reach=.98;dx=.37*turn;lift=.84*arc(run(220))+.63*wave
            trail=run(309);curve=.70;offset=.18*turn
            width=2.72;behind=age>=0
            break
        case 41: // 孟极，低伏骤起，第二击直取咽喉。
            step=through(122);reach=.77;dx=-.22*arc(run(423))+.36*wave
            lift=.27*arc(run(122))+.22*beat*leave;vertical=.19+.45*beat
            width=2.12;behind=age>=0
            break
        case 42: // 耳鼠，以尾为轴滚过头顶，再向下扫。
            step=through(211);reach=.84;dx=.76*wave
            lift=.65*arc(run(211))+.74*wave;vertical=.29+.32*turn
            width=2.22;behind=beat>.22&&beat<.95
            break
        case 43: // 何罗鱼，多股水流绕着空心的涡口回卷。
            lift=.22*run(252)*leave+.17*wave;dx=-.21*wave
            trail=run(311);curve=-.28;offset=.23*turn-.23*beat
            width=2.61;vertical=.45;behind=age>=0
            break
        case 44: // 蜚，疫痕沿蹄印铺开，抬头挑起枯草。
            step=through(211);reach=1.01;dx=.30*wave
            lift=.24*arc(run(215));width=2.83;vertical=.01;behind=true
            break
        case 45: // 鸣蛇，双翼先后扇动击磬，碎片反向飞散。
            dx=.24*run(279)*leave+.14*turn;lift=.24*wave
            trail=run(351);curve=.44;offset=-.20*turn
            width=2.19;vertical=.51;behind=beat<.6
            break
        case 46: // 夫诸，角推潮头，前蹄抬到浪尖再砸下。
            step=through(245);reach=1.02;dx=.27*wave
            lift=.53*arc(run(245))+.39*wave;trail=run(249)
            width=2.96;vertical=.03;behind=true
            break
        case 47: // 化蛇，水渊先隆起，随后人声把潮压回地底。
            lift=.62*run(264)*(1-beat);dx=-.34*wave
            trail=run(323);curve=.29;offset=-.31*wave
            width=2.79;vertical=.04;base=-.08;behind=age>=0
            break
        case 48: // 雷神，两槌相错，末击并槌引落雷。
            dx=.14*Math.sin(4*Math.PI*beat);lift=.09*wave
            trail=run(238);curve=.33;vertical=.37*(1-beat)
            width=2.63;behind=age>=0
            break
        case 49: // 祝融，两道龙焰一低一高，交首时爆裂。
            dx=(.43*run(228)+.21*turn)*leave;lift=.26*wave
            trail=run(330);curve=-.26;vertical=.41-.29*turn
            width=2.74;behind=age>=0
            break
        case 50: // 西王母，抬袖出五枚长簪，啸声震碎金胜。
            dx=(.36*run(247)-.33*wave)*leave;trail=run(383)
            curve=1.04;offset=.23*turn;vertical=.63-.22*beat
            width=2.86;behind=beat<.22||beat>.91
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
