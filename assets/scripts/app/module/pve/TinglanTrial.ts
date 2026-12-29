// Presentation for the isolated Go trial. No roster, account or game-rule registration.
// All paths are Creator resources, without extensions.
export const tinglanArt={
    id:10034,table:"json/modu_tinglan",icon:"icon/hero/hero10034",portrait:"inkPortrait/10034",
    stand:"inkOriginals/10034-stand",source:"inkOriginals/10034",film:"inkFilms/10034",
    wave:"inkOriginals/field/10034-wave",circle:"inkOriginals/field/10034-circle",ward:"inkOriginals/field/10034-ward"
}

export type MediumHero={
    id:number,name:string,profession:"medium",professionName:string,role:"ranged",
    hp:number,rage:number,speed:number,normalName:string,normal:number,ultimate:string,
    damage:number,beats:number,fx:string,spirit:string,act:number,guard:number,
    threshold:number,shieldPct:number,awakenMs:number
}
type State={id:number,hp:number,rage:number,shield:number}
type Unit=State&{name:string,maxHp:number,cell:number,ranged:boolean,speed:number,ultimate:string}
type Hit={at:number,target:number,damage:number,absorbed?:number,hp:number,rage:number,fx:string}
type TrialEvent={
    at:number,end:number,round:number,hero:number,target:number,name:string,kind:"normal"|"ultimate"|"awaken",
    hits:Hit[],after:State[],rage:number,charge:number[],open:boolean[],bonus:number,beneficiary:number,
    defenses?:Record<number,string>,guard?:boolean,immune?:boolean,dodge?:boolean,block?:boolean,crit?:boolean
}
export type TrialBattle={units:Unit[],events:TrialEvent[],winner:number,reason:string,route:string}
export type TrialReport={hero:MediumHero,numbers:number[],rageMax:number,roundLimit:number,battles:TrialBattle[]}
type Style={routine:string[],finisher:string}
const bound=(x:number)=>Math.min(1,Math.max(0,x))

// Seek from the last authoritative snapshot. A jump never re-applies a bonus
// or infers an opening from a full meter. Enemy IDs are signed throughout.
export function trialFrame(battle:TrialBattle,ms:number){
    const events=battle.events
    let index=events.findIndex(e=>e.end>ms)
    const done=index<0
    if(done)index=events.length-1
    const e=events[index],prev=events[index-1],last=done?e:prev
    const state:Record<number,State>={}
    for(const u of last?last.after:battle.units){
        state[u.id]={...u,shield:last&&last.round!==e.round?0:u.shield}
    }
    const contacts:Record<number,Hit[]>={}
    if(!done){
        for(const h of e.hits){
            if(h.at>ms)break
            const u=state[h.target]
            u.hp=h.hp;u.rage=h.rage;u.shield-=h.absorbed||0
            ;(contacts[h.target]||(contacts[h.target]=[])).push(h)
            state[e.hero].rage=e.rage
        }
    }
    return {e,index,prev,done,state,contacts,charge:last?.charge||[0,0],open:last?.open||[false,false],
        ratio:bound((ms-e.at)/(e.end-e.at))}
}

// Same plain clip/ratio pair for a PaperActor.sample call or a web canvas.
// In particular the awakening has no damage window and no release projectile.
export function trialPose(id:number,style:Style,frame:ReturnType<typeof trialFrame>,ms:number,
    stage:{breathMs:number,hurtMs:number,fallMs:number}){
    const {e,open,ratio,contacts,done,state}=frame
    const bright=Math.abs(id)===tinglanArt.id&&open[id>0?0:1]
    const hit=contacts[id]?.[contacts[id].length-1]
    if(hit&&!state[id].hp)return {clip:bright?"brightFall":"fall",t:bound((ms-hit.at)/stage.fallMs)}
    if(hit&&(hit.damage||hit.absorbed)&&ms-hit.at<stage.hurtMs){
        return {clip:bright?"brightFlinch":"flinch",t:(ms-hit.at)/stage.hurtMs}
    }
    if(id!==e.hero||done){
        return {clip:bright?"brightBreath":"breath",t:((ms+Math.abs(id)*79)%stage.breathMs)/stage.breathMs}
    }
    if(e.kind==="awaken")return {clip:"awaken",t:ratio}
    const big=e.kind==="ultimate"
    const stem=Math.abs(id)===tinglanArt.id?(bright?"bright":"tide")+(big?"Sea":"Palm")
        :big?style.finisher:style.routine[(e.round-1)%style.routine.length]
    const first=e.hits[0].at,last=e.hits[e.hits.length-1].at
    const release=big?first:first-(first-e.at)*.41
    const phase=ms<release?0:ms<last?1:2
    const times=[e.at,release,last,e.end]
    return {clip:stem+phase,t:bound((ms-times[phase])/Math.max(1,times[phase+1]-times[phase]))}
}
