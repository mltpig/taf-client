import type {Attack} from "./DuelService"
import {tables} from "./ModuTables"

type Change={side:number,source:number,target:number,reason:string,amount:number,absorbed?:number}
type State={id:number,hp:number,rage:number,shield:number,meter?:number}
export type BeastSkill={name:string,hint:string,targets:number}
export const validBeastSkill=(s:BeastSkill)=>typeof s?.name==="string"&&!!s.name.trim()&&
    typeof s.hint==="string"&&!!s.hint.trim()&&Number.isSafeInteger(s.targets)&&s.targets>=1&&s.targets<=5
export type MediumAction={
    version:string,round:number,action:number,actor:number,target:number,kind:Attack["kind"],
    at:number,end:number,events:Attack[],after:State[],changes?:Change[],value:number[],
    opened?:number[],preOpened?:number[],active?:number[],previousValue?:number[],normalIndex?:number,beast?:BeastSkill
}
type Member={id:number,hp:number,rage:number,maxHp?:number,ultimate?:string}
type Track={active:number[],sequence:number,value:number[],normals:Record<number,number>}
export const newTrack=():Track=>({active:[],sequence:0,value:[0,0],normals:{}})
const natural=(n:number)=>Number.isSafeInteger(n)&&n>=0
const exists=(id:number)=>tables.medium.some(h=>h.id===Math.abs(id))

// A fallen primary may have the shortest path. A surviving target carries
// every contact, with exactly the same clock and effect on each path.
export const longestPath=(events:Attack[])=>events.reduce((a,b)=>a.hits.length>=b.hits.length?a:b)
function checkBeast(a:MediumAction,foes:number[],actor:Member,previous:Member[],rageMax:number){
    const before=previous.find(u=>u.id===a.actor)
    if(a.actor>=0||!foes?.includes(-1-a.actor)||a.kind!=="ultimate"||!validBeastSkill(a.beast)||
        a.beast.name!==actor.ultimate||a.events.length>a.beast.targets||!before?.hp)
        throw Error("invalid beast skill")
    const beats=longestPath(a.events).hits,fx=beats[0]?.fx
    if(typeof fx!=="string"||!fx.trim())throw Error("invalid beast effect")
    for(const e of a.events){
        const hits=e.hits,last=hits[hits.length-1]
        // Every target shares one debit. A steal or rally is applied later in a.after.
        if(e.guard&&e.target!==a.target||e.rage!==before.rage-rageMax||!previous.find(u=>u.id===e.target)?.hp||
            hits.length<beats.length&&last.hp!==0||hits.some((h,i)=>h.at!==beats[i].at||h.fx!==fx||
                h.kind!==a.kind||h.pieces||h.truncated||i>0&&(!hits[i-1].hp||hits[i-1].at>=h.at)||
                (e.dodge||e.immune)&&(h.damage||h.absorbed)))throw Error("invalid beast impact")
    }
}

