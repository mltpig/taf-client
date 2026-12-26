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
export type Skill={mode:string,id:number,name:string,cost:number,aim:"ally"|"enemy",hint:string}
export type Hit=BattleHit
export type Attack={
    round:number,at:number,end:number,hero:number,target:number,kind:"normal"|"ultimate",rage:number,hits:Hit[],
    guard?:boolean,immune?:boolean,dodge?:boolean,block?:boolean,crit?:boolean,
    heroMeter?:number,targetMeter?:number,heroBonus?:number,targetBonus?:number
}
export type Round={round:number,orders:Order[],auto:boolean[],start:Unit[],events:Attack[],durationMs:number,playbackMs?:number}
export type Battle={
    round:number,roundLimit:number,priority:number,rageMax:number,manaMax:number,mana:number[],
    units:Unit[],rounds:Round[],winner:number,reason:"pending"|"wipe"|"limit"|"timeout"|"resign",skills:Skill[],spirits?:number[]
}
export type Room={
    id:string,code:string,rev:number,phase:"waiting"|"playing"|"done",side:number,names:string[],
    deadline:number,locked:boolean[],mine?:Order,misses:number[],battle?:Battle
}
export type Rules={
    heroes:(Unit&{normalDamage:number,ultimateDamage:number})[],numbers:number[],skills:Skill[],guardSeat:number,guardHits:number,guardPct:number,
    manaGain:number,turnSeconds:number,firstSeconds:number,missLimit:number,
    roundLimit:number,startMana:number,manaMax:number,rageMax:number,rageAttack:number,rageHit:number
    blockReductionPct:number,critDamagePct:number,ultimateHoldMs:number
    spiritMax?:number,defaultSpirit?:number,spirits?:Spirit[]
}
export type DrillSummary={
    stage:number,side:number,attacker:number,orders:Order[],blocked:boolean,
    hits:{hero:number,target:number,guard:boolean,damage:number,absorbed:number}[]
}
export type Drill={
    id:string,rev:number,stage:number,side:number,done:boolean,canRetry:boolean,hasNext:boolean,
    battle:Battle,allowed:number[],enemy?:Order,hint?:Order,history:DrillSummary[],
    result?:DrillSummary,previous?:DrillSummary
}
export type Profile={
    time:number,formation:Formation,room?:Room,rules:Rules,drill?:Drill,hasDrill?:boolean,
    drillRef?:{id:string,rev:number},queue?:{id:string,deadline:number,suggestAt:number,pollMs:number},queueExpired?:boolean,
    recordId?:string,archive?:boolean,suggestPractice?:boolean,suggestion?:string
}
export const owns=(side:number,id:number)=>side===0?id>0:id<0
export type Op="profile"|"save"|"create"|"join"|"order"|"leave"|"match"|"cancel"|"record"|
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
    if(q&&(!q.id||!(q.pollMs>0)||q.deadline<=q.suggestAt||r||d))throw Error("queue")
    if(data.archive&&(!r||r.phase!=="done"||r.id!==data.recordId||!r.battle?.rounds?.length))throw Error("record")
    if(d){
        if(r||!d.id||d.rev<1||![0,1].includes(d.side)||![1,2,3].includes(d.stage)||
            d.history?.length!==d.stage-1||!d.allowed?.includes(0)||d.battle?.rounds?.length!==(d.done?1:0)||
            d.done!==!!d.result||!d.done&&(d.previous||d.stage===3&&(d.enemy||d.hint)))throw Error("drill")
    }else{
        if(!r)return
        if(!r.id||!foes&&!/^\d{6}$/.test(r.code)||![0,1].includes(r.side)||!r.names[r.side])throw Error("room")
        if(r.phase==="waiting")return
    }
    const b=d?d.battle:r.battle,old=r&&previous?.id===r.id&&previous.battle
    if(!b||b.units.length!==10||b.round<1||b.round>b.roundLimit||!Array.isArray(b.rounds)||
        !d&&(r.phase==="playing")!==(b.reason==="pending")||![-1,0,1].includes(b.winner)||
        !b.skills.length||b.rounds.length>b.roundLimit)throw Error("battle")
    if(max&&(b.spirits?.length!==2||!b.spirits.every(spirit)))throw Error("spirits")
    if(old&&(r.side!==previous.side||r.rev<previous.rev||old.rounds.length>b.rounds.length||
        JSON.stringify(old.rounds)!==JSON.stringify(b.rounds.slice(0,old.rounds.length))))throw Error("history")
    const ids=new Set(b.units.map(u=>u.id))
    const valid=(u:Unit)=>ids.has(u.id)&&(foes&&u.id<0?foes.includes(-1-u.id):known(Math.abs(u.id)))&&
        u.hp>=0&&u.hp<=u.maxHp&&u.rage>=0&&u.rage<=b.rageMax
    if(ids.size!==10||b.units.filter(u=>u.id>0).length!==5||!b.units.every(valid))throw Error("units")
    for(let i=old?old.rounds.length:0;i<b.rounds.length;i++){
        const t=b.rounds[i]
        if(t.round!==i+1||t.orders.length!==2||t.start.length!==10||!t.start.every(valid)||!t.events.length)throw Error("round")
        const state=new Map<number,Unit>()
        for(const unit of t.start)state.set(unit.id,{...unit})
        if(state.size!==10||t.playbackMs!=null&&t.playbackMs<t.durationMs)throw Error("timeline")
        let end=0
        for(const e of t.events){
            if(e.round!==t.round||e.at<end||e.end<=e.at||e.end>t.durationMs||!ids.has(e.hero)||
                !ids.has(e.target)||e.hero*e.target>=0||!e.hits.length)throw Error("action")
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
                // Only equipped rematches allow extra hits after the hero's
                // own strike. Ordinary story and duel reports stay strict.
                const extra=mode==="jadeRematch"&&foes&&e.hero>0&&h!==e.hits[0]&&h.fx&&
                    (h.kind==="jade"||h.kind==="combo")&&h.rage===target.rage
                if(h.at<at||h.at>e.end||h.target!==e.target||h.kind!==e.kind&&!extra||h.hp<0||h.damage<0||h.rage<0||h.rage>b.rageMax||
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
        return Math.max(0,Math.ceil(((this.data?.room?.deadline||this.data?.queue?.deadline||0)-this.now)/1000))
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
