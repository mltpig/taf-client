import {tables,uiCopy} from "./ModuTables"
import {BrushPlan,towerKey} from "./BrushTypes"
import HeroManager from "../../manager/HeroManager"
import {PATHS,towerIcon} from "../../other/Paths"
import {bodyFont,box,button,medallion,picture,plaque,surface,text,theme} from "./BrushUi"
import {glyph} from "./BrushGlyph"

// A return from the first placement screen keeps a draft for one transition.
// Persisting progress still belongs to startFight.
let selection:Pick<BrushPlan,"chapter"|"pact"|"team">
let origin:string
export function rememberSelection({chapter,pact,team}:BrushPlan){
    origin=towerKey("modu.lamp.team")
    selection={chapter,pact,team:team.slice()}
}
export function takeSelection(){
    const previous=selection&&origin===towerKey("modu.lamp.team")?selection:undefined
    selection=undefined
    return previous
}

export const {jade,ink,white:cream,red}=theme
export const brown="#2D231F",sand="#E9CB98"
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
    if(size>32)bodyFont(l)
    return l
}

export function action(p:cc.Node,key:string,value:string,x:number,y:number,w:number,h:number,click:()=>void,fill=jade,size=31){
    const n=button(p,key,x,y,w,h,click)
    plaque(n,0,0,w,h,fill===red?"red":fill===jade?"jade":"ink")
    caption(n,value,0,0,w-15,size,cream,true)
    return n
}

export function portrait(p:cc.Node,id:number,x:number,y:number,size:number){
    if(tables?.medium?.some(u=>u.id===id))return medallion(p,"portrait"+id,"icon/hero/hero"+id,x,y,size)
    // Select the turn portrait independently of the active tower costume.
    const path="icon/hero/cast"+id
    if(cc.resources.getInfoWithPath?.(path,cc.SpriteFrame))return medallion(p,"portrait"+id,path,x,y,size)
    return towerPortrait(p,id,x,y,size)
}

export function towerPortrait(p:cc.Node,id:number,x:number,y:number,size:number){
    const h=HeroManager.getHeroDataById(String(id))
    const original=PATHS.hero+"/"+h.res,path=towerIcon(h)
    if(path===original)return picture(p,original,x,y,size,size)
    // Legacy seals were round PNGs. Keep the same silhouette and retain the
    // costume name on the sprite so a slot can be tracked across a swap.
    const rim=box(p,"towerPortrait"+id,x,y,size,size)
    rim.addComponent(cc.Mask).type=cc.Mask.Type.ELLIPSE
    picture(rim,path,0,0,size,size).name=original
    return rim
}

export function help(parent:cc.Node,tower=false){
    const mask=plate(box(parent,"atlasGuide",0,0,5000,4000),theme.deep,null,0,169)
    mask.zIndex=80
    mask.addComponent(cc.BlockInputEvents)
    const page=surface(mask,0,0,1070,568,theme.paper,16)
    const close=()=>{mask.active=false;mask.destroy()}
    const story=uiCopy.Shanhai
    text(page,tower?uiCopy.AtlasUi.howTo:story.guide,-222,219,500,42,ink,true,true)
    glyph(button(page,"atlasGuideClose",465,218,94,92,close),"close",0,0,39,theme.muted)
    surface(page,0,153,948,2,theme.line,0)
    const steps=tower?[
        [uiCopy.AtlasUi.help,uiCopy.AtlasUi.help2],
        [uiCopy.AtlasUi.place,uiCopy.AtlasUi.help3],
        [uiCopy.AtlasUi.lamp,uiCopy.AtlasUi.help4]
    ]:[[story.step1,story.how1],[story.step2,story.how2],[story.step3,story.how3]]
    steps.forEach(([label,hint],i)=>{
        const y=98-(tower?96:78)*i
        glyph(page,(tower?["map","plus","heart"]:["team","flag","swords"])[i],-452,y,35,jade)
        text(page,label,-350,y,121,28,jade,true,true)
        text(page,hint,116,y,720,26,ink,false,true)
    })
    if(!tower)text(page,story.guideNote,0,-125,944,24,theme.muted,false,true)
    action(page,"atlasGuideDone",uiCopy.AtlasUi.dismiss,344,-208,260,80,close,red)
}

// Editing uses a draft until confirmation. The original roster and stored loadout stay intact.
export function chooseTeam(parent:cc.Node,team:number[],done:(ids:number[])=>void,reset=false,
    viewer?:(parent:cc.Node,x:number,y:number)=>(hero:HEROINFO)=>void){
    const draft=team.slice()
    const mask=plate(box(parent,"atlasTeam",0,0,5000,4000),theme.deep,null,0,169)
    mask.addComponent(cc.BlockInputEvents)
    mask.zIndex=85
    const page=surface(mask,0,0,1216,650,theme.paper,16)
    const close=()=>{mask.active=false;mask.destroy()}
    text(page,uiCopy.AtlasUi.switchTeam,-460,263,180,42,ink,true,true)
    text(page,reset?uiCopy.AtlasUi.chooseTeam:uiCopy.AtlasUi.chooseTeam2,32,262,730,26,theme.muted,false,true)
    glyph(button(page,"atlasTeamBack",544,262,94,92,close),"close",0,0,39,theme.muted)
    const roster=box(page,"slots",0,0,1,1)
    const inspect=viewer?.(page,-449,-252)
    // Keep portraits mounted while switching slots. Replacing a hero affects only
    // that slot and the old slot of a teammate, if they were already selected.
    let slot=0
    const seats=draft.map((id,i)=>{
        const n=button(roster,"atlasSlot"+i,(i-(draft.length-1)/2)*268,160,252,96,()=>refresh(i))
        surface(n,0,0,252,96,theme.panel)
        const selected=surface(n,0,0,252,96,theme.tint,12,jade)
        const name=text(n,"",40,0,125,28,ink,true)
        return {n,selected,name,hero:0,face:null as cc.Node}
    })
    const all=HeroManager.heroData
    const rows=Math.ceil(all.length/10)
    const size=rows>2?50:72
    const portraits=all.map((h,i)=>{
        const id=+h.id
        const n=button(roster,"atlasHero"+id,(i%10-4.5)*112,86-Math.floor(i/10)*(268/rows)-134/rows,106,260/rows,()=>{
            const old=draft.indexOf(id)
            if(old!==-1)draft[old]=draft[slot]
            draft[slot]=id
            refresh((slot+1)%draft.length,id)
        })
        towerPortrait(n,id,0,16,size)
        const mark=plate(box(n,"checked",28,36,31,31),theme.strong,null,15)
        glyph(mark,"check",0,0,22,cream)
        text(n,h.name,0,-size/2-5,105,24,ink)
        return {id,mark}
    })
    function refresh(next:number,shown=draft[next]){
        slot=next
        inspect?.(HeroManager.getHeroDataById(String(shown)))
        seats.forEach((seat,i)=>{
            seat.selected.active=i===slot
            if(seat.hero===draft[i])return
            seat.hero=draft[i]
            seat.name.string=HeroManager.getHeroDataById(String(seat.hero)).name
            if(seat.face){seat.face.active=false;seat.face.destroy()}
            seat.face=towerPortrait(seat.n,seat.hero,-75,0,72)
        })
        portraits.forEach(({id,mark})=>mark.active=draft.includes(id))
    }
    refresh(0)
    surface(page,0,-187,1100,2,theme.line,0)
    action(page,"atlasTeamDone",uiCopy.AtlasUi.chooseTeam3,408,-252,284,80,()=>{close();done(draft)},red)
}
