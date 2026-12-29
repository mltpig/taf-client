import {MediumAction,newTrack,readActions} from "./MediumActions"
import {request} from "../../net/CloudCommand"
import {tables} from "./ModuTables"
import type {BattleHit} from "./JadeService"

// A hero id is local to a team. Only the wire format for combat is signed.
// Always send the original signed target, even on the mirrored board.
export type Formation={team:number[],cells:number[],spirit?:number}
export type Effect="block"|"dodge"|"immune"|"crit"
export type Spirit={id:number,name:string,effect:Effect,bonus:number}
export type Passive={name:string,effect:Effect,condition:string,hint:string,threshold:number,initial:number,gain:number}
export type Order={skill:number,target:number}
export type Unit={
    id:number,name:string,cell:number,speed:number,ranged:boolean,ultimate:string,
    maxHp:number,hp:number,rage:number,guard:boolean,shield:number
    passive?:Passive,meter?:number
    // Old room snapshots retain their original rules through settlement.
    immunePct?:number,dodgePct?:number,blockPct?:number,critPct?:number
}
export type Skill={mode:string,id:number,name:string,cost:number,aim:"ally"|"enemy",hint:string,value?:number}
export type Tactics={firstMs:number,decisionMs:number,restBonus:number,counterBonus:number,cooldown:number}
type TacticResult={before:number[],after:number[],blocked:boolean[],rage:number[]}
export type Hit=BattleHit
export type Attack={
    frame?:MediumAction
    round:number,at:number,end:number,hero:number,target:number,kind:"normal"|"ultimate",rage:number,hits:Hit[],
    guard?:boolean,immune?:boolean,dodge?:boolean,block?:boolean,crit?:boolean,
    heroMeter?:number,targetMeter?:number,heroBonus?:number,targetBonus?:number
}
export type Round={tactic?:TacticResult,forecast?:string,queue?:number[],actions?:MediumAction[],round:number,orders:Order[],auto:boolean[],start:Unit[],events:Attack[],durationMs:number,playbackMs?:number}
export type Battle={
    tactics?:Tactics
    round:number,roundLimit:number,priority:number,rageMax:number,manaMax:number,mana:number[],
    units:Unit[],rounds:Round[],winner:number,reason:"pending"|"wipe"|"limit"|"timeout"|"resign",skills:Skill[],spirits?:number[]
}
type Impact={hero:number,target:number,damage:number}
export type Room={
    again?:{deadline:number,accepted:boolean[],locked:boolean[],mine?:Formation}
    difference?:{round:number,before:Impact,after:Impact}
    equipped?:boolean
    growth?:Record<number,number>,
    id:string,code:string,rev:number,phase:"waiting"|"playing"|"done",side:number,names:string[],
    deadline:number,locked:boolean[],mine?:Order,misses:number[],battle?:Battle
}
export type Rules={
    automatic?:boolean
    tactics?:Tactics,tacticSkills?:Skill[]
    duelGear?:{id:number,pairBP:number,softBP:number,sixBP:number,mixBP:number,sets:{id:number,name:string,trigger:string,value:number,baseBP:number,burstBP:number,fx:string,hint:string}[]}
    heroes:(Unit&{normalDamage:number,ultimateDamage:number})[],numbers:number[],skills:Skill[],guardSeat:number,guardHits:number,guardPct:number,
    manaGain:number,turnSeconds:number,firstSeconds:number,missLimit:number,
    roundLimit:number,startMana:number,manaMax:number,rageMax:number,rageAttack:number,rageHit:number
    blockReductionPct:number,critDamagePct:number,ultimateHoldMs:number
    spiritMax?:number,defaultSpirit?:number,spirits?:Spirit[]
}
export type DrillSummary={
    stage:number,side:number,attacker:number,orders:Order[],blocked:boolean,first:number,tactic:TacticResult,
    hits:{hero:number,target:number,guard:boolean,damage:number,absorbed:number}[]
}
export type Drill={
    id:string,rev:number,stage:number,side:number,done:boolean,canRetry:boolean,hasNext:boolean,
    battle:Battle,allowed:number[],candidates?:number[],tieFirst?:number[],enemy?:Order,hint?:Order,history:DrillSummary[],
    result?:DrillSummary,previous?:DrillSummary
}
export type Profile={
    owned?:number[],bonusBP?:Record<number,number>,canDuel?:boolean,
    time:number,formation:Formation,room?:Room,rules:Rules,drill?:Drill,hasDrill?:boolean,
    drillRef?:{id:string,rev:number},queue?:{id:string,deadline:number,suggestAt:number,pollMs:number,expandAt:number,buildGapPct:number[]},queueExpired?:boolean,
    recordId?:string,archive?:boolean,suggestPractice?:boolean,suggestion?:string
}
export const owns=(side:number,id:number)=>side===0?id>0:id<0
// rageMax is the price of one ultimate. A snapshot can fund several turns.
const validRage=(v:number)=>Number.isSafeInteger(v)&&v>=0
export type Op="again"|"adjust"|"profile"|"save"|"create"|"join"|"order"|"leave"|"match"|"cancel"|"record"|
    "drill"|"drillOrder"|"drillNext"|"drillRetry"|"drillReset"

