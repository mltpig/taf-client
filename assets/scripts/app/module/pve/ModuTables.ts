// One install per resource load. This module deliberately has no Creator or
// gameplay imports so Node simulations and the client validate identical rows.
import type { Pact } from "./BrushTypes"
import type { Clip } from "../../model/SmithFrames"
import type { Cue } from "../../model/InkRepertoire"

export type Group = {
    enemy: "normal"|"swift"|"captain"|"boss"|number
    lane: "lead"|"flank"|"reserve"|"rear"|number
    at:number; count?:number; gap?:number; hp?:number; tag?:string
}
type Phase = {
    hint?:string; ward?:boolean; charge?:boolean; lit?:boolean; shatter?:boolean; rage?:boolean
    weak?:number; brace?:number; armor?:number; flood?:number; decree?:number
    spawn?:{id:number,path?:number,lane?:number,tag:string,hp:number}[]
    escort?:{id:number,leader:string,tag:string,hp:number}
}
type Chapter = {
    phases:Phase[]
    rule:"lamp"|"charge"|"gate"|"letter"|"twin"|"decree"|"night"|"flood"|"escort"
    river:string; enemyPortrait:number; boatScale:number; boatFacing:number; boatTint?:string
    maps:string[]; tint:string; passage:string; waterAlpha:number; shore:"trim"|"extend"|"keep"
    routeFix?:{path:string,from:string,to:string}
    id:number; name:string; mapId:number; waveId:number; hint:string
    victim:string; letter:string[]; challenge:{kind:string,goal:number}
    landing:number[]; berth:number[]; boss:string; counter:string; tactic:string; mouths:string[]
    cast:number[]; opening:number; fixedOpening:number; riverOpening:number; fastTag:string
    appendPaths?:number[]; paths?:number[]; parcel?:{id:number,startPath:number,hp:number,at:number,tag:string}
    reinforcementStart?:number; spread?:number; remap?:number[]
    lanes:number[][]; replace:Record<number,Group[]>; extra:Record<number,Group[]>
}
type Wave = {
    wave:number; seconds:number; pressure:number; phase:number; name:string
    groups:Group[]; riverHp:number; fixedHp:number; riverScale:number; coats:number
}
type Trial = {
    id:number; name:string; chapter:number; hint:string; life?:number
    nightHeal?:number; duplicateAfter?:number; captainHeal?:number
    flood?:{count:number,interval:number}
    extra:Group[]; bossHp:number; heal?:number[]
}
type Contract = {
    id:Pact; name:string; desc:string; seats:number; hp:number
    damage?:number; breach?:number
    cooldown?:number; normal?:number; ultimate?:number; radius?:number
}
type Move = {name:string, reach:number, desc:string, tiers?:string[]}
interface Effects {
    common:{force:number, weak:number, haste:number, buffSeconds:number, slow:number, slowSeconds:number, eliteFreeze:number, eliteResist:number, resist:number, wound:{fire:number, poison:number, bleed:number}, tick:number, radius:number, hits:number, hitWindow:number}
    skills:{
        frostSword:{boss:number, cooldown:number, targets:number, damage:number}
        crescent:{haste:number, freeze:number, targets:number, damage:number}
        needle:{multiplier:number, mark:number, spread:number, poison:number, freeze:number, interval:number, targets:number, damage:number}
        tide:{multiplier:number, slow:number, seconds:number, targets:number, damage:number, push:number}
        wildfire:{burn:number, boosted:number, targets:number, extraTargets:number}
        gust:{cooldown:number, push:number, far:number, interval:number, targets:number, extraTargets:number, damage:number, boosted:number}
        mark:{weak:number, strong:number, targets:number, extraTargets:number, slow:number, seconds:number, damage:number}
        snow:{slow:number, seconds:number, interval:number, targets:number, damage:number, freeze:number, extraTargets:number, frostSlow:number, frostSeconds:number}
        cinnabar:{burn:number, execute:number, multiplier:number, targets:number, damage:number}
        arrow:{slow:number, targets:number, damage:number, boosted:number}
        cyclone:{haste:number, push:number, targets:number, slow:number, seconds:number, damage:number}
        armour:{seconds:number, freeze:number}
        mirror:{interval:number, targets:number, extraTargets:number, damage:number, weak:number, freeze:number}
        slash:{seconds:number, multiplier:number, targets:number, damage:number, boosted:number}
        venom:{poison:number, boosted:number, targets:number, slow:number, seconds:number}
        thread:{bleed:number, targets:number, threshold:number, boosted:number}
        thunder:{cooldown:number, freeze:number, longFreeze:number, interval:number, wetTargets:number, targets:number, damage:number, boosted:number}
        music:{interval:number, rage:number, seconds:number}
    }
    combos:{
        rank:number
        patchCooldown:number
        patchSeconds:number
        radius:number
        venomMark:number
        cooldown:number
        messageInterval:number
        critical:number
        chord:{hero:number, name:string, count:number, interval:number, damage:number}
        shatter:{name:string, distance:number, width:number, spread:number, damage:number}
        storm:{name:string, targets:number, radius:number, freeze:number, damage:number}
        wildfire:{name:string, count:number, interval:number, step:number, radius:number, damage:number}
        venom:{name:string, targets:number, radius:number, seconds:number, count:number, interval:number, damage:number}
    }
}
type Hero = {
    onCast?:"water"|"chord"
    effect?:keyof Effects["skills"]|null; captions?:string[]
    preview?:{icons:string[],count:number,ice?:boolean,chain?:number}
    school:string; seal:string; ultimate?:[number,Clip]; costume?:number
    evolution?:{base:string,first:string,second:string,paths:{name:string,desc:string}[]}
}
interface Progression {
    starters:number[]; pairs:[number,number,string][]; arrivals:number[]; life:number
    stops:number[]; rushWaves:number[]; silver:number; recruit:number[]; train:number
    repair:number; rushBase:number; rushLimit:number; kill:Record<string,number>
    commonKill:number; clear:number; minGain:number; trained:number; softCap:number; endlessGain:number
    radii:{boat:number,gate:number,hero:number}; parcelSilver:number
    attackFloor:number; attackStep:number; attackBase:number; attackPeriod:number; surplus:number
    ultimate:number; waveRage:number; maxWaveRage:number; expPeriod:number
    ship:{id:number, late:number, volley:number, escorts:number[], hp:number, at:number}
}
interface Balance {
    openingTTK:[number,number]; wardRate:number; decrees:string[]; cadence:number
    base:number; linear:number; quadratic:number; earlyReduction:number; reductionStep:number
    chapterGrowth:number; crossing:Record<string,number>; fast:number; lateFast:number
    lateWave:number; normal:number; wardRush:number; rush:number; swiftHp:number
    cargo:number; goldLamp:number; coat:{id:number,hp:number,at:number,gap:number}; finalDelay:number
    pause:number; riverCleanup:number; fixedCleanup:number; groupTime:number; fill:number; fillStep:number
    introWaves:number; spread:number; gap:number; split:number; riderWave:number; openingCleanup:number
    shift:{distance:number,radius:number,damage:number,counter:number,freeze:number}
    openingRage:number; arrivalRage:number; rushWait:number; riverDelay:number; fixedDelay:number
    covered:number; exposed:number
    maxMonster:number; defaultChapter:number; recommend:number; priority:string[]; impact:Record<string,number>
    hazard:{startPaths:number[],travel:number,range:number,warning:number,flood:{count:number,interval:number},start:number,duplicateAfter:number,duplicate:number}
    classic:{
        bossWeight:number; endlessWeight:number; alternating:number[]; openingWeight:number
        defendWeight:number; fade:number; openingSpread:Record<number,number>; denseMin:number
        denseMax:number; denseSpread:number; keepOpeningSpread:number[]; spread:number; bossSpread:number; spreadMax:number
        spreadBase:number; pressureRate:number
        dps:number,swarm:number,swarmHp:number,defaultHp:number,opening:Record<number,number>}
}
interface Combat {
    schools:{
        common:{courage:number, weak:number, slow:number, bossPush:number, linkTargets:number, linkRadius:number, range:number, retarget:number, scan:number}
        sword:{heavy:number, targets:number, damage:number, freeze:number, chain:number, arc:number, base:number, interval:number}
        blade:{freeze:number, hits:number, swing:number, block:number, extraBlock:number, stop:number, longStop:number, targets:number, extraTargets:number, damage:number, boosted:number, interval:number}
        guard:{radius:number, push:number, stop:number, heavy:number, hits:number, targets:number, damage:number, freeze:number, weak:number, block:number, base:number, halt:number, interval:number}
        bow:{bonus:number, radius:number, targets:number, rain:number, exposed:number, shot:number, base:number, pierce:number, extra:number, width:number, damage:number, boosted:number, interval:number}
        mage:{arc:number, lightning:number, radius:number, largeRadius:number, targets:number, extraTargets:number, damage:number, boosted:number, freeze:number, slow:number, interval:number}
        bard:{rage:number, extraRage:number, seconds:number, radius:number, targets:number, damage:number, weak:number, base:number, boosted:number, interval:number}
        shade:{threshold:number, bonus:number, radius:number, targets:number, damage:number, slow:number, weak:number, execute:number, boosted:number, base:number, interval:number}
        puppet:{radius:number, targets:number, damage:number, freeze:number, stop:number, interval:number, heavyInterval:number}
    }
    harbor:{push:number, anchorPush:number, weak:number, anchorWeak:number, weakBonus:number, interruptRest:number, eliteDamage:number, damage:number, bossTime:number, heavyTime:number, time:number, bossRest:number, interruptRatio:number}
    chapter:{
        boss:{firstFloor:number, secondFloor:number, firstThreshold:number, secondThreshold:number, firstMin:number, secondMin:number, firstMax:number, secondMax:number, ward:number, alarm:number, charge:number, guarded:number, rear:number, brace:number, front:number}
        effects:{coat:number, decreeTime:number, decreeRange:number, decreeDamage:number, nightDamage:number, duplicate:number, charge:number, haste:number, weakTime:number, weak:number, trialLight:number, light:number, trialRadius:number, radius:number, shrink:number, blind:number, escort:number, pursuit:number, focus:number}
        rage:{parcel:number, letter:number, night:number, twin:number, decree:number, ward:number, final:number, escort:number}
    }
}
type Copy=Record<string,Record<string,string>>
export const uiCopy:Copy={}
export function setCopy(copy:Copy,data?:Tables){
    // The login scene already owns this asset while loadDir is in flight.
    // Gameplay-only placeholders are expanded after the full validation pass.
    for(const section of Object.keys(copy)){
        const source=copy[section],translated:Record<string,string>={}
        for(const key of Object.keys(source)){
            translated[key]=data?source[key].replace(/\{waves\}/g,String(data.waves.length))
                .replace(/\{anchor\}/g,String(Math.round(data.combat.harbor.interruptRatio*100))):source[key]
        }
        uiCopy[section]=translated
    }
}
export function formatCopy(template:string,...values:unknown[]){
    return template.replace(/\{(\d+)\}/g,(_,index)=>String(values[+index]))
}

