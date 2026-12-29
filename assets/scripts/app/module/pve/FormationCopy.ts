import {request} from "../../net/CloudCommand"
import {box,button,surface,text,theme} from "./BrushUi"
import {portrait} from "./AtlasUi"
import {uiCopy,formatCopy as fmt} from "./ModuTables"
import {ownsHero,rosterRules} from "./RosterService"
import {fitsTeam,teamField} from "./MediumGuide"
import type {Formation,Spirit} from "./DuelService"

export type TeamMode="story"|"jade"|"pvp"
type Board={heroes:{id:number,name:string}[],numbers:number[],spirits?:Spirit[]}

// All starters are owned. Story may also use the configured support slots.
// Personal modes always require ownership, including when copying a draft.
export function validOwnership(mode:TeamMode,team:number[]){
    const r=rosterRules()
    if(!r)return false
    if(mode!=="story")return team.every(ownsHero)
    return team.filter(id=>!ownsHero(id)).length<=r.storyBorrow||
        team.every(id=>r.starters.includes(id)||r.storySupport.includes(id))
}

// Preview only the saved party, never an active match, items, rev or results.
// Seat numbers belong to the destination's board. Preserve physical positions.
export function compatibleParty(value:Formation,size:number,r:Board):Formation|undefined{
    if(!Array.isArray(value?.team)||!Array.isArray(value.cells)||value.team.length!==size||
        value.cells.length!==size||new Set(value.team).size!==size||new Set(value.cells).size!==size||
        !value.team.every(id=>r.heroes.some(h=>h.id===id))||!fitsTeam(value.team)||
        !value.cells.every(i=>Number.isInteger(i)&&i>=0&&i<r.numbers.length))return
    const draft:Formation={team:value.team.slice(),cells:value.cells.slice()}
    if(r.spirits?.some(s=>s.id===value.spirit))draft.spirit=value.spirit
    return draft
}

export function copyParty(parent:cc.Node,mode:TeamMode,size:number,r:Board,apply:(f:Formation)=>void){
    if(parent.getChildByName("copyParty"))return
    const c=uiCopy.FormationCopy,{ink,white,muted,paper}=theme
    const root=box(parent,"copyParty",0,0,5000,4000)
    root.zIndex=200
    root.addComponent(cc.BlockInputEvents)
    surface(root,0,0,5000,4000,"#0E2224",0,undefined,209)
    const p=surface(root,0,0,1084,624,paper,18)
    const close=()=>{root.active=false;root.removeFromParent();root.destroy()}
    const alive=()=>cc.isValid(root,true)&&root.activeInHierarchy
    text(p,fmt(c.title,c[mode]),0,251,970,39,ink,true)
    text(p,mode==="story"?c.storyRules:uiCopy.RosterCombat.equipped,0,-155,980,25,muted)
    function action(key:string,caption:string,x:number,y:number,fn:()=>void){
        const b=button(p,key,x,y,330,78,()=>{if(alive())fn()})
        surface(b,0,0,324,72,key==="copyCancel"?theme.panel:theme.strong,10)
        text(b,caption,0,0,304,29,white,true)
        return b
    }
    action("copyCancel",c.cancel,-178,-243,close)
    let preview:Formation,version=0
    const confirm=action("copyApply",c.apply,178,-243,()=>{
        if(!preview)return
        close()
        apply(preview)
    })
    confirm.active=false
    const info=text(p,c.choose,0,4,965,29,ink,true)
    const cards=box(p,"copyMembers",0,0,1,1)
    async function load(source:TeamMode){
        const current=++version
        preview=undefined
        confirm.active=false
        cards.destroyAllChildren()
        info.string=fmt(c.loading,c[source])
        let profile
        try{
            profile=await request("formation/preview",{source})
        }catch{
            if(alive()&&current===version)info.string=c.failed
            return
        }
        if(!alive()||current!==version)return
        const party=compatibleParty(profile.formation,size,r)
        if(!party){info.string=c.invalid;return}
        const field=teamField(party.team)
        info.string=fmt(c.preview,c[source],field?fmt(uiCopy.Medium.select,field.name):c.positions)
        info.node.y=-104
        const width=956/size
        party.team.forEach((id,i)=>{
            const card=surface(cards,(i-(size-1)/2)*width,22,width-12,165,theme.panel,10)
            const hero=r.heroes.find(h=>h.id===id)
            portrait(card,id,0,22,91)
            text(card,fmt(c.member,r.numbers[party.cells[i]],hero.name),0,-48,width-18,25,ink,true)
        })
        if(!validOwnership(mode,party.team)){
            const locked=party.team.filter(id=>!ownsHero(id)).map(id=>r.heroes.find(h=>h.id===id).name)
            info.string=fmt(uiCopy.RosterCombat.missing,locked.join("、"))
            return
        }
        preview=party
        confirm.active=true
    }
    const sources:TeamMode[]=["story","jade","pvp"]
    sources.filter(s=>s!==mode).forEach((s,i)=>{
        action("copyFrom"+s,fmt(c.from,c[s]),(i-.5)*356,171,()=>{
            info.node.y=4
            load(s)
        })
    })
}
