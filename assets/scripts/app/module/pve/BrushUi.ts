const panels=new Set(["jade","confirm","paper","simple","lacquer","night","cinnabar","soot","rail","theatreSlip","moonWing","moonPanel","moonTab","moonBadge","moonSeal"])
function texture(key:string){
    if(key==="theatreSlip"||key==="paper")return "inkStage/moonPanel"
    if(key==="lacquer"||key==="jade"||key==="soot")return "inkStage/moonTab"
    // The classic layouts and the new routes share a chapter, even when the
    // camera, gate positions and unit paths differ.
    if(/^inkScroll\/passage[1-9]$/.test(key))return key.replace("inkScroll/","inkStage/")
    // The classic UI uses "simple" for a dark button. Here it is a light card.
    if(key==="simple")return "inkStage/moonBadge"
    if(key==="cinnabar"||key==="confirm")return "inkStage/moonSeal"
    if(key==="homeFerry")return "inkStage/boat"
    return key.includes("/")?key:"inkStage/"+key
}

export function box(parent:cc.Node, name:string, x:number, y:number, w:number, h:number) {
    const n = new cc.Node(name)
    parent.addChild(n)
    n.setContentSize(w,h)
    n.setPosition(x,y)
    return n
}

export function art(n:cc.Node, path:string) {
    const s = n.getComponent(cc.Sprite)||n.addComponent(cc.Sprite)
    s.sizeMode = cc.Sprite.SizeMode.CUSTOM
    s.type=panels.has(path)?cc.Sprite.Type.SLICED:cc.Sprite.Type.SIMPLE
    const url=texture(path)
    const show=(frame:cc.SpriteFrame)=>{
        if(cc.isValid(s,true))s.spriteFrame=frame
    }
    const frame=cc.resources.get(url,cc.SpriteFrame)
    if(frame)show(frame as cc.SpriteFrame)
    else cc.resources.load<cc.SpriteFrame>(url,cc.SpriteFrame,(err,f)=>{if(!err)show(f)})
    return n
}

export function picture(p:cc.Node, key:string, x:number, y:number, w:number, h:number) {
    return art(box(p,key,x,y,w,h), key)
}

export function medallion(p:cc.Node,name:string,sprite:string,x:number,y:number,size:number){
    const n=box(p,name,x,y,size,size)
    n.addComponent(cc.Mask).type=cc.Mask.Type.ELLIPSE
    const backing=art(box(n,"paper",0,0,size*1.7,size*1.7),"paper")
    backing.color=cc.color(255,245,228)
    art(box(n,"profile",0,0,size,size),sprite)
    return n
}

let typeface:cc.Font
export function text(p:cc.Node, value:string, x:number, y:number, w:number, size:number,
              color="#30251B", bold=false, left=false) {
    const node=box(p,"text",x,y,w,size+10)
    const label=node.addComponent(cc.Label)
    // Both main.fire and pve.fire have a direct reference, even for a cold start.
    if(!cc.isValid(typeface))typeface=cc.resources.get("inkStage/FerryKai",cc.Font) as cc.Font
    if(typeface)label.font=typeface
    else label.fontFamily="Kaiti SC, KaiTi, serif"
    label.fontSize=size
    label.enableBold=bold
    label.lineHeight=size+6
    label.overflow=cc.Label.Overflow.SHRINK
    label.enableWrapText=false
    label.verticalAlign=cc.Label.VerticalAlign.CENTER
    label.horizontalAlign=left ? cc.Label.HorizontalAlign.LEFT : cc.Label.HorizontalAlign.CENTER
    label.string=value
    node.color=new cc.Color().fromHEX(color)
    node.setContentSize(w,size+12)
    return label
}

export function button(p:cc.Node,key:string,x:number,y:number,w:number,h:number,action:()=>void) {
    const n=box(p,key,x,y,w,h)
    n.addComponent(cc.Button)
    n.on("click",action)
    return n
}
