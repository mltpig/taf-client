// node test/shanhai-upgrade.cjs — Go, Docker Compose and a sibling due-server.
// DUE_SERVER selects the candidate. DUE_LEGACY_SERVER may point at a 30-stage
// checkout when the pre-expansion revision is not in the candidate's git log.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const net=require('node:net')
const {randomBytes}=require('node:crypto')
const {execFileSync,spawn}=require('node:child_process')
const {once}=require('node:events')
const {setTimeout:wait}=require('node:timers/promises')
const ts=require('typescript')
const current=path.resolve(process.env.DUE_SERVER||path.join(__dirname,'../../due-server'))
const work=fs.mkdtempSync(path.join(os.tmpdir(),'shanhai-upgrade-'))
const legacy=path.resolve(process.env.DUE_LEGACY_SERVER||path.join(work,'original'))
const project='taf-upgrade-'+randomBytes(8).toString('hex')
const env={...process.env,TAF_MYSQL_PORT:'0',TAF_REDIS_PORT:'0',
    TAF_DB_PASSWORD:randomBytes(24).toString('hex'),TAF_REDIS_PASSWORD:randomBytes(24).toString('hex')}
const compose=(...args)=>execFileSync('docker',['compose','-p',project,...args],{cwd:current,env,encoding:'utf8'}).trim()
const routes=root=>JSON.parse(fs.readFileSync(path.join(root,'internal/pvp/testdata/story-routes.json'),'utf8'))
let child,origin,started=false

async function launch(root,bin){
    const probe=net.createServer().listen(0,'127.0.0.1')
    await once(probe,'listening')
    const addr='127.0.0.1:'+probe.address().port
    await new Promise(resolve=>probe.close(resolve))
    child=spawn(path.join(work,bin),[],{cwd:work,stdio:['ignore','ignore','inherit'],
        env:{...env,DUE_ETC:path.join(root,'etc'),TAF_ADDR:addr}})
    origin='http://'+addr
    for(let i=0;i<80&&child.exitCode===null;i++){
        const ready=await fetch(origin+'/healthz',{signal:AbortSignal.timeout(1000)}).catch(()=>null)
        if(ready?.ok)return
        await wait(150)
    }
    throw Error(bin+' failed to start')
}
async function stop(){
    if(child&&child.exitCode===null&&child.signalCode===null){
        const exit=once(child,'exit')
        child.kill('SIGTERM')
        await exit
    }
    child=undefined
}

// The transport alone is substituted. Both versions pass through the real
// client-side history, signed-id, meter, damage and formation checks.
async function guest(){
    let token,key,story,initial
    async function request(route,body={}){
        const headers={'content-type':'application/json'}
        if(token&&route!=='login')headers.authorization='Bearer '+token
        const r=await fetch(origin+'/api/v1/'+route,{method:'POST',redirect:'error',
            headers,body:JSON.stringify(body),signal:AbortSignal.timeout(15000)})
        const {data,status}=await r.json()
        if(status)throw Object.assign(Error(route+' '+status+' '+data.error),{status})
        return data
    }
    const mods={
        '../../manager/PlayerManager':{default:{isOutLine:false}},
        './ModuTables':{tables:{units:require('../assets/resources/json/modu_units.json')}},
        '../../net/CloudCommand':{request}
    }
    function load(name){
        const file=path.join(__dirname,'../assets/scripts/app/module/pve',name+'.ts')
        const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{
            target:ts.ScriptTarget.ES2019,module:ts.ModuleKind.CommonJS}}).outputText
        const out=mods['./'+name]={}
        new Function('exports','require',js)(out,id=>mods[id]||assert.fail(id))
        return out
    }
    load('DuelService')
    const {ShanhaiService}=load('ShanhaiService')
    const {JadeRematchService}=load('JadeRematchService')
    async function login(){
        const auth=await request('login',key?{guestKey:key}:{})
        token=auth.token
        key=auth.guestKey
        story=new ShanhaiService()
        await story.send('profile')
    }
    await login()
    initial=story.data.formation
    await story.send('skip')
    async function play(stage,plan,oneRound=false){
        if(!story.data.room){
            const {team,cells,spirit}=structuredClone(initial)
            if(plan.move)cells[team.indexOf(plan.move[0])]=story.data.rules.numbers.indexOf(plan.move[1])
            await story.send('save',{team,cells,spirit:plan.spirit||spirit})
            await story.send('start',{stage})
        }
        assert.equal(story.data.room.stage,stage)
        while(story.data.room.phase==='playing'){
            const {id,battle:{round}}=story.data.room
            const [,skill=0,target=0]=plan.orders?.find(o=>o[0]===round)||[]
            await story.send('order',{id,round,skill,target})
            if(oneRound)return
        }
        const {battle,id}=story.data.room
        assert.equal(battle.winner,0,'lost at stage '+(stage+1))
        assert.equal(story.data.best[stage],battle.rounds.length)
        await story.send('leave',{id})
        return battle.rounds
    }
    return {login,play,request,get story(){return story},rematch:new JadeRematchService()}
}

