import type {InkScene} from "./HuntInk"

// Points are measured from the nominal cell, independent of any adjusted
// gutters. feet includes the landing projection of airborne poses. The
// first and last cels use the standing figure's height as the scale.
type Point=[number,number]
type Layout={height:number,feet:Point[],rows?:number[],cuts?:Record<number,number[]>}
type Strip=Layout&{marks:Point[],lead:number[],beats:number[],out:number[]}
export const strips:Record<number,Strip>={
    // Each hero owns a full 4 × 4 page. The last row holds reactions.
    // Five release marks follow the actual hand or weapon in cels 6–10.
    10002:{height:227.246,marks:[[294,141],[301,200],[298,204],[281,205],[271,190]],
        feet:[[218,247],[184,244],[208,247],[203,248],[185,248],[167,248],[154,248],[153,248],[156,248],[168,248],[212,247],[216,247],[220,247],[223,247],[221,247],[215,246]],
        lead:[-330,-241,-160,-49],beats:[1,2,3,3.66,4],out:[76,152]},
    10003:{height:217.738,marks:[[300,25],[295,162],[309,18],[306,141],[273,147]],
        feet:[[197,248],[197,248],[193,248],[192,248],[198,248],[192,248],[191,249],[188,248],[179,248],[187,247],[194,248],[195,248],[210,248],[207,248],[198,248],[202,248]],
        lead:[-357,-281,-176,-65],beats:[1,3,5,8,10],out:[60,143]},
    10004:{height:232,marks:[[299,74],[308,108],[313,140],[311,204],[305,178]],
        feet:[[211,295],[212,299],[212,299],[214,297],[221,295],[212,297],[211,299],[191,300],[191,300],[193,300],[215,300],[218,298],[210,299],[227,299],[207,300],[215,298]],
        lead:[-349,-274,-163,-80],beats:[1,2,3,4,5],out:[83,161]},
    10006:{height:218.689,marks:[[296,41],[299,52],[284,14],[278,187],[277,203]],
        feet:[[188,248],[198,248],[211,248],[198,248],[207,248],[183,248],[195,248],[194,248],[185,248],[193,248],[206,248],[187,248],[224,249],[232,249],[210,248],[206,249]],
        lead:[-342,-235,-134,-54],beats:[1,1.51,2,2.45,3],out:[56,145]},
    10007:{height:207.279,marks:[[334,194],[369,133],[342,23],[349,238],[350,225]],
        feet:[[209,248],[196,248],[173,248],[154,248],[152,248],[164,248],[132,248],[156,248],[145,248],[150,248],[174,248],[207,248],[204,248],[211,247],[196,247],[199,247]],
        lead:[-354,-255,-140,-39],beats:[1,2,3,4,5],out:[71,154]},
    10009:{height:207.279,marks:[[254,36],[289,28],[234,76],[322,152],[293,134]],
        feet:[[198,248],[192,248],[197,248],[198,248],[205,248],[192,249],[201,248],[205,248],[203,248],[200,248],[207,248],[205,248],[213,248],[212,248],[212,249],[211,248]],
        lead:[-352,-266,-182,-68],beats:[1],out:[34,68,95,130,169,208]},
    10010:{height:215.836,marks:[[285,50],[282,37],[285,52],[279,85],[275,114]],
        feet:[[214,246],[213,246],[209,246],[211,246],[215,246],[203,246],[203,246],[202,246],[198,246],[204,246],[221,246],[214,246],[226,246],[234,246],[233,246],[221,246]],
        lead:[-332,-261,-143,-71],beats:[1,3,5,8,10],out:[67,161]},
    10011:{height:212.984,marks:[[311,241],[330,231],[343,198],[315,213],[305,223]],
        feet:[[167,248],[182,248],[205,248],[204,248],[208,248],[214,243],[174,248],[198,248],[177,248],[173,248],[176,248],[179,247],[188,248],[186,248],[181,248],[200,247]],
        lead:[-355,-274,-173,-49],beats:[1],out:[28,57,91,133,169,208]},
    10017:{height:219.639,marks:[[330,73],[298,69],[314,79],[310,88],[299,117]],
        feet:[[214,248],[189,247],[177,248],[189,247],[165,248],[185,248],[173,248],[180,248],[179,248],[176,248],[205,248],[232,248],[214,248],[208,248],[200,248],[194,248]],
        lead:[-365,-290,-195,-47],beats:[1,2,3,5,6],out:[67,141]},
    10018:{height:209.18,marks:[[333,139],[342,153],[350,104],[371,143],[328,212]],
        feet:[[193,248],[167,249],[154,249],[156,248],[140,248],[159,248],[157,248],[121,248],[141,248],[152,248],[159,248],[192,248],[166,247],[165,247],[159,248],[161,247]],
        lead:[-331,-257,-165,-62],beats:[1,2,2.44,3,4],out:[61,149]},
    10019:{height:201.574,marks:[[354,127],[350,239],[308,24],[303,25],[296,34]],
        feet:[[195,247],[193,247],[159,247],[198,248],[174,248],[186,248],[173,246],[197,248],[207,248],[208,248],[205,248],[195,248],[183,248],[191,248],[201,248],[197,248]],
        lead:[-347,-263,-164,-55],beats:[1,4,6,10,15],out:[74,157]},
    10021:{height:210.131,marks:[[293,23],[314,56],[318,116],[344,163],[319,99]],
        feet:[[198,248],[198,248],[203,248],[199,248],[192,248],[197,248],[180,248],[182,248],[185,248],[195,248],[197,248],[199,248],[199,248],[200,248],[196,248],[204,247]],
        lead:[-343,-268,-174,-70],beats:[1,1.43,2,2.6,3],out:[76,151]},
    10023:{height:206.328,marks:[[332,144],[374,115],[362,118],[365,163],[245,22]],
        feet:[[209,248],[213,248],[208,248],[182,249],[183,248],[145,248],[133,248],[138,248],[159,248],[177,248],[221,248],[215,248],[214,244],[215,244],[202,244],[209,245]],
        lead:[-364,-252,-116,-33],beats:[1],out:[25,54,87,127,168,202]},
    10024:{height:220.59,marks:[[290,178],[294,108],[304,59],[330,123],[288,150]],
        feet:[[193,248],[202,248],[214,248],[179,248],[214,248],[172,248],[164,248],[159,248],[133,247],[189,249],[197,248],[190,248],[164,248],[174,246],[183,248],[183,248]],
        lead:[-347,-275,-163,-72],beats:[1,1.5,2,3,4],out:[73,160]},
    10025:{height:212.033,marks:[[293,62],[274,113],[236,135],[225,143],[224,159]],
        feet:[[209,247],[210,247],[213,247],[214,247],[210,247],[197,247],[208,247],[205,248],[202,248],[196,248],[211,247],[213,247],[224,248],[226,248],[225,248],[222,248]],
        lead:[-338,-251,-154,-67],beats:[1,2,4,5,6],out:[75,158]},
    10027:{height:212.033,marks:[[333,123],[349,172],[341,118],[338,196],[319,152]],
        feet:[[197,248],[198,248],[202,248],[176,248],[208,248],[192,247],[204,247],[226,248],[193,248],[194,248],[201,248],[198,248],[221,248],[224,248],[210,248],[210,248]],
        lead:[-362,-270,-157,-52],beats:[1,3,4,6,8],out:[65,143]},
    10029:{height:216.787,marks:[[253,113],[277,88],[299,94],[312,116],[296,93]],
        feet:[[210,248],[192,248],[189,248],[181,248],[184,248],[185,248],[190,248],[181,248],[183,248],[160,248],[179,248],[209,248],[207,248],[205,248],[209,248],[209,248]],
        lead:[-361,-256,-144,-46],beats:[1],out:[22,51,91,132,169,203]},
    10030:{height:227.246,marks:[[264,119],[259,105],[266,96],[264,92],[267,106]],
        feet:[[197,248],[201,248],[212,247],[206,247],[214,248],[207,249],[190,248],[192,248],[193,248],[196,248],[196,248],[199,248],[214,247],[218,248],[212,247],[211,247]],
        lead:[-350,-277,-159,-48],beats:[1],out:[37,71,102,132,169,208]},
    // Bosses already face left. Reactions are part of their normal film.
    [-1]:{height:231,rows:[0,253,504,767,1024],cuts:{2:[0,479,1024,1536],3:[0,504,1024,1536]},marks:[[102,151],[134,55],[74,222],[95,211],[87,211]],
        feet:[[288,241],[280,241],[276,241],[273,234],[285,234],[298,234],[277,238],[293,236],
              [293,238],[281,237],[287,237],[271,238]],
        lead:[-353,-264,-149,-51],beats:[1,1.44,2,2.51,3],out:[73,149]},
    [-4]:{height:235,rows:[0,249,507,764,1024],cuts:{1:[0,512,1007,1536]},marks:[[53,121],[91,110],[74,134],[66,131],[103,207]],
        feet:[[269,239],[246,239],[271,239],[274,239],[294,239],[313,239],[303,239],[293,239],
              [315,239],[324,239],[289,239],[254,239]],
        lead:[-363,-278,-165,-70],beats:[1,2,2.57,3,4],out:[74,156]},
    [-5]:{height:226,cuts:{1:[0,512,1013,1536],2:[0,512,1007,1536]},marks:[[52,209],[83,100],[79,210],[62,124],[83,207]],
        feet:[[261,240],[263,240],[246,240],[259,240],[283,263],[315,252],[276,260],[268,246],
              [308,248],[328,224],[263,230],[234,234]],
        lead:[-355,-258,-122,-47],beats:[1,2,3,4,5],out:[67,158]},
    [-6]:{height:222,rows:[0,248,503,762,1024],cuts:{1:[0,512,1007,1536]},marks:[[112,218],[127,219],[127,143],[141,153],[116,210]],
        feet:[[295,229],[267,229],[272,229],[276,244],[274,256],[261,236],[270,238],[297,254],
              [273,269],[286,232],[275,230],[264,226]],
        lead:[-336,-251,-179,-66],beats:[1,1.22,1.48,1.78,2],out:[76,151]},
    [-7]:{height:240,cuts:{1:[0,512,1016,1536],2:[0,504,1024,1536]},marks:[[55,213],[193,115],[80,108],[118,160],[76,169]],
        feet:[[257,243],[239,243],[250,241],[258,238],[258,254],[256,241],[262,239],[269,239],
              [261,239],[291,240],[239,240],[254,240]],
        lead:[-341,-276,-161,-54],beats:[1,1.52,2,2.55,3],out:[78,161]},
}

