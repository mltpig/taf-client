import type {Attack,Battle,Formation,Order,Passive,Profile,Round,Rules,Unit} from "../../../assets/scripts/app/module/pve/DuelService"
import {art,clocks,config,formation} from "./ShanhaiPvpConfig"
import {aim,cast,enemies,prepare,scale,stages} from "./ShanhaiStages"
import type {Beast} from "./ShanhaiStages"

// This is an offline match. It uses the published duel roster and timeline,
// never a player's inventory, progression, network room or real-time deadline.
export const rules:Rules=config
export const starters=formation.team
export const defaultCells=formation.cells
const side=(u:Unit)=>u.id>0?0:1
const lane=(u:Unit)=>Math.floor(u.cell/3)
const number=(u:Unit)=>rules.numbers[u.cell]
const alive=(u:Unit)=>u.hp>0
const skill=(id:number)=>config.skills.find(s=>s.id===id)
const validCell=(cell:number)=>Number.isInteger(cell)&&cell>=0&&cell<rules.numbers.length
const prefix="shanhai-"
const pending=new WeakMap<Battle,Order>()

export function start(stage:number,f:Formation):Profile {
    const spirit=f.spirit||rules.defaultSpirit
    if(!Number.isInteger(stage)||!stages[stage]||f.team.length!==5||new Set(f.team).size!==5||
        f.cells.length!==5||new Set(f.cells).size!==5||!f.cells.every(validCell)||
        !rules.spirits.some(s=>s.id===spirit))throw Error("无效阵容或关卡")
    const heroes=f.team.map((id,i)=>{
        const row=rules.heroes.find(h=>h.id===id)
        if(!row)throw Error("未知侠客 "+id)
        const cell=f.cells[i]
        return {...row,...art[id],cell,guard:row.guard&&rules.numbers[cell]===rules.guardSeat}
    })
    const level=stages[stage]
    const b:Battle={
        round:1,roundLimit:rules.roundLimit,priority:0,rageMax:rules.rageMax,manaMax:rules.manaMax,
        mana:[rules.startMana,rules.startMana],skills:rules.skills,spirits:[spirit,level.spirit],
        units:[...heroes,...enemies(stage,rules)],rounds:[],winner:-1,reason:"pending"
    }
    ready(stage,b)
    return {time:0,rules,formation:{team:f.team.slice(),cells:f.cells.slice(),spirit},
        room:{id:prefix+stage,code:"000000",rev:1,phase:"playing",side:0,names:["我方",level.name],
            deadline:0,locked:[false,true],misses:[0,0],battle:b}}
}

function valid(b:Battle,seat:number,o:Order){
    if(o.skill===0)return o.target===0
    const s=skill(o.skill),t=b.units.find(u=>u.id===o.target)
    return s&&s.cost<=b.mana[seat]&&t&&alive(t)&&(s.aim==="ally")===(side(t)===seat)
}

// Commit before the player's decision. A restored copy can derive the same
// intent from the public board alone. Ties use cell numbers, never array order.
function intent(stage:number,b:Battle):Order {
    const living=b.units.filter(alive).sort((a,c)=>a.hp-c.hp||number(a)-number(c))
    const own=living.filter(u=>u.id<0),rivals=living.filter(u=>u.id>0&&!u.shield)
    const weakest=rivals[0],wounded=own[0]
    const ready=rivals.filter(u=>u.rage>=b.rageMax-rules.rageHit).sort((a,c)=>c.speed-a.speed)[0]
    const charge=config.skills.find(s=>s.mode==="charge")
    const ally=own.filter(u=>u.rage<b.rageMax&&u.rage+charge.value>=b.rageMax).sort((a,c)=>c.speed-a.speed)[0]
    const plan=(mode:string,target:Unit)=>{
        const s=config.skills.find(v=>v.mode===mode)
        return target&&s.cost<=b.mana[1]?{skill:s.id,target:target.id}:undefined
    }
    const hold={skill:0,target:0}
    if(stage<3&&b.round===1)return hold
    if(ready&&b.mana[1]&&((b.round+stage)%3!==0||b.mana[1]===1))return plan("drain",ready)||hold
    if(wounded.hp*3<wounded.maxHp&&wounded.rage>=b.rageMax-rules.rageAttack)return plan("ward",wounded)||hold
    if(weakest&&weakest.hp<500)return plan("focus",weakest)||hold
    if(ally)return plan("charge",ally)||hold
    if(b.round===1&&stage%2===0)return plan("ward",own.find(u=>u.guard)||wounded)||hold
    return plan("focus",weakest)||hold
}