async function verify(){
    const before=routes(legacy),after=routes(current)
    assert.equal(before.length,30)
    assert.equal(after.length,50)
    await launch(legacy,'old')
    const a=await guest(),b=await guest()
    for(let i=0;i<30;i++){
        await a.play(i,before[i][0])
        if(i<29)await b.play(i,before[i][0])
    }
    const saved=a.story.data
    assert.equal(saved.stages.length,30)
    await b.play(29,before[29][0],true)
    const pending=b.story.data.room
    assert.equal(pending.phase,'playing')
    await stop()

    await launch(current,'new')
    await b.login()
    assert.equal(b.story.data.room.id,pending.id)
    assert.deepEqual(b.story.data.room.battle,pending.battle)
    await b.play(29,before[29][0])
    assert.equal(b.story.data.stage,30)
    assert.deepEqual(b.story.data.best,saved.best)
    await a.login()
    const restored=a.story.data
    assert.equal(restored.stages.length,50)
    assert.equal(restored.stage,saved.stage)
    assert.deepEqual(restored.best,saved.best)
    assert.deepEqual(restored.formation,saved.formation)
    await assert.rejects(a.story.send('select',{stage:31}),{status:409})
    await a.story.send('select',{stage:30})
    await a.play(30,after[30][0])
    assert.equal(a.story.data.stage,31)
    assert.deepEqual(a.story.data.best.slice(0,30),saved.best)
    console.log('30/30 save and live Yinglong report restored. Stage 31 won, stage 32 unlocked.')

    for(const route of [0,1]){
        const player=await guest(),rounds=[]
        for(const [i,pair] of after.entries())rounds.push(...await player.play(i,pair[route]))
        const best=player.story.data.best
        await player.login()
        assert.equal(best.length,50)
        assert.deepEqual(player.story.data.best,best)
        const jade=await player.request('jade/profile')
        assert.equal(jade.canHunt,true)
        require('./turn-starters.cjs').checkParty(jade.profile.loadout)
        const rematch=player.rematch
        await rematch.send('profile')
        assert.equal(rematch.data.stages.length,50)
        await rematch.send('start',{stage:49})
        await rematch.send('order',{id:rematch.data.room.id,round:1,skill:0,target:0})
        await rematch.send('leave',{id:rematch.data.room.id})
        const events=rounds.flatMap(t=>t.events)
        console.log('Route',route+1,'50/50 plus final rematch opening,',rounds.length,'rounds,',
            events.length,'attacks,',events.reduce((n,e)=>n+e.hits.length,0),'hits')
    }
}

async function main(){
    if(!process.env.DUE_LEGACY_SERVER){
        fs.mkdirSync(legacy)
        const tar=path.join(work,'old.tar')
        execFileSync('git',['-C',current,'archive','-o',tar,'136c77a8ecf8aeb20d4f73bcdbe67249300cb43a'])
        execFileSync('tar',['-xf',tar,'-C',legacy])
    }
    // Compile before the first match so the active save never loses time to a build.
    for(const [cwd,bin] of [[legacy,'old'],[current,'new']])
        execFileSync('go',['build','-o',path.join(work,bin),'./web'],{cwd,stdio:'inherit'})
    fs.mkdirSync(path.join(work,'run'))
    started=true
    compose('up','-d','--wait','mysql','redis')
    env.TAF_DB_ADDR=compose('port','mysql','3306')
    env.TAF_REDIS_ADDR=compose('port','redis','6379')
    for(const addr of [env.TAF_DB_ADDR,env.TAF_REDIS_ADDR])assert.match(addr,/^127\.0\.0\.1:\d+$/)
    await verify()
}
async function cleanup(){
    await stop()
    if(started)compose('down','--volumes')
    fs.rmSync(work,{recursive:true,force:true})
}
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>cleanup().finally(()=>process.exit(1)))
main().finally(cleanup).catch(e=>{console.error(e);process.exitCode=1})
