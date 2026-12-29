import {onTables,tables,HuntPose} from "./ModuTables"
import type {BattleAction,BattleHit,BattleUnit} from "./JadeService"

const sequences:Record<string,HuntPose[]>={}
const chainLengths=new Map<string,number>()
onTables(data=>{
    chainLengths.clear()
    for(const style of data.styles){
        if(!style.folio||data.medium?.some(h=>h.id===style.id))continue
        const actors:{id:number,beats:number}[]=style.id>0?data.units:data.enemies
        const row=actors.find(u=>u.id===Math.abs(style.id))
        chainLengths.set(style.finisher,row.beats)
    }
    for(const key of Object.keys(sequences))delete sequences[key]
    for(const row of data.poses){
        const key=row.clip+"/"+row.phase
        if(!sequences[key])sequences[key]=[]
        sequences[key].push(row)
    }
})

// Both grids use the same seat numbering, viewed from their own side.
export function homePoint(unit:BattleUnit){
    const [x,y]=tables.abyss.enemy,board=tables.board[0],stage=tables.stage[0]
    const row=board.lanes[Math.floor(unit.cell/board.columns.length)]
    const column=board.columns[unit.cell%board.columns.length]*(unit.id<0?-1:1)
    // Leave the turn rail to the left and allow clear space for the
    // nameplates above each rank. Spawn, hit and cast use the same pivot.
    const depth=row-board.lanes[1]
    return cc.v2(x+column*(1+stage.spanBoost/100)+depth*stage.depthShift/100+32,
        y+row-32+depth*.16)
}

export function spawnPoint(unit:BattleUnit){
    const p=homePoint(unit)
    p.y+=tables.stage[0].heroHeight/2
    return p
}

// Only the striker leaves its seat. The whole impact sequence, including
// extra hits from equipment, takes place before the return to formation.
export function approachRatio(frame:{phase:number,progress:number,stride?:number}){
    const art=tables.stage[0]
    if(frame.phase===1)return 1
    const duration=frame.phase===0?art.advancePct:art.returnPct
    // Keep the feet under the gathering pose, then close the distance quickly.
    const windup=frame.phase===0?.2:.1
    const t=Math.min(1,Math.max(0,((frame.stride??frame.progress)*100/duration-windup)/(1-windup)))
    const ease=t*t*(3-2*t)
    return frame.phase===0?ease:1-ease
}

export type Cue={at:number,action:BattleAction,hit?:BattleHit,index:number,part:number}
// The server supplies disjoint windows. At a shared edge the previous
// action resolves its last contact before the next actor takes over.
export function timeline(events:BattleAction[]){
    const cues:Cue[]=[]
    events.forEach((action,index)=>{
        cues.push({at:action.at,action,index,part:-1})
        action.hits.forEach((hit,part)=>cues.push({at:hit.at,action,hit,index,part}))
    })
    return cues
}

export function releaseTime(e:BattleAction,ranged:boolean){
    const hit=e.hits[0]?.at??(e.at+e.end)/2
    return ranged?hit-Math.min((hit-e.at)*.55,tables.stage[0].shotMs):hit
}

export const curtainMs=(e:BattleAction)=>Math.min(80,(e.hits[0].at-e.at)*.4)

// For very fast flurries, choose visually separable beats. This list never
// drives damage or rage. Equipment and bond procs keep their own effects.
export function accents(e:BattleAction){
    const own=e.hits.filter(h=>h.kind===e.kind)
    if(!own.length)return e.hits.slice(0,1)
    if(own.length<=4||e.hero===-1&&own.length===5)return own
    // Use existing contacts, including the last, even on a truncated flurry.
    return [own[0],own[Math.round((own.length-1)/3)],own[Math.round(2*(own.length-1)/3)],own[own.length-1]]
}

// Milliseconds of stillness on each major contact. The hammer has
// two heavy drops. Needles keep travelling between short wrist accents.
// The final gap belongs to the drawing that actually landed, even on KO.
const holds:Record<number,number[]>={
    10002:[76,27,20,87],10003:[20,15,16,39],10004:[23,31,14,52],
    10006:[35,27,71],10007:[44,16,18,46],10009:[78],10010:[17,19,21,52],
    10011:[72],10017:[24,16,18,44],10018:[32,24,19,69],10019:[48,23,32,84],
    10021:[32,42,54],10023:[83],10024:[19,22,28,41],10025:[18,20,26,63],
    10027:[30,18,34,55],10029:[94],10030:[62],
    [-1]:[53,78,86],[-4]:[27,34,55,64],[-5]:[25,18,23,17,72],[-6]:[69,94],[-7]:[36,54,61]
}

