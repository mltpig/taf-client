import {tables,uiCopy,formatCopy} from "./ModuTables"
import {box,button,paperCut,picture,surface,text,theme} from "./BrushUi"
import {glyph} from "./BrushGlyph"

const {ink,red,white:ivory,jade:teal,muted,tint,line}=theme
export function routeKey(parent:cc.Node,key:string,symbol:string,caption:string,x:number,y:number,w:number,h:number,
    act:()=>void,primary=false){
    const n=button(parent,key,x,y,w,h,act)
    const color=primary?ivory:teal
    surface(n,0,0,w,h,primary?red:tint)
    const icon=Math.min(h*.45,w*.21)
    glyph(n,symbol,-w*.5+icon*.5+22,0,icon,color)
    text(n,caption,icon*.5+4,0,w-icon-36,28,color,true)
    return n
}
export function round(p:cc.Node,x:number,y:number,r:number,color:string,outline?:string){
    const g=box(p,"round",x,y,r*2,r*2).addComponent(cc.Graphics)
    g.fillColor=new cc.Color().fromHEX(color)
    g.circle(0,0,r);g.fill()
    if(outline){g.lineWidth=3;g.strokeColor=new cc.Color().fromHEX(outline);g.circle(0,0,r);g.stroke()}
    return g.node
}


export function embark(n:cc.Node,word:string){
    paperCut(n)
    const play=glyph(n,"play",-n.width*.26,0,30,ivory)
    const label=text(n,word,19,0,n.width-80,32,ivory,true)
    let lock:cc.Node
    return (offline:boolean)=>{
        if(offline&&!lock)lock=glyph(n,"lock",play.x,0,32,ivory)
        if(lock)lock.active=offline
        play.active=!offline
        label.string=offline?uiCopy.MainScene.arrangeStage:word
        n.opacity=offline?145:255
    }
}

interface RouteCard {id:number; chapter:number; name:string; hint:string; cleared:boolean; offline?:boolean}

// All three catalogues use the same selection gesture, preview and progress
// counter. Only the contents below the landscape depend on the battle rules.
export function route(parent:cc.Node,bar:cc.Node,prefix:string,items:RouteCard[],current:number,
                      info:()=>void,choose:(index:number,paper:cc.Node)=>void){
    const record=button(bar,"brushRecord",578,0,196,85,info)
    glyph(record,"trophy",-73,0,32,teal)
    text(record,uiCopy.BrushBook.home4+" "+items.filter(t=>t.cleared).length+"/"+items.length,21,0,139,27,ink,false,true)
    const preview=box(parent,"chapterPreview",-337,0,666,456)
    surface(preview,0,0,666,456,theme.panel,16,line)
    // The whole description is tappable, including the boss and the hint.
    const more=button(preview,"brushInfo",0,-72,634,134,info)
    glyph(more,"info",284,28,35,teal)
    const title=text(more,"",-154,28,290,46,ink,true,true)
    const objective=text(more,"",0,-37,596,27,muted,false,true)
    let paper:cc.Node
    function update(){
        const card=items[current]
        title.string=card.name
        objective.string=card.hint
        if(paper){paper.removeFromParent();paper.destroy()}
        paper=box(preview,"voyage",0,0,610,450)
        const scene=box(paper,"riverScene",0,105,634,214)
        scene.addComponent(cc.Mask).type=cc.Mask.Type.RECT
        picture(scene,tables.chapters[card.chapter-1].river,0,-104,634,423)
        skiff(scene)
        choose(current,paper)
    }
    const road=box(parent,"riverPath",344,0,652,456)
    const rows=Math.ceil(items.length/3)
    const pitch=rows===2?182:156
    const h=pitch-12
    // Show the landscape once, on the selected chapter. The buttons remain
    // legible even on small displays and have no asynchronous atlas loads.
    const tiles=items.map(({id,name,cleared,offline},i)=>{
        const n=button(road,prefix+id,(i%3-1)*222,((rows-1)/2-Math.floor(i/3))*pitch,208,h,()=>{
            if(current===i)return
            mark(current,false)
            mark(i,true)
            current=i
            update()
        })
        surface(n,0,0,208,h,theme.panel,12,line)
        const seal=surface(n,0,0,208,h,theme.strong,12,teal)
        seal.name="moonSeal"
        const check=offline||cleared?glyph(n,offline?"lock":"check",72,29,26,"#FFFFFF"):null
        const number=text(n,"0"+(i+1),-54,28,52,26,muted,false,true)
        const title=text(n,name,0,-23,158,31,ink,true,true)
        return {seal,number,title,check}
    })
    function mark(i:number,active:boolean){
        const {seal,number,title,check}=tiles[i]
        seal.active=active
        if(check)check.color=new cc.Color().fromHEX(active?ivory:teal)
        number.node.color=new cc.Color().fromHEX(active?theme.gold:muted)
        title.node.color=new cc.Color().fromHEX(active?ivory:ink)
    }
    tiles.forEach((_,i)=>mark(i,i===current))
    update()
}

// At phone scale the full battle boat is only 70 pixels wide. Use a single
// silhouette and a red pennant so the canopy stays legible on the water.
function skiff(p:cc.Node){
    const g=box(p,"boat",135,-58,160,84).addComponent(cc.Graphics)
    g.fillColor=new cc.Color().fromHEX(theme.deep)
    g.moveTo(-73,-9);g.bezierCurveTo(-40,-18,42,-15,71,-6)
    g.lineTo(51,-23);g.lineTo(-51,-23);g.close();g.fill()
    g.rect(-27,-15,5,22);g.rect(20,-15,5,22);g.rect(44,-15,4,53);g.fill()
    g.moveTo(-37,0);g.bezierCurveTo(-33,28,27,30,34,0);g.close();g.fill()
    g.fillColor=new cc.Color().fromHEX(red)
    g.moveTo(47,38);g.bezierCurveTo(58,42,67,32,81,34)
    g.bezierCurveTo(69,21,60,31,47,25);g.close();g.fill()
    g.ellipse(-18,-5,5,7);g.fill()
    g.fillColor=cc.color(35,54,54,104)
    g.ellipse(4,-28,65,2);g.ellipse(16,-34,31,1.5);g.fill()
}

export function voyage(paper:cc.Node,chapter:number,life:number,waves:number){
    const data=tables.chapters[chapter-1]
    const incoming=box(paper,"incoming",128,-44,246,54)
    text(incoming,formatCopy(uiCopy.Hunt.boss,data.boss),0,0,246,26,teal,true)
    surface(paper,0,-140,598,2,line,0)
    glyph(paper,"shield",-282,-182,32,teal)
    text(paper,formatCopy(uiCopy.FerryMap.choose,waves),-130,-182,231,27,ink,false,true)
    for(let i=0;i<life;i++)glyph(paper,"heart",283-(life-1-i)*36,-182,28,teal)
}

export function routeDialog(parent:cc.Node,key:string,back:string,title:string,height=570){
    const layer=box(parent,key,0,0,6000,4000)
    layer.addComponent(cc.BlockInputEvents)
    surface(layer,0,0,6000,4000,theme.deep,0,null,169)
    const page=surface(layer,0,0,1070,height,theme.panel,16,line)
    const close=()=>{layer.active=false;layer.removeFromParent(false);layer.destroy()}
    text(page,title,-44,height/2-68,864,42,ink,true,true)
    const quit=button(page,back,465,height/2-66,94,92,close)
    glyph(quit,"close",0,0,39,muted)
    return {page,close}
}
