import {uiCopy} from "./ModuTables"
import type {BrushPlan} from "./BrushTypes"
import HeroManager from "../../manager/HeroManager"
import {box,button,picture,text} from "./BrushUi"
import {brushWash,glyph} from "./BrushGlyph"

// A return from the first placement screen keeps a draft for one transition.
// Persisting progress still belongs to startFight.
let selection:Pick<BrushPlan,"chapter"|"pact"|"team">
export function rememberSelection({chapter,pact,team}:BrushPlan){
    selection={chapter,pact,team:team.slice()}
}
export function takeSelection(){
    const previous=selection
    selection=undefined
    return previous
}

export const jade="#244F47", ink="#193831", cream="#FFF2D6", red="#923D2B", brown="#2D231F", sand="#E9CB98"
export function tone(hex:string,alpha=255){
    const c=new cc.Color().fromHEX(hex)
    c.a=alpha
    return c
}

// Layout surfaces only. Backgrounds, portraits, pictograms and the seal use authored artwork.
export function plate(node:cc.Node,fill:string,border?:string,radius=7,alpha=255){
    const g=node.getComponent(cc.Graphics)||node.addComponent(cc.Graphics)
    const {width:w,height:h}=node
    g.clear()
    g.fillColor=tone(fill,alpha)
    g.roundRect(-w/2,-h/2,w,h,radius)
    g.fill()
    if(border){
        const inset=h>64?5:2
        g.strokeColor=tone(border,115)
        g.lineWidth=1.6
        g.roundRect(-w/2+inset,-h/2+inset,w-inset*2,h-inset*2,Math.max(1,radius-3))
        g.stroke()
    }
    return node
}

export function caption(p:cc.Node,value:string,x:number,y:number,w:number,size:number,color=cream,bold=false){
    const l=text(p,value,x,y,w,size,color,bold)
    l.useSystemFont=true
    l.fontFamily="PingFang SC, Microsoft YaHei, sans-serif"
    return l
}

export function action(p:cc.Node,key:string,value:string,x:number,y:number,w:number,h:number,click:()=>void,fill=jade,size=31){
    const n=button(p,key,x,y,w,h,click)
    brushWash(n,w,h,fill)
    caption(n,value,0,0,w-15,size,cream,true)
    return n
}

export function portrait(p:cc.Node,id:number,x:number,y:number,size:number){
    const h=HeroManager.getHeroDataById(String(id))
    return picture(p,"icon/hero/"+h.res,x,y,size,size)
}

export function help(parent:cc.Node){
    const mask=plate(box(parent,"atlasGuide",0,0,5000,4000),"#0D221F",null,0,170)
    mask.zIndex=80
    mask.addComponent(cc.BlockInputEvents)
    const page=picture(mask,"plainXuan",0,0,981,550)
    text(page,uiCopy.AtlasUi.howTo,0,201,500,48,ink,true)
    const steps=[
        [uiCopy.AtlasUi.help,uiCopy.AtlasUi.help2],
        [uiCopy.AtlasUi.place,uiCopy.AtlasUi.help3],
        [uiCopy.AtlasUi.lamp,uiCopy.AtlasUi.help4]
    ]
    steps.forEach(([label,hint],i)=>{
        const y=99-95*i
        glyph(page,["map","plus","heart"][i],-420,y,43,red)
        text(page,label,-323,y,132,32,ink,true)
        caption(page,hint,80,y,752,27,ink).horizontalAlign=cc.Label.HorizontalAlign.LEFT
    })
    action(page,"atlasGuideDone",uiCopy.AtlasUi.dismiss,0,-195,270,75,()=>{mask.active=false;mask.destroy()})
}

// Editing uses a draft until confirmation. The original roster and stored loadout stay intact.
export function chooseTeam(parent:cc.Node,team:number[],done:(ids:number[])=>void,reset=false){
    const draft=team.slice()
    const mask=plate(box(parent,"atlasTeam",0,0,5000,4000),"#101D1F",null,0,166)
    mask.addComponent(cc.BlockInputEvents)
    mask.zIndex=85
    const page=picture(mask,"plainXuan",0,0,1130,630)
    const close=()=>{mask.active=false;mask.destroy()}
    text(page,uiCopy.AtlasUi.switchTeam,-445,254,180,44,ink,true)
    caption(page,reset?uiCopy.AtlasUi.chooseTeam:uiCopy.AtlasUi.chooseTeam2,0,250,730,26,ink)
    caption(button(page,"atlasTeamBack",505,252,85,80,close),"×",0,0,70,43,ink)
    let slot=0,roster:cc.Node
    const draw=()=>{
        if(roster){roster.active=false;roster.destroy()}
        roster=box(page,"slots",0,0,1,1)
        draft.forEach((id,i)=>{
            const n=button(roster,"atlasSlot"+i,(i-(draft.length-1)/2)*243,163,224,93,()=>{slot=i;draw()})
            if(i===slot)brushWash(n,217,90)
            portrait(n,id,-58,0,73)
            caption(n,HeroManager.getHeroDataById(String(id)).name,40,0,120,28,i===slot?cream:ink,true)
        })
        const all=HeroManager.heroData
        const rows=Math.ceil(all.length/10)
        const size=rows>2?50:66
        all.forEach((h,i)=>{
            const id=+h.id
            const n=button(roster,"atlasHero"+id,(i%10-4.5)*106,80-(i/10|0)*(268/rows)-134/rows,98,260/rows,()=>{
                const old=draft.indexOf(id)
                if(old!==-1)draft[old]=draft[slot]
                draft[slot]=id
                slot=(slot+1)%draft.length
                draw()
            })
            if(draft.includes(id))glyph(n,"check",32,40,34,jade)
            portrait(n,id,0,16,size)
            caption(n,h.name,0,-size/2-5,99,23,ink)
        })
    }
    draw()
    action(page,"atlasTeamDone",uiCopy.AtlasUi.chooseTeam3,0,-248,284,75,()=>{close();done(draft)})
}

