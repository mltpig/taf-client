import {assignments} from './SmithRoster'
import {Clip,clips,clipColors,autoClips} from './SmithFrames'
import {waveSizes} from './SmithWave'

// IDs, hit counts and recipients stay with the original launcher. A role
// selects only a drawing, including for ranged and supportive basic attacks.
export type Beat='release'|'field'|'pulse'|'strike'|'assist'|'sweep'|'passive'|'swift'
export type Move='centre'|'arc'|'ground'|'hand'|'wave'|'fall'|'lift'|'slash'|'cyclone'|'rift'|'split'|'grip'|'reach'|'aim'
export type Cue={skill:number,beat:Beat,key:Clip,width:number,height:number,life:number,move:Move,alpha:number,start:number,end:number}
export const repertoire=new Map<number,Cue[]>()
export const basics:{[id:number]:Clip}={}
export const majors:{[id:number]:Clip}={}
for(const hero of Object.keys(assignments)){
    const [skill,key]=assignments[+hero]
    majors[skill]=key
}
function put(skill:number,beat:Beat,key:Clip,width:number,height:number,life:number,move:Move='centre',alpha=255,start=0,end=1){
    let rows=repertoire.get(skill)
    if(!rows)repertoire.set(skill,rows=[])
    rows.push({skill,beat,key,width,height,life,move,alpha,start,end})
}
// InkTide dresses travelling projectiles. The stage owns instant attacks
// and those whose damage occurs long after a delayed field is spawned.
export const swift=new Map<number,Cue>()
for(const id of Object.keys(autoClips).map(Number)){
    const {style,jet,hit}=autoClips[id]
    basics[id]=jet
    const assist=id===100191||id===100301
    const {width,height,slash}=waveSizes[jet],art=clips[hit]
    if(slash){
        // HurtDeal supplies the actual recipient and direction. Play the
        // whole sequence once per hit, never on release or at an empty aim.
        // Restrict the footprint of piercing, multi-target and area attacks.
        const rift=style==='voidCut'
        const scale=id===100111?1:id===100291?.66:rift?.82:.76
        const life=rift?(id===100271?.32:.4):(id===100111?.3:.23)
        put(id,'strike',hit,art.w*scale,art.h*scale,life,'slash',id===100111?255:226)
    }else{
        const scale=style==='moon'?.8:.74
        put(id,assist?'assist':'strike',hit,art.w*scale,art.h*scale,.15,'centre',236)
    }
    if([100041,100091,100101,100181,100191,100241,100271,100291,100301].indexOf(id)>=0)
        swift.set(id,{skill:id,key:jet,beat:'swift',width,height,life:.21,move:'arc',alpha:slash?212:255,start:0,end:1})
}
// Passive/support rows are kept distinct from ordinary attacks.
for(const id of [100123,100260,100400,100142])put(id,'assist','spark',49,46,.26,'lift')
for(const id of [100081,100280,100409])put(id,'strike','shine',46,42,.16)

put(100212,'strike','flare',46,42,.16)
// Keyed by applied buff, so immunity and condition checks precede playback.
// Zero is reserved for an actual in-battle level increase.
export const passives:{[buff:number]:Clip}={30020:'razor',30006:'water',30042:'ward',30047:'bloom',0:'rank'}
function passive(buff:number,w:number,h:number,life:number,move:Move,opacity:number){
    put(buff,'passive',passives[buff],w,h,life,move,opacity)
}
passive(30020,113,87,1.2,'centre',223)
passive(30006,59,56,.57,'ground',178)
passive(30042,107,95,1.9,'centre',228)
passive(30047,83,83,1,'lift',225)
passive(0,98,113,1.1,'ground',239)

// One independent source per released ultimate. Groups of random
// enemies open their own fields. No synthetic target or delayed damage.
function major(id:number,beat:Beat,w:number,h:number,life:number,move:Move='centre',start=0,end=1,alpha=255){
    put(id,beat,majors[id],w,h,life,move,alpha,start,end)
}
major(100012,'release',155,64,.49,'hand')
major(100022,'release',193,93,.67,'hand')
put(100022,'release','cut',190,70,.6,'centre')
major(100032,'release',147,76,.48,'hand')
put(100032,'release','arc',278,120,1.18,'reach')
put(100032,'strike','strike_blue',47,45,.118,'centre',217)
// The five real pulses travel down a single directed sound front.
major(100042,'release',302,124,1.2,'reach')
// One altar at the aim point spans all three wheel launches. Their
// individual colliders still deliver the normal per-enemy contacts.
major(100062,'release',clips.altar.w,clips.altar.h,1.7,'ground',0,1,243)
major(100072,'sweep',151,240,.28,'wave')
major(100092,'field',219,191,.83,'ground')
major(100102,'field',119,128,.49,'ground',0,1,217)
put(100102,'pulse','hail',104,64,.19,'centre',204)
major(100112,'field',202,151,.94,'grip')
put(100112,'pulse','claw',109,89,.23,'centre',219,.42,.99)
major(100172,'release',156,110,.65,'hand',0,1,218)
// The volley is split at release. The six actual shots use the centre
// arrow's own head and fletching, not an extra screen-space fan.
put(100172,'strike','strike_amber',58,53,.141,'centre',226)
major(100182,'release',98,101,.69,'cyclone',0,1,227)
major(100232,'release',87,75,.49,'rift')
put(100232,'assist','barrage',191,92,1.1,'centre')
major(100272,'strike',205,128,1.2,'split')
major(100192,'release',174,169,1.72,'ground',0,1,227)
put(100192,'strike','smite',35,106,.172,'fall',255,.3,.98)
major(100211,'release',121,175,.92,'centre',0,1,237)
put(100211,'strike','flare',50,46,.168,'centre',192)
// All four damage fields share the original cast position and one portal.
major(100242,'release',248,214,2.1,'aim')
major(100252,'release',145,83,.65,'lift')
major(100292,'field',266,228,.94,'ground')
major(100302,'release',133,133,.74,'centre')
put(100302,'strike','cross',74,69,.31,'centre',215,.12,.86)

for(const id of [110001,110002,110003,110004,110005,110008,110009,120001,610001,610002,610003,610006,800016,910001])
    put(id,'strike','shine',55,36,.16)
for(const id of [110006,110007,110010,110011,130001,130002,610005,800008,800010,800011,800012,900008])
    put(id,'assist','spark',59,55,.26,'lift')
export function toneOf(id:number){
    id%=900000000
    return clipColors[majors[id]||basics[id]||passives[id]||(id===100212?'flare':null)]||'silver'
}