// Validate the published changes, never predict whether a condition fired.
// A zero after spending the threshold is distinct from a missing change.
function checkMeter(unit:Unit,after:number,bonus:number,proc:Effect,attacking:boolean,max:number,spirit:Spirit){
    if(after==null){
        if(proc||bonus)throw Error("missing meter")
        return
    }
    const p=unit.passive
    if(!p||attacking!==(p.effect==="crit")||proc&&p.effect!==proc||
        !Number.isInteger(after)||after<0||after>=max||
        (bonus||0)!==(spirit.effect===p.effect?spirit.bonus:0)||
        (unit.meter||0)+p.gain+(bonus||0)!==after+(proc?max:0))throw Error("passive")
    unit.meter=after
}

// Only settled rounds contain both orders. The pending selection belongs
// to the local seat and never changes mana until the server has revealed it.
function checkTactics(r:Room,b:Battle){
    const pair=<T>(values:T[],valid:(value:T)=>boolean)=>Array.isArray(values)&&values.length===2&&values.every(valid)
    const flag=(v:boolean)=>typeof v==="boolean"
    const mana=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<=b.manaMax
    const order=(o:Order,seat:number,units:Unit[])=>{
        if(o?.skill===0)return o.target===0
        const s=b.skills.find(v=>v.id===o?.skill)
        return !!s&&units.some(u=>u.id===o.target&&u.hp>0&&owns(seat,u.id)===(s.aim==="ally"))
    }
    const cfg=b.tactics
    if(r&&(!pair(r.locked,flag)||!!r.mine!==r.locked[r.side]||r.mine&&!order(r.mine,r.side,b.units))||
        !pair(b.mana,mana)||!Number.isSafeInteger(cfg.cooldown)||cfg.cooldown<0||
        b.skills.length!==4||new Set(b.skills.map(s=>s.mode)).size!==4||
        !b.skills.every(s=>["focus","ward","drain","charge"].includes(s.mode)&&s.id>0&&s.name&&s.hint&&mana(s.cost))||
        new Set(b.skills.map(s=>s.id)).size!==b.skills.length)throw Error("invalid duel tactics")
    for(let i=0;i<b.rounds.length;i++){
        const t=b.rounds[i],v=t.tactic,next=b.rounds[i+1]?.tactic?.before||b.mana
        if(!v||!pair(v.before,mana)||!pair(v.after,mana)||!pair(v.blocked,flag)||!pair(t.auto,flag)||
            !pair(v.rage,n=>Number.isSafeInteger(n)&&Math.abs(n)<=b.rageMax)||t.orders?.length!==2||
            t.orders.some((o,seat)=>!order(o,seat,t.start)||t.auto[seat]&&o.skill!==0||v.after[seat]!==next[seat]))
            throw Error("invalid revealed orders")
    }
}

