import {UI_ZORDER} from "../../../framework/utils/Enumer"
import StaticManager from "../../manager/StaticManager"
import type FightManager from "../../model/FightManager"
import {RUNETYPE} from "../../other/FightEnum"
import {PATHS} from "../../other/Paths"
import {glyph} from "./BrushGlyph"
import {routeKey} from "./BrushRoute"
import {box,button,picture,plaque,text,theme} from "./BrushUi"
import {runeText,upgradeText} from "./FerryRuneText"
import {formatCopy,uiCopy} from "./ModuTables"

const {ink,coral:red,jade:teal,white:ivory}=theme
const columns=5,perPage=columns*3
type Entry={row:RUNEDATA,state?:string}
type Options={back?:()=>void,choose:(volume:number)=>void}|{back:()=>void,fight:FightManager}

// Keep individual copies: repeat mode can put the same manual on different
// heroes, and an enhanced copy has its own artwork and effect text.
function inventory(fight:FightManager):Entry[]{
    const c=uiCopy.ClassicManuals
    const entries=fight.equips.map(row=>({row,state:c.bag}))
    for(const hero of fight.getHeros()){
        fight.equipProp.get(hero.uid)?.forEach(row=>{
            entries.push({row,state:formatCopy(row.machine?c.upgraded:c.equipped,hero.data.name)})
        })
    }
    for(const row of fight.artifacts)entries.push({row,state:formatCopy(c.active,row.num)})
    return entries
}

function detail(parent:cc.Node,{row,state}:Entry){
    const c=uiCopy.ClassicManuals,labels=uiCopy.RuneSelectLayer
    const rune=row.type===RUNETYPE.rune
    const panel=box(parent,"manualDetail",424,0,470,448)
    picture(panel,PATHS.rune+"/"+row.img,-144,123,146,146)
    text(panel,row.name,87,150,274,48,ink,true,true)
    text(panel,state||(rune?labels.showSelectRune:labels.showSelectRune2),87,92,274,28,teal,true,true)
    const lines=(value:string,y:number,h:number,color:string,size:number)=>{
        const label=text(panel,value,0,y,438,size,color,false,true)
        label.enableWrapText=true
        label.node.height=h
    }
    lines(runeText(row),-16,116,ink,30)
    if(rune)lines(upgradeText(row),-128,98,red,26)
    text(panel,rune?c.use:c.passive,0,-204,438,24,teal,false,true)
    return panel
}

// Browsing uses an explicit table. Only the classic deployment callback
// commits a volume to GameManager, never a tap on an individual item.
export function openManuals(parent:cc.Node,volume:number,options:Options){
    if(parent.getChildByName("manualBook"))return
    const c=uiCopy.ClassicManuals,route=uiCopy.ClassicRoute,labels=uiCopy.RuneSelectLayer
    const owned="fight" in options?inventory(options.fight):null
    const layer=box(parent,"manualBook",0,0,6000,4000)
    layer.zIndex=UI_ZORDER.popupLayer
    layer.addComponent(cc.BlockInputEvents)
    const fit=()=>{layer.scale=Math.min(parent.width/1440,parent.height/720)}
    fit()
    parent.on(cc.Node.EventType.SIZE_CHANGED,fit,layer)
    plaque(layer,0,0,6000,4000,"paper")
    const close=()=>{
        parent.off(cc.Node.EventType.SIZE_CHANGED,fit,layer)
        layer.active=false
        layer.removeFromParent(false)
        layer.destroy()
    }
    const back=()=>{close();options.back?.()}
    glyph(button(layer,"manualBack",-637,296,94,88,back),"back",0,0,50,ink)
    text(layer,c.title,-475,296,221,42,ink,true)
    const lines=box(layer,"rules",0,0,1,1).addComponent(cc.Graphics)
    lines.strokeColor=new cc.Color().fromHEX(theme.line)
    lines.lineWidth=1.5
    for(const y of [244,-241]){lines.moveTo(-664,y);lines.lineTo(664,y)}
    lines.stroke()
    const divider=box(layer,"divider",153,0,1,426).addComponent(cc.Graphics)
    divider.strokeColor=lines.strokeColor
    divider.lineWidth=lines.lineWidth
    divider.moveTo(0,-213);divider.lineTo(0,213);divider.stroke()
    const groups:Entry[][]=[owned,[],[]]
    const load=(next:number)=>{
        volume=next
        groups[RUNETYPE.rune]=[]
        groups[RUNETYPE.artifact]=[]
        for(const row of StaticManager.getRune(volume))groups[row.type].push({row})
    }
    load(volume)
    let page:cc.Node
    const draw=(category:number,index=0)=>{
        if(page){page.active=false;page.destroy()}
        page=box(layer,"manualPage",0,0,1440,720)
        const tab=(key:string,title:string,x:number,active:boolean,select:()=>void,edition=false)=>{
            const n=button(page,key,x,296,177,88,()=>{if(!active)select()})
            if(active)plaque(n,0,edition?-35:0,edition?138:172,edition?7:66,edition?"red":"jade")
            text(n,title,0,0,149,edition?36:30,active?(edition?theme.gold:ivory):theme.muted,true)
        }
        const name=volume===1?route.first:route.second
        if("choose" in options){
            for(const v of [1,2]){
                tab("manualVolume"+v,v===1?route.first:route.second,v===1?-235:-50,volume===v,()=>{
                    load(v)
                    draw(category)
                },true)
            }
            routeKey(page,"manualChoose","check",formatCopy(c.choose,name),512,-295,299,89,()=>{
                close()
                options.choose(volume)
            },true)
        }else{
            text(page,formatCopy(c.current,name),-190,296,299,34,red,true)
            routeKey(page,"manualReturn","back",c.return,512,-295,299,89,back)
        }
        const titles=[c.owned,labels.showSelectRune,labels.showSelectRune2]
        groups.forEach((group,id)=>{
            if(group)tab("manualGroup"+id,titles[id]+" "+group.length,213+id*182,category===id,()=>draw(id))
        })
        const entries=groups[category],count=Math.ceil(entries.length/perPage)
        divider.node.active=!!entries.length
        text(page,owned?c.battle:c.guide,18,-295,598,26,teal)
        if(!entries.length){
            glyph(page,"lantern",0,51,93,red)
            text(page,c.empty,0,-48,728,32,teal)
            return
        }
        if(count>1){
            const flip=(key:string,symbol:string,step:number)=>{
                const n=button(page,key,-488+step*123,-295,105,91,()=>draw(category,(index+step+count)%count))
                glyph(n,symbol,0,0,42,teal)
            }
            flip("manualPrev","back",-1)
            flip("manualNext","arrow",1)
            text(page,(index+1)+" / "+count,-488,-295,130,32,ink,true)
        }
        const visible=entries.slice(index*perPage,(index+1)*perPage)
        let panel:cc.Node
        const cells=visible.map(({row},i)=>{
            const n=button(page,"manualItem"+i,-591+i%columns*164,155-Math.floor(i/columns)*155,156,151,()=>select(i))
            picture(n,PATHS.rune+"/"+row.img,0,19,94,94)
            const mark=plaque(n,0,-49,141,48,"red")
            const name=text(n,row.name,0,-49,132,27,ink,true)
            return {mark,name}
        })
        function select(index:number){
            cells.forEach(({mark,name},i)=>{
                mark.active=index===i
                name.node.color=new cc.Color().fromHEX(mark.active?ivory:ink)
            })
            if(panel){panel.active=false;panel.destroy()}
            panel=detail(page,visible[index])
        }
        select(0)
    }
    draw(owned?.length?0:RUNETYPE.rune)
}
