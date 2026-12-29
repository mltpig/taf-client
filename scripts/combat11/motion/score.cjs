// Local paper coordinates, +x forward, y=0 ground. Timing between clips is
// driven exclusively by MR8. These are drawing keys within one illustrated cel strip.
// Shen: pelvis x/y, spine pitch, front ankle x/y, rear toe x/y,
// sword hand x/y, blade angle, off-hand x/y, fabric lift, head pitch, sheath insertion.
const ready=[0,-132,3,20,0,-25,0,45,-126,61,12,-137,0,0,0]
const coil=[-15,-111,-8,41,-7,-41,0,-42,-131,118,36,-143,18,-6,0]
const draw=[-13,-84,24,51,0,-61,0,-66,-107,152,72,-84,38,9,0]
const low=[7,-85,38,82,0,-89,0,91,-83,36,-65,-138,60,14,0]
const sweep=[6,-107,19,82,0,-98,0,104,-154,13,-58,-176,50,5,0]
const rise=[4,-105,11,76,0,-81,0,85,-114,-19,-68,-128,42,-11,0]
const high=[9,-121,2,78,0,-84,0,77,-204,-52,-68,-135,54,-14,0]
const point=[6,-88,35,100,0,-113,0,125,-125,0,-55,-125,68,9,0]
const pull=[-13,-104,-8,63,0,-57,0,14,-139,4,68,-149,33,-4,0]
const settle=[-7,-113,6,42,0,-37,-11,60,-123,34,6,-130,16,7,0]
const turn=[0,-114,-5,37,-12,-42,0,48,-174,-71,-63,-134,23,-7,0]
const sink=[-9,-83,28,50,0,-60,0,17,-110,161,6,-108,32,17,1]
const cuts=[
    [9,-84,39,99,0,-110,0,105,-94,-25,-43,-146,69,11,0],
    [7,-106,13,82,0,-84,0,104,-171,23,-69,-127,55,-4,0],
    [4,-101,17,80,-22,-81,0,-80,-164,177,75,-120,67,-3,0],
    [-5,-82,28,71,0,-117,0,-79,-116,179,85,-105,58,8,0]
]
const sheathe=[-6,-116,8,38,0,-47,0,81,-162,156,1,-125,35,12,.2]
const close=[-3,-124,6,26,0,-33,0,24,-133,160,10,-128,21,8,1]
const still=[1,-132,-2,18,0,-23,0,28,-138,160,14,-133,4,0,1]
// Lu: pelvis x/y, spine pitch, front sole x/y, rear sole x/y, centre of
// the two grips x/y, rigid haft angle, loose scarf lift, head pitch, grip spacing.
const home=[0,-120,0,29,0,-26,0,-52,-115,92,0,1,0]
const lift=[-11,-101,15,43,-20,-33,0,19,-120,48,8,8,29]
const intercept=[9,-98,20,76,0,-59,0,80,-131,-64,28,9,49]
const brace=[-4,-88,22,74,0,-61,0,64,-115,-77,36,16,53]
const firm=[0,-91,18,74,0,-61,0,69,-117,-73,16,7,52]
const rock=[-9,-86,8,74,0,-66,0,56,-106,-47,10,-5,49]
const recoil=[-20,-92,-22,41,-11,-70,0,22,-114,23,-26,-23,30]
const knee=[-17,-80,24,53,0,-61,0,55,-100,71,-13,31,12]
const plant=[-9,-103,13,52,0,-39,-8,33,-105,61,20,17,37]

