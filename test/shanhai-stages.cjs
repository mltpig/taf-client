// Keep the v1 simulator immutable. Rules for later stages live only in Go.
// shanhai-server.cjs checks this roster against the live server tables.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const ts=require('typescript')
function load(name){
    const source=fs.readFileSync('test/fixtures/shanhai/'+name+'.ts','utf8')
    const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES5,module:ts.ModuleKind.CommonJS}}).outputText
    const exports={}
    new Function('exports','require',js)(exports,id=>assert.fail('unexpected dependency '+id))
    return exports
}
const {config,formation}=load('ShanhaiPvpConfig')
const {beasts,stages,enemies,prepare,cast,aim,scale}=load('ShanhaiStages')
const names='九尾狐 毕方 当康 旋龟 刑天 夔牛 穷奇 共工 烛龙 朱厌 狰 蛊雕 驳 猰貐 蠃鱼 赤鱬 巴蛇 相柳 狌狌 鹿蜀 天狗 讙 肥遗 长右 酸与 狍鸮 帝江 陆吾 开明兽 应龙'.split(' ')
const expansion=require('./fixtures/shanhai/ShanhaiExpansion.json')
assert.equal(new Set([...names,...expansion.map(b=>b.name)]).size,50)
assert.equal(new Set(expansion.map(b=>b.ultimate)).size,20)
for(const [i,b] of expansion.entries()){
    assert.equal(b.id,names.length+i)
    assert(b.name&&b.ultimate&&b.fx&&Number.isInteger(b.beats)&&b.beats>1)
}
assert.deepEqual(beasts,names)
assert.equal(stages.length,names.length)
const checked=new Set()
const rage=u=>u.rage
const shield=u=>u.shield
const speed=u=>u.speed
function hit(actor,target,kind='normal',damage=1,hp=500){
    return {hero:actor.id,target:target.id,kind,hits:[{target:target.id,damage,hp}]}
}

function check(name,run){
    const i=beasts.indexOf(name),s=stages[i]
    assert(s&&s.foes[0]===i&&!checked.has(i),name)
    checked.add(i)
    assert.match(s.mechanic,/^[\u3400-\u9fff]{2,4}$/)
    assert(s.tip&&s.hint&&s.tip!==s.hint)
    const foes=enemies(i,config),lord=foes[0]
    assert(foes.every(u=>u.cell>=0&&u.cell<9&&u.meter===u.passive.initial&&u.hp===u.maxHp))
    assert(foes.some(u=>u.passive.effect===config.spirits.find(t=>t.id===s.spirit).effect))
    assert(foes.every(u=>u.passive.condition!=='guard'||u.guard))
    const heroes=formation.team.map((id,n)=>({...config.heroes.find(u=>u.id===id),cell:[2,3,6,8,4][n],
        speed:[141,150,162,170,136][n],rage:50}))
    const b={round:1,rounds:[],rageMax:config.rageMax,manaMax:config.manaMax,mana:[3,3],units:[...heroes,...foes]}
    const open=(round=b.round)=>{b.round=round;prepare(i,b)}
    const previous=(events,skill=0,target=0)=>{
        b.rounds.push({events,orders:[{skill,target},{skill:0,target:0}]})
        b.round=b.rounds.length+1
    }
    const reveal=(skill,target=0)=>cast(i,b,[{skill,target},{skill:0,target:0}])
    const pick=(base,actor=lord)=>aim(i,b,actor,base,false)
    const mult=(a,t,ult=false)=>scale(i,b,a,t,ult)
    run({heroes,foes,lord,b,open,previous,reveal,pick,mult})
}