export type Technique = {mode:"echo"} | {
    mode:"fan"|"burst"|"chain"|"field"
    fx:string; cooldown:number; targets:number; radius:number; damage:number
    freeze:number; beats:number; interval:number
}
export type HuntPose={id:number,clip:string,phase:string,frame:number,travel:number,lift:number,tilt:number,zoom:number,pose:number,cel:number,joint:number}
export type HuntStyle={id:number,routine:string[],finisher:string,stepPct:number,risePct:number,projectile:string,filmHeight:number,art:string,folio:string,pin:"grip"|"edge"}
interface TurnUnit {
    id:number; name:string; ultimate:string; fx:string; rage:number; speed:number
    normal:number; damage:number; beats:number; role:"melee"|"ranged"
}
export type Spell={id:number,name:string,effect:string,cost:number,cooldown:number,target:"ally"|"fallen"|"pair"|"none",value:number,turns:number,extra:number,rule:string,desc:string}
interface Tables {
    channel:{id:number,version:string,threshold:number,act:number,bonus:number,maxCasters:number,openMs:number}[]
    medium:(TurnUnit & {hp:number,profession:string,normalName:string,passive:string,effect:string,condition:string,initial:number,gain:number})[]
    field:{id:number,name:string,trigger:string,effect:string,roundMax:number,duelMax:number,battleMax:number,
        seat:number,shieldBP:number,damage:number,gateRage:number,drain:number,resistRounds:number,bossDamage:number,
        hpBP:number,healBP:number,normalHealBP:number,normalMax:number,directBP:number}[]
    spread:{id:number,totalBP:number,primaryBP:number}[]
    account:{minLength:number,maxLength:number}[]
    jadeprocs:{mode:string,hint:string,cooldownRounds:number}[]
    spells:Spell[]
    intents:{id:number,name:string,effect:string,value:number,turns:number,extra:number,desc:string,counter:string,skills:number[]}[]
    presets:{id:number,name:string,skills:number[]}[]
    conditions:{id:number,key:string,name:string,desc:string}[]
    channels:{id:number,initial:number,gain:number,cap:number,slots:number,danger:number,wounded:number,rage:number,resist:number}[]
    units:(TurnUnit & {hp:number,combo:string})[]
    enemies:(TurnUnit & {region:number,skin:string,cell:number,hpScale:number})[]
    board:{id:number,defaultCells:number[],columns:number[],lanes:number[],numbers:number[],guardSeat:number}[]
    disciplines:{id:number,job:string,school:"physical"|"arcane",passive:string,armor:number,resist:number,power:number,value:number,desc:string}[]
    wards:{id:number,school:"physical"|"arcane",armor:number,resist:number,trait:string,threshold:number,desc:string,advice:string,team:number[],cells:number[],spirit:number,attackPct:number[],rampRounds:number,attackOnOpen:boolean}[]
    spirits:{id:number,name:string,armorBreak:number,resistBreak:number,weaken:number,desc:string}[]
    poses:HuntPose[]
    styles:HuntStyle[]
    stage:{id:number,heroHeight:number,heroScale:number,lordHeight:number,hurtMs:number,fallMs:number,holdMs:number,shake:number,shakeMs:number,meleeStep:number,rangedStep:number,shotMs:number,depthShift:number,spanBoost:number,calloutMs:number,leap:number,recoil:number,advancePct:number,spacingPct:number,breathMs:number,recoverPose:number,returnPct:number,closeZoom:number,focusInk:number,normalFrames:number[],ultimateFrames:number[],restFrames:number[]}[]
    martial:{
        baseKit:number; waves:number[]; fusionLevel:number; choices:number; refresh:number; fxSeconds:number
        skills:{id:string,name:string,hint:string,mastery:{stat:"attack"|"skill"|"proc"|"haste"|"control",value:number,desc:string},steps:(Technique & {name:string})[]}[]
        fusions:(Technique & {name:string,needs:string[]})[]
    }
    jade:{
        slots:string[]; stats:{id:string,name:string}[]
        grades:{name:string,color:string,main:number,sub:number,dust:number,price:number}[]
        sets:{name:string,bonus:number,effects:(Technique & {hint:string,cooldownRounds?:number})[]}[]
        thresholds:number[]; cost:number[]; boostEvery:number; boost:number; starter:number
        profiles:number; baseKit:number; starterSet:number
    }
    abyss:{
        seconds:number; enemy:number[]; seats:number[][]
        tiers:{name:string,hp:number,drops:number,dust:number,weights:number[]}[]
        regions:{name:string,chapter:number,sets:number[]}[]
    }
    text:Copy
    combat:Combat
    effects:Effects
    progression:Progression; balance:Balance; waves:Wave[]; chapters:Chapter[]
    trials:Trial[]; pacts:Contract[]; roster:Record<number,Hero>
    schools:Record<string,Move & {branches:Move[]}>
    native:{
        attack:{heroSection:string,description:string,fields:object}
        heroDefaults:object; skillDefaults:object; hero:Record<number,object>
        moves:Record<number,object>; campType:string; runeDamage:Record<number,number>
        legacyHero:{slot:number,oldName:string,name:string,map:number}
        rename:Record<string,Record<number,object>>; runes:Record<number,string>
    }
    cues:{passives:Record<number,Clip>,basics:Record<number,Clip>,swift:Cue[],actions:(Omit<Cue,"key">&{key?:Clip})[]}
}
export let tables:Tables
export function bossForRegion(region:number){
    return tables.enemies.find(e=>e.region===region)
}
const subscriptions:((data:Tables)=>void)[]=[]
export function onTables(fn:(data:Tables)=>void){
    subscriptions.push(fn)
    if(tables)fn(tables)
}
let contracts:Record<string,Contract>
export function contract(id:string){
    return contracts[id]
}
export function startLife(trial?:number){
    return tables.trials.find(row=>row.id===trial)?.life ?? tables.progression.life
}
function check(ok:unknown,key:string){
    if(!ok)throw new Error("配置错误 · "+key)
}
const positive=(n:number)=>Number.isFinite(n)&&n>0
const count=(n:number)=>Number.isSafeInteger(n)&&n>0
const amount=(n:number)=>Number.isSafeInteger(n)&&n>=0
const unique=(rows:{id:number|string}[])=>rows.length>0&&new Set(rows.map(r=>r.id)).size===rows.length
function validateMartial(t:Tables){
    const {martial:m,waves}=t
    const milestones=(ns:number[])=>ns.every((v,i)=>count(v)&&v<=waves.length&&(!i||v>ns[i-1]))
    const technique=(v:Technique)=>v.mode==="echo"||["fan","burst","chain","field"].includes(v.mode)&&
        ["cross","shatter","storm","wildfire","chord","echo","venom","river"].includes(v.fx)&&
        count(v.targets)&&count(v.beats)&&[v.cooldown,v.radius,v.damage,v.interval].every(positive)&&Number.isFinite(v.freeze)&&v.freeze>=0
    check(count(m.baseKit)&&m.baseKit>=t.effects.combos.rank&&milestones(m.waves)&&!m.waves.includes(waves.length)&&count(m.fusionLevel)&&count(m.choices)&&amount(m.refresh)&&positive(m.fxSeconds)&&
        unique(m.skills)&&m.skills.every(s=>s.mastery&&["attack","skill","proc","haste","control"].includes(s.mastery.stat)&&
            positive(s.mastery.value)&&(s.mastery.stat!=="haste"||s.mastery.value*s.steps.length<100)&&s.mastery.desc&&s.steps.length&&s.steps.every(technique))&&m.skills.reduce((n,s)=>n+s.steps.length,0)>=m.waves.length&&
        m.fusions.every(f=>technique(f)&&f.needs.length>1&&f.needs.every(id=>m.skills.some(s=>s.id===id))),"modu_martial")
}