// Reject a rewritten public history before handing a suffix to the stage.
export function checkDuel(data:Profile,previous?:Room,foes?:number[],mode?:"jadeRematch"){
    const {rules,formation:f,room:r}=data
    const known=(id:number)=>tables.units.some(u=>u.id===id)
    if(!rules?.heroes?.length||!rules.heroes.every(u=>known(u.id))||
        f?.team?.length!==5||!f.team.every(known)||new Set(f.team).size!==5||
        f.cells.length!==5||new Set(f.cells).size!==5||f.cells.some(i=>!Number.isInteger(i)||i<0||i>8))throw Error("formation")
    const max=rules.spiritMax
    const spirit=(id:number)=>rules.spirits?.find(v=>v.id===id)
    if(max&&(!spirit(rules.defaultSpirit)||!spirit(f.spirit||rules.defaultSpirit)))throw Error("spirit")
    const {drill:d,queue:q}=data
    if(q&&(!q.id||!(q.pollMs>0)||q.deadline<=q.suggestAt||q.suggestAt<=q.expandAt||q.buildGapPct?.length!==3||r||d))throw Error("queue")
    if(data.archive&&(!r||r.phase!=="done"||r.id!==data.recordId||!r.battle?.rounds?.length))throw Error("record")
    if(d){
        if(r||!d.id||d.rev<1||![0,1].includes(d.side)||![1,2,3].includes(d.stage)||
            d.history?.length!==d.stage-1||!d.allowed?.includes(0)||d.battle?.rounds?.length!==(d.done?1:0)||
            d.done!==!!d.result||!d.done&&(d.previous||d.stage===3&&(d.enemy||d.hint)))throw Error("drill")
    }else{
        if(!r)return
        if(!r.id||!foes&&!/^\d{6}$/.test(r.code)||![0,1].includes(r.side)||!r.names[r.side])throw Error("room")
        if(r.again&&(data.archive||r.phase!=="done"||!(r.again.deadline>0)||r.again.accepted?.length!==2||
            r.again.locked?.length!==2||!!r.again.mine!==r.again.locked[r.side]))throw Error("again")
        if(r.phase==="waiting")return
    }
    const b=d?d.battle:r.battle,old=r&&previous?.id===r.id&&previous.battle
    if(!b||!Number.isSafeInteger(b.rageMax)||b.rageMax<=0||b.units.length!==10||b.round<1||b.round>b.roundLimit||!Array.isArray(b.rounds)||
        !d&&(r.phase==="playing")!==(b.reason==="pending")||![-1,0,1].includes(b.winner)||
        !Array.isArray(b.skills)||!rules.automatic&&!b.skills.length||b.rounds.length>b.roundLimit)throw Error("battle")
    if(max&&(b.spirits?.length!==2||!b.spirits.every(spirit)))throw Error("spirits")
    if(b.tactics){
        if(foes||!rules.automatic)throw Error("unexpected duel tactics")
        checkTactics(r,b)
    }
    if(d){
        const {candidates,tieFirst,stage,side,result}=d
        if(!b.tactics||d.allowed.length!==b.skills.length+1||!b.skills.every(s=>d.allowed.includes(s.id))||
            stage===3&&(!Array.isArray(candidates)||new Set(candidates).size!==2||candidates.length!==2||
                candidates.some(id=>owns(side,id)||!b.units.some(u=>u.id===id))||
                !d.done&&(!Array.isArray(tieFirst)||tieFirst.length!==candidates.length||
                    tieFirst.some((id,i)=>Math.abs(id)!==Math.abs(candidates[i])||!b.units.some(u=>u.id===id))))||
            stage<3&&(!d.hint||!d.enemy))throw Error("invalid drill orders")
        if(result){
            const round=b.rounds[0]
            if(result.side!==side||result.stage!==stage||result.first!==round.queue?.[0]||
                result.blocked!==round.tactic.blocked[result.attacker]||
                JSON.stringify(result.orders)!==JSON.stringify(round.orders)||
                JSON.stringify(result.tactic)!==JSON.stringify(round.tactic))throw Error("invalid drill result")
        }
    }
    if(old?.tactics&&(JSON.stringify(old.tactics)!==JSON.stringify(b.tactics)||
        JSON.stringify(old.skills)!==JSON.stringify(b.skills)))throw Error("tactics changed")
    if(rules.automatic){
        const track=newTrack()
        for(const t of b.rounds){
            if(!t.actions?.length||!Array.isArray(t.events)||t.start?.length!==10)throw Error("missing automatic round")
            if(t.forecast!=null&&typeof t.forecast!=="string")throw Error("invalid round forecast")
            // An installed replay already has one event per cast. Rebuild its
            // per-target references and apply the same checks as a live round.
            const installed=t.events[0]?.frame
            const raw=installed?t.actions.reduce((out,a)=>out.concat(a.events),[] as Attack[]):t.events
            const events=readActions(t.actions,raw,t.start,b.rageMax,t.durationMs,track,t.round,foes)
            if(installed&&JSON.stringify(events)!==JSON.stringify(t.events))throw Error("inconsistent replay")
            t.events=events
        }
    }
    if(old&&(r.side!==previous.side||r.equipped!==previous.equipped||r.rev<previous.rev||old.rounds.length>b.rounds.length||
        JSON.stringify(old.rounds)!==JSON.stringify(b.rounds.slice(0,old.rounds.length))))throw Error("history")
    const ids=new Set(b.units.map(u=>u.id))
    const valid=(u:Unit)=>ids.has(u.id)&&(foes&&u.id<0?foes.includes(-1-u.id):known(Math.abs(u.id)))&&
        u.hp>=0&&u.hp<=u.maxHp&&validRage(u.rage)
    if(ids.size!==10||b.units.filter(u=>u.id>0).length!==5||!b.units.every(valid))throw Error("units")
    for(let i=old?old.rounds.length:0;i<b.rounds.length;i++){
        const t=b.rounds[i]
        if(t.round!==i+1||t.orders.length!==2||t.start.length!==10||!t.start.every(valid)||!t.events.length)throw Error("round")
        const state=new Map<number,Unit>()
        for(const unit of t.start)state.set(unit.id,{...unit})
        if(state.size!==10||t.playbackMs!=null&&t.playbackMs<t.durationMs)throw Error("timeline")
        if(t.actions?.length&&rules.automatic){
            const queue=t.queue
            if(!Array.isArray(queue)||queue.length!==t.start.filter(u=>u.hp>0).length||
                new Set(queue).size!==queue.length||queue.some(id=>!state.get(id)?.hp))throw Error("action queue")
            let cursor=0
            for(const attack of t.events){
                while(cursor<queue.length&&queue[cursor]!==attack.hero)cursor++
                if(cursor++>=queue.length)throw Error("unexpected actor")
                // The campaign freezes equipment at launch. Legacy rooms have
                // no marker and beasts never receive hero follow-ups.
                const equipped=!foes||attack.hero>0&&(mode==="jadeRematch"||r.equipped===true)
                const raw=attack.frame.events.reduce((all,v)=>all.concat(v.hits),[] as Hit[]).sort((a,b)=>a.at-b.at)
                if(raw.length!==attack.hits.length||raw.some((h,k)=>h.damage!==attack.hits[k].damage||
                    h.hp!==attack.hits[k].hp||h.target!==attack.hits[k].target||
                    h.kind!==attack.kind&&(!equipped||!h.fx)))throw Error("invalid automatic hit")
            }
            continue
        }
        let end=0
        for(const e of t.events){
            if(e.round!==t.round||e.at<end||e.end<=e.at||e.end>t.durationMs||!ids.has(e.hero)||
                !ids.has(e.target)||e.hero*e.target>=0||!validRage(e.rage)||!e.hits.length)throw Error("action")
            const miss=e.immune||e.dodge,actor=state.get(e.hero),target=state.get(e.target)
            if(!actor.hp||!target.hp||miss&&(e.block||e.crit||e.immune&&e.dodge)||
                [e.immune,e.dodge,e.block,e.crit].some(v=>v!==undefined&&typeof v!=="boolean"))throw Error("outcome")
            if(max){
                if(miss&&e.heroMeter!=null)throw Error("miss")
                const defense=e.immune?"immune":e.dodge?"dodge":e.block?"block":undefined
                checkMeter(actor,e.heroMeter,e.heroBonus,e.crit?"crit":undefined,true,max,spirit(b.spirits[e.hero>0?0:1]))
                checkMeter(target,e.targetMeter,e.targetBonus,defense,false,max,spirit(b.spirits[e.target>0?0:1]))
            }
            actor.rage=e.rage
            let at=e.at
            for(const h of e.hits){
                const absorbed=h.absorbed||0
                // Only rematches and signed duel builds had gear in
                // the old, manually ordered battle format.
                const geared=mode==="jadeRematch"&&foes&&e.hero>0
                const duel=!foes&&!d&&r?.growth?.[e.hero]!==undefined
                const extra=h!==e.hits[0]&&h.fx&&h.rage===target.rage&&
                    (h.kind==="jade"&&(geared||duel)||h.kind==="combo"&&geared)
                if(h.at<at||h.at>e.end||h.target!==e.target||h.kind!==e.kind&&!extra||h.hp<0||h.damage<0||!validRage(h.rage)||
                    target.hp-h.damage!==h.hp||absorbed<0||absorbed>target.shield||
                    miss&&(h.damage||absorbed||target.rage!==h.rage))throw Error("hit")
                target.hp=h.hp
                target.shield-=absorbed
                target.rage=h.rage
                at=h.at
            }
            end=e.end
        }
        if(max){
            const next=b.rounds[i+1]?.start||b.units
            if(next.some(u=>(u.meter||0)!==(state.get(u.id).meter||0)))throw Error("meter history")
        }
    }
}

