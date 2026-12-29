// Executed inside the browser against the exact score that drives the player.
module.exports=function clock({score=cinema.score,duel=battle,config=cfg}={}){
    const assert=(ok,msg)=>{if(!ok)throw Error(msg)}
    const all=duel.events.flatMap(e=>e.hits)
    let stops=0,zero=0
    for(const point of score.points){
        const {at,hold,hits}=point
        assert(score.map(at)===at,'shifted server timestamp '+at)
        if(hold){
            stops++
            assert(score.map(at+hold)===at&&score.map(at+hold+1)>at,'stop '+at)
        }
        if(hits.length&&hits.every(h=>!h.damage&&!h.absorbed)){
            zero++
            assert(!hold,'stop on miss '+at)
        }
    }
    const key=new Set(duel.events.flatMap(e=>[e.at,...(e.hits.length?[e.hits[0].at,e.hits.at(-1).at]:[])]))
    const runs=[]
    for(const speed of [1,2,4])for(const fps of [30,60]){
        const play=score.playback(),dt=1000*speed/fps
        const frames=new Set([0])
        let prev=0,ticks=0,n=0
        while(prev<score.end){
            const ms=play.tick(dt)
            assert(ms>=prev&&Number.isFinite(ms),'backwards')
            assert(++ticks<=Math.ceil(score.end/dt)+1,'delayed ending')
            for(const beat of score.between(prev,ms)){
                assert(beat.at>prev&&beat.at<=ms,'future contact')
                for(const h of beat.hits)assert(h===all[n++],'repeated or reordered hit')
            }
            frames.add(ms)
            prev=ms
        }
        assert(n===all.length,'lost contacts')
        for(const at of key)assert(frames.has(at),'missed key '+at+' '+fps+'fps '+speed+'x')
        runs.push({speed,fps,ticks,hits:n})
    }
    for(const e of duel.events){
        for(const time of [e.at,e.end-1,...new Set(e.hits.map(h=>h.at+1))]){
            const offset=score.map(time,true)
            assert(Math.abs(score.map(offset)-time)<1e-6,'seek roundtrip')
            const play=score.playback()
            play.seek(time)
            assert(Math.abs(play.tick(0)-time)<1e-6,'paused cursor')
        }
        if(e.kind==='awaken'){
            assert(e.end-e.at===config.channel[0].openMs,'awake duration')
            const mid=(e.at+e.end)/2
            assert(score.map(mid)===mid,'warped awakening')
        }
    }
    return {stops,zero,runs,keys:key.size,end:score.end}
}