// Weapon tips in cells 3–5, before the five contact poses. Projectiles
// can already be airborne during these drawings. Coordinates are relative
// to the nominal cell, just like the toe and contact registrations.
const windup:Record<number,Point[]>={
    10002:[[109,98],[115,27],[106,33]],10003:[[293,194],[305,54],[232,12]],
    10004:[[277,134],[277,70],[256,65]],10006:[[231,144],[276,39],[264,21]],
    10007:[[325,143],[340,174],[350,187]],10009:[[257,75],[234,37],[235,27]],
    10010:[[255,56],[274,43],[256,51]],10011:[[81,117],[60,52],[60,46]],
    10017:[[284,79],[285,59],[319,63]],10018:[[326,58],[334,207],[332,65]],
    10019:[[322,75],[60,110],[50,36]],10021:[[250,94],[286,62],[303,22]],
    10023:[[281,84],[196,37],[203,49]],10024:[[108,163],[319,96],[109,194]],
    10025:[[279,75],[267,35],[281,21]],10027:[[304,121],[306,75],[192,54]],
    10029:[[222,92],[292,107],[299,125]],10030:[[242,107],[256,102],[262,98]]
}
export function weaponPin(id:number,pose:number):Point{
    if(pose<5&&windup[id])return windup[id][Math.max(0,pose-2)]
    return strips[id].marks[Math.max(0,Math.min(4,pose-5))]
}