let serial=0
export class DuelService {
    data:Profile
    private offset=0
    private retry:{key:string,id:string}
    private epoch=0
    reading=false
    writing=false
    get now(){return Date.now()+this.offset}
    get remaining(){
        return Math.max(0,Math.ceil(((this.data?.room?.again?.deadline||this.data?.room?.deadline||this.data?.queue?.deadline||0)-this.now)/1000))
    }

    // A write may overtake an in-flight long network retry. A late read must
    // never restore an unlocked button, a cancelled room or an old cursor.
    async send(op:Op,body:object={}):Promise<boolean>{
        const read=op==="profile"||op==="record"
        if(this.writing||read&&this.reading)return false
        const previous=this.data?.archive?undefined:this.data?.room
        if(read){
            this.reading=true
            if(previous&&op==="profile")body={id:previous.id,rev:previous.rev}
        }else{
            this.writing=true
            this.epoch++
            const key=op+JSON.stringify(body)
            if(this.retry?.key!==key)this.retry={key,id:"duel_"+Date.now()+"_"+(++serial)+"_"+Math.random().toString(36).slice(2)}
            body={...body,requestId:this.retry.id}
        }
        const token=this.epoch
        try{
            const data=await request("pvp/"+op,body)
            if(this.epoch!==token)return false
            this.offset=data.time-Date.now()
            if(read&&data.unchanged&&previous)return false
            checkDuel(data,previous)
            const before=this.data?.drill
            if(before&&data.drill?.id===before.id&&data.drill.rev<before.rev)throw Error("outdated drill")
            this.data=data
            this.retry=undefined
            return true
        }catch(error){
            if(this.epoch!==token)return false
            if(!read&&error.status>=400&&error.status<500)this.retry=undefined
            throw error
        }finally{
            if(read)this.reading=false
            else this.writing=false
        }
    }
}
