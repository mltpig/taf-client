// Isolated, read-only playback of cmd/mediumroster. Never registers a hero
// in the live roster. The offline viewer uses this same sampler verbatim.
export const mediumRosterTable = "json/modu_mediumroster"
export function mediumArt(id:number) {
    const key = Math.abs(id)
    const field = "inkOriginals/field/" + key + "-"
    return {
        film:"inkFilms/" + key, source:"inkOriginals/" + key, icon:"icon/hero/hero" + key,
        stand:"inkOriginals/" + key + "-stand", circle:field+"circle", wave:field+"wave", ward:field+"ward"
    }
}
export type MediumRow = {
    id:number, name:string, profession:"medium", professionName:string, role:"ranged"|"melee",
    hp:number, rage:number, speed:number, normalName:string, normal:number, ultimate:string,
    damage:number, beats:number, fx:string, passive:string, effect:string, condition:string,
    initial:number, gain:number, spirit:string, act:number, bonus:number,
    threshold:number, awakenMs:number, version:string, trait:string, trigger:string,
    benefit:string, procName:string, damageFlat:number, limit:number, battleMax:number,
    gateRage:number, drain:number, resistRounds:number, hpBP:number,
    healBP:number, normalHealBP:number, normalMax:number
}
type State = {id:number, hp:number, rage:number, shield:number}
type Unit = State & {name:string, maxHp:number, cell:number, ranged:boolean, speed:number, ultimate:string}
type Target = {at:number, target:number, hp:number, rage:number}
type Hit = Target & {damage:number, absorbed?:number, fx:string}
type Gain = {side:0|1, source:number, target:number, reason:string, amount:number}
type Effect = Target & {
    side:0|1, source:number, name:string, kind:"damage"|"heal"|"drain"|"shield"|"status", absorbed?:number, field:boolean, amount:number
}
type DuelEvent = {
    seq:number, action:number, at:number, end:number, round:number, hero:number, target:number,
    name:string, kind:"normal"|"ultimate"|"awaken", rage:number, hits:Hit[], after:State[],
    charge:number[], open:boolean[], gains:Gain[], effects:Effect[], lamps:number[], lit?:number,
    defenses?:Record<number,string>, guard?:boolean, immune?:boolean, dodge?:boolean, block?:boolean, crit?:boolean
}
export type RosterBattle = {
    units:Unit[], events:DuelEvent[], winner:number, reason:string, route:string, mediums:[number,number]
}
export type RosterReport = {
    version:string, heroes:MediumRow[], numbers:number[], rageMax:number, roundLimit:number, battles:RosterBattle[]
}
type Style = {routine:string[], finisher:string}
const bound = (t:number)=>Math.max(0,Math.min(1,t))

// A seek needs just the last server snapshot and this action's published
// contacts. Extra field effects resolve after all hits but before e.end.
// At e.end even a delayed effect is already included in the snapshot.
export function rosterFrame(battle:RosterBattle,ms:number) {
    const events = battle.events
    const current = events.findIndex(e=>e.end>ms)
    const done = current<0, index = done ? events.length-1 : current
    const e = events[index], prev = events[index-1], last = done ? e : prev
    const state:Record<number,State> = {}
    for (const u of last ? last.after : battle.units) {
        state[u.id] = {id:u.id,hp:u.hp,rage:u.rage,shield:last && last.round!==e.round ? 0 : u.shield}
    }
    const contacts:Record<number,Hit[]> = {}
    const effects:Effect[] = []
    if (!done) {
        for (const h of e.hits) {
            if (h.at>ms) break
            const target = state[h.target]
            target.hp = h.hp
            target.rage = h.rage
            target.shield -= h.absorbed || 0
            state[e.hero].rage = e.rage
            if (!contacts[h.target]) contacts[h.target] = []
            contacts[h.target].push(h)
        }
        for (const fx of e.effects) {
            if (fx.at>ms) break
            state[fx.target].hp = fx.hp
            state[fx.target].rage = fx.rage
            effects.push(fx)
        }
    }
    // Carry visual tails across action boundaries without applying them twice.
    const feedback:Effect[] = []
    const struck:Record<number,number> = {}
    for (let i=index; i>=0 && events[i].end>=ms-600; --i) {
        const action = events[i]
        for (const fx of action.effects) {
            if (fx.at>ms || fx.at<=ms-600) continue
            feedback.push(fx)
            if (fx.kind==="damage" && fx.amount) struck[fx.target] = Math.max(struck[fx.target]||0,fx.at)
        }
        for (const h of action.hits) {
            if (h.at>ms || h.at<=ms-600) continue
            if (h.damage || h.absorbed) struck[h.target] = Math.max(struck[h.target]||0,h.at)
        }
    }
    return {
        e, prev, index, done, state, contacts, effects, struck, feedback,
        charge:last?.charge || [0,0], open:last?.open || [false,false], lamps:last?.lamps || [0,0],
        ratio:bound((ms-e.at)/(e.end-e.at))
    }
}

export function rosterMoments(battle:RosterBattle) {
    const id = battle.mediums[0], events = battle.events
    const ownField = (e:DuelEvent)=>e.effects.some(f=>f.side===0 && f.field)
    const fall = events.find(e=>e.hits.some(h=>h.target===id && !h.hp) ||
        e.effects.some(f=>f.target===id && !f.hp))
    return {
        normal:events.find(e=>e.hero===id && e.kind==="normal"),
        gain:events.find(e=>e.gains.some(g=>g.side===0 && g.reason!=="行动" && g.amount>0)),
        awake:events.find(e=>e.hero===id && e.kind==="awaken"),
        group:events.find(e=>e.hero===id && e.kind==="ultimate" && new Set(e.hits.map(h=>h.target)).size===5),
        field:events.find(ownField),
        fall,
        linger:fall && events.find(e=>e.at>=fall.end && ownField(e))
    }
}

export function mediumClips(bright:boolean) {
    return {
        normal:bright?"brightStrike":"strike", ultimate:bright?"brightStorm":"storm", awaken:"awaken",
        idle:bright?"brightBreath":"breath", hurt:bright?"brightFlinch":"flinch", fall:bright?"brightFall":"fall"
    }
}

// Output is a clip and a local ratio for HuntPaper.PaperActor.sample().
// Neither the caster's position nor a hand projectile is part of awakening.
export function rosterPose(id:number,style:Style|undefined,frame:ReturnType<typeof rosterFrame>,ms:number,
    stage:{breathMs:number,hurtMs:number,fallMs:number}) {
    const {e,state,done,ratio,open,struck} = frame
    const clips = mediumClips(!style && open[id>0?0:1])
    const age = ms-struck[id]
    if (!state[id].hp) return {clip:clips.fall,t:age>=0?bound(age/stage.fallMs):1}
    if (id!==e.hero || done) {
        if (age<stage.hurtMs) return {clip:clips.hurt,t:age/stage.hurtMs}
        return {clip:clips.idle,t:((ms+Math.abs(id)*79)%stage.breathMs)/stage.breathMs}
    }
    if (e.kind==="awaken") return {clip:clips.awaken,t:ratio}
    const big = e.kind==="ultimate"
    const stem = style ? (big ? style.finisher : style.routine[(e.round-1)%style.routine.length]) : clips[e.kind]
    const first = e.hits[0].at, last = e.hits[e.hits.length-1].at
    const release = big && last>first ? first : first-(first-e.at)*.41
    const times = [e.at,release,last,e.end]
    const phase = ms<release?0:ms<last?1:2
    return {clip:stem+phase,t:bound((ms-times[phase])/Math.max(1,times[phase+1]-times[phase]))}
}
