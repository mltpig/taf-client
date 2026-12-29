import { art, bodyFont, box, button, plaque, surface, theme } from "../pve/BrushUi"
import { glyph } from "../pve/BrushGlyph"
import type SelectButton from "../../../framework/creator/SelectButton"

export const ink=theme.ink, rust=theme.coral, muted=theme.muted, cream=theme.white

export function hideArt(n:cc.Node){
    const sprite=n.getComponent(cc.Sprite)
    if(sprite)sprite.enabled=false
}

// Leave the prefab nodes and input listeners in place. Adaptation still fits
// gameBg to the viewport, including the margins on tablets.
export function paperMenu(root:cc.Node){
    const bg=root.getChildByName("gameBg")
    hideArt(bg)
    plaque(bg,0,0,bg.width,bg.height,"paper")
    for(const node of root.children){
        if(["black","bgBlack","bg2","bg3","bg4","bg5","marketCharm"].includes(node.name))node.active=false
    }
}

export function lettering(node:cc.Node,x:number,y:number,width:number,size:number,paint=ink,lines=1){
    const l=node.getComponent(cc.Label)
    if(size<=32)bodyFont(l)
    node.angle=0
    node.setAnchorPoint(.5,.5)
    node.setPosition(x,y)
    node.color=new cc.Color().fromHEX(paint)
    l.fontSize=size
    l.lineHeight=size+6
    l.overflow=cc.Label.Overflow.SHRINK
    l.enableWrapText=lines>1
    l.horizontalAlign=cc.Label.HorizontalAlign.CENTER
    l.verticalAlign=cc.Label.VerticalAlign.CENTER
    node.setContentSize(width,(size+6)*lines+6)
    return l
}

export function inputField(edit:cc.EditBox){
    const {node,background,textLabel,placeholderLabel}=edit
    if(background)background.enabled=false
    surface(node,0,0,node.width,node.height,theme.deep,9,theme.line).setSiblingIndex(0)
    for(const label of [textLabel,placeholderLabel]){
        bodyFont(label)
        label.node.color=new cc.Color().fromHEX(label===textLabel?ink:muted)
        label.fontSize=25
        label.lineHeight=32
        label.verticalAlign=cc.Label.VerticalAlign.CENTER
        label.node.setAnchorPoint(0,1)
        label.node.setContentSize(node.width-32,node.height)
        label.node.setPosition(16-node.width/2,node.height/2)
    }
}

export function paperButton(node:cc.Node,kind:"ink"|"red"|"jade"="ink",size=26){
    const bg=node.getChildByName("Background")
    hideArt(bg)
    plaque(node,0,0,node.width,node.height,kind).setSiblingIndex(0)
    lettering(bg.getComponentInChildren(cc.Label).node,0,0,node.width-34,size,cream)
}

// The SelectButton owns its active state. Only its highlight changes.
export function paperTab(tab:SelectButton){
    const bg=tab.node.getChildByName("Background"), mark=tab.selectIcon
    hideArt(bg)
    hideArt(mark)
    mark.color=cc.Color.WHITE
    mark.setPosition(0,0)
    const label=bg.children.find(c=>c.getComponent(cc.Label))
    const duplicate=mark.getComponentInChildren(cc.Label)
    if(duplicate)duplicate.node.active=false
    lettering(label,0,0,tab.node.width-10,26)
    return surface(mark,0,-24,Math.min(125,tab.node.width-32),5,theme.gold,0)
}

export function sideTabs(root:cc.Node,tabs:SelectButton[]){
    const stack=root.getChildByName("btnBg")
    stack.getComponent(cc.Layout).enabled=false
    stack.setPosition(-556,0)
    tabs.forEach((tab,i)=>{
        const n=tab.node
        n.setContentSize(192,94)
        n.setPosition(0,((tabs.length-1)/2-i)*112)
        const bg=n.getChildByName("Background")
        const icon=bg.getChildByName("image")||art(bg.getChildByName("Image"),["bell","book","award"][i])
        icon.color=cc.Color.WHITE
        icon.setPosition(-53,0)
        icon.setContentSize(56,50)
        paperTab(tab).setPosition(22,-28)
        lettering(bg.getComponentInChildren(cc.Label).node,34,0,110,29)
        const dot=bg.children.find(c=>c.name.endsWith("Red"))
        if(dot){
            hideArt(dot)
            dot.setPosition(82,26)
            dot.setContentSize(14,14)
            surface(dot,0,0,14,14,rust,7)
        }
    })
}

export function portraitChoice(n:cc.Node){
    n.getChildByName("black").active=false
    n.getChildByName("biankuang").active=false
    const mark=n.getChildByName("selectImage")
    hideArt(mark)
    const g=box(mark,"ring",0,0,90,90).addComponent(cc.Graphics)
    g.strokeColor=new cc.Color().fromHEX(rust)
    g.lineWidth=5
    g.circle(0,0,42);g.stroke()
    return mark
}

export function paperDialog(n:cc.Node,close:()=>void){
    hideArt(n.getChildByName("bg"))
    plaque(n,0,0,n.width,n.height,"paper").setSiblingIndex(0)
    closeButton(n,close)
}
export function closeButton(n:cc.Node,close:()=>void){
    const b=button(n,"close",n.width/2-48,n.height/2-43,78,78,close)
    glyph(b,"close",0,0,45,ink)
}

// Keep the prefab buttons on every reward so players can inspect the item.
export function rewardIcons(parent:cc.Node){
    const panel=parent.children[parent.childrenCount-1]
    const items=panel.getChildByName("addNode")
    items.getComponent(cc.Layout).spacingX=18
    for(const item of items.children){
        item.getChildByName("bg").active=false
        const icon=item.getChildByName("icon")
        icon.y=11
        icon.setContentSize(58,58)
        const num=item.getChildByName("numTxt")
        const low=num.color.g===0
        num.getComponent(cc.LabelOutline).enabled=false
        lettering(num,0,-28,94,21,low?rust:ink)
    }
}

export function taskRow(row:cc.Node,action:cc.Node){
    row.getChildByName("bg").active=false
    lettering(row.getChildByName("nameTxt"),-214,22,532,27).horizontalAlign=cc.Label.HorizontalAlign.LEFT
    lettering(row.getChildByName("desTxt"),-214,-19,532,23,muted).horizontalAlign=cc.Label.HorizontalAlign.LEFT
    row.getChildByName("awardNode").x=167
    lettering(row.getChildByName("numTxt"),363,32,170,22,muted)
    action.setPosition(363,-16)
    action.width=161
    paperButton(action,"red")
}

export function claimState(button:cc.Button,available:boolean){
    button.interactable=available
    button.node.getChildByName("plaque").active=available
    button.node.getComponentInChildren(cc.Label).node.color=new cc.Color().fromHEX(available?cream:muted)
}

export function confirmation(root:cc.Node){
    const bg=root.getChildByName("bg")
    hideArt(bg)
    plaque(bg,0,0,bg.width,bg.height,"paper")
    lettering(root.getChildByName("titleTxt"),0,128,473,37,ink)
    for(const accept of [false,true]){
        const n=root.getChildByName(accept?"okBtn":"cancelBtn")
        n.setPosition(accept?135:-135,-121)
        n.setContentSize(215,78)
        paperButton(n,accept?"red":"ink",28)
    }
}
