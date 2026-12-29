// Real MR8 regressions. Measure the selected atlas cell, not a virtual tip.
const assert=require('node:assert/strict')
const {createCanvas}=require('../../medium-roster/deps.cjs')('@napi-rs/canvas')
const directorScore=require('../director/timing.js')
module.exports=async({api,cfg,report,pack,director,seats,pose,sprite,foreground})=>{
    const W=1280,H=550,film=pack.data.film
    const c=createCanvas(W,H).getContext('2d')
    const original=c.fill.bind(c),stars=[]
    c.fill=(...args)=>{
        if(c.fillStyle==='#fff9dc'){
            const m=c.getTransform()
            stars.push({x:m.e,y:m.f})
        }
        return original(...args)
    }
    const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
    const mark=(p,col)=>{
        const f=film.frames[p.motion.id],k=p.height/film.height
        return {x:p.x+Math.sign(p.id)*f[col]*k,y:p.y+f[col+1]*k}
    }
    async function scene(input){
        const battle=api.sixBattle(cfg,await report(input)),party={}
        for(const u of battle.units){
            const [x,y,height]=seats[cfg.numbers[u.cell]],a=Math.max(director.frame.sideInset,x)
            party[u.id]={...u,x:u.id>0?a:W-a,y,height}
        }
        const score=directorScore(battle,party,director)
        function view(ms,intensity=2){
            const f=api.rosterFrame(battle,ms),camera=score.camera(f,ms,intensity,W,H)
            const v={c,W,H,api,party,battle,ms,f,camera,project:camera.project,...pack}
            v.cast=[f.e.hero,f.e.target].map(id=>({...party[id],...pose(v,party[id])}))
            return v
        }
        return {view,score}
    }
    for(const priority of [1,0]){
        const {view,score}=await scene([10034,10034,2,priority,0])
        const e=view(20186).f.e
        assert.equal(e.seq,26)
        const positions=[]
        for(const h of e.hits){
            const v=view(h.at),[a,b]=v.cast
            const tip=mark(a,9),grip=mark(b,7)
            assert(distance(tip,grip)<.1)
            positions.push(grip)
            // Test the actual opaque blade end after rendering just the cel.
            c.clearRect(0,0,W,H)
            assert(sprite(v,a))
            const patch=c.getImageData(Math.round(tip.x)-2,Math.round(tip.y)-2,5,5).data
            assert(patch.some((n,i)=>i%4===3&&n>60))
        }
        // Shield depletion cannot leak into the first lock. Test prior
        // sparks too, over a moving hand, independently of seek order.
        const draw=ms=>{
            const v=view(ms)
            assert.equal(v.cast[1].motion.crack,ms>=20186?20186:undefined)
            c.clearRect(0,0,W,H);stars.length=0;foreground(v)
            const visible=positions.filter((_,i)=>ms>=e.hits[i].at&&ms-e.hits[i].at<pack.data.reaction.contactMs)
            assert.equal(stars.length,visible.length*4)
            for(const [i,p] of visible.entries())assert(distance(stars[4*i],p)<.01,'moved spark '+ms)
        }
        for(const ms of [20380,20185,20186,20283,20299,20090,20403])draw(ms)
        for(const speed of [2,4]){
            const play=score.playback(),first=e.hits[0].at
            let ms=play.seek(e.at),seen=false
            while(ms<e.hits.at(-1).at){
                ms=play.tick(1000*speed/30)
                if(ms>=first){draw(ms);seen||=ms===first}
            }
            assert(seen)
        }
        console.log('mirror',priority,JSON.stringify(positions))
    }
    // Project all four corners of each trimmed cel, and verify opaque
    // coverage in an overscanned render at the original failure times.
    for(const [input,time] of [[[10035,10037,1,0,1],50380],[[10036,10037,2,1,1],54533]]){
        const {view}=await scene(input),e=view(time).f.e
        const over=createCanvas(W+80,H+80).getContext('2d')
        for(const strength of [0,1,2]){
            let prev,margin=Infinity,step=0
            for(let ms=e.at;ms<e.end;ms++){
                const v=view(ms,strength),p=v.cast[0]
                const [,,,w,h,px,py]=film.frames[p.motion.id],k=p.height/film.height,d=Math.sign(p.id)
                const l=v.project(p.x-d*k*px,p.y-k*py),r=v.project(p.x+d*k*(w-px),p.y+k*(h-py))
                const x0=Math.min(l.x,r.x),x1=Math.max(l.x,r.x)
                margin=Math.min(margin,x0,W-x1,l.y,H-r.y)
                assert(margin>0,'clipping '+input+' '+ms)
                if(ms>=e.hits.at(-1).at&&prev!=null)step=Math.max(step,Math.abs(p.x-prev))
                prev=p.x
                if(ms===time){
                    over.clearRect(0,0,W+80,H+80)
                    over.save()
                    const camera=v.camera
                    over.translate(40+camera.dx,40+camera.dy)
                    over.scale(camera.scale,camera.scale)
                    sprite({...v,c:over},p)
                    over.restore()
                    for(const x of [0,W+40])assert(!over.getImageData(x,0,40,H+80).data.some(n=>n))
                    if(strength===2)console.log('edge',time,x0,x1)
                }
            }
            assert(step<12,'jump during recovery '+step)
            if(strength===2)console.log('minimum margin',margin,'maximum retreat step per ms',step)
        }
    }
}
