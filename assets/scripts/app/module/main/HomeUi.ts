import {box,button,surface,text,theme} from "../pve/BrushUi"
import {portrait,tone} from "../pve/AtlasUi"
import {glyph} from "../pve/BrushGlyph"
import {uiCopy} from "../pve/ModuTables"

export const {deep,pale}=theme
const {ink,muted,jade,white,line}=theme

// The left half carries identity and artwork. The right half is a stable
// reading column, with the same action and formation targets in all modes.
export function splitScreen(root:cc.Node){
    surface(root,-1428,0,3000,4000,deep,0)
    surface(root,1572,0,3000,4000,white,0)
}

export function spotlight(parent:cc.Node,x:number,y:number){
    const g=box(parent,"light",x,y,416,416).addComponent(cc.Graphics)
    g.fillColor=tone("#1D4849")
    g.circle(0,0,190);g.fill()
    g.strokeColor=tone("#689992",104);g.lineWidth=1.6
    g.circle(0,0,203);g.stroke()
    g.fillColor=tone("#081F20",150)
    g.ellipse(0,-146,143,13);g.fill()
}

export function secondary(n:cc.Node,title:string,icon:string){
    surface(n,0,0,n.width,n.height,white,12,"#ACC7C0")
    const offset=Math.min(60,title.length*14+8)
    glyph(n,icon,-offset,0,31,jade)
    text(n,title,21,0,n.width-59,28,jade,true)
}

export function startButton(parent:cc.Node,key:string,value:string,go:()=>void,icon="swords"){
    const n=button(parent,key,104,-259,344,88,go)
    surface(n,0,0,n.width,n.height,theme.red)
    glyph(n,icon,-65,0,35,white)
    return text(n,value,24,0,138,32,white,true)
}

export function lineup(parent:cc.Node,team:number[],title:string,guard="",locked=false){
    parent.destroyAllChildren()
    surface(parent,0,0,552,118,theme.paper,14,line)
    team.forEach((id,i)=>portrait(parent,id,-218+i*72,0,66))
    surface(parent,103,0,2,65,line,0)
    const label=locked?uiCopy.Formation.view:title
    text(parent,label,174,guard?17:0,122,27,ink,true)
    if(guard)text(parent,guard,174,-18,122,22,muted)
    glyph(parent,locked?"lock":"swap",241,0,27,jade)
}
