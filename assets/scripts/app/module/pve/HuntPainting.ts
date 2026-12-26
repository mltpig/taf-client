// Impulse at each *accent*, in local stage axes. Horizontal carry, vertical
// displacement and shoulder rotation are independent: a thread can pull
// the far shoulder back while the blade or the drum drives it away.
type Force=[number,number,number]
const response:Record<string,Force[]>={
    hammer:[[9,-16,4],[6,16,7],[2,9,-3],[23,-21,11]],
    needle:[[6,-2,4],[3,-4,-3],[5,1,4],[11,-6,7]],
    moon:[[8,2,6],[11,14,8],[3,21,-3],[19,-4,9]],
    wheel:[[12,-4,5],[15,9,8],[26,-11,14]],
    spear:[[13,2,8],[8,8,3],[14,16,6],[31,25,14]],
    seal:[[5,-14,-6]],frost:[[5,0,-3],[-4,3,5],[3,-4,-4],[11,13,7]],
    brush:[[20,-14,14]],arrow:[[9,3,5],[9,-4,5],[8,6,4],[24,7,11]],
    lance:[[19,3,10],[14,2,8],[8,1,4],[35,6,15]],
    halberd:[[7,8,6],[9,-4,-4],[10,-6,6],[16,-19,11]],
    mirror:[[-10,6,-6],[8,11,8],[-17,-5,-11]],sheath:[[27,2,16]],
    smoke:[[3,-5,4],[-5,4,-6],[4,-5,6],[6,-9,-7]],
    lotus:[[1,5,-3],[0,11,4],[2,16,-5],[7,27,9]],
    string:[[-12,12,-7],[9,1,8],[-13,18,-9],[16,-9,10]],
    fist:[[44,15,21]],lute:[[30,9,12]],
    tide:[[21,5,11],[7,-16,6],[26,22,13]],
    flood:[[7,10,3],[9,25,8],[23,13,14],[15,-12,6]],
    cinder:[[6,-5,5],[7,6,1],[6,-3,-3],[8,9,5],[21,-11,13]],
    thunder:[[11,24,7],[9,-18,12]],phantom:[[-11,12,-6],[-8,26,-3],[16,-9,12]]
}
export function impulse(art:string,beat:number){
    const row=response[art]
    return row&&row[Math.max(0,Math.min(beat,row.length-1))]
}

// Use the most recent accent of the flurry, including on a skipped frame.
// The three-beat mirror and the five feathers each keep every direction.
export function accentIndex(id:number,index:number,count:number){
    if(count<=4||id<0)return index
    if(index>=count-1)return 3
    if(index>=Math.round(2*(count-1)/3))return 2
    return index>=Math.round((count-1)/3)?1:0
}