function ready(stage:number,b:Battle){
    prepare(stage,b)
    pending.set(b,intent(stage,b))
}

type Plan={focus?:Unit,charges:number,blocks:number}
function reveal(b:Battle,orders:Order[]){
    const plans:Plan[]=orders.map(()=>({charges:0,blocks:0}))
    const delta:Record<number,number>={}
    const target=(o:Order)=>b.units.find(u=>u.id===o.target)
    // Both wards take effect before enemy focus or drain. Opposing changes
    // to a single rage gauge are summed and clamped exactly once.
    orders.forEach((o,i)=>{
        const s=skill(o.skill)
        if(!s)return
        b.mana[i]-=s.cost
        if(s.mode==="ward")target(o).shield=s.value
    })
    orders.forEach((o,i)=>{
        const s=skill(o.skill),t=target(o)
        if(!s||s.aim==="enemy"&&t.shield>0)return
        if(s.mode==="focus"){
            plans[i].focus=t
            plans[i].charges=s.value
        }else if(s.mode==="drain"||s.mode==="charge"){
            delta[t.id]=(delta[t.id]||0)+(s.mode==="charge"?s.value:-s.value)
        }
    })
    for(const u of b.units)if(delta[u.id])u.rage=Math.min(b.rageMax,Math.max(0,u.rage+delta[u.id]))
    return plans
}

function select(stage:number,b:Battle,actor:Unit,p:Plan){
    if(p.charges&&alive(p.focus)){
        p.charges--
        return {target:p.focus,guard:false}
    }
    const foes=b.units.filter(u=>alive(u)&&side(u)!==side(actor))
    if(!foes.length)return
    const guard=foes.find(u=>u.guard)
    if(guard&&p.blocks<rules.guardHits){
        p.blocks++
        return {target:guard,guard:true}
    }
    const distance=(u:Unit)=>Math.abs(lane(actor)-lane(u))
    foes.sort((a,c)=>distance(a)-distance(c)||c.cell%3-a.cell%3||number(a)-number(c))
    return {target:aim(stage,b,actor,foes[0],actor.rage===b.rageMax),guard:false}
}

// Conditions inspect the untouched pre-hit state, including only actions
// already committed in this round or in the immediately preceding one.
function qualifies(p:Passive,a:Attack,actor:Unit,t:Unit,current:Attack[],previous:Attack[]){
    const ultimate=a.kind==="ultimate"
    switch(p.condition){
        case "castUltimate":case "incomingUltimate":return ultimate
        case "incomingNormal":return !ultimate
        case "incomingRanged":return actor.ranged
        case "incomingMelee":return !actor.ranged
        case "guard":return a.guard
        case "targetHp":case "selfHp":return t.hp*100<=t.maxHp*p.threshold
        case "selfRage":return t.rage>=p.threshold
        case "faster":return actor.speed>t.speed
        case "sameLane":return lane(actor)===lane(t)
        case "frontOrLane":return t.cell%3===2||lane(actor)===lane(t)
        case "beforeTurnUltimate":return ultimate&&!current.some(e=>e.hero===t.id)
        case "afterUltimate":return (current.find(e=>e.hero===t.id)||previous.find(e=>e.hero===t.id))?.kind==="ultimate"
        case "afterBloom":
            return [...previous,...current].reduce((active,e)=>
                e.target===t.id?false:e.hero===t.id&&e.kind==="ultimate"?!e.dodge&&!e.immune:active,false)
        case "repeatHit":return current.some(e=>e.target===t.id&&!e.dodge&&!e.immune)
        case "repeatTarget":return previous.some(e=>e.hero===actor.id&&e.target===t.id&&!e.dodge&&!e.immune)
        case "allyUltimate":return [current,previous].some(events=>events.some(e=>e.kind==="ultimate"&&
            e.target===t.id&&e.hero!==actor.id&&e.hero*actor.id>0&&e.hits.some(h=>h.damage>0)))
        default:return false
    }
}

function effects(b:Battle,log:Round,a:Attack,actor:Unit,target:Unit){
    const previous=b.rounds[b.rounds.length-1]?.events||[]
    for(const u of [target,actor]){
        const attack=u===actor,p=u.passive
        if(!p||attack!==(p.effect==="crit")||!qualifies(p,a,actor,target,log.events,previous))continue
        const spirit=rules.spirits.find(s=>s.id===b.spirits[side(u)])
        const bonus=spirit.effect===p.effect?spirit.bonus:0
        const next=(u.meter||0)+p.gain+bonus
        u.meter=next%rules.spiritMax
        if(attack){
            a.heroMeter=u.meter
            if(bonus)a.heroBonus=bonus
        }else{
            a.targetMeter=u.meter
            if(bonus)a.targetBonus=bonus
        }
        if(next>=rules.spiritMax){
            a[p.effect]=true
            if(a.dodge||a.immune)return
        }
    }
}

