import {formatCopy as fmt,tables,uiCopy} from "./ModuTables"
import {button,surface,text,theme} from "./BrushUi"
import {glyph} from "./BrushGlyph"
import {portrait} from "./AtlasUi"

export function fieldFor(id:number){
    return tables.field.find(f=>f.id===Math.abs(id))
}

export function teamField(team:number[]){
    return tables.field.find(f=>team.includes(f.id))
}

// Keep the server roster order, omitting extra casters only in the sample
// party. The inventory always shows every owned hero.
export function deployable(ids:number[]){
    let count=0
    return ids.filter(id=>!fieldFor(id)||++count<=tables.channel[0].maxCasters)
}

export function fitsTeam(team:number[],replace=-1,id=0){
    return team.filter((v,i)=>fieldFor(i===replace?id:v)).length<=tables.channel[0].maxCasters
}
export function limitHint(){
    return fmt(uiCopy.Medium.limit,tables.channel[0].maxCasters)
}

type Field=ReturnType<typeof fieldFor>
export function triggerHint(f:Field){
    const c=uiCopy.Medium
    return fmt(c.trigger,fmt(c[f.trigger],f.trigger==="danger"?f.hpBP/100:f.gateRage))
}
export function benefit(f:Field){
    const c=uiCopy.Medium
    switch(f.effect){
        case "shield":return fmt(c.shield,f.seat,f.shieldBP/100)
        case "feather":return fmt(c.feather,f.damage)
        case "bell":return fmt(c.bell,f.drain,f.bossDamage)
        case "spring":return fmt(c.spring,f.hpBP/100,f.healBP/100)
        case "thunder":case "lamp":return fmt(c[f.effect],f.directBP/100,f.damage)
    }
}
export function channelHint(){
    const r=tables.channel[0]
    return fmt(uiCopy.Medium.channel,r.act,r.bonus,r.threshold)
}

// Show all six fields together. Viewing an effect never changes a draft.
export function openFields(parent:cc.Node,team:number[]=[]){
    if(parent.getChildByName("mediumGuide"))return
    const c=uiCopy.Medium,{ink,muted,jade,gold,paper,panel,tint,line}=theme
    const p=surface(parent,0,0,5400,3600,theme.deep,0,undefined,198)
    p.addComponent(cc.BlockInputEvents)
    p.name="mediumGuide"
    p.zIndex=230
    const sheet=surface(p,0,0,1330,678,paper,18,line)
    const back=button(sheet,"mediumGuideBack",590,282,106,90,()=>{
        p.active=false
        p.removeFromParent()
        p.destroy()
    })
    glyph(back,"close",0,0,38,ink)
    text(sheet,c.guide,-481,285,266,40,gold,true,true)
    text(sheet,fmt(c.limitTitle,tables.channel[0].maxCasters),-80,285,443,28,jade,true)
    text(sheet,channelHint(),0,229,1250,25,ink,true)
    tables.field.forEach((f,i)=>{
        const selected=team.includes(f.id),u=tables.medium.find(m=>m.id===f.id)
        const card=surface(sheet,i%2?319:-319,125-Math.floor(i/2)*160,622,148,selected?tint:panel,10,selected?gold:line)
        card.name="mediumField"+f.id
        portrait(card,f.id,-262,22,74)
        text(card,fmt(c.summary,u.name,f.name),-103,39,210,27,gold,true,true)
        text(card,triggerHint(f),151,38,282,22,jade,true)
        text(card,fmt(c.attacks,u.normalName,u.ultimate),31,0,488,21,muted,false,true)
        text(card,benefit(f),0,-42,581,23,ink,true)
        if(selected)glyph(card,"check",-233,45,25,gold)
    })
    text(sheet,c.persist,0,-301,1228,24,muted)
}
