const panels=new Set(["jade","confirm","paper","simple","lacquer","night","cinnabar","soot","rail","theatreSlip","moonWing","moonPanel","moonTab","moonBadge","moonSeal"])
function texture(key:string){
    if(key==="theatreSlip"||key==="paper"||key==="lacquer"||key==="jade"||key==="soot")return "inkStage/moonTab"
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
    surface(n,0,0,size,size,theme.panel,0)
    art(box(n,"profile",0,0,size,size),sprite)
    return n
}

// Light lettering and dark lacquer have separate roles. In particular a jade
// label and a jade button need opposite values to stay legible at phone scale.
export const theme={
    ink:"#F7EBD0",white:"#FFF7E4",muted:"#B6C8C9",pale:"#C7D8D5",
    jade:"#85E1CB",gold:"#FFD58B",coral:"#FF9880",
    deep:"#081522",paper:"#101F2C",panel:"#1B3241",tint:"#20484D",
    line:"#8C7652",strong:"#186660",red:"#AE3827"
}

// Keep the hue supplied by the jade table, lifting dark grades for night UI.
export function gradeInk(color:string){
    return "#"+new cc.Color().fromHEX(color).lerp(cc.Color.WHITE,.53).toHEX("#rrggbb")
}
export function bodyFont(label:cc.Label){
    label.useSystemFont=true
    // Creator registers the bundled TTF as FerryKai_LABEL on the web.
    // Fall back to it for rare names such as 猼訑 and 凫徯.
    label.fontFamily="PingFang SC, Microsoft YaHei, sans-serif, FerryKai_LABEL"
}
let typeface:cc.Font
export function text(p:cc.Node, value:string, x:number, y:number, w:number, size:number,
              color=theme.ink, bold=false, left=false) {
    const node=box(p,"text",x,y,w,size+10)
    const label=node.addComponent(cc.Label)
    // Both main.fire and pve.fire have a direct reference, even for a cold start.
    if(!cc.isValid(typeface))typeface=cc.resources.get("inkStage/FerryKai",cc.Font) as cc.Font
    if(size<=32)bodyFont(label)
    else if(typeface)label.font=typeface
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

function rim(g:cc.Graphics,x:number,y:number,c:number){
    g.moveTo(-x+c,y);g.lineTo(x-c,y);g.lineTo(x,y-c);g.lineTo(x,c-y)
    g.lineTo(x-c,-y);g.lineTo(c-x,-y);g.lineTo(-x,c-y);g.lineTo(-x,y-c)
    g.close()
}

// A single clipped silhouette for all sizes. Badges, gauges and combat
// strokes retain their circular or rectangular geometry.
function paintSurface(n:cc.Node,w:number,h:number,fill:string,radius:number,border?:string,opacity=255,framed=true){
    const g=n.addComponent(cc.Graphics)
    const r=Math.max(0,Math.min(radius,w/2,h/2))
    // Set alpha on the paint itself. A translucent backing must leave its
    // lettering opaque, including when cc.Graphics batches its vertices.
    const paint=new cc.Color().fromHEX(fill)
    paint.a=opacity
    g.fillColor=paint
    if(framed&&r&&r<h/2&&w>=52&&h>=40){
        const x=w/2,y=h/2,cut=Math.min(r,15)
        const primary=fill===theme.red,selected=fill===theme.strong
        const sheet=w>=600&&h>=250
        rim(g,x,y,cut);g.fill()
        const trim=border||(primary?"#FFC37A":selected?"#63C7AF":sheet?theme.line:undefined)
        if(trim){
            g.strokeColor=new cc.Color().fromHEX(trim)
            g.lineWidth=primary||sheet||border===theme.gold?3:2
            rim(g,x-1.5,y-1.5,cut);g.stroke()
        }
        if(primary||selected||sheet){
            g.strokeColor=primary?cc.color(255,216,141,150):cc.color(247,211,146,78)
            g.lineWidth=2
            rim(g,x-6,y-6,Math.max(3,cut-3));g.stroke()
            if(sheet){
                g.fillColor=new cc.Color().fromHEX(theme.gold)
                for(const a of [-1,1])for(const b of [-1,1]){
                    const u=(x-14)*a,v=(y-14)*b
                    g.moveTo(u-5,v);g.lineTo(u,v-5);g.lineTo(u+5,v);g.lineTo(u,v+5);g.close();g.fill()
                }
            }
        }
        return
    }
    if(r)g.roundRect(-w/2,-h/2,w,h,r)
    else g.rect(-w/2,-h/2,w,h)
    g.fill()
    if(border){
        g.lineWidth=2
        g.strokeColor=new cc.Color().fromHEX(border)
        g.roundRect(1-w/2,1-h/2,w-2,h-2,Math.max(0,r-1))
        g.stroke()
    }
}

export function surface(parent:cc.Node,x:number,y:number,w:number,h:number,fill:string,radius=12,border?:string,opacity=255){
    const n=box(parent,"plaque",x,y,w,h)
    paintSurface(n,w,h,fill,radius,border,opacity)
    return n
}

// All primary actions fill the same shape as their hit area.
export function paperCut(parent:cc.Node){
    return surface(parent,0,0,parent.width,parent.height,theme.red)
}

export function inkStroke(n:cc.Node,w:number,h:number,paint:string){
    paintSurface(n,w,h,paint,h<15?0:Math.min(10,h*.16),undefined,255,false)
}

const plaqueFill={ink:theme.deep,red:theme.red,jade:theme.strong,paper:theme.paper}
export function plaque(parent:cc.Node,x:number,y:number,w:number,h:number,kind:"ink"|"red"|"paper"|"jade"="ink"){
    const border=kind==="ink"&&w>=125&&h>=52?theme.line:undefined
    return surface(parent,x,y,w,h,plaqueFill[kind],w>1600||h<12?0:kind==="paper"?16:10,border)
}
