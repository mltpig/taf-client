import {prepareView,huntViewIndex,warmView} from "./BattleView"
import {MediumAction,newTrack,readActions} from "./MediumActions"
import type {Passive,Unit} from "./DuelService"
import {preparePaper,warmPaper} from "./HuntPaper"
import {request} from "../../net/CloudCommand"
import PlayerManager from "../../manager/PlayerManager"
import SceneManager from "../../manager/SceneManager"
import {bossForRegion,installJade,tables} from "./ModuTables"
import {setRemote,Jade,onlineJade,setProgress} from "./InkEvolution"
import type {BrushPlan} from "./BrushTypes"

export type TideRule={
    firstRound:number,windows:number[],paths:number[],breakPct:number,weakenPct:number,guardRounds:number,guardPct:number
}
export type HuntRules={
    team:number[],cells:number[],guardSeat:number,guardHits:number,guardPct:number,spiritMax:number,
    roundLimit:number,rageMax:number,rageAttack:number,rageHit:number,blockReductionPct:number,critDamagePct:number,
    heroes:(Unit&{normalDamage:number,ultimateDamage:number})[],
    regions:{id:number,team:number[],cells:number[],advice:string,attackPct:number[],tide?:TideRule}[]
}
let five:HuntRules
export function huntRules(){return five}
type Loadout={team:number[],cells:number[],rev:number}
let confirmed:Loadout
export function savedHunt():Loadout{
    if(!onlineJade()||!confirmed)return
    const {team,cells,rev}=confirmed
    return {team:team.slice(),cells:cells.slice(),rev}
}

