import {box,button,picture,surface,text,theme} from "../pve/BrushUi"
import {portrait,tone} from "../pve/AtlasUi"
import {glyph} from "../pve/BrushGlyph"
import {uiCopy} from "../pve/ModuTables"

export const {deep,pale}=theme
const {ink,muted,gold,white,line}=theme

// The login, main menu and duel desk share one landscape. Cover the visible
// area in the same logical units as the controls without stretching the moon.
export function fitScenery(root:cc.Node){
    const sky=root.getChildByName("moonFerry")
    if(!sky)return
    const canvas=cc.Canvas.instance.node
    const scale=Math.min(canvas.width/1440,canvas.height/720)
    const width=Math.max(canvas.width,canvas.height*2)/scale
    sky.setContentSize(width,width/2)
    // The edge of the rock is 74% down the painted scene.
    const figure=root.getChildByName("figure")
    if(figure)figure.y=Math.max(-86,134-width*.124)
}

export function splitScreen(root:cc.Node){
    surface(root,0,0,6000,4000,deep,0)
    picture(root,"moonFerry",0,0,1440,720)
    fitScenery(root)
    const frame=surface(root,396,0,626,672,deep,16,"#D3A866",229)
    // A stepped brass inlay at each corner of the desk.
    const g=frame.getComponent(cc.Graphics)
    g.strokeColor=tone(gold);g.lineWidth=2
    for(const a of [-1,1])for(const b of [-1,1]){
        g.moveTo(a*248,b*329);g.lineTo(a*286,b*329)
        g.lineTo(a*286,b*309);g.lineTo(a*306,b*309);g.lineTo(a*306,b*271)
        g.stroke()
    }
}

export function spotlight(parent:cc.Node,x:number,y:number){
    const g=box(parent,"light",x,y,416,416).addComponent(cc.Graphics)
    g.fillColor=tone("#030B15",115)
    g.ellipse(0,-145,158,17);g.fill()
    g.ellipse(0,-144,122,10);g.fill()
    return g.node
}

// The illustrated object sheet has slightly uneven gutters. Crop inside each
// gutter and keep the vector glyph available until the texture is ready.
const tools=["swords","fox","flag","pagoda","team","ticket","jade","tasks",
    "folio","lantern","swap","trophy","more","pouch","map","tune"]
const cols=[0,319,630,947,1254],rows=[0,314,632,949,1254]
export class FerryIcons {
    private targets:{node:cc.Node,index:number,size:number}[]=[]
    private frames:cc.SpriteFrame[]=[]

    add(parent:cc.Node,kind:string,x:number,y:number,size:number){
        const node=glyph(parent,kind==="tasks"?"ticket":kind,x,y,size*.78,gold,deep)
        const index=tools.indexOf(kind)
        if(index>=0)this.targets.push({node,index,size})
        return node
    }

    load(){
        cc.resources.load<cc.Texture2D>("inkStage/ferryTools",cc.Texture2D,(err,texture)=>{
            if(err)return
            for(const {node,index,size} of this.targets){
                if(!cc.isValid(node,true))continue
                if(!this.frames[index]){
                    const c=index%4,r=Math.floor(index/4)
                    const rect=cc.rect(cols[c],rows[r],cols[c+1]-cols[c],rows[r+1]-rows[r])
                    this.frames[index]=new cc.SpriteFrame(texture,rect)
                }
                const g=node.getComponent(cc.Graphics)
                g.clear()
                g.fillColor=tone("#000411",110)
                g.ellipse(0,-size*.36,size*.38,size*.08);g.fill()
                const sprite=box(node,"item",0,0,size,size).addComponent(cc.Sprite)
                sprite.sizeMode=cc.Sprite.SizeMode.CUSTOM
                sprite.spriteFrame=this.frames[index]
            }
        })
    }

    dispose(){
        this.targets.length=0
        this.frames.forEach(frame=>frame.destroy())
    }
}

export function ferryBoat(parent:cc.Node,x:number,y:number){
    const wake=box(parent,"wake",x,y,416,174)
    const g=wake.addComponent(cc.Graphics)
    g.fillColor=tone("#061724",152)
    g.ellipse(10,-73,168,7);g.fill()
    g.fillColor=tone(gold,150)
    g.ellipse(-90,-81,83,1.3);g.fill()
    g.ellipse(111,-81,56,1.3);g.fill()
    g.ellipse(26,-88,71,1.6);g.fill()
    picture(wake,"boat",0,0,416,174)
    return wake
}

export function secondary(n:cc.Node,title:string,icon:string){
    surface(n,0,0,n.width,n.height,theme.panel,11,line)
    const offset=Math.min(60,title.length*14+8)
    glyph(n,icon,-offset,0,31,gold,theme.panel)
    text(n,title,21,0,n.width-59,28,ink,true)
}

export function startButton(parent:cc.Node,key:string,value:string,go:()=>void,icon="swords"){
    const n=button(parent,key,104,-259,344,88,go)
    surface(n,0,0,n.width,n.height,theme.red)
    glyph(n,icon,-65,0,35,gold,theme.red)
    return text(n,value,24,0,138,34,white,true)
}

export function lineup(parent:cc.Node,team:number[],title:string,guard="",locked=false,drawFace=portrait){
    parent.destroyAllChildren()
    surface(parent,0,0,552,118,theme.paper,12,line)
    team.forEach((id,i)=>drawFace(parent,id,-218+i*72,0,66))
    surface(parent,103,0,2,65,line,0)
    const label=locked?uiCopy.Formation.view:title
    text(parent,label,174,guard?17:0,122,27,gold,true)
    if(guard)text(parent,guard,174,-18,122,22,muted)
    glyph(parent,locked?"lock":"swap",241,0,27,gold,theme.paper)
}
