// Simulate both completion orders and retries without writing to the actual save.
const assert = require("node:assert/strict")
const ts = require("typescript")
const fs = require("node:fs")
const source = fs.readFileSync('assets/scripts/app/module/login/LoginScene.ts','utf8')
const {outputText} = ts.transpileModule(source, {compilerOptions:{
    module:ts.ModuleKind.CommonJS, experimentalDecorators:true, target:ts.ScriptTarget.ES2017
}})
for (const slow of [false,true]) {
    const calls=[], pending={}
    const cc={_decorator:{ccclass:x=>x,property:()=>()=>{}},isValid:o=>o.alive,warn(){}}
    const deps={
        GameView:class {},
        FightEnum:{SCENETYPE:{none:0}},
        GameUtils:{loadScene:s=>calls.push(s.name)},
        AssetManager:{init:done=>pending.panel=done},
        StaticManager:{loadFile:done=>pending.tables=done},
        PlayerManager:{init:()=>calls.push('player')},
        HeroManager:{init:()=>calls.push('heroes')}
    }
    const scope={}
    new Function("require","exports","cc",outputText)(key=>key.endsWith("/FightEnum")?deps.FightEnum:key.endsWith("/CloudCommand")?{lastAccount:()=>"Hero8"}:key.endsWith("/ModuTables")?require("../scripts/load-modu.cjs"):({default:deps[key.split('/').pop()]}),scope,cc)
    const login=Object.assign(new scope.default(),{alive:true,txtLoad:{},loginBtn:{},lineBtn:{active:false},
        resetSession:()=>calls.push('reset'),account:{},field:{},showHint(){},
        connect:()=>calls.push('connected')})
    login.loadFile()
    assert(!login.lineBtn.active && !login.loginBtn.active && !calls.length)
    pending.tables(new Error("network"))
    assert(!login.lineBtn.active && login.loginBtn.active && !calls.length)
    login.onTouchEnd("loginBtn")
    assert(!login.lineBtn.active && !login.loginBtn.active && !calls.length)
    pending.tables()
    assert(pending.panel)
    assert(login.lineBtn.active)
    assert.deepEqual(calls,['reset','heroes'])
    assert.equal(login.account.string,'Hero8')
    assert(login.field.active&&login.loginBtn.active)
    login.onTouchEnd("loginBtn")
    assert.deepEqual(calls,['reset','heroes','connected'])
    if(!slow)pending.panel()
    login.openGame()
    assert(!login.lineBtn.active && !login.loginBtn.active)
    if(slow){
        pending.panel(new Error("network"))
        assert(login.loginBtn.active)
        login.onTouchEnd("loginBtn")
        assert(!login.loginBtn.active)
    }
    pending.panel()
    assert.deepEqual(calls,['reset','heroes','connected','main'])
    login.loadFile()
    login.alive=false
    pending.tables()
    assert.equal(calls.length,4)
}
console.log('Login load order, retry and late callbacks passed')
