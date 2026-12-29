// No browser, persistent storage, or network. Run the shipping startup and
// CloudCommand implementations against isolated in-memory collaborators.
const assert=require('node:assert/strict')
const fs=require('node:fs'),ts=require('typescript')
const ModuTables=require('../scripts/load-modu.cjs')
const marker='modu.progress.reset'
const compiled=new Map()
function load(file,modules,cc,XHR){
    if(!compiled.has(file)){
        const source=fs.readFileSync('assets/scripts/app/'+file+'.ts','utf8')
        const {outputText}=ts.transpileModule(source,{compilerOptions:{
            module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES5
        }})
        compiled.set(file,new Function('require','exports','cc','XMLHttpRequest','setTimeout',outputText))
    }
    const exports={}
    compiled.get(file)(path=>modules[path.split('/').pop()]||{},exports,cc,XHR,
        (fn,ms)=>setTimeout(fn,ms===6000?20:0))
    return exports
}
function memory(initial={}){
    const data=new Map(Object.entries(initial))
    return {
        get length(){return data.size},
        key:i=>Array.from(data.keys())[i]??null,
        getItem:id=>data.get(id)??null,
        setItem:(id,v)=>data.set(id,String(v)),
        removeItem:id=>data.delete(id),
        snapshot:()=>Object.fromEntries(data)
    }
}
const Ver=load('manager/Ver',{})
const {resetOldProgress}=load('manager/ProgressReset',{Ver})
const k=Ver.default.LOCALSTORAGEKEY
const guest='due.guestKey.'+load('net/CloudCommand',{}).apiBase
const kept={
    [guest]:'valid-new-key',[guest+'-other']:'other-server',
    [k.showEffect]:'on',[k.showNumber]:'off',[k.fightGo]:'fast',[k.fightEnemy]:'off',
    'modu.duel.illustrations.1':'on','modu.hunt.portraits.1':'off','modu.river.paper':'plain',
    'modu.brush.1.colors':'colors','modu.unknown':'unknown','other.save':'other',
    HotUpdateSearchPaths:'paths',server:'local'
}
const stale=[
    'modu.player.'+'b'.repeat(32)+'.'+k.playData,'due.account.http://127.0.0.1:18080/api/v1',k.playData,k.signData,k.mapData,k.bookData,k.heroData,k.dailyData,k.achieveData,
    k.codeData,k.soulNumber,k.adLimit,k.adData,k.fightBattle,k.fightBack,
    'modu.lamp.team','modu.lamp.chapter','modu.jade.1','modu.ink.1','modu.heroStyle',
    'modu.hunt.formation.1','modu.hunt.strategy.1','modu.brush.1.1','modu.brush.1.9',
    'modu.brush.1.10002','modu.brush.1.88000','modu.shanhai.1.user.0123abc'
]
function startup(){
    const localStorage=memory({...kept,[marker]:'4'})
    for(const key of stale)localStorage.setItem(key,'stale')
    localStorage.setItem('_ACCOUNT_KEY_',JSON.stringify({account:'old',password:'obsolete'}))
    const assets=Object.entries(ModuTables.readAssets()).map(([name,json])=>({name,json}))
    const manager=load('manager/StaticManager',{
        ProgressReset:{resetOldProgress},ModuTables,Paths:{PATHS:{json:'json'}},
        SecretManager:{default:{secret:(_,data)=>data}}
    },{sys:{localStorage},resources:{loadDir:(_,ready)=>ready(null,assets)}}).default
    let ready=0
    manager.loadFile(e=>{assert.ifError(e);ready++})
    assert.equal(ready,1)
    assert.deepEqual(localStorage.snapshot(),{...kept,[marker]:'5'})
    for(const key of stale)localStorage.setItem(key,'new')
    const current=localStorage.snapshot()
    manager.loadFile(e=>{assert.ifError(e);ready++})
    assert.equal(ready,2)
    assert.deepEqual(localStorage.snapshot(),current,'new progress was erased on reload')
    const native=memory({'modu.brush.1.3':'old','modu.brush.1.10002':'old',_ACCOUNT_KEY_:'foreign'})
    delete native.key
    resetOldProgress(native,ModuTables.tables)
    assert.deepEqual(native.snapshot(),{[marker]:'5',_ACCOUNT_KEY_:'foreign'})
    // Interruption before the final write leaves cleanup retryable.
    const interrupted=memory({[k.heroData]:'stale'})
    const remove=interrupted.removeItem
    interrupted.removeItem=id=>{if(id===k.heroData)throw Error('blocked');remove(id)}
    assert.throws(()=>resetOldProgress(interrupted,ModuTables.tables),/blocked/)
    assert.equal(interrupted.getItem(marker),null)
    interrupted.removeItem=remove
    resetOldProgress(interrupted,ModuTables.tables)
    assert.deepEqual(interrupted.snapshot(),{[marker]:'5'})
    interrupted.setItem(marker,'4')
    interrupted.setItem(k.heroData,'previous')
    resetOldProgress(interrupted,ModuTables.tables)
    assert.deepEqual(interrupted.snapshot(),{[marker]:'5'})
    interrupted.setItem(marker,'6')
    interrupted.setItem(k.heroData,'future')
    resetOldProgress(interrupted,ModuTables.tables)
    assert.equal(interrupted.getItem(k.heroData),'future')
}
async function packedStartup(){
    const boot=ModuTables.readAssets()
    const text=boot.modu_text
    delete boot.modu_text
    const stageNames=['static_pve_stage','static_special_pve_stage','static_special_pve_stage_2']
    const stages=Object.fromEntries(stageNames.map(name=>[name,[{id:1}]]))
    for(const key of stageNames)delete boot[key]
    const localStorage=memory({...kept,[marker]:'5'})
    let requests=0,complete
    const resources={
        loadDir:(_,ready)=>ready(null,[{name:'bootTables',json:boot},{name:'modu_text',json:text}]),
        load:(path,_,ready)=>{assert.equal(path,'pveTables');requests++;complete=ready}
    }
    const manager=load('manager/StaticManager',{
        ProgressReset:{resetOldProgress},ModuTables,Paths:{PATHS:{json:'json'}},
        SecretManager:{default:{secret:(_,data)=>data}}
    },{sys:{localStorage},resources}).default
    await new Promise((resolve,reject)=>manager.loadFile(e=>e?reject(e):resolve()))
    assert.equal(requests,0)
    const pending=manager.prepareStages()
    assert.equal(manager.prepareStages(),pending)
    complete(null,{json:{static_pve_stage:[]}})
    await assert.rejects(pending,/Missing static_special_pve_stage/)
    assert.equal(manager.file.static_pve_stage,undefined)
    const retry=manager.prepareStages()
    complete(null,{json:stages})
    await retry
    await manager.prepareStages()
    assert.equal(requests,2)
    for(const key of stageNames)assert.deepEqual(manager.file[key],stages[key])
    assert.deepEqual(localStorage.snapshot(),{...kept,[marker]:'5'})
}
function client(storage,statuses,observe=()=>{}){
    const calls=[],player={isOutLine:false,refreshNaturalDay(){}}
    class XHR {
        open(verb,url){this.op=url.split('/').pop()}
        setRequestHeader(){}
        abort(){}
        send(raw){
            const body=JSON.parse(raw)
            calls.push([this.op,body])
            observe(player,calls)
            this.status=statuses.shift()
            assert.notEqual(this.status,undefined,'unexpected request')
            if(this.status===0)return
            this.responseText=JSON.stringify({status:this.status===200?0:this.status,data:{
                time:100,expiresAt:20000,uid:'user',account:body.account?.toLowerCase(),token:'token'
            }})
            this.onload()
        }
    }
    const api=load('net/CloudCommand',{ModuTables,PlayerManager:{default:player},GameManager:{default:{setServerTime(){}}}},
        {sys:{localStorage:storage}},XHR)
    return {calls,...api}
}
async function accounts(){
    const account='Jiang007',login=['login',{account}]
    const store=memory(kept)
    resetOldProgress(store,ModuTables.tables)
    const live=client(store,[200,200,401,200,200])
    assert.equal(live.lastAccount(),'')
    await assert.rejects(live.request('profile'),/请先登录/)
    const {minLength:min,maxLength:max}=ModuTables.tables.account[0]
    for(const bad of ['',null,undefined,123,'AAA','333','汉A1','a.b2',' ab2','a2 ','a2\n','x'.repeat(max)+'1']){
        await assert.rejects(live.loginAccount(bad))
    }
    assert.equal(live.calls.length,0)
    assert(live.validAccount('J'.repeat(min-1)+'1')&&live.validAccount('J'.repeat(max-1)+'1'))
    await live.loginAccount(account)
    assert.equal(live.lastAccount(),account)
    await live.request('one')
    store.setItem('due.account.'+live.apiBase,'Other3')
    await live.request('two')
    assert.deepEqual(live.calls,[login,['one',{}],['two',{}],login,['two',{}]])
    assert.equal(live.lastAccount(),'Other3','token renewal overwrote a different tab')
    live.resetLogin()
    await assert.rejects(live.request('three'),/请先登录/)
    for(const status of [400,401,403,429,500,503,0]){
        const fault=client(store,[status])
        await assert.rejects(fault.loginAccount(account),e=>e.status===status)
        assert.deepEqual(fault.calls,[login])
        assert.equal(fault.lastAccount(),'Other3')
    }
    const cancel=client(store,[200],player=>{player.isOutLine=true})
    await assert.rejects(cancel.loginAccount(account),/取消/)
    assert.equal(cancel.lastAccount(),'Other3')
    const race=client(memory(),[200,200])
    const first=race.loginAccount('First42')
    const second=race.loginAccount('Second43')
    await assert.rejects(first,/取消/)
    await second
    assert.equal(race.lastAccount(),'Second43')
}
startup()
packedStartup().then(accounts).then(()=>console.log('Packed startup, progress reset, named login, renewal and retry isolation passed'))
    .catch(e=>{console.error(e);process.exitCode=1})