// Commands and tactics below are only present in unfinished four-hero reports.
export type Strategy={mode:"auto"|"manual",skills:number[],rules:string[]}
export type Command={skill:number,target?:number,swap?:number,auto?:boolean}
export type Intent={id:number,target:number,ultimate:boolean,countered:boolean,active:boolean,stacks:number}
export type TurnState={id:number,hp:number,rage:number,cell:number,shield:number,negative?:string}
export type Decision={mana:number,round:number,next:number,choices:{skill:number,targets:number[]}[],intent:Intent,cooldowns:number[]}
export type Channel={mana:number,cast?:Command,intent:Intent,state:TurnState[]}
export type BattleUnit={
    jadeSet?:string
    id:number,name:string,skin:string,hp:number,rage:number,speed:number,ultimate:string,
    cell:number,ranged:boolean,echo?:boolean,guard?:boolean,passive?:Passive,meter?:number
}
export type BattleHit={
    pieces?:number
    at:number,target:number,damage:number,hp:number,rage:number,
    kind:"normal"|"ultimate"|"jade"|"combo",fx:string,truncated?:boolean,absorbed?:number
}
export type BattleTactic={
    armor:number,resist:number,armorBreak:number,resistBreak:number,weaken:number,rally:number,open:boolean,guard?:boolean
}
export type BattleAction={
    frame?:MediumAction
    tide?:{stage:"guard"|"pass"|"brace"|"break"|"surge",pct?:number}
    heroMeter?:number,targetMeter?:number,guard?:boolean,crit?:boolean,immune?:boolean,dodge?:boolean,block?:boolean
    tactic?:BattleTactic
    channel?:Channel
    round:number,at:number,end:number,hero:number,target:number,kind:"normal"|"ultimate",rage:number,hits:BattleHit[]
}
export type Battle={
    actions?:MediumAction[]
    tide?:{firstRound:number,windows:number,path?:number[]}
    spiritMax?:number
    spirit?:number
    strategy?:Strategy
    decision?:Decision
    mode:"turn",id:string,region:number,tier:number,team:number[],cells:number[],bossId:number,hp:number,
    durationMs:number,roundLimit:number,win:boolean,reason:"kill"|"wipe"|"limit"|"pending",
    rageMax:number,units:BattleUnit[],events:BattleAction[]
}
export type Action={op:string,id?:number,uid?:number,index?:number,set?:number,slot?:number,grade?:number}
// Report only damage that is separately attributed in the settled replay.
// Base and ultimate bonuses are already part of each direct hit.
export function turnImpact(b:Battle){
    let casts=0,chase=0,echo=0
    for(const e of b.events){
        if(e.channel?.cast||e.frame?.opened?.length)casts++
        if(e.hero<0)continue
        for(const h of e.hits){
            if(h.kind!=="jade")continue
            if(h.fx==="echo")echo+=h.damage
            else chase+=h.damage
        }
    }
    return {casts,chase,echo}
}
type Supplement={item?:Jade,dust:number}
type FirstState={
    rule:{key:string,hero:number,set:number,grade:number,region:number,tier:number,slots:number[],dust:number}
    status:"locked"|"available"|"claimed",award?:Supplement
}
type Review={
    previousMs:number,deltaMs:number,formationChanged:boolean,gearChanged:boolean,rulesChanged:boolean
    extra?:Supplement,deferred?:boolean
}
type Result={loot:Jade[],dust:number,win:boolean,review?:Review}
let first:FirstState
let settled:{id:string,review:Review}
export function firstReward(){return onlineJade()?first:undefined}
export function huntReview(b:Battle){return settled?.id===b.id?settled.review:undefined}
// Local observation for playtests. Never report a guest key, battle ID,
// command, or inventory, and never count an initial login as a new grant.
export function jadeMilestone(event:"obtained"|"equipped"|"triggered"|"reviewed"){
    cc.systemEvent.emit("jade-milestone",event)
}
export function chaseSummary(b:Battle){
    const groups:{hero:number,set:string,pieces:number,hits:number,damage:number}[]=[]
    for(const e of b.events){
        if(e.hero<0)continue
        for(const h of e.hits){
            if(h.kind!=="jade"||h.fx==="echo")continue
            let row=groups.find(x=>x.hero===e.hero&&x.pieces===h.pieces)
            if(!row){
                // Creator can reuse the ES5 hit iterator as the temporary
                // for optional chaining, skipping the next set bonus.
                const actor=b.units.find(x=>x.id===e.hero)
                row={hero:e.hero,set:actor&&actor.jadeSet,pieces:h.pieces,hits:0,damage:0}
                groups.push(row)
            }
            row.hits++
            row.damage+=h.damage
        }
    }
    return groups
}
let connecting:Promise<void>
let writing=false
let pendingAction:{key:string,id:string}
let pending:Battle
let seq=0
let local:{jade:typeof tables.jade,abyss:typeof tables.abyss}
function requestId(){
    return "jade_"+Date.now()+"_"+(++seq)+"_"+Math.floor(Math.random()*1e13).toString(36)
}
// Reject an incomplete or out-of-order replay before changing scenes. Only
// the server resolves targeting, costs, hits, victory and rewards.
export function checkBattle(b:Battle){
    const positive=(n:number)=>Number.isSafeInteger(n)&&n>0
    const rage=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<=b.rageMax
    const label=(v:string)=>typeof v==="string"&&v.length>0
    const seatCount=tables.board[0].columns.length*tables.board[0].lanes.length
    const cell=(n:number)=>Number.isInteger(n)&&n>=0&&n<seatCount
    if(!label(b?.id)||b.mode!=="turn"||!positive(b.bossId)||!Number.isInteger(b.tier)||!Number.isInteger(b.region)||
        !tables.abyss.regions[b.region]||!tables.abyss.tiers[b.tier]||
        !Array.isArray(b.team)||b.team.length!==(b.spiritMax===undefined?tables.progression.starters.length:5)||
        new Set(b.team).size!==b.team.length||!b.team.every(i=>positive(i)&&tables.units.some(u=>u.id===i))||
        !Array.isArray(b.cells)||b.cells.length!==b.team.length||new Set(b.cells).size!==b.team.length||
        !b.cells.every(cell)||!positive(b.durationMs)||!positive(b.roundLimit)||!positive(b.hp)||
        !["kill","wipe","limit","pending"].includes(b.reason)||b.win!==(b.reason==="kill")||
        !positive(b.rageMax)||!Array.isArray(b.units)||!Array.isArray(b.events)||!b.events.length)throw Error("invalid battle")
    if(b.spirit!==undefined&&!tables.spirits.some(s=>s.id===b.spirit))throw Error("invalid spirit")
    const units=new Map<number,BattleUnit>()
    const lord=bossForRegion(b.region)
    for(const u of b.units){
        if(!u||!Number.isInteger(u.id)||units.has(u.id)||!positive(u.hp)||!rage(u.rage)||
            !cell(u.cell)||!positive(u.speed)||!label(u.name)||!label(u.skin)||!label(u.ultimate)||
            typeof u.ranged!=="boolean"||
            u.echo!==undefined&&(u.id<0||typeof u.echo!=="boolean"))throw Error("invalid combatant")
        if(u.id<0){
            if(u.id!==-1||u.skin!==lord.skin||u.cell!==lord.cell||u.name!==lord.name||
                u.ultimate!==lord.ultimate||u.ranged!==(lord.role==="ranged"))throw Error("invalid enemy")
        }else{
            const seat=b.team.indexOf(u.id)
            if(seat<0||u.cell!==b.cells[seat])throw Error("invalid formation")
        }
        units.set(u.id,u)
    }
    if(units.get(-1)?.hp!==b.hp||!b.team.every(id=>units.has(id)))throw Error("missing combatant")
    const strategy=b.strategy,d=b.decision
    const validIntent=(i:Intent)=>i&&i.id===b.region+1&&b.team.includes(i.target)&&typeof i.ultimate==="boolean"
    const natural=(n:number)=>Number.isSafeInteger(n)&&n>=0
    if(strategy&&(!["auto","manual"].includes(strategy.mode)||!Array.isArray(strategy.skills)||
        strategy.skills.length!==tables.channels[0].slots||new Set(strategy.skills).size!==strategy.skills.length||
        !strategy.skills.every(id=>tables.spells.some(s=>s.id===id))||!Array.isArray(strategy.rules)||
        strategy.rules.length!==strategy.skills.length||!strategy.rules.every(key=>tables.conditions.some(c=>c.key===key))))throw Error("invalid strategy")
    if(!!d!==(b.reason==="pending")||d&&(strategy?.mode!=="manual"||!positive(d.round)||d.round>b.roundLimit||
        !natural(d.mana)||!units.has(d.next)||!validIntent(d.intent)||!Array.isArray(d.choices)||!d.choices.length||
        !d.choices.every(c=>strategy.skills.includes(c.skill)&&Array.isArray(c.targets)&&c.targets.every(i=>!i||b.team.includes(i)))||
        !Array.isArray(d.cooldowns)||d.cooldowns.length!==strategy.skills.length))throw Error("invalid decision")
    // The server folds retired enemies into the boss before transmission.
    // Earlier reports can still strike multiple heroes in a single turn.
    let round=0,end=0
    for(const e of b.events){
        if(!e||!units.has(e.hero)||!units.has(e.target)||e.target*e.hero>=0||
            !rage(e.rage)||!["normal","ultimate"].includes(e.kind)||
            !positive(e.round)||e.round<round||e.round>round+1||e.round>b.roundLimit||
            !Number.isSafeInteger(e.at)||!positive(e.end)||e.at<end||e.end<=e.at||
            e.end>b.durationMs||!Array.isArray(e.hits)||!e.hits.length)throw Error("invalid action")
        const ch=e.channel
        if(strategy||ch){
            if(!strategy||!ch||!natural(ch.mana)||!validIntent(ch.intent)||!Array.isArray(ch.state)||ch.state.length!==units.size||
                new Set(ch.state.map(u=>u.id)).size!==units.size||ch.state.some(u=>!units.has(u.id)||!natural(u.hp)||u.hp>units.get(u.id).hp||
                    !rage(u.rage)||!cell(u.cell)||!natural(u.shield))||ch.cast&&!strategy.skills.includes(ch.cast.skill))throw Error("invalid channel")
        }
        const t=e.tactic
        if(b.spirit!==undefined||t!==undefined){
            if(!b.spirit||!t||typeof t.open!=="boolean"||
                t.guard!==undefined&&(typeof t.guard!=="boolean"||e.hero!==-1)||
                ![t.armor,t.resist].every(n=>Number.isSafeInteger(n)&&n>=0)||
                ![t.armorBreak,t.resistBreak,t.weaken,t.rally].every(n=>Number.isInteger(n)&&n>=0&&n<=100))
                throw Error("invalid tactic")
        }
        let last=e.at,mirror:BattleHit
        const echo=units.get(e.hero).echo
        for(const hit of e.hits){
            const target=units.get(hit?.target)
            if(!target||hit.target*e.hero>=0||!Number.isSafeInteger(hit.at)||hit.at<last||hit.at>e.end||
                !["normal","ultimate","combo","jade"].includes(hit.kind)||!label(hit.fx)||
                !Number.isSafeInteger(hit.hp)||hit.hp<0||hit.hp>target.hp||!rage(hit.rage)||
                !Number.isSafeInteger(hit.damage)||hit.damage<0||hit.absorbed!==undefined&&!natural(hit.absorbed))throw Error("invalid hit")
            // A migrated killing blow may cut the original echo short.
            // Only the server can mark that contact, never infer it from HP.
            if(hit.truncated!==undefined&&(typeof hit.truncated!=="boolean"||
                hit.truncated&&(!echo||hit.target!==-1||!hit.damage||!mirror&&hit.kind!==e.kind)))
                throw Error("invalid truncated hit")
            if(echo){
                if(mirror){
                    const expected=Math.min(mirror.hp,mirror.damage)
                    if(hit.kind!=="jade"||hit.fx!=="echo"||hit.at!==mirror.at||hit.target!==mirror.target||
                        (hit.truncated?hit.damage>expected:hit.damage!==expected)||hit.hp!==mirror.hp-hit.damage)
                        throw Error("invalid echo hit")
                    mirror=undefined
                }else if(hit.kind===e.kind&&hit.hp>0&&!hit.truncated)mirror=hit
                else if(hit.kind==="jade"&&hit.fx==="echo")throw Error("unexpected echo hit")
            }
            last=hit.at
        }
        if(mirror)throw Error("missing echo hit")
        round=e.round
        end=e.end
    }
    if(b.actions){
        if(!b.events[0].frame)b.events=readActions(b.actions,b.events,b.units,b.rageMax,b.durationMs,newTrack())
        const final=b.actions[b.actions.length-1].after
        const reason=!final.find(u=>u.id===-1).hp?"kill":final.some(u=>u.id>0&&u.hp)?"limit":"wipe"
        if(reason!==b.reason||reason==="limit"&&round!==b.roundLimit)throw Error("invalid encounter result")
    }else if(b.spiritMax!==undefined)checkFive(b)
    return b
}
// Check the transmitted sequence without rolling combat again. An older
// pending report may have been generated with different live tuning.
function checkFive(b:Battle){
    const max=b.spiritMax
    if(!Number.isSafeInteger(max)||max<=0||b.units.length!==6||b.spirit!==undefined||b.strategy||b.decision)
        throw Error("invalid five-hero report")
    const state=new Map(b.units.map(u=>[u.id,{...u}]))
    for(const u of b.units){
        const p=u.passive
        if(u.id<0){
            if(p||u.meter||u.guard)throw Error("invalid boss")
        }else if(!p||!p.name||!p.hint||!["crit","immune","dodge","block"].includes(p.effect)||
            !Number.isSafeInteger(p.gain)||p.gain<=0||p.gain>max||!Number.isSafeInteger(p.initial)||
            p.initial<0||p.initial>=max||(u.meter??0)!==p.initial)throw Error("invalid passive")
    }
    function charge(u:BattleUnit,next:number,attack:boolean){
        if(next===undefined)return ""
        const p=u.passive
        if(!p||(p.effect==="crit")!==attack)throw Error("invalid passive side")
        const value=(u.meter??0)+p.gain
        if(next!==value%max)throw Error("invalid meter")
        u.meter=next
        return value>=max?p.effect:""
    }
    const tide=b.tide
    if(tide&&(!Number.isInteger(tide.firstRound)||tide.firstRound<2||tide.firstRound>b.roundLimit||
        !Number.isInteger(tide.windows)||tide.windows<1||tide.windows>b.roundLimit||
        tide.path&&(!Array.isArray(tide.path)||tide.path.length!==3||new Set(tide.path).size!==3||
            !tide.path.every(n=>b.cells.some(i=>tables.board[0].numbers[i]===n)))))throw Error("invalid tide")
    const acted=new Set<number>()
    let round=0
    for(const e of b.events){
        if(e.round!==round){acted.clear();round=e.round}
        const a=state.get(e.hero),t=state.get(e.target)
        if(e.tide&&(!tide||!["guard","pass","brace","break","surge"].includes(e.tide.stage)||
            e.tide.pct!==undefined&&(!Number.isInteger(e.tide.pct)||e.tide.pct<0||e.tide.pct>100)))
            throw Error("invalid tide step")
        const delay=a.id<0&&tide&&e.round<tide.firstRound
        if(e.tactic||e.channel||"heroBonus" in e||"targetBonus" in e||!a.hp||!t.hp||acted.has(a.id)||
            (a.rage===b.rageMax&&!delay)!==(e.kind==="ultimate")||delay&&a.rage===b.rageMax&&e.rage!==b.rageMax||e.guard&&!t.guard||e.hits[0].kind!==e.kind)
            throw Error("invalid encounter action")
        acted.add(a.id)
        const offense=charge(a,e.heroMeter,true),defense=charge(t,e.targetMeter,false)
        if((e.crit??false)!==(offense==="crit")||(e.immune??false)!==(defense==="immune")||
            (e.dodge??false)!==(defense==="dodge")||(e.block??false)!==(defense==="block"))
            throw Error("invalid passive effect")
        a.rage=e.rage
        for(const h of e.hits){
            if(!t.hp||h.target!==t.id||h.hp!==t.hp-h.damage||h.absorbed||h.truncated||
                (e.dodge||e.immune)&&(h.damage||h.rage!==t.rage))throw Error("invalid encounter hit")
            t.hp=h.hp;t.rage=h.rage
        }
    }
    const reason=!state.get(-1).hp?"kill":b.team.some(id=>state.get(id).hp)?"limit":"wipe"
    if(reason!==b.reason||reason==="limit"&&round!==b.roundLimit||b.events[b.events.length-1].end!==b.durationMs)
        throw Error("invalid encounter result")
}
function apply(data:any){
    if(PlayerManager.isOutLine)throw Error("offline")
    const f:Loadout=data.profile?.loadout
    if(!five||!Number.isSafeInteger(f?.rev)||f.rev<1||!Array.isArray(f.team)||f.team.length!==five.team.length||
        new Set(f.team).size!==f.team.length||!f.team.every(id=>five.heroes.some(h=>h.id===id))||
        !Array.isArray(f.cells)||f.cells.length!==f.team.length||new Set(f.cells).size!==f.cells.length||
        !f.cells.every(c=>Number.isInteger(c)&&c>=0&&c<tables.board[0].numbers.length))throw Error("invalid hunt loadout")
    const rule=firstReward()?.rule
    const before=rule&&setProgress(rule.hero,rule.set,rule.grade)
    setRemote({profile:data.profile,bonuses:data.bonuses})
    if(data.first)first=data.first
    confirmed={rev:f.rev,team:f.team.slice(),cells:f.cells.slice()}
    if(before&&rule.key===first.rule.key){
        const after=setProgress(rule.hero,rule.set,rule.grade),n=tables.jade.thresholds[1]
        if(before.slots.length-before.missing.length<n&&after.slots.length-after.missing.length>=n)jadeMilestone("obtained")
        if(before.worn<n&&after.worn>=n)jadeMilestone("equipped")
    }
}
export function localJade(){
    first=undefined
    settled=undefined
    pendingAction=undefined
    confirmed=undefined
    five=undefined
    setRemote(undefined)
    pending=undefined
    if(local){installJade(local.jade,local.abyss);local=undefined}
}
export function connectJade(){
    if(PlayerManager.isOutLine){localJade();return Promise.resolve()}
    if(connecting)return connecting
    if(onlineJade())return Promise.resolve()
    connecting=request("jade/profile").then(data=>{
        if(PlayerManager.isOutLine)return
        local=local||{jade:tables.jade,abyss:tables.abyss}
        installJade(data.jade,data.abyss)
        try{
            five=data.five
            if(!five||five.team?.length!==5||five.cells?.length!==5||!five.heroes?.length||
                five.regions?.length!==tables.abyss.regions.length||!five.heroes.every(h=>h.passive&&tables.units.some(u=>u.id===h.id)))
                throw Error("invalid hunt rules")
            pending=data.battle?checkBattle(data.battle):undefined
            apply(data)
        }catch(e){localJade();throw e}
    }).then(()=>{connecting=undefined},e=>{connecting=undefined;throw e})
    return connecting
}
export function pendingBattle(){return pending}
async function recoverHunt(){
    const data=await request("jade/profile")
    const current=data.battle?checkBattle(data.battle):undefined
    apply(data)
    pending=current
}
export async function refreshJade(){
    if(writing||!onlineJade())throw Error("jade unavailable")
    writing=true
    try{await recoverHunt()}finally{writing=false}
}
export async function claimFirst(){
    if(writing||!onlineJade()||first?.status!=="available")return false
    writing=true
    try{
        apply(await request("jade/claim",{key:first.rule.key,requestId:requestId()}))
        return firstReward().status==="claimed"
    }catch(_){
        await recoverHunt()
        return firstReward()?.status==="claimed"
    }finally{writing=false}
}
export async function saveHunt(f:Loadout){
    if(!onlineJade()||pending||writing)throw Error("jade unavailable")
    writing=true
    try{
        const data=await request("jade/loadout",{team:f.team.slice(),cells:f.cells.slice(),rev:f.rev,requestId:requestId()})
        apply(data)
        // A delayed retry may already observe another device's newer formation.
        if(confirmed.rev!==f.rev+1)throw {status:409}
        return savedHunt()
    }catch(err){
        if(err.status===409)await recoverHunt()
        throw err
    }finally{writing=false}
}
export function huntPlan(b:Battle):BrushPlan{
    return {hunt:b,chapter:tables.abyss.regions[b.region].chapter,pact:"none",team:b.team.slice()}
}
// POST retries in CloudCommand reuse exactly the same object and request ID.
export async function action(command:Action){
    if(writing||!onlineJade())return false
    writing=true
    try{
        // Keep the same receipt on a manual retry after a lost response.
        // A craft or upgrade may already have spent materials in MySQL.
        const key=JSON.stringify(command)
        if(pendingAction?.key!==key)pendingAction={key,id:requestId()}
        const data=await request("jade/action",{...command,requestId:pendingAction.id})
        apply(data)
        pendingAction=undefined
        return true
    }catch(error){
        if(error.status>=400&&error.status<500)pendingAction=undefined
        return false
    }
    finally{writing=false}
}
// Previews are hints only. A recovered report may contain another team or
// boss, so the authoritative preparation after jade/start still uses pending.
export function warmHunt(region:number,team:number[],launch=false){
    if(!cc.director?.preloadScene)return
    const net=typeof navigator==="undefined"?null:(navigator as any).connection
    if(!launch&&(net?.saveData||/2g/.test(net?.effectiveType||"")))return
    SceneManager.preloadHunt()
    warmPaper(team.concat(-bossForRegion(region).id))
    warmView(huntViewIndex(region))
}