// Shen retains her separate sword-rain choreography and only needs guards.
const shen:Layout={height:431.672,feet:[[389,503],[410,503],[387,503],[380,503]]}
export function layout(id:number):Layout{return id===10001?shen:strips[id]}
export function guardIndex(id:number,pose:number){return (id===10001?0:12)+pose}
export function cell(id:number,frame:number):Point{
    const cols=id<0?3:id===10001?2:4
    return [(frame%cols)*(1536/cols),Math.floor(frame/cols)*(id===10001?512:256)]
}
export function crop(id:number,frame:number):[number,number,number,number]{
    const cols=id<0?3:id===10001?2:4,col=frame%cols,row=Math.floor(frame/cols)
    const page=layout(id),cuts=page.cuts?.[row],rows=page.rows
    const w=1536/cols,h=id===10001?512:256
    const x=cuts?cuts[col]:col*w,end=cuts?cuts[col+1]:x+w
    const y=rows?rows[row]:row*h,next=rows?rows[row+1]:y+h
    return [x+2,y+2,end-x-4,next-y-4]
}

// Thresholds are tied to the reported blows, never a render frame count.
// A lethal stop cannot reveal the next swing or its already-painted debris.
export function exposure(s:InkScene,total:number,sheet:Strip|Field=strips[s.id],age=s.age){
    const actor="marks" in sheet,start=sheet.lead.length+(actor?1:0),last=start+sheet.beats.length-1
    if(age<0){
        let frame=0
        while(frame<sheet.lead.length&&age>=sheet.lead[frame])frame++
        return actor?frame:frame-1
    }
    const end=age-s.hits[s.hits.length-1]
    if(end>=0&&s.hits.length>=total){
        let tail=0
        while(tail<sheet.out.length&&end>=sheet.out[tail])tail++
        return last+tail
    }
    // Seeking back to a release must never advance or rewind the live scene.
    let i=s.index
    if(age!==s.age){
        i=s.hits.length-1
        while(i>0&&s.hits[i]>age)i--
    }
    // Bifang's campaign report delivers four blows in the five-beat flight.
    const phase=i+(i+1<s.hits.length?(age-s.hits[i])/Math.max(1,s.hits[i+1]-s.hits[i]):0)
    const beat=1+phase*(s.id===-5&&total===4?4/3:1)
    let frame=0
    while(frame+1<sheet.beats.length&&beat>=sheet.beats[frame+1])frame++
    return start+frame
}