// Convert elapsed presentation time to the original report clock. The two
// actors, hit queue, meters and brushwork always observe exactly the same time.
// A short plateau holds an impact pose without delaying any one subsystem.
export function stageClock(events:BattleAction[],duration:number,enemyArt=-1,windowMs=Infinity,
    pauses?:(id:number)=>number[]){
    const keys=[{screen:0,report:0}]
    let screen=0,report=0,index=1
    const point=(at:number,span=at-report)=>{
        if(span<=0)return
        screen+=span
        report=at
        keys.push({screen,report})
    }
    for(const e of events){
        point(e.at)
        const major=e.kind==="ultimate",custom=pauses?.(e.hero)
        // A score with more than four authored pauses includes the quick
        // inner contacts as well. Never stretch a knockout to a full score.
        const beats=major&&custom?.length>4?e.hits.filter(h=>h.kind===e.kind):accents(e)
        const stops=custom??holds[e.hero===-1?enemyArt:e.hero]
        const normalStop=e.dodge||e.immune?0:32
        for(let i=0;i<beats.length;i++){
            const at=beats[i].at,final=i===beats.length-1
            if(i&&at===report)continue
            const gap=at-report
            point(at,major&&i?Math.max(gap,(final?230:190)-18):gap)
            if(at<e.end)point(at,major?stops?.[i]??(final?58:18):normalStop)
        }
        // Borrow normal hit-stop from the long recovery. Leave the last
        // 250 ms of an ultimate intact for the target's fall and return.
        const tail=e.end-report
        point(e.end,major?tail:tail-Math.min(normalStop,Math.max(0,tail-250)))
    }
    point(duration)
    // A run of early knockouts can leave long recovery tails in a timed
    // duel. Fit the whole timeline, including its last attack, into the slot.
    const rate=Math.max(1,screen/windowMs)
    return (elapsed:number)=>{
        elapsed*=rate
        if(elapsed>=screen)return duration
        while(index<keys.length-1&&keys[index].screen<=elapsed)index++
        while(index>1&&keys[index-1].screen>elapsed)index--
        const a=keys[index-1],b=keys[index]
        return a.report+(b.report-a.report)*Math.max(0,elapsed-a.screen)/(b.screen-a.screen)
    }
}

export function beatTime(e:BattleAction,hit:BattleHit,ranged:boolean){
    return releaseTime(e,ranged)+(hit.at-e.hits[0].at)
}

// The clip changes only the local stance. Server coordinates remain authoritative.
export function motion(action:BattleAction,now:number,ranged:boolean,clip:string=action.kind,illustrated=false){
    const start=releaseTime(action,ranged)
    // Bond and equipment hits may follow an ultimate. A second source of
    // damage must not stretch the sword's rhythm or add a missing blow.
    let count=action.hits.length
    while(count&&action.hits[count-1].kind!==action.kind)count--
    const expected=chainLengths.get(clip)
    const last=action.hits[count-1]?.at??start
    const until=Math.min(action.end,Math.max(start+tables.stage[0].holdMs,last))
    const phase=now<start?"in":now<until?"hit":"out"
    const from=phase==="in"?action.at:phase==="hit"?start:until
    const to=phase==="in"?start:phase==="hit"?until:action.end
    let time=Math.max(0,Math.min(100,(now-from)*100/Math.max(1,to-from)))
    if(illustrated&&clip==="shenRain"&&phase==="in"){
        // The painting already drew the arm back. Hold the raised sword under
        // the wipe, then play the airborne half of the film on the way in.
        // Foot travel still spans the original approach, independent of cels.
        const cut=action.at+curtainMs(action)
        const pose=now<cut?56*(now-action.at)/(cut-action.at):56+44*(now-cut)/(start-cut)
        return poseAt(clip,phase,Math.max(0,Math.min(100,pose)),false,time/100)
    }
    if(expected&&count<expected&&phase==="hit")time*=Math.max(0,count-1)/Math.max(1,expected-1)
    return poseAt(clip,phase,time,!!expected&&count<expected)
}

// Offline film export and live foot placement share these same curves.
export function poseAt(clip:string,phase:string,time:number,interrupted=false,stride=time/100){
    const progress=time/100
    const seq=sequences[clip+"/"+phase]
    let i=1
    while(i<seq.length-1&&seq[i].frame<time)i++
    const a=seq[i-1],b=seq[i],t=(time-a.frame)/(b.frame-a.frame)
    const mix=(x:number,y:number)=>x+(y-x)*t
    // Local progress within one held drawing, independent of the number of
    // anticipation keys. The weapon freezes along with the body on contact.
    const cel=t===1?b.cel:a.cel
    let first=t===1?i:i-1,end=Math.min(first+1,seq.length-1)
    while(first>0&&seq[first-1].cel===cel)first--
    while(end<seq.length-1&&seq[end].cel===cel)end++
    const pose=mix(a.pose,b.pose)
    const ratio=(pose-seq[first].pose)/Math.max(1,seq[end].pose-seq[first].pose)
    if(interrupted&&phase==="out"){
        // Interrupted finishers settle from the last real drawing into
        // the base guard, skipping the absent downward strike.
        const home=sequences[clip+"/in"][0]
        return {progress,stride,interrupted,travel:mix(a.travel,b.travel)/100,lift:0,tilt:0,zoom:1,pose,
            impactPose:sequences[clip+"/hit"][0].pose,cel:home.cel,ratio:0,joint:home.joint/100,phase:2}
    }
    return {progress,stride,interrupted,travel:mix(a.travel,b.travel)/100,lift:mix(a.lift,b.lift),tilt:mix(a.tilt,b.tilt),
        zoom:mix(a.zoom,b.zoom)/100,pose,impactPose:sequences[clip+"/hit"][0].pose,
        cel,ratio,joint:mix(a.joint,b.joint)/100,phase:phase==="in"?0:phase==="hit"?1:2}
}
