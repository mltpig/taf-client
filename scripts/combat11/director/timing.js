// Source timestamps always belong to the sampler. Only the cursor moves.
// A stop consumes time from this same action's recovery, never its neighbours.
function directorScore(battle,party,{cuts,frame}){
    const events=battle.events, end=events.at(-1).end
    const points=[],shots=[]
    for(const e of events){
        const actor=party[e.hero],target=party[e.target]
        points.push({at:e.at,hits:[]})
        const batches=[]
        for(const hit of e.hits){
            if(batches.at(-1)?.at!==hit.at)batches.push({at:hit.at,hits:[]})
            batches.at(-1).hits.push(hit)
        }
        const first=batches[0],last=batches.at(-1)
        const group=e.kind==='ultimate'&&battle.mediums.includes(e.hero)
        const base=e.kind==='awaken'?cuts.awaken:group?cuts.group:e.kind==='ultimate'?cuts.ultimate:cuts.melee
        const primary=e.hits.find(h=>h.target===e.target&&h.damage>0)
        const critical=e.crit&&primary?.at
        // A last-action assist resolved at e.end has no earlier killing strike.
        const finisher=e===events.at(-1)&&battle.reason==='wipe'&&
            e.hits.find(h=>h.damage>0&&h.hp===0&&h.at===last.at)
        if(last){
            first.first=true
            if(last.hits.some(h=>h.damage>0||h.absorbed>0)){
                const stop=finisher?cuts.finish:critical?cuts.crit:base
                if(e.kind==='ultimate'||!actor.ranged||critical||finisher){
                    if(stop.holdMs>=e.end-last.at)throw Error('战报收招时间不足 '+e.seq)
                    last.hold=stop.holdMs
                }
            }
            points.push(...batches)
        }
        shots.push({actor,target,base,first,last,critical,finisher})
    }
    points.push({at:end,hits:[]})
    // Index of the last timestamp <= ms, also valid during the hold.
    function locate(ms){
        let lo=0,hi=points.length
        while(lo+1<hi){
            const mid=(lo+hi)>>1
            if(points[mid].at<=ms)lo=mid
            else hi=mid
        }
        return lo
    }
    function map(ms,inverse=false){
        const i=locate(ms),{at,hold}=points[i]
        if(!hold||ms===at)return ms
        const span=points[i+1].at-at
        return inverse?at+hold+(ms-at)*(span-hold)/span:
            at+Math.max(0,ms-at-hold)*span/(span-hold)
    }
    function between(prev,ms){
        const hits=[]
        for(let i=locate(prev)+1;i<points.length&&points[i].at<=ms;i++)
            if(points[i].hits.length)hits.push(points[i])
        return hits
    }
    function playback(){
        let elapsed=0,ms=0
        return {
            seek(time){
                ms=Math.max(0,Math.min(end,time))
                elapsed=map(ms,true)
                return ms
            },
            tick(delta){
                elapsed=Math.min(end,elapsed+Math.max(0,delta))
                const to=locate(elapsed),from=locate(ms)
                // Land on contact. Preserve a short attack's first frame even
                // if the next hit is only 32 ms away. No accumulated frame debt.
                if(to>from&&points[to].hits.length){
                    const next=points[from+1]
                    ms=next.first?next.at:points[to].at
                }else if(to>from)ms=points[to].at
                else ms=map(elapsed)
                return ms
            }
        }
    }
    const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
    function camera(f,ms,intensity,W,H){
        const {e,index,done}=f
        const {actor,target,base,first,last,critical,finisher}=shots[index]
        const gain=[0,frame.reduced,1][intensity]
        const focus=e.kind==='awaken'?actor:target
        let push=0,dim=0
        if(gain&&!done){
            if(e.kind==='awaken'){
                // Each caster owns a separate bell curve, including double opens.
                const level=Math.sin(Math.PI*f.ratio)**2
                push=base.push*level
                dim=base.dim*level
            }else{
                const release=smooth((e.end-ms)/Math.min(frame.releaseMs,e.end-last.at))
                const lead=frame.lead*smooth((ms-e.at)/(first.at-e.at))
                const level=lead+(1-frame.lead)*smooth((ms-first.at)/frame.riseMs)
                push=base.push*level
                dim=base.dim*level
                // Only an already published contact may reveal a crit or defeat.
                for(const [at,cut] of [[critical,cuts.crit],[finisher?.at,cuts.finish]]){
                    if(!at||ms<at)continue
                    const rise=smooth((ms-at)/frame.riseMs)
                    push+=rise*(cut.push-push)
                    dim+=rise*(cut.dim-dim)
                }
                push*=release
                dim*=release
            }
        }
        const scale=1+push*gain
        const pan=(1-scale)*(W/2+(focus.x-W/2)*frame.focus)
        const dx=Math.max(frame.safeX-frame.sideInset*scale,
            Math.min(W-frame.safeX-(W-frame.sideInset)*scale,pan))
        const dy=(1-scale)*(H/2+(focus.y-focus.height/2-H/2)*frame.focus)
        return {scale,dx,dy,dim:dim*gain,focus:focus.id,
            project:(x,y)=>({x:x*scale+dx,y:y*scale+dy})}
    }
    return {end,points,map,between,playback,camera}
}
if(typeof module!=='undefined')module.exports=directorScore