export async function startHunt(region:number,tier:number,deferFirst=false,progress?:(done:number,total:number)=>void){
    if(!onlineJade()||writing)throw Error("jade unavailable")
    writing=true
    try{
        if(!pending){
            const {rev:loadoutRev,team}=savedHunt()
            warmHunt(region,team,true)
            const data=await request("jade/start",{loadoutRev,region,tier,requestId:requestId(),...(deferFirst?{deferFirst}:{})}).catch(async err=>{
                if(err.status===409)await recoverHunt()
                throw err
            })
            if(!onlineJade())throw Error("offline")
            pending=checkBattle(data.battle)
        }else if(cc.director?.preloadScene)SceneManager.preloadHunt()
        // The server may resume an earlier attempt with a different party.
        // Keep the report pending on an asset error so retry never rerolls it.
        const battle=pending
        await Promise.all([prepareView(huntViewIndex(battle.region)),
            preparePaper(battle.team,[-bossForRegion(battle.region).id],undefined,progress)])
        if(!onlineJade()||pending!==battle)throw Error("jade session changed")
        return battle
    }finally{writing=false}
}
// Commands are bound to an immutable event prefix. On an ambiguous retry
// or a command from a second device, fetch the authoritative cursor.
export async function commandHunt(b:Battle,choice:Command){
    if(writing||!onlineJade()||pending!==b||!b.decision)throw Error("no decision")
    writing=true
    try{
        const after=b.events.length
        let data:any
        try{data=await request("jade/command",{...choice,battleId:b.id,after,requestId:requestId()})}
        catch(e){
            if(e.status!==409&&e.status!==0&&e.status<500)throw e
            data=await request("jade/profile")
        }
        const next=checkBattle(data.battle)
        if(!onlineJade()||pending!==b||next.id!==b.id||next.events.length<=after||next.durationMs<=b.durationMs||
            JSON.stringify(next.events.slice(0,after))!==JSON.stringify(b.events))throw Error("inconsistent continuation")
        // Keep the object identity held by BrushScene, Voyage and the HUD.
        b.events.push(...next.events.slice(after))
        b.durationMs=next.durationMs
        b.decision=next.decision
        b.reason=next.reason
        b.win=next.win
    }finally{writing=false}
}
export async function finishHunt(b:Battle):Promise<Result>{
    if(b.decision||writing||!onlineJade())throw Error("jade unavailable")
    writing=true
    try{
        let data
        // Server time governs settlement, including early return after a pause.
        try{data=await request("jade/finish",{battleId:b.id})}
        catch(error){
            if(error.status!==409)throw error
            await new Promise(resolve=>setTimeout(resolve,500))
            data=await request("jade/finish",{battleId:b.id})
        }
        if(typeof data.win!=="boolean"||!Array.isArray(data.loot)||!Number.isSafeInteger(data.dust))throw Error("invalid result")
        apply(data)
        settled={id:b.id,review:data.review}
        if(pending?.id===b.id)pending=undefined
        return data
    }finally{writing=false}
}