check('九尾狐',({heroes:h,foes,lord,pick})=>{
    h[3].hp=10
    h[1].hp=0
    assert.equal(pick(h[0],lord),h[3])
    assert.equal(pick(h[0],foes[1]),h[0])
})
check('毕方',({heroes:h,lord,b,mult})=>{
    assert.equal(mult(lord,h[1]),1)
    b.round=2
    assert.equal(mult(lord,h[1]),1.35)
    assert.equal(mult(lord,h[0]),1)
})
check('当康',({foes:f,lord,open})=>{
    lord.hp=1
    f[1].hp-=300
    f[2].hp-=500
    f[3].hp=0
    open()
    assert.deepEqual(f.map(shield),[0,0,260,0,0])
    lord.hp=0
    open()
    assert.equal(f[2].shield,260)
})
check('旋龟',({heroes:[h],foes:[lord,f],mult})=>{
    assert.equal(mult(h,lord),.5)
    assert.equal(mult(h,lord,true),1.25)
    assert.equal(mult(h,f),1)
})
check('刑天',({foes:f,lord,open})=>{
    open()
    assert.equal(lord.rage,20)
    f[1].hp=f[2].hp=0
    open()
    assert.equal(lord.rage,50)
    lord.rage=90
    open()
    assert.equal(lord.rage,100)
})
check('夔牛',({foes:f,open})=>{
    f[4].hp=0
    open(2)
    assert.equal(f[0].rage,20)
    open(3)
    assert.deepEqual(f.map(rage),[60,60,60,60,20])
    open(6)
    assert.equal(f[0].rage,100)
})
check('穷奇',({heroes:h,pick})=>{
    assert.equal(pick(h[0]),h[2])
    h[2].hp=0
    assert.equal(pick(h[0]),h[1])
    h[1].hp=0
    assert.equal(pick(h[0]),h[0])
})
check('共工',({heroes:h,open})=>{
    h[0].rage=5
    h[1].rage=95
    open()
    assert.deepEqual(h.map(rage),[0,100,70,30,50])
})
check('烛龙',({heroes:[melee,ranged],lord,mult,b})=>{
    assert.equal(mult(melee,lord),1.25)
    assert.equal(mult(ranged,lord),1)
    b.round++
    assert.equal(mult(melee,lord),1)
    assert.equal(mult(ranged,lord),1.25)
    assert.equal(mult(lord,ranged),1)
})
check('朱厌',({foes:[lord,f],reveal})=>{
    reveal(3,f.id)
    assert.equal(lord.rage,20)
    reveal(1,f.id)
    assert.equal(lord.rage,60)
})
check('狰',({heroes:[h],foes:f,lord,mult})=>{
    assert.equal(mult(h,lord),.4)
    f[1].hp=0
    f[2].cell=0
    assert.equal(mult(h,lord),.7)
    assert.equal(mult(h,f[3]),1)
})
check('蛊雕',({heroes:h,lord,open})=>{
    h[3].hp=0
    open()
    assert.deepEqual(h.map(rage),[50,50,25,50,50])
    lord.hp=0
    open()
    assert.equal(h[2].rage,25)
})
check('驳',({heroes:[h],lord,mult})=>{
    h.shield=1
    assert.equal(mult(h,lord,true),2)
    h.shield=0
    assert.equal(mult(h,lord,true),1)
    lord.shield=1
    assert.equal(mult(lord,h),1)
})
check('猰貐',({heroes:[h],lord,mult})=>{
    h.hp=h.maxHp/2+1
    assert.equal(mult(lord,h),1)
    h.hp--
    assert.equal(mult(lord,h),1.4)
})
check('蠃鱼',({b,reveal,lord})=>{
    reveal(3,lord.id)
    assert.equal(b.mana[0],3)
    reveal(0)
    assert.equal(b.mana[0],4)
    b.mana[0]=b.manaMax
    reveal(0)
    assert.deepEqual(b.mana,[b.manaMax,3])
})
check('赤鱬',({heroes:h,foes:[lord,f],mult})=>{
    assert.equal(mult(h[0],lord),1.5)
    assert.equal(mult(h[1],lord),.5)
    assert.equal(mult(h[0],f),1)
})
check('巴蛇',({b,lord,reveal})=>{
    reveal(0)
    assert.equal(lord.rage,20)
    b.round=2
    b.mana[0]=1
    reveal(0)
    assert.deepEqual(b.mana,[0,3])
    assert.equal(lord.rage,45)
    reveal(0)
    assert.equal(lord.rage,45)
})
check('相柳',({heroes:h,foes:[lord,f],previous,open})=>{
    previous([hit(lord,h[0],'ultimate'),hit(f,h[0],'ultimate'),hit(f,h[1],'ultimate',0),hit(f,h[2])])
    open()
    assert.deepEqual(h.map(rage),[10,50,50,50,50])
    previous([])
    open()
    assert.equal(h[0].rage,10)
})
check('狌狌',({heroes:h,lord,previous,reveal})=>{
    previous([])
    reveal(0)
    assert.equal(lord.rage,20)
    previous([],2,h[0].id)
    reveal(4,h[1].id)
    assert.equal(lord.rage,20)
    reveal(2,h[1].id)
    assert.equal(lord.rage,100)
})
check('鹿蜀',({foes:f,open})=>{
    open()
    assert.deepEqual(f.map(rage),[20,50,50,20,20])
    f[0].hp=0
    open()
    assert.equal(f[1].rage,50)
})
check('天狗',({heroes:[h],b,lord,mult})=>{
    b.mana[0]=0
    assert.equal(mult(h,lord,true),.5)
    assert.equal(mult(h,lord),1)
    assert.equal(mult(lord,h,true),1)
    b.mana[0]=1
    assert.equal(mult(h,lord,true),1)
})
check('讙',({heroes:h,foes:[lord,f],previous,pick})=>{
    assert.equal(pick(h[0]),h[0])
    previous([hit(h[1],lord),hit(h[2],lord),hit(h[3],lord,'normal',0),hit(h[4],f)])
    assert.equal(pick(h[0]),h[2])
    h[2].hp=0
    assert.equal(pick(h[0]),h[1])
})
check('肥遗',({b,open})=>{
    open(2)
    assert.equal(b.mana[0],3)
    open(3)
    assert.deepEqual(b.mana,[2,3])
    b.mana[0]=1
    open(4)
    assert.equal(b.mana[0],1)
})
check('长右',({heroes:h,lord,b,mult})=>{
    for(const lane of [0,1,2,0]){
        assert.equal(mult(lord,h[lane]),1.4)
        assert.equal(mult(lord,h[(lane+1)%3]),1)
        b.round++
    }
})
check('酸与',({heroes:h,foes:f,previous,open})=>{
    previous([hit(f[0],h[0],'normal',1,0)])
    open()
    assert.equal(h[1].rage,50)
    h[0].hp=0
    previous([hit(h[1],f[1],'normal',1,0),hit(h[2],f[2],'ultimate',1,0)])
    open()
    assert.deepEqual(h.map(rage),[50,30,30,30,30])
})
check('狍鸮',({heroes:h,foes:[lord,f],previous,open})=>{
    previous([hit(f,h[1],'normal',1,0),hit(lord,h[0])])
    open()
    assert.equal(lord.rage,20)
    previous([hit(lord,h[0],'normal',1,0)])
    open()
    assert.equal(lord.rage,100)
})
check('帝江',({heroes:h,open})=>{
    const before=h.map(speed)
    open()
    assert.deepEqual(h.map(speed),[141,150,162,136,170])
    open(2)
    assert.deepEqual(h.map(speed),before)
    h[4].hp=0
    open(3)
    assert.deepEqual(h.map(speed),[170,150,162,141,136])
})
check('陆吾',({heroes:[h],foes:[lord,f],mult})=>{
    assert.equal(mult(h,lord,true),1)
    assert.equal(mult(h,f),1)
    assert.equal(mult(h,f,true),.55)
    lord.hp=0
    assert.equal(mult(h,f,true),1)
})
check('开明兽',({foes:f,previous,open})=>{
    previous([],3,f[1].id)
    open()
    assert.equal(f[1].shield,0)
    previous([],1,f[1].id)
    open()
    assert.deepEqual(f.map(shield),[0,350,0,0,0])
    f[2].hp=0
    previous([],1,f[2].id)
    open()
    assert.equal(f[2].shield,0)
})
check('应龙',({heroes:[h],foes:f,lord,open,mult})=>{
    open(1)
    assert(f.every(u=>u.shield===180&&u.rage===20))
    f.forEach(u=>u.shield=0)
    open(2)
    assert(f.every(u=>!u.shield&&u.rage===50))
    assert.equal(mult(h,lord),1)
    open(3)
    assert.equal(mult(h,lord),1.5)
    assert.equal(mult(lord,h),1)
    open(4)
    assert.equal(mult(h,lord),1)
    assert(f.every(u=>u.shield===180&&u.rage===50))
})
assert.equal(checked.size,stages.length)
console.log('Shanhai:',checked.size,'stage effects and counterplay checked')