function strip(...keys){
    const cells=[]
    for(let i=1;i<keys.length;i++){
        const [start,a]=keys[i-1], [end,b]=keys[i]
        for(let step=start;step<end;step++){
            const k=(step-start)/(end-start)
            cells.push(a.map((v,j)=>v+(b[j]-v)*k))
        }
    }
    return [...cells,keys.at(-1)[1]]
}
const shen={
    sweepIn:strip([0,ready],[3,coil],[6,draw],[8,[7,-96,31,82,0,-89,0,32,-126,79,-61,-109,55,14,0]],[10,sweep]),
    sweepOut:strip([0,sweep],[2,low],[4,low],[7,settle],[10,ready]),
    riseIn:strip([0,ready],[3,settle],[5,[0,-79,36,55,-8,-62,0,45,-65,31,-55,-89,21,14,0]],[8,low],[10,rise]),
    riseOut:strip([0,rise],[2,high],[4,high],[6,turn],[9,settle],[10,ready]),
    thrustIn:strip([0,ready],[3,pull],[6,pull],[8,[0,-102,25,91,-13,-84,0,68,-136,0,3,-154,52,4,0]],[10,point]),
    thrustOut:strip([0,point],[2,point],[5,pull],[8,settle],[10,ready]),
    rainIn:strip([0,ready],[3,settle],[5,sheathe],[7,close],[10,sink],[12,sink],[13,[2,-86,35,60,-12,-73,0,54,-126,86,-15,-117,60,14,0]],
        [14,[4,-76,39,65,-21,-88,0,79,-82,29,-43,-113,76,12,0]],[16,cuts[0]]),
    rain1:strip([0,cuts[0]],[2,high],[4,cuts[1]]),
    rain2:strip([0,cuts[1]],[2,[8,-84,31,59,-28,-101,0,13,-117,96,72,-100,76,14,0]],[4,cuts[2]]),
    rain3:strip([0,cuts[2]],[2,[3,-114,6,73,0,-96,0,-70,-172,218,78,-156,51,-5,0]],[4,cuts[3]]),
    rainOut:strip([0,cuts[3]],[2,[-7,-101,21,58,0,-84,0,20,-132,151,4,-129,48,14,0]],[4,sheathe],[7,close],[9,still],[11,still])
}
// A lethal hit can shorten a cast. Recover from the actual last cut.
for(let i=0;i<3;i++)shen['rainOut'+(i+1)]=strip([0,cuts[i]],[2,i===2?shen.rainOut[2]:settle],[4,sheathe],[7,close],[9,still],[11,still])
const lu={
    step:strip([0,home],[3,lift],[6,[0,-112,18,71,-11,-46,0,68,-130,-29,27,1,42]],[9,intercept]),
    lock:strip([0,brace],[1,brace],[3,firm],[5,firm]),
    guard:strip([0,intercept],[2,rock],[4,firm],[5,firm]),
    hurt:strip([0,home],[1,[-10,-110,-14,29,0,-52,0,-19,-103,62,10,-16,16]],[3,recoil],[5,knee]),
    crack:strip([0,brace],[1,rock],[3,[-18,-83,-10,62,0,-74,0,46,-92,-18,-20,-18,51]],[5,knee]),
    recover:strip([0,firm],[2,plant],[4,lift],[7,home]),
    stand:strip([0,knee],[2,plant],[4,lift],[7,home])
}

// Whole-figure exposure sheets, in art units above the sole. Each entry is
// a complete re-drawing of the wrist, arm, blade and tassel. Reversed cuts
// near the side of the stage use the across-body posture, with a bent elbow.
const contacts={
    sweepIn:[123.7,124.8,127.1,128.2,131,131.8,138,140.9,144.8],
    riseIn:[123.7,124.8,127.1,128.3,131,131.8,138,140.9,144.8],
    thrustIn:[112.9,124.8,128.2,131.8,140.9,144.8],
    rainIn:[115,123.7,124.8,127.1,131.8,138],
    rain1:[117,123.7,124.8,125.8,127.1,129.4,131.8,138],
    rain2:[103.2,106.1,117,124.8,125.8,129.4,131.8],
    rain3:[117,124.8,125.8,129.4,131.8,133.5,134.2,137.2,138]
}
function contactPose(key,height,cross){
    const p=shen[key].at(-1).slice()
    const reverse=key==='rain2'||key==='rain3'
    const delta=Math.asin((-height-p[8])/111)
    p[9]=reverse?180-delta*180/Math.PI:delta*180/Math.PI
    if(cross)p[7]=111*Math.cos(delta)-88
    return p
}
for(const [key,heights] of Object.entries(contacts)){
    shen[key+'Aim']=heights.map(y=>contactPose(key,y,false))
    if(key==='rain2'||key==='rain3')shen[key+'Close']=heights.map(y=>contactPose(key,y,true))
}
module.exports={shen,lu}