// Go sends one entry per target as well as the post-cast snapshot. Group
// simultaneous impacts into one animation. Preserve the raw per-target flags
// and the server's ordering at ties, including jade hits on the same beat.
export function readActions(actions:MediumAction[],events:Attack[],units:Member[],rageMax:number,
                            duration:number,track:Track,round?:number,foes?:number[]):Attack[]{
    const rule=tables.channel[0],members=new Map(units.map(u=>[u.id,u]))
    if(!actions?.length||!natural(duration)||!duration||!natural(rageMax)||!rageMax)throw Error("missing combat actions")
    const open=(id:number)=>{
        if(!members.has(id)||!exists(id)||track.active.some(n=>n*id>0))throw Error("invalid awakening")
        track.active.push(id)
    }
    let cursor=0,end=0
    const result:Attack[]=[]
    for(const a of actions){
        const first=events[cursor]
        for(const id of a.preOpened||[])open(id)
        if(!Array.isArray(a.events)||!a.events.length||!first||a.version!==rule.version||a.action!==++track.sequence||
            !natural(a.at)||a.at<end||!natural(a.end)||a.end<=a.at||a.end>duration||
            !natural(a.round)||a.round<1||round&&a.round!==round||a.target!==first.target||
            a.kind!=="normal"&&a.kind!=="ultimate"||!members.has(a.actor)||
            a.events.length>1&&!a.beast&&(!exists(a.actor)||a.kind!=="ultimate")||
            a.value?.length!==2||!a.value.every(n=>natural(n)&&n<=rule.threshold)||
            a.after?.length!==members.size||new Set(a.after.map(u=>u.id)).size!==members.size)
            throw Error("invalid combat action")
        if(a.beast!==undefined)checkBeast(a,foes,members.get(a.actor),result[result.length-1]?.frame.after||units,rageMax)
        const active=track.active.slice()
        const targets=new Set<number>(),hits:Attack["hits"]=[]
        for(const raw of a.events){
            const e=events[cursor++]
            if(!e||a.actor!==e.hero||a.at!==e.at||e.end!==a.end||e.round!==a.round||e.kind!==a.kind||
                targets.has(e.target)||!members.has(e.target)||e.hero*e.target>=0||!natural(e.rage)||e.rage!==raw.rage||e.rage!==first.rage||
                !e.hits?.length||e.target!==raw.target||raw.hero!==a.actor||raw.hits.length!==e.hits.length||
                (e.dodge||e.immune)&&(e.block||e.crit||e.immune&&e.dodge))throw Error("invalid cast target")
            if(a.beast&&(raw.round!==e.round||raw.at!==e.at||raw.end!==e.end||raw.kind!==e.kind||
                ["guard","dodge","immune","block","crit"].some(key=>
                    raw[key]!==e[key]||e[key]!==undefined&&typeof e[key]!=="boolean")))
                throw Error("inconsistent beast target")
            targets.add(e.target)
            let time=e.at
            for(let i=0;i<e.hits.length;i++){
                // Jade and arena responses serialize these fields in different orders.
                const h=e.hits[i],r=raw.hits[i]
                if(!r||h.at!==r.at||h.target!==r.target||h.kind!==r.kind||h.damage!==r.damage||
                    h.hp!==r.hp||h.rage!==r.rage||(h.absorbed||0)!==(r.absorbed||0)||
                    (h.fx||"")!==(r.fx||"")||(h.pieces||0)!==(r.pieces||0)||
                    !!h.truncated!==!!r.truncated)throw Error("inconsistent cast hit")
                if(!natural(h.at)||h.at<time||h.at>e.end||h.target!==e.target||!natural(h.damage)||
                    !natural(h.hp)||!natural(h.rage)||!natural(h.absorbed??0)||
                    h.kind!==a.kind&&h.kind!=="jade"&&h.kind!=="combo")throw Error("invalid cast hit")
                // Installed replays can share the same hit object with the raw
                // action. Check the follow-up against the previous HP as well.
                if(h.kind!==a.kind&&(!i||e.hits[i-1].hp-h.damage!==h.hp))
                    throw Error("inconsistent follow-up hit")
                // Preserve hit identity for each defender's per-beat recoil.
                hits.push(a.beast?r:h)
                time=h.at
            }
        }
        for(const u of a.after){
            const member=members.get(u.id)
            if(!member||!natural(u.hp)||u.hp>(member.maxHp??member.hp)||!natural(u.shield)||!natural(u.rage)||
                !natural(u.meter??0))throw Error("invalid combat snapshot")
        }
        for(const change of a.changes||[]){
            if(![0,1].includes(change.side)||!members.has(change.target)||!members.has(change.source)||
                !Number.isSafeInteger(change.amount)||!natural(change.absorbed??0))throw Error("invalid field change")
            if(change.reason.startsWith("beast")){
                const {side,source,target,amount,reason}=change
                // Multiple injuries can fund a single gain larger than one ultimate.
                const valid=reason==="beastDrain"?target>0&&amount<0&&amount>=-rageMax:
                    target<0&&amount>0&&(reason==="beastWard"||reason==="beastHeal"||
                        reason==="beastRage"&&amount<=a.after.find(u=>u.id===target).rage)
                if(!a.beast||side!==1||source!==a.actor||change.absorbed||!valid)throw Error("invalid beast change")
            }
        }
        end=a.end
        for(const id of a.opened||[]){
            open(id)
            end+=rule.openMs
        }
        hits.sort((x,y)=>x.at-y.at)
        const normalIndex=track.normals[a.actor]||0
        if(a.kind==="normal")track.normals[a.actor]=normalIndex+1
        result.push({...first,hits,frame:{...a,active,previousValue:track.value,normalIndex}})
        track.value=a.value
    }
    if(cursor!==events.length||end!==duration)throw Error("incomplete combat timeline")
    return result
}