function strike(stage:number,b:Battle,log:Round,actor:Beast,t:Unit,guard:boolean){
    const at=log.durationMs,ultimate=actor.rage===b.rageMax
    const beats=ultimate?actor.beats:1
    const first=at+(ultimate?clocks.ultimateHitMs:clocks.normalHitMs)
    const end=at+(ultimate?clocks.ultimateMs:clocks.normalMs)
    const a:Attack={round:b.round,at,end,hero:actor.id,target:t.id,kind:ultimate?"ultimate":"normal",rage:0,hits:[]}
    if(guard)a.guard=true
    effects(b,log,a,actor,t)
    const base=ultimate?actor.ultimateDamage:actor.normalDamage
    const power=base*scale(stage,b,actor,t,ultimate)*(guard?100-rules.guardPct:100)*
        (a.block?100-rules.blockReductionPct:100)*(a.crit?rules.critDamagePct:100)
    const total=a.dodge||a.immune?0:Math.max(beats,Math.round(power/1000000))
    actor.rage=a.rage=ultimate?0:Math.min(b.rageMax,actor.rage+rules.rageAttack)
    // Split a single rounded amount into cumulative differences. A shield
    // absorbs individual beats, but only the first successful hit gains rage.
    let prior=0
    for(let i=0;i<beats&&alive(t);i++){
        const sofar=Math.round(total*(i+1)/beats)
        const absorbed=Math.min(sofar-prior,t.shield)
        const damage=Math.min(sofar-prior-absorbed,t.hp)
        prior=sofar
        t.shield-=absorbed
        t.hp-=damage
        if(!i&&total)t.rage=Math.min(b.rageMax,t.rage+rules.rageHit)
        const hit=first+Math.floor(i*(end-clocks.recoverMs-first)/Math.max(1,beats-1))
        a.hits.push({at:hit,kind:a.kind,fx:actor.fx,target:t.id,hp:t.hp,rage:t.rage,damage,...(absorbed?{absorbed}:{})})
    }
    log.events.push(a)
    log.durationMs=end
    if(ultimate)log.playbackMs+=rules.ultimateHoldMs
}

function decide(b:Battle){
    const score=[0,1].map(i=>{
        const units=b.units.filter(u=>side(u)===i)
        return {alive:units.filter(alive).length,hp:units.reduce((v,u)=>v+u.hp,0),full:units.reduce((v,u)=>v+u.maxHp,0)}
    })
    const [a,c]=score
    if(!a.alive||!c.alive)b.reason="wipe"
    else if(b.round>=b.roundLimit)b.reason="limit"
    else return false
    const diff=a.alive-c.alive||a.hp*c.full-c.hp*a.full
    b.winner=diff>0?0:diff<0?1:-1
    return true
}

export function round(profile:Profile,order:Order):void {
    const room=profile.room,b=room.battle
    if(room.phase!=="playing"||b.reason!=="pending")return
    const stage=Number(room.id.slice(prefix.length))
    const orders=[{...order},pending.get(b)||intent(stage,b)]
    if(!orders.every((o,i)=>valid(b,i,o)))throw Error("无效灵令")
    pending.delete(b)
    const plans=reveal(b,orders)
    cast(stage,b,orders)
    const log:Round={round:b.round,orders,auto:[false,false],start:b.units.map(u=>({...u})),events:[],durationMs:0,playbackMs:0}
    const queue=b.units.filter(alive).sort((a,c)=>c.speed-a.speed||
        (side(a)^b.priority)-(side(c)^b.priority)||number(a)-number(c))
    for(const actor of queue){
        if(!alive(actor))continue
        const choice=select(stage,b,actor,plans[side(actor)])
        if(!choice)break
        strike(stage,b,log,actor as Beast,choice.target,choice.guard)
    }
    log.playbackMs+=log.durationMs
    b.rounds.push(log)
    room.rev++
    for(const u of b.units)u.shield=0
    if(decide(b)){
        room.phase="done"
        room.locked=[true,true]
        return
    }
    b.round++
    b.priority=1-b.priority
    b.mana=b.mana.map(m=>Math.min(b.manaMax,m+rules.manaGain))
    ready(stage,b)
}
