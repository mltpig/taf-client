// Exercise the shipped ES5 storage and player state against disposable stores.
// No browser, server, guest keys or real player data are read or written.
const assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript")
const ModuTables=require("../scripts/load-modu.cjs")
const assets=ModuTables.readAssets()
const {tables}=ModuTables
const code=new Map()

function runtime(storage){
    const cc={sys:{localStorage:storage},size:(width,height)=>({width,height})}
    const modules={
        ModuTables,Events:{default:{}},EventDispatcher:{default:{dispatchEvent(){}}},
        GameUtils:{default:{addHero(){}}},BrushUi:{theme:{}},
        StaticManager:{default:{
            getStaticValues:key=>Object.values(assets[key]),
            getStaticValue:(key,id)=>assets[key][id]
        }}
    }
    function load(file){
        if(!code.has(file)){
            const source=fs.readFileSync("assets/scripts/"+file+".ts","utf8")
            const {outputText}=ts.transpileModule(source,{compilerOptions:{
                module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES5
            }})
            code.set(file,new Function("cc","exports","require",outputText))
        }
        const out=modules[file.split("/").pop()]={}
        code.get(file)(cc,out,path=>modules[path.split("/").pop()]||{})
        return out
    }
    load("framework/utils/MD5")
    load("framework/utils/Base64")
    const {ES,DS}=load("app/other/Global")
    load("app/other/Enum")
    load("app/model/SmithRoster")
    const ver=load("app/manager/Ver").default
    load("app/manager/ProgressReset").resetOldProgress(storage,tables)
    load("framework/utils/LocalDataManager")
    const player=load("app/manager/PlayerManager").default
    const heroes=load("app/manager/HeroManager").default
    const tower=load("app/module/pve/BrushTypes")
    const nav=load("app/module/pve/AtlasUi")
    heroes.init()
    function open(uid){
        player.uid=""
        if(uid){
            player.uid=uid
            player.init()
        }else player.initOutLine()
        assert.equal(player.playerData.uid,uid)
        assert.equal(player.isOutLine,!uid)
        assert.equal(heroes.heroData.length,modules.SmithRoster.released.length)
    }
    const plan=n=>({chapter:n,pact:"none",team:tables.progression.starters.slice(n%2).concat(tables.progression.starters.slice(0,n%2))})
    function write(n){
        player.changeName("玩家"+n)
        player.addGold(500*n)
        player.addPatch("10001",n)
        player.addPatch("10010",n)
        player.heroUp("10001")
        player.addExchangeCode("code"+n)
        player.signData.get=true
        player.adData.adReward.push({id:"reward",num:ES(n)})
        player.addAdLimit()
        player.mapData[0].wave=ES(n)
        player.dailyData[0].get=true
        player.achieveData[0].get=true
        player.refreshFightBattle("1",[{index:n,pos:{x:n,y:1},heroId:"10001"}])
        player.setFightLeave({wave:n})
        player.refreshAllLocalStorage()
        tower.saveBest(1,{wave:n,wins:n,kills:n*10,ticket:true})
        tower.saveBest(tables.trials[0].id,{wave:n+1,wins:n,kills:n})
        tower.remember(plan(n))
        nav.rememberSelection(plan(n))
    }
    function verify(n){
        assert.equal(player.playerData.name,n?"玩家"+n:"玩家")
        assert.equal(DS(player.playerData.gold),n*500)
        assert.equal(DS(player.getHeroData("10001").patch),n)
        assert.equal(DS(player.getHeroData("10001").level),n?1:0)
        assert.equal(!!player.getHeroData("10010"),!!n)
        assert.equal(player.bookData.some(h=>h.id==="10010"),!!n)
        assert.equal(heroes.openHeroData.some(h=>h.id==="10010"),!!n)
        assert.deepEqual(player.codeData,n?["code"+n]:[])
        assert.equal(player.signData.get,!!n)
        assert.equal(DS(player.adData.adReward[0]?.num),n)
        assert.equal(player.adLimit,n?1:0)
        assert.equal(DS(player.mapData[0].wave),n)
        assert.equal(player.dailyData[0].get,!!n)
        assert.equal(player.achieveData[0].get,!!n)
        assert.equal(player.getFightBattle("1")[0]?.index||0,n)
        assert.equal(player.getFightLeave()?.wave||0,n)
        assert.equal(tower.best(1).wins,n)
        assert.equal(tower.best(tables.trials[0].id).wins,n)
        assert.equal(tower.preferred(),n||1)
        assert.deepEqual(tower.loadout(),n?{team:plan(n).team,pact:"none"}:null)
        assert.equal(nav.takeSelection(),undefined,"draft leaked across accounts")
    }
    return {open,verify,write,player,ver,tower}
}

for(const desktop of [true,false]){
    const data=new Map([["modu.progress.reset","5"],["other.project","value"]])
    const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)}
    if(desktop)Object.defineProperties(storage,{
        length:{get:()=>data.size},key:{value:index=>Array.from(data.keys())[index]}
    })
    const a="aa11",b="aa1122"
    const first=runtime(storage)
    first.open("")
    first.verify(0)
    first.write(2)
    first.player.resetShowEffect(true)
    const raw=data.get(first.ver.LOCALSTORAGEKEY.playData)
    assert.equal(data.get("modu.lamp.chapter"),"2")
    for(const [id,n] of [[a,3],[b,4]]){
        first.open(id)
        assert(first.player.isForbidEffect)
        first.verify(0)
        first.write(n)
        assert.equal(data.get(first.ver.LOCALSTORAGEKEY.playData),raw)
        assert.equal(data.get("modu.lamp.chapter"),"2")
    }
    first.open(a)
    first.verify(3)
    first.player.clearFightLeave()
    first.open(b)
    first.verify(4)
    first.open("")
    first.verify(2)
    const second=runtime(storage)
    second.open(b)
    second.verify(4)
    second.player.clearLocalStorage()
    second.open(a)
    assert.equal(second.player.getFightLeave(),null)
    assert.equal(second.player.playerData.name,"玩家3")
    assert.equal(second.tower.preferred(),3)
    second.open("")
    second.verify(2)
    assert(second.player.isForbidEffect)
    assert.equal(data.get("other.project"),"value")
    assert.equal(data.get("modu.progress.reset"),"5")
}
console.log("Player storage passed: two named players, offline, re-login, preferences, tower and profile isolation")