// Each field has eight painted exposures. Negative keys are ms before the
// release, positive beats are one-based (including fractional beats). The
// last keys are ms after the *real* final hit. A dash gives launch lead,
// jump height and the start of the return, all relative to the same clock.
type Field={
    page:string,offset:0|8,lead:number[],beats:number[],out:number[],
    size:number,dash?:[number,number,number],flight?:[number,number],back?:boolean
}
export const fields:Record<number,Field>={
    10002:{page:"vow",offset:8,size:2.13,lead:[-288,-162],beats:[1,2,3,4],out:[65,134],dash:[253,86,60]},
    10003:{page:"arch",offset:8,size:1.77,lead:[-181,-120,-52],beats:[1,4,8,10],out:[95],flight:[181,54]},
    10004:{page:"cut",offset:8,size:1.84,lead:[-210,-105],beats:[1,2,3,4,5],out:[109],flight:[210,-26]},
    10006:{page:"ember",offset:8,size:2.18,lead:[-299,-147],beats:[1,1.63,2,3],out:[88,158],back:true},
    10007:{page:"edge",offset:0,size:1.92,lead:[-132,-62],beats:[1,2,3,4,5],out:[101],flight:[132,7]},
    10009:{page:"sigil",offset:0,size:2.48,lead:[-337,-221,-113],beats:[1],out:[32,87,125,173],back:true},
    10010:{page:"spring",offset:8,size:1.91,lead:[-232,-130,-61],beats:[1,4,8,10],out:[116],back:true},
    10011:{page:"sigil",offset:8,size:2.03,lead:[-216,-115,-45],beats:[1],out:[38,84,131,178]},
    10017:{page:"arch",offset:0,size:1.88,lead:[-201,-136,-53],beats:[1,3,5,6],out:[102],flight:[201,24]},
    10018:{page:"squall",offset:0,size:1.98,lead:[-135,-54],beats:[1,2,3,4],out:[66,157],dash:[176,29,54],back:true},
    10019:{page:"squall",offset:8,size:2.05,lead:[-318,-193,-77],beats:[1,6,15],out:[47,142],dash:[223,49,66],back:true},
    10021:{page:"silk",offset:0,size:1.78,lead:[-234,-139,-89],beats:[1,2,3],out:[66,153],flight:[139,0]},
    10023:{page:"edge",offset:8,size:2.19,lead:[-109,-60,-29],beats:[1],out:[31,60,114,165],dash:[109,6,83]},
    10024:{page:"mirage",offset:8,size:1.88,lead:[-195,-97],beats:[1,2,3,4],out:[78,156],flight:[195,-46],back:true},
    10025:{page:"spring",offset:0,size:1.83,lead:[-276,-178,-61],beats:[1,3,6],out:[70,170],back:true},
    10027:{page:"cut",offset:0,size:2.11,lead:[-101,-44],beats:[1,2,4,6,8],out:[104]},
    10029:{page:"ember",offset:0,size:2.34,lead:[-366,-279,-154,-46],beats:[1],out:[29,87,166],dash:[146,16,69]},
    10030:{page:"silk",offset:8,size:1.99,lead:[-194,-117,-49],beats:[1],out:[41,77,128,173],flight:[194,16]},
    [-1]:{page:"quarry",offset:8,size:2.07,lead:[-65],beats:[1,1.45,2,2.44,3],out:[65,149],dash:[273,18,60]},
    [-4]:{page:"torrent",offset:0,size:2.31,lead:[-218,-118],beats:[1,2,3,4],out:[72,152],flight:[218,25]},
    [-5]:{page:"torrent",offset:8,size:1.91,lead:[-183,-85],beats:[1,2,4,5],out:[72,154],flight:[183,127]},
    [-6]:{page:"quarry",offset:0,size:2.03,lead:[-289,-172,-60],beats:[1,1.6,2],out:[72,167],dash:[260,91,69]},
    [-7]:{page:"mirage",offset:0,size:2.16,lead:[-246,-154,-71],beats:[1,2,3],out:[67,152],flight:[246,47]}
}
