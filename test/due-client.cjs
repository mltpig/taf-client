// Run from the project root with TypeScript available via NODE_PATH.
const ts = require('typescript')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const storage = new Map([['save', 'original']])
const hints = [], calls = [], responses = [], awards = []
let loading = 0
const player = {
    codeData: [], refreshNaturalDay(time) { assert.equal(time, 1700000000000) },
    exchangeCode(code) { return this.codeData.includes(code) },
    addExchangeCode(code) { this.codeData.push(code) },
    addProp(items) { awards.push(...items) }
}
const cc = { Component:function(){},
    sys: {localStorage: {getItem: k => storage.get(k), setItem: (k,v) => storage.set(k,v)}},
    _decorator: {ccclass: cls => cls, property: () => () => {}}, isValid: () => true
}
class XHR {
    open(method,url) {
        assert.equal(method,'POST')
        this.path = url.split('/api/v1/')[1]
    }
    setRequestHeader(k,v) { this[k] = v }
    send(body) {
        calls.push([this.path, JSON.parse(body), this.Authorization])
        const [status, data] = responses.shift()
        if (!status) return
        this.status = status
        this.responseText = JSON.stringify({status: status === 200 ? 0 : status, data: {time:1700000000000,...data}})
        this.onload()
        this.onerror() // late event must be ignored
    }
    abort() { this.onerror() }
}
const modules = {
    ModuTables: require("../scripts/load-modu.cjs"),
    GameManager: {default:{addLoading(){loading++},delLoading(){loading--},setServerTime(){}}},
    PlayerManager: {default: player}, GameUtils: {default:{messageHint: msg => hints.push(msg)}},
    GameView: {default:function(){}}, Ver:{default:{version:1149}},
    Enum:{ITEMTYPE:{patch:5}, SELECTBTNTYPE:{model_normal2:2}},
    Global:{checkArrayIn:(arr,key)=>arr.includes(key)}
}
function load(file) {
    const source = fs.readFileSync('assets/scripts/'+file+'.ts','utf8')
    const js = ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES5,experimentalDecorators:true}}).outputText
    const exports = {}
    new Function('require','exports','cc','XMLHttpRequest','setTimeout', js)(
        name=>modules[name.split('/').pop()]||{},exports,cc,XHR,(fn,ms)=>setTimeout(fn,ms===6000?5:0))
    return modules[file.split('/').pop()] = exports
}
const ok = data => [200,data]
const login = token => ok({uid:'player1',account:'hero007',token,expiresAt:1700003600000})
// A timeout and its retry can span multiple timer turns under build load.
async function flush() {
    const deadline = Date.now()+2500
    do { await new Promise(resolve => setTimeout(resolve,5)) }
    while (loading && Date.now()<deadline)
    assert.equal(loading,0,'mock request did not settle')
}
async function run() {
    load('app/manager/CloundKey')
    const api = load('app/net/CloudCommand')
    await assert.rejects(api.request('getServerTime'),/请先登录/)
    assert.equal(calls.length,0)
    responses.push(login('a'),ok({verNum:1149}),ok({}))
    await api.loginAccount('Hero007')
    await Promise.all([api.request('getServerTime'),api.request('getServerRank',{index:1,runeType:1})])
    assert.deepEqual(calls[0],['login',{account:'Hero007'},undefined])
    assert.deepEqual(calls[1],['getServerTime',{},'Bearer a'])
    assert.equal(player.uid,'player1')
    responses.push([401,{}],login('b'),ok({list:[{wave:1,score:9},{wave:2,score:2},{wave:2,score:7}]}))
    const rank = new (load('app/module/main/RankLayer').default)()
    Object.assign(rank,{tabType:2,mapData:[{index:15}],rankList:{},scrollView:{stopAutoScroll(){}},noRankTxt:{}})
    rank.showTab(0)
    await flush()
    assert.deepEqual(calls[4],['login',{account:'Hero007'},undefined])
    assert.deepEqual(calls[5],['getServerRank',{index:15,runeType:2},'Bearer b'])
    assert.deepEqual(rank.mapArray.map(r=>r.score),[7,2,9])
    const play = new (load('app/module/common/PlayLayer').default)()
    function redeem(code) {
        play.codeBox={textLabel:{string:code}}
        play.onTouchEnd('codeBtn')
    }
    const gold = JSON.stringify([{bid:14001,type:4,num:10}])
    responses.push([0],[503,{}])
    redeem('one'); redeem('one')
    await flush()
    assert.equal(loading,0)
    assert.equal(awards.length,0)
    responses.push(ok({code:{one:gold},totalCode:''}))
    redeem('one')
    await flush()
    const ids = calls.slice(6).map(c=>c[1].requestId)
    assert.equal(ids.length,3)
    assert.match(ids[0],/^[A-Za-z0-9_-]{16,64}$/)
    assert.equal(new Set(ids).size,1)
    responses.push(ok({totalCode:{one:gold,two:gold}}))
    redeem('666')
    await flush()
    assert.notEqual(calls.at(-1)[1].requestId,ids[0])
    assert.equal(awards.length,2)
    assert.deepEqual(player.codeData,['one','two'])
    let unlocked = false
    responses.push([400,{error:'上传失败'}])
    new api.default('updateServerRank',{data:{secret:'abc'}},assert.fail,()=>unlocked=true)
    await flush()
    assert.ok(unlocked && loading===0 && hints.includes('上传失败'))
    const requests = calls.length
    let daily = 0, achievements = 0
    Object.assign(player,{
        updateDailyData(type,n){assert.equal(type,8);daily+=n},
        updateAchieveData(type,n){assert.equal(type,9);achievements+=n},
        updateTaskState(){},adLimit:99,review:true
    })
    Object.assign(modules.Enum,{COMMONLOGICTYPE:{ad:7},DAILYTYPE:{ad:8},ACHIEVETYPE:{ad:9}})
    modules.Events={default:{game_logic_event:'logic'}}
    modules.EventDispatcher={default:{dispatchEvent(name,data){
        assert.equal(name,'logic')
        modules.LogicManager.default.commonDeal(data)
    }}}
    modules.GameManager.default.getFM=()=>({})
    modules.Global.DS=Number
    modules.StaticManager={default:{getItemIdByHero:id=>Number(id)}}
    load('app/manager/LogicManager')
    load('sdk/AdManager')
    const Center = load('app/module/main/AdLayer').default
    const results = ['PveResult','PveCommonResult'].map(name=>load('app/module/pve/'+name).default)
    for (const offline of [false,true]) {
        player.isOutLine=offline
        const center=new Center()
        let release
        Object.assign(center,{lookBtn:{interactable:true},selectId:'15001',
            scheduleOnce:cb=>release=cb,
            adData:Array.from({length:5},(_,i)=>({patch:i+1,gold:100,num:0,total:999}))})
        for(const i of [0,1,2,3,4,4]){
            center.showAdSelect(i)
            const before=awards.length
            center.onTouchEnd('lookBtn')
            center.onTouchEnd('lookBtn')
            assert.equal(awards.length,before+2)
            assert.deepEqual(awards.at(-2),{type:5,bid:15001,num:i+1})
            release()
        }
        for(const Result of results){
            const screen=new Result()
            Object.assign(screen,{adBtn:{},adTxt:{},initView(){},rewardData:[{bid:14001,type:4,num:5}]})
            screen.showComplete_()
            assert.ok(screen.adBtn.active)
            const before=awards.length
            screen.onTouchEnd('adBtn')
            screen.onTouchEnd('adBtn')
            assert.equal(awards.length,before+1)
            assert.equal(screen.adBtn.active,false)
        }
    }
    assert.equal(daily,16)
    assert.equal(achievements,16)
    assert.equal(calls.length,requests)
    await assert.rejects(api.request('getServerTime'),/离线/)
    const Scheduler = load('app/manager/scheduler/GameSchedulerScript').default
    const clock = new Scheduler()
    const midnight = new Date(2026,11,18).getTime()
    let days = 0
    player.refreshNaturalDay = time=>{ assert.equal(time,midnight);days++ }
    clock.setServerTime(midnight-1000)
    clock.update(1)
    clock.update(1)
    assert.equal(days,1)
    assert.equal(player.serverTime,midnight+1000)
    assert.equal(storage.get('save'),'original')
    assert.equal(responses.length,0)
    console.log('due-client mock passed')
}
run().catch(e=>{console.error(e);process.exitCode=1})
