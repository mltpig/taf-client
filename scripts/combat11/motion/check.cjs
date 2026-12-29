// node scripts/combat11/motion/check.cjs http://127.0.0.1:PORT [--all]
const assert=require('node:assert/strict')
const {root,serverRoot,load,sample,dep,api,read}=require('./trial.cjs')
const {createCanvas,loadImage}=dep('@napi-rs/canvas')
const win={}
new Function('window',read('scripts/combat11/motion/index.js'))(win)
const {pose,sprite,foreground}=win.Modu11.motion
const W=1280,H=550
const seats={1:[515,387,157],2:[348,286,142],3:[339,495,146],7:[165,286,142],9:[165,493,150]}
const stats={matches:0,actions:0,hits:0,opens:0,normal:0,rain:[0,0,0,0],guard:0,block:0,
    break:0,absorbed:0,retreat:0,miss:0,combined:0}
const context=createCanvas(W,H).getContext('2d')
let fills=0,stars=0
const fill=context.fill.bind(context)
context.fill=(...a)=>{fills++;if(context.fillStyle==='#fff9dc')stars++;return fill(...a)}
function inspect(cfg,raw,pack,selected,director){
    const battle=api.sixBattle(cfg,raw),party={}
    assert.equal(battle.winner,raw.winner)
    const snapshot=selected?JSON.stringify(battle):null
    for(const u of battle.units){
        const [seat,y,height]=seats[cfg.numbers[u.cell]]
        const x=Math.max(director.frame.sideInset,seat)
        party[u.id]={...u,x:u.id>0?x:W-x,y,height}
    }
    const view=ms=>({c:context,W,H,battle,party,cfg,ms,f:api.rosterFrame(battle,ms),...pack})
    function paint(v){
        fills=0;stars=0
        const cast=v.cast=Object.values(party).map(p=>({...p,...pose(v,p)}))
        const hero=cast.find(p=>p.id===v.f.e.hero)
        const target=cast.find(p=>p.id===v.f.e.target)
        context.clearRect(0,0,W,H)
        for(const p of cast)assert.equal(sprite(v,p),!!p.motion)
        foreground(v)
        return {hero,target,fills,stars}
    }
    const normal=new Map(),firsts=new Set()
    stats.matches++
    for(const e of battle.events){
        if(e.kind==='awaken'){stats.opens++;continue}
        stats.actions++;stats.hits+=e.hits.length
        const actor=party[e.hero],shen=Math.abs(e.hero)===10001
        const first=e.hits[0],start=view(first.at)
        const hero=pose(start,actor)
        if(!shen)assert.equal(hero,undefined)
        else {
            firsts.add(first.at)
            const n=normal.get(e.hero)||0
            if(e.kind==='normal'){
                assert.equal(hero.motion.style.id,['sweep','rise','thrust'][n%3])
                normal.set(e.hero,n+1);stats.normal++
            }else{
                assert.equal(hero.motion.style.id,'rain')
                stats.rain[e.hits.length-1]++
                for(const h of e.hits)assert(pose(view(h.at),actor).motion)
            }
            for(const h of e.hits){
                const v=view(h.at),u=pose(v,actor),target=party[h.target]
                const frame=pack.data.film.frames[u.motion.id],k=actor.height/pack.data.film.height
                const tx=u.x+Math.sign(e.hero)*frame[9]*k,ty=u.y+frame[10]*k
                assert(Math.hypot(tx-u.tip.x,ty-u.tip.y)<1e-6)
                if(h.hp&&e.guard&&Math.abs(h.target)===10002){
                    const guard=pose(v,target),f=pack.data.film.frames[guard.motion.id]
                    const scale=target.height/pack.data.film.height
                    const x=guard.x+Math.sign(h.target)*scale*f[7],y=guard.y+scale*f[8]
                    const err=Math.hypot(tx-x,ty-y)
                    stats.guardPins=(stats.guardPins||0)+1
                    stats.maxError=Math.max(stats.maxError||0,err)
                    assert(err<.1,'missed grip '+[e.action,h.at,err])
                }
            }
            const out=pose(view(e.end-.001),actor)
            assert(Math.abs(out.x-actor.x)<.01&&Math.abs(out.y-actor.y)<.01,'return')
            assert.equal(hero.y,party[e.target].y)
            assert(Math.abs(hero.tip.x-hero.motion.meet)<.01,'sword registration')
            if(!first.damage&&!first.absorbed){
                stats.miss++
                if(selected)assert.equal(paint(start).fills,0)
            }
            if(selected){
                // A seek straight to contact and a backwards seek to it agree.
                paint(view(e.end-1))
                assert.deepEqual(paint(start).hero.motion,hero.motion)
                assert.equal(paint(view(first.at-1)).stars,0,'premature impact')
                if(first.damage||first.absorbed)assert.equal(paint(start).stars,4)
            }
        }
        for(const id of [10002,-10002]){
            const p=party[id]
            if(!p)continue
            const hits=e.hits.filter(h=>h.target===id)
            if(!hits.length){assert.equal(pose(start,p),undefined);continue}
            const guard=e.target===id&&e.guard
            const block=e.defenses?.[id]==='block'
            const prev=pose(view(hits[0].at-1),p)
            assert.equal(prev?.motion.key,guard?'step':undefined)
            if(guard)stats.guard++
            if(block)stats.block++
            if(!guard&&!block)stats.retreat++
            const before=view(hits[0].at-1)
            let shield=before.f.state[id].shield,broken
            for(const [j,h] of hits.entries()){
                const v=view(h.at)
                if(h.absorbed){
                    stats.absorbed++
                    shield-=h.absorbed
                    if(!shield){broken=h.at;stats.break++}
                }
                assert.equal(v.f.state[id].shield,shield)
                const u=pose(v,p)
                if(!h.hp){assert.equal(u,undefined);continue}
                assert.equal(u?.motion.crack,broken)
                if(broken===h.at)assert.equal(u.motion.key,'crack')
                else if(!j&&h.damage)assert.equal(u.motion.key,block?'lock':guard?'guard':'hurt')
            }
        }
    }
    if(!selected)return
    const timing=require('../director/timing.js')(battle,party,director)
    const runs=[]
    for(const fps of [30,60])for(const speed of [1,2,4]){
        const dt=1000*speed/fps,cursor=timing.playback(),keys=new Set(),seen=[]
        let prev=0,ticks=0,combined=0
        while(prev<timing.end){
            const ms=cursor.tick(dt),batches=timing.between(prev,ms)
            assert(ms>=prev&&++ticks<=Math.ceil(timing.end/dt)+1)
            if(batches.length>1)combined++
            for(const b of batches)seen.push(...b.hits)
            if(firsts.has(ms)){
                const v={...view(ms),prevMs:prev,seek:false,speed,playing:true},frame=paint(v)
                assert.equal(v.f.e.hits[0].at,ms)
                assert(frame.hero.motion&&frame.fills>0)
                keys.add(ms)
            }
            prev=ms
        }
        assert.deepEqual(keys,firsts)
        assert.deepEqual(seen,battle.events.flatMap(e=>e.hits))
        // Also exercise an unsnapped 30/60Hz clock, with 16 possible phase
        // offsets. A sampled interval may already contain the second hit.
        let blind=0
        for(const at of firsts)for(let phase=0;phase<16;phase++){
            const ms=at+phase*dt/16
            const v={...view(ms),prevMs:ms-dt,speed,playing:true,seek:false}
            const {hero,fills,stars}=paint(v)
            assert(hero.motion&&fills>0&&v.f.contacts[v.f.e.target][0].at===at)
            if(v.f.contacts[v.f.e.target].length>1){
                assert.equal(stars,8,'two points survive one draw')
                stats.combined++
            }
            blind++
        }
        runs.push({fps,speed,first:keys.size,blind,combined,hits:seen.length})
    }
    assert.equal(JSON.stringify(battle),snapshot,'battle changed')
    console.log(JSON.stringify({sample,runs,winner:battle.winner,end:timing.end}))
}
async function main(){
    const {cfg,report,pack}=await load(process.argv[2])
    const {data:director}=await require('../director/pack.cjs')({root,serverRoot})
    const film=pack.data.film
    for(const [id,url] of Object.entries(pack.assets))pack.assets[id]=await loadImage(Buffer.from(url.split(',')[1],'base64'))
    for(const [sheet,x,y,w,h,px,py,...marks] of film.frames){
        const img=pack.assets[sheet]
        assert(x>0&&y>0&&x+w<img.width&&y+h<img.height&&px>=0&&px<=w)
        assert(Math.abs(h-py)<=2&&marks.every(Number.isFinite))
    }
    await require('./pins.cjs')({api,cfg,report,pack,director,seats,pose,sprite,foreground})
    const run=async args=>inspect(cfg,await report(args),pack,args.join()===sample.join(),director)
    if(process.argv.includes('--all')){
        const ids=[0,...cfg.medium.map(m=>m.id)]
        for(const a of ids)for(const b of ids)for(const slot of cfg.default.team.keys())
            for(const priority of [0,1])for(const move of [0,1,2])await run([a,b,slot,priority,move])
    }else for(const m of [sample,[0,0,1,0,0],[10034,10034,2,1,0],[10038,10034,3,0,1]])await run(m)
    assert(stats.combined&&stats.guard&&stats.retreat&&stats.break&&stats.block)
    console.log(JSON.stringify({cels:film.frames.length,...stats}))
}
main().catch(e=>{console.error(e);process.exitCode=1})