function validateJade(t:Tables){
    const {chapters,progression:p,jade:j,abyss:a,jadeprocs}=t
    const modes=new Set(jadeprocs.map(v=>v.mode))
    check(modes.size===jadeprocs.length&&jadeprocs.every(v=>v.hint&&
        (v.mode==="echo"?v.cooldownRounds===0:count(v.cooldownRounds))),"modu_jadeprocs")
    const trigger=(v:Tables["jade"]["sets"][number]["effects"][number])=>modes.has(v.mode)&&
        (v.mode==="echo"||count(v.beats)&&positive(v.damage)&&!!v.fx&&
            (v.cooldownRounds===undefined||count(v.cooldownRounds)))
    check(j.stats.length&&unique(j.stats)&&j.stats.every(s=>["attack","skill","proc"].includes(s.id))&&j.slots.length===6&&j.grades.length===3&&
        j.grades.every(g=>count(g.sub)&&g.sub<=j.stats.length&&count(g.main)&&count(g.dust)&&count(g.price))&&
        j.thresholds.length===3&&j.thresholds.every((n,i)=>count(n)&&n<=j.slots.length&&(!i||n>j.thresholds[i-1]))&&
        count(j.profiles)&&count(j.boostEvery)&&count(j.boost)&&j.cost.length&&j.cost.every(count)&&amount(j.starter)&&
        j.starter<=j.slots.length&&j.sets[j.starterSet]&&count(j.baseKit)&&
        j.sets.every(x=>positive(x.bonus)&&x.effects.length===j.thresholds.length-1&&x.effects.every(trigger)),"modu_jade")
    const point=(v:number[])=>v.length===2&&v.every(Number.isFinite)
    check(positive(a.seconds)&&point(a.enemy)&&a.seats.length>=p.starters.length&&a.seats.every(point)&&
        a.tiers.length&&a.tiers.every(r=>count(r.drops)&&count(r.hp)&&amount(r.dust)&&r.weights.length===j.grades.length&&r.weights.every(amount)&&r.weights.some(positive))&&
        a.regions.length&&a.regions.length===t.enemies.length&&
        a.regions.every((r,i)=>t.enemies.some(e=>e.region===i)&&chapters[r.chapter-1]&&r.sets.length&&r.sets.every(i=>!!j.sets[i])),"modu_abyss")
}
export function installJade(jade:Tables["jade"],abyss:Tables["abyss"]){
    validateJade({...tables,jade,abyss})
    tables.jade=jade
    tables.abyss=abyss
}
function validate(t:Tables,raw:Record<string,any>){
    const {progression:p,balance:b,chapters,waves,trials,pacts,roster}=t
    const rule=t.account[0]
    check(t.account.length===1&&count(rule?.minLength)&&count(rule.maxLength)&&
        rule.minLength>=2&&rule.minLength<=rule.maxLength,"modu_account")
    check(unique(trials)&&unique(pacts),"modu_trials / modu_pacts · id")
    check(waves.length>1&&chapters.length&&chapters[b.defaultChapter-1],"modu_chapters / modu_waves")
    check(t.text.LoginScene?.loading&&t.text.BrushBook?.label&&t.text.BrushWorkshop?.go,"modu_text")
    for(const section of Object.values(t.text))check(Object.values(section).every(s=>typeof s==="string"),"modu_text")
    check(count(t.effects.common.hits)&&positive(t.effects.common.tick)&&positive(t.combat.harbor.interruptRatio),"modu_effects / modu_combat")
    check([b.covered,b.exposed,b.shift.radius,b.shift.damage,b.shift.counter,b.maxMonster,p.expPeriod,p.attackPeriod,p.ship.volley].every(positive),"modu_balance / modu_progression")
    check([p.silver,p.train,p.repair,p.rushBase,p.rushLimit,p.clear,p.commonKill,p.parcelSilver,
        ...p.recruit,...Object.values(p.kill)].every(amount),"modu_progression · 费用或奖励")
    check(p.recruit.length===p.arrivals.length&&p.arrivals.length===p.starters.length&&
        p.starters.every(id=>roster[id]?.ultimate)&&new Set(p.starters).size===p.starters.length,"modu_progression · starters")
    for(const key of ["stops","rushWaves","arrivals"]){
        const list:number[]=p[key]
        check(list.length&&list.every((n,i)=>count(n)&&n<=waves.length&&(!i||n>list[i-1]||key==="arrivals"&&n===list[i-1])),"modu_progression · "+key)
    }
    check(p.arrivals[0]===1&&p.stops[0]===1&&count(p.life)&&p.endlessGain>1&&p.trained>=1&&p.minGain>=0&&count(p.softCap),"modu_progression · 成长")
    validateMartial(t)
    validateJade(t)
    const pactIds:Pact[]=["none","solo","blood","resolve","sky"]
    check(pacts.length===pactIds.length&&pacts.every(row=>pactIds.includes(row.id)),"modu_pacts · id")
    for(const row of pacts)check(count(row.seats)&&row.seats<=p.starters.length&&positive(row.hp),"modu_pacts · "+row.id)
    for(const id in roster){
        const h=roster[id], r=t.schools[h.school]
        check(raw.static_hero[id]&&r?.branches?.length===2&&[r,...r.branches].every(m=>positive(m.reach)),"modu_roster · "+id)
        // A null effect explicitly opts out of on-hit passives. A missing
        // property or an unrecognised key still signals an incomplete row.
        if(h.ultimate)check(raw.static_skill[h.ultimate[0]]&&h.evolution?.paths.length===2&&h.captions?.length===5&&h.preview?.icons.length===6&&
            (h.effect===null||t.effects.skills[h.effect]),"modu_roster · "+id+" ultimate")
        if(h.costume)check(raw.static_hero[h.costume],"modu_roster · "+id+" costume")
        if(h.onCast!==undefined)check(h.onCast==="water"||h.onCast==="chord","modu_roster · "+id+" onCast")
    }
    check(t.native.attack?.description&&t.native.attack.fields&&t.native.attack.heroSection,"modu_native · attack")
    check(t.native.moves&&t.native.runeDamage&&t.native.runes&&t.native.heroDefaults,"modu_native")
    check(t.cues.actions?.length&&t.cues.swift?.length&&t.cues.basics&&t.cues.passives,"modu_cues")
    const stage=t.stage[0]
    check(t.stage.length===1&&stage?.id===1&&positive(stage.recoverPose)&&stage.recoverPose<99&&[stage.heroHeight,stage.heroScale,stage.lordHeight,
        stage.hurtMs,stage.fallMs,stage.holdMs,stage.shakeMs,stage.shotMs,stage.calloutMs,stage.breathMs,stage.leap,stage.spacingPct].every(positive)&&
        [stage.shake,stage.meleeStep,stage.rangedStep,stage.recoil].every(amount)&&[stage.advancePct,stage.returnPct].every(n=>positive(n)&&n<=100)&&[stage.depthShift,stage.spanBoost].every(Number.isFinite)&&
        stage.closeZoom>=100&&stage.closeZoom<=200&&amount(stage.focusInk)&&stage.focusInk<=255&&
        [stage.normalFrames,stage.ultimateFrames,stage.restFrames].every(v=>v?.length===3&&v.every(n=>count(n)&&n>=2)),"modu_stage")
    const board=t.board[0]
    check(t.board.length===1&&board?.columns.length===3&&board.lanes.length===3&&board.columns.concat(board.lanes).every(Number.isFinite)&&
        board.defaultCells.length===p.starters.length&&new Set(board.defaultCells).size===p.starters.length&&
        board.defaultCells.every(c=>amount(c)&&c<9)&&board.numbers?.length===9&&
        new Set(board.numbers).size===9&&board.numbers.every(n=>count(n)&&n<=9)&&board.numbers.includes(board.guardSeat),"modu_board")
    const piece=(u:TurnUnit)=>["melee","ranged"].includes(u.role)&&positive(u.speed)
    const heroes=Object.keys(roster).map(Number).filter(id=>roster[id].ultimate)
    check(t.units.length===heroes.length&&heroes.every(id=>t.units.some(u=>u.id===id&&piece(u))),"modu_units")
    const school=(v:string)=>v==="physical"||v==="arcane"
    const percent=(v:number)=>amount(v)&&v<=100
    check(unique(t.disciplines)&&t.disciplines.length===heroes.length&&t.disciplines.every(d=>
        heroes.includes(d.id)&&school(d.school)&&d.job&&d.desc&&d.passive&&count(d.power)&&percent(d.value)&&
        amount(d.armor)&&amount(d.resist)),"modu_disciplines")
    check(unique(t.spirits)&&t.spirits.every(s=>count(s.id)&&s.name&&s.desc&&
        [s.armorBreak,s.resistBreak,s.weaken].every(percent)),"modu_spirits")
    check(unique(t.wards)&&t.wards.length===t.abyss.regions.length&&t.wards.every(w=>
        count(w.id)&&t.abyss.regions[w.id-1]&&school(w.school)&&amount(w.armor)&&amount(w.resist)&&
        w.trait&&count(w.threshold)&&w.threshold<=100&&w.desc&&w.advice&&t.spirits.some(s=>s.id===w.spirit)&&
        w.team.length===p.starters.length&&new Set(w.team).size===w.team.length&&w.team.every(h=>heroes.includes(h))&&
        w.cells.length===w.team.length&&new Set(w.cells).size===w.cells.length&&w.cells.every(c=>amount(c)&&c<9)),"modu_wards")
    const channel=t.channels[0]
    check(t.channels.length===1&&count(channel.slots)&&count(channel.gain)&&count(channel.cap)&&amount(channel.initial)&&channel.initial<=channel.cap,"modu_channels")
    const triggers=new Set(t.conditions.map(c=>c.key))
    check(unique(t.conditions)&&triggers.size===t.conditions.length&&t.conditions.every(c=>c.key&&c.name&&c.desc),"modu_conditions")
    check(unique(t.spells)&&t.spells.every(s=>count(s.id)&&s.name&&s.desc&&s.effect&&count(s.cost)&&s.cost<=channel.cap&&
        ["ally","fallen","pair","none"].includes(s.target)&&triggers.has(s.rule)),"modu_spells")
    const skillSet=(s:number[])=>s.length===channel.slots&&new Set(s).size===channel.slots&&s.every(id=>t.spells.some(v=>v.id===id))
    check(unique(t.intents)&&t.intents.length===t.wards.length&&t.intents.every(i=>
        count(i.id)&&i.id<=t.wards.length&&i.name&&i.desc&&i.counter&&skillSet(i.skills)),"modu_intents")
    check(unique(t.presets)&&t.presets.every(x=>x.name&&skillSet(x.skills)),"modu_presets")
    check(unique(t.enemies)&&new Set(t.enemies.map(e=>e.skin)).size===t.enemies.length&&
        t.enemies.every(e=>count(e.id)&&piece(e)&&e.skin&&e.name&&e.ultimate&&count(e.beats)&&
            amount(e.cell)&&e.cell<9),"modu_enemies")
    check(Array.isArray(t.poses)&&t.poses.every(p=>amount(p.frame)&&amount(p.pose)&&p.pose<=100&&amount(p.cel)&&p.cel<=11&&amount(p.joint)&&p.joint<=100&&positive(p.zoom)&&
        [p.travel,p.lift,p.tilt].every(Number.isFinite)),"modu_poses")
    const ids=heroes.concat(t.enemies.map(e=>-e.id))
    check(t.styles.length===ids.length&&ids.every(id=>t.styles.some(s=>s.id===id&&positive(s.stepPct)&&positive(s.risePct)&&
        s.routine.length>0&&s.routine.every(Boolean)&&s.finisher&&count(s.filmHeight)&&
        ["ink","arrow","needle","wind","fire","ice","thread"].includes(s.projectile))),"modu_styles")
    for(const s of t.styles){
        check(["","regent","shen"].includes(s.folio)&&s.art&&["grip","edge"].includes(s.pin),"modu_styles · "+s.id)
        for(const name of s.routine.concat(s.finisher)){
            check(!!s.folio===t.poses.some(p=>p.clip===name&&p.cel>=6),"modu_styles · "+name)
        }
    }
    const clips=new Set(["normal","ultimate"])
    for(const s of t.styles)for(const clip of [...s.routine,s.finisher])clips.add(clip)
    for(const clip of Array.from(clips))for(const phase of ["in","hit","out"]){
        const rows=t.poses.filter(row=>row.clip===clip&&row.phase===phase)
        check(rows.length>=2&&rows[0].frame===0&&rows[rows.length-1].frame===100&&
            rows.every((p,i)=>!i||p.frame>rows[i-1].frame&&p.pose>=rows[i-1].pose)&&
            (phase!=="hit"||rows[0].pose>0&&rows[0].pose<stage.recoverPose),"modu_poses · "+clip+"/"+phase)
    }
    const monster=(id:number)=>!!raw.static_monster[id]
    check(monster(b.goldLamp)&&Array.isArray(b.classic.keepOpeningSpread)&&b.classic.keepOpeningSpread.every(monster),"modu_balance · goldLamp / keepOpeningSpread")
    check([b.cadence,b.groupTime,b.base,b.normal,b.swiftHp,b.classic.dps,...b.openingTTK].every(positive)&&monster(b.cargo)&&monster(b.coat.id),"modu_balance")
    function groups(rows:Group[],key:string){
        for(const row of rows){
            check((typeof row.enemy==="number"?monster(row.enemy):["normal","swift","captain","boss"].indexOf(row.enemy)>=0)
                &&(typeof row.lane==="number"?amount(row.lane):["lead","flank","reserve","rear"].indexOf(row.lane)>=0)
                &&Number.isFinite(row.at)&&row.at>=0&&positive(row.hp??1)&&count(row.count??1)
                &&((row.count??1)===1||positive(row.gap)),key+" · "+JSON.stringify(row))
        }
    }
    waves.forEach((w,i)=>{
        const key="modu_waves · "+(i+1)
        check(w.wave===i+1&&count(w.phase)&&w.name&&[w.pressure,w.seconds,w.riverScale,w.fixedHp,w.riverHp].every(positive)&&amount(w.coats),key)
        groups(w.groups,key)
    })
    chapters.forEach((c,i)=>{
        const key="modu_chapters · "+(i+1)
        check(c.id===i+1&&c.cast.length===4&&c.cast.every(monster)&&count(c.challenge.goal)&&c.lanes.length===waves.length,key)
        check((raw.static_map_data[c.mapId]||raw.static_special_map_data[c.mapId])&&c.name&&c.landing.length===2&&c.berth.length===2,key+" · mapId")
        check((raw.static_wave_data[c.waveId]||raw.static_special_wave_data[c.waveId])&&/^[0-9a-f]{6}$/i.test(c.tint),key+" · waveId / tint")
        check(c.phases?.length===3,key+" · phases")
        for(const row of c.phases){
            if(row.escort)check(monster(row.escort.id)&&positive(row.escort.hp),key+" · escort")
            for(const unit of row.spawn||[])check(monster(unit.id)&&positive(unit.hp)&&(amount(unit.lane)||count(unit.path)),key+" · spawn")
        }
        for(const w of waves){
            const lane=c.lanes[w.wave-1],rows=c.replace[w.wave]||w.groups
            check(lane.length===4&&lane.every(n=>amount(n)&&n<c.mouths.length)&&rows.some(g=>g.enemy==="normal"),key+" · "+w.wave)
            check(rows.every(g=>typeof g.lane!=="number"||g.lane<c.mouths.length),key+" · lane")
            if(w.wave===waves.length)check(rows.some(g=>g.tag==="boss"),key+" · 首领")
            groups(rows.concat(c.extra[w.wave]||[]),key+" · "+w.wave)
        }
    })
    for(const row of trials){
        check(chapters[row.chapter-1]&&positive(row.bossHp)&&count(row.life??p.life)&&(row.life??p.life)<=p.life,"modu_trials · "+row.id)
        groups(row.extra,"modu_trials · "+row.id)
    }
}
export function installTables(raw:Record<string,any>){
    const next={} as Tables
    for(const name of ["channel","medium","field","spread","account","jade","jadeprocs","martial","abyss","progression","balance","waves","chapters","trials","pacts","roster","schools","native","cues","poses","stage","styles","units","board","enemies","disciplines","wards","spirits","channels","spells","intents","conditions","presets","effects","combat","text"]){
        check(raw["modu_"+name],"缺少 modu_"+name)
        next[name]=raw["modu_"+name]
    }
    validate(next,raw)
    // Turn-based formations include mediums. Never register them with the
    // tower mode's separate roster or mutate the raw Creator JSON assets.
    const rule=next.channel[0]
    check(next.channel.length===1&&rule.version&&[rule.threshold,rule.act,rule.bonus,rule.maxCasters,rule.openMs].every(count),"modu_channel")
    check(unique(next.medium)&&next.medium.every(h=>h.profession==="medium"&&h.role==="ranged"&&h.normalName&&h.ultimate&&
        count(h.hp)&&count(h.speed)&&count(h.beats)&&!next.units.some(u=>u.id===h.id)),"modu_medium")
    check(unique(next.field)&&next.field.length===next.medium.length&&next.medium.every(h=>
        next.field.some(f=>f.id===h.id&&f.name&&f.effect&&f.trigger&&count(f.roundMax)&&count(f.duelMax))),"modu_field")
    check(unique(next.spread)&&next.spread.every((row,i)=>row.id===i+1&&count(row.totalBP)&&count(row.primaryBP)),"modu_spread")
    const style=next.styles.find(s=>s.art==="moon")
    check(style,"modu_styles · medium")
    next.units=next.units.concat(next.medium.map(({id,name,hp,rage,speed,role,normal,ultimate,fx,damage,beats})=>
        ({id,name,hp,rage,speed,role,normal,ultimate,fx,damage,beats,combo:""})))
    next.styles=next.styles.concat(next.medium.map(h=>({...style,id:h.id,art:"medium"+h.id})))
    setCopy(next.text,next)
    contracts=Object.create(null)
    for(const pact of next.pacts)contracts[pact.id]=pact
    tables=next
    for(const apply of subscriptions)apply(next)
}
