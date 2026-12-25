// Run from the repo root. Optional argument: the unoptimized workspace to time
// against. This measures simulation kernels in isolation, never GPU or browser FPS.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const ts = require('typescript')

function fixture(root) {
    const vector = (x,y,z=0) => ({
        x,y,z, sub(b) {return vector(x-b.x,y-b.y,z-b.z)}, mag() {return Math.sqrt(x*x+y*y+z*z)}
    })
    const cc = {v2:vector}
    const events = []
    const modules = {ModuTables:require('../scripts/load-modu.cjs'),
        UnitBase:{default:function(){}}, PlayerManager:{default:{isForbidNumber:false}},
        EventDispatcher:{default:{dispatchEvent(...args) {events.push(args)}}},
        Events:{default:{fight_kill_exp_event:'xp',game_logic_event:'logic'}},
        GameManager:{default:{runeType:1}}, Enum:{COMMONLOGICTYPE:{kill:'kill',hurt:'hurt'}}
    }
    const rng = Object.create(Math)
    let seed = 11
    rng.random = () => ((seed = (seed*16807)%2147483647)/2147483647)
    function load(name) {
        const source = fs.readFileSync(path.join(root,'assets/scripts/app',name+'.ts'),'utf8')
        const js = ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES5}}).outputText
        const exports = {}
        new Function('require','exports','cc','Math',js)(p=>modules[path.basename(p)] || {},exports,cc,rng)
        modules[path.basename(name)] = exports
        return exports.default || exports
    }
    const {ES,DS} = load('other/Global')
    const {ATTRTYPE,STATETYPE,CAMPTYPE,SEARCHTYPE,BULLETTYPE,CONDITIONTYPE,SKILLTYPE} = load('other/FightEnum')
    load('other/Contants')
    // The optional comparison tree may predate evolution.
    const current = root === process.cwd() || fs.existsSync(path.join(root,'assets/scripts/app/model/hero/NativeArts.ts'))
    if (current) {
        load('model/SmithRoster')
        load('model/hero/NativeArts')
        load('module/pve/InkEvolution')
        load('module/pve/InkCombat')
        load('model/states/SkillMg')
    }
    const secret = current && load('manager/SecretManager')
    const table = load('manager/StaticManager')
    for (const key of ['static_hero','static_skill','static_special','static_strength']) {
        const json = fs.readFileSync(path.join(root,'assets/resources/json',key+'.json'))
        table.file[key] = secret ? secret.secret(key,JSON.parse(json)) : Object.values(JSON.parse(json))
    }
    const Addition = load('model/states/Addition'), Real = load('model/states/RealValue')
    const Status = load('model/states/SpecialOwner'), Condition = load('model/states/Condition')
    const Notes = load('model/states/Notes'), Hurt = load('model/states/HurtDeal')
    const Actor = load('model/ActorBase')
    const fm = {
        next:0, get uniqueId() {return ++this.next},
        getHeroByid(id) {return id==='0'?hero:null},
        getActorsByCamp(camp) {return camp===CAMPTYPE.monster?targets:camp===CAMPTYPE.hero?[hero]:[]},
        ink:{atlas:true, hit(...args) {events.push(['hit',args[0],args[2]])}},
        dealGlobalSpecial(){}, addRecord(id,hurt) {events.push(['record',id,hurt])},
        flyNum(num,type) {events.push(['fly',num,type])}
    }
    function actor(i,x,y,z=0) {
        const a = new Actor()
        Object.assign(a,{
            uid:String(i), fm, campType: i?CAMPTYPE.monster:CAMPTYPE.hero, normalSkill:'100011',
            node:{x,y,z, get position() {return vector(this.x,this.y,this.z)}, emit(){}},
            data:{type:1}, onState(s) {return this.state===s}, _buffs:{addBuffs(ids){if(ids.length) events.push(['buffs',ids])}},
            bloodItem:{}
        })
        a._addition = new Addition(a)
        a._special = new Status(a)
        a._notes = new Notes(a)
        a._realValue = new Real(a)
        a._realValue.initBaseData({hp:ES(500),attack:ES(13.7),crit:ES(30),critHurt:ES(200),speed:ES(132),atkSpeed:ES(75)})
        a._condition = new Condition(a)
        a._condition.init(a._realValue)
        a._hurtDeal = new Hurt(a)
        a._hurtDeal.init(a._realValue)
        return a
    }
    const hero = actor(0,0,0)
    const targets = Array.from({length:80},(_,i)=>actor(i+1,100+i*3,i%7))
    const skill = hero._addition.getSkillData(hero.normalSkill)
    function nativeChecks() {
        const {released} = modules.SmithRoster
        const Skill = modules.SkillMg.default
        const skillData = new Addition(hero)
        skillData.addAddition(['21001','21005','21009','21003'],false)
        for (const id of released) {
            const h = table.getStaticValue('static_hero',id)
            assert.deepEqual(JSON.parse(h.extraStates),[],h.name)
            assert(DS(h.attack)>0 && DS(h.atkSpeed)>0 && DS(h.rage)>0,h.name)
            const meter = new Skill({bloodItem:{},showCanCastSkill(){}})
            meter.setRecoveryRage(DS(h.rage))
            meter.setMaxRage(DS(h.maxRage))
            meter.update2(meter.getMaxRage()/DS(h.rage))
            assert(meter.isFull(),h.name)
            for (const [kind,key] of [[SKILLTYPE.normal,h.normalSkill],[SKILLTYPE.major,h.initiativeSkill]]) {
                const s=skillData.getSkillData(key)
                assert.equal(s.skillType,kind,s.name)
                assert(s.atk>0 && s.range>0 && hero.hasTarget(s),s.name)
                assert.deepEqual(JSON.parse(s.campType),[CAMPTYPE.monster],s.name)
                for(const prop of ['buff','atkBuff','hurtBuff','killBuff','killCondition'])
                    assert.deepEqual(JSON.parse(s[prop]),[],s.name+' '+prop)
                if ([BULLETTYPE.cell,BULLETTYPE.range].includes(s.type)) {
                    // The four staggered paper shadows each use a point collider.
                    const radius=JSON.parse(s.hurtRect)[0]
                    assert((s.id===100271 ? radius===0 : radius>0) && JSON.parse(s.hurtTime).length,s.name)
                }
            }
        }
        assert.equal(table.getStaticValue('static_skill',100122).campType,'[0]')
        const rows=key=>secret.secret(key,require('../assets/resources/json/'+key+'.json'))
        const buffs=new Map(rows('static_buff').map(b=>[b.id,b]))
        const {BUFFTYPE,BUFFGROWTYPE}=modules.FightEnum
        for(const set of ['static_rune','static_rune_super','static_rune2','static_rune_super2']) {
            const rune=rows(set).find(r=>[11022,81027].includes(r.old_rune_id||r.id))
            assert(['断金结','朱砂记'].includes(rune.name.replace('咒·','')))
            for (const suffix of ['', '2']) {
                const buff=buffs.get(JSON.parse(rune['value'+suffix])[0])
                assert.equal(buff.type,BUFFTYPE.grow)
                assert.equal(buff.key,BUFFGROWTYPE.hurt)
                assert(buff.value>0 && rune['des'+suffix].includes(buff.value+'%'))
            }
        }
        const rewards=new Addition(hero)
        rewards.addAddition(['21004','21013'],false)
        assert.deepEqual(JSON.parse(rewards.getSkillData('100101').killBuff),[31107,81053])
        const ink=modules.InkCombat, saved={...ink},contacts=[]
        const mob=actor(81,10,0),before=events.length
        ink.evolutionFactor=()=>2
        ink.evolutionContact=(h,m,n,major)=>contacts.push([h.uid,m.uid,n,major])
        const shot={...skill,crit:0,atk:1}
        mob._hurtDeal.addHurt(shot,hero._realValue.realFight)
        fm.brush={contact(){},modify:(m,h,s,n)=>n+1}
        mob._hurtDeal.addHurt({...shot,skillType:SKILLTYPE.major},hero._realValue.realFight)
        delete fm.brush
        mob._hurtDeal.evolutionDamage(hero,500)
        mob._hurtDeal.evolutionDamage(hero,500)
        assert.deepEqual(contacts,[['0','81',27,false],['0','81',28,true]])
        assert.equal(mob.isDead,true)
        const hits=events.splice(before)
        assert.equal(hits.filter(e=>e[0]==='xp').length,1)
        assert.equal(hits.filter(e=>e[0]==='record').length,3)
        assert.equal(hits.filter(e=>e[0]==='fly').length,3)
        Object.assign(ink,saved)
        console.log('Native attacks and evolution damage passed',released.length,'heroes')
    }
    function checks() {
        assert.equal(ES(0),'')
        for (const n of [-1, 1, 2.5, 3.2e-28, ...Array.from({length:3000},(_,i)=>(i+1)/7)]) {
            const text = String(n*21534)
            const odds = Array.from(text).filter((_,j)=>j%2).reverse()
            const code = Array.from(text,(x,j)=>j%2?odds[j>>1]:x).join('')
            assert.equal(ES(n),code)
            assert.equal(DS(code),Number(text)/21534)
        }
        table.file.sample=[{id:1,x:[1]},{id:1,x:[2]}]
        table.getStaticValue('sample',1).x[0]=99
        assert.equal(table.getStaticValue('sample','1').x[0],1)
        table.file.sample=[{id:1,x:[3]}]
        assert.equal(table.getStaticValue('sample',1).x[0],3)
        assert.equal(table.getStaticValue('sample',2),null)

        targets[0].season=true
        targets[1].state=STATETYPE.finish
        assert.equal(hero.checkTarget(skill),targets[2])
        assert.deepEqual(hero.findTarget(skill).slice(0,2),[targets[0],targets[2]])
        assert.equal(hero.checkTarget({...skill,range:100}),targets[0])
        targets[0].node.z = 1
        assert.equal(hero.checkTarget({...skill,range:100}),undefined)
        assert.equal(hero.checkTarget({...skill,search:SEARCHTYPE.enemy}).x,0)
        assert.equal(hero.checkTarget({...skill,search:SEARCHTYPE.out,range:0}).x,0)
        hero._recordTarget.set(String(skill.id),targets[6])
        assert.equal(hero.checkTarget({...skill,type:BULLETTYPE.laser}),targets[6])
        hero._recordTarget.clear()

        const seen=[]
        hero.state=STATETYPE.wait
        hero.states=[3,1,1,2].map((sort,i)=>({id:i,sort,from:[STATETYPE.wait],to:'test',uid:String(i)}))
        hero.dotest = state=>seen.push(state.id)
        const original=hero._condition.check
        hero._condition.check=s=>{seen.push(s.id);return true}
        hero.updateState()
        hero._condition.check=original
        assert.deepEqual(seen,[0,1,2,3,1])
        assert.equal(hero._condition.checkCurrent([[CONDITIONTYPE.cd,0,0]]),false)
        assert.equal(hero._condition.checkCurrent([[CONDITIONTYPE.rangeMonster,0,101,CAMPTYPE.monster]]),false)

        const mob=targets[4], live=mob._realValue.realFight
        mob._realValue.changeHp(420)
        mob._realValue.setBuffAdd({key:'hp',value:20,per:true})
        assert.equal(live,mob._realValue.realFight)
        assert.equal(DS(live.maxHp),600)
        assert.equal(DS(live.hp),420)
        const major=Object.freeze({...skill,skillType:SKILLTYPE.major,killBuff:'[55]'})
        hero._special.checkS2Nor=()=>true
        const fight=hero._realValue.realFight
        for(let i=0;i<20;i++) mob._hurtDeal.addHurt(major, fight)
        assert.equal(major.skillType,SKILLTYPE.major)
        assert.equal(mob.isDead,true)
        assert.equal(events.filter(e=>e[0]==='xp').length,1)
        assert.equal(events.filter(e=>e[0]==='buffs').length,1)
        targets[5]._hurtDeal.addBuffHurt({value:12,percent:1},major,fight)
        hero._special.checkHurt2Normal = x=>x/2
        targets[5]._hurtDeal.addRuneHurt(major,fight,30,hero)
        return events
    }
    const state={condition:[[CONDITIONTYPE.aim,3,1]],uid:'benchmark'}
    function bench() {
        let hits=0
        const t0=performance.now()
        for(let i=0;i<5000;i++) {
            hero.node.x = i%650
            if (hero._condition.check(state)) hits++
            for (const mob of targets) hits += mob._condition.getHpPer() + mob._realValue.getUseAttr(ATTRTYPE.speed)
        }
        return {hits, ms: performance.now()-t0}
    }
    return {checks,bench,nativeChecks}
}

const current=fixture(process.cwd())
const log=current.checks()
fixture(process.cwd()).nativeChecks()
console.log('Simulation checks passed',log.length,'events')
if(process.argv[2]){
    const original=fixture(process.argv[2])
    assert.deepEqual(log,original.checks())
    const runs=[[],[]]
    for(let i=0;i<11;i++){
        const a=original.bench(), b=current.bench()
        assert.equal(a.hits,b.hits)
        if(i>=2) {runs[0].push(a.ms);runs[1].push(b.ms)}
    }
    const [before,after]=runs.map(x=>x.sort((a,b)=>a-b)[4])
    console.log('Simulation kernel median ms, 5000 queries + 400000 HP/speed reads', {before,after,ratio:before/after})
}
