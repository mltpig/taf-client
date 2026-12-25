import {tables,onTables} from "./ModuTables"
import {box,button,picture,text} from "./BrushUi"
import {glyph,brushWash} from "./BrushGlyph"

const ink="#142F32",red="#AA3020",ivory="#FFF0CC",teal="#116358"
export function routeKey(parent:cc.Node,key:string,symbol:string,caption:string,x:number,y:number,w:number,h:number,
    act:()=>void,skin="moonTab",size=29){
    const n=button(parent,key,x,y,w,h,act)
    const color=skin==="moonSeal"?ivory:ink
    if(skin==="moonSeal")wash(n,0,0,w,h,red)
    const icon=Math.min(h*.61,caption?w*.27:w*.62)
    glyph(n,symbol,caption?-w*.5+icon*.5+16:0,0,icon,color)
    if(caption)text(n,caption,icon*.5+4,0,w-icon-32,size,color,true)
    return n
}
export function round(p:cc.Node,x:number,y:number,r:number,color:string,outline?:string){
    const g=box(p,"round",x,y,r*2,r*2).addComponent(cc.Graphics)
    g.fillColor=new cc.Color().fromHEX(color)
    g.circle(0,0,r);g.fill()
    if(outline){g.lineWidth=3;g.strokeColor=new cc.Color().fromHEX(outline);g.circle(0,0,r);g.stroke()}
    return g.node
}


// One continuous river painting. Each dot belongs to a landmark, including
// in trials (their menu order and story chapter are deliberately different).
let landings:number[][]
onTables(t=>landings=t.chapters.map(c=>c.landing))
export type RouteView={select:(i:number)=>void,resize:(w:number,h:number)=>void}

export function wash(p:cc.Node,x:number,y:number,w:number,h:number,paint=ink){
    const n=box(p,"swash",x,y,w,h)
    brushWash(n,w,h,paint)
    return n
}

export function embark(n:cc.Node,word:string){
    wash(n,0,0,n.width,n.height,red)
    const tri=glyph(n,"play",-91,0,43,ivory)
    text(n,word,24,1,169,43,ivory,true)
    cc.tween(tri).repeatForever(cc.tween().by(.8,{x:7},{easing:"sineInOut"}).by(.8,{x:-7},{easing:"sineInOut"})).start()
}

// Slightly uneven arcs and a dry taper make the stops look brushed onto the
// page. Draw only on selection changes. The touch target stays stationary.
function seal(parent:cc.Node,selected:boolean,won:boolean){
    const n=box(parent,selected?"moonSeal":"rest",0,0,78,78)
    const g=n.addComponent(cc.Graphics)
    const color=selected?red:won?teal:ink
    const r=selected?35:27
    g.fillColor=new cc.Color().fromHEX("#FFF5E0")
    g.circle(0,0,r+3);g.fill()
    if(!selected&&!won){
        g.strokeColor=new cc.Color().fromHEX(ink)
        for(let j=0;j<16;j++){
            g.lineWidth=2+(16-j)*.21
            const t=.75+j*.397
            g.arc(0,0,r+Math.sin(2*t),t,t+.41,false);g.stroke()
        }
        return n
    }
    g.fillColor=new cc.Color().fromHEX(color)
    g.ellipse(0,0,r,r*.98);g.fill()
    if(selected){
        g.strokeColor=g.fillColor
        for(let i=0;i<13;i++){
            g.lineWidth=5-i*.33
            g.arc(0,0,r+7+i*.28,-.4+i*.45,.06+i*.45,false)
            g.stroke()
        }
        g.moveTo(-9,50);g.lineTo(0,40);g.lineTo(10,52);g.close();g.fill()
    }
    return n
}

export function route(parent:cc.Node,dream:boolean,items:{id:number,chapter:number,name:string}[],
                      cleared:boolean[],current:number,choose:(index:number)=>void,landing=false):RouteView{
    const road=box(parent,"riverPath",0,0,1440,720)
    const tiles=items.map(({id,chapter},i)=>{
        const key=landing?"ferryPin":dream?"trial":"chapter"
        const n=button(road,key+id,0,0,118,109,()=>{select(i);choose(i)})
        const off=seal(n,false,cleared[i]),on=seal(n,true,cleared[i])
        const num=text(n,String(i+1),0,1,55,34,ivory,true)
        if(cleared[i]){
            const won=round(n,27,21,15,teal,ivory)
            glyph(won,"check",0,0,22,ivory)
        }
        return {n,off,on,num,xy:landings[chapter-1]}
    })
    let active=-1
    function select(index:number){
        if(index===active)return
        active=index
        tiles.forEach(({off,on,num},i)=>{
            off.active=i!==index
            on.active=i===index
            num.node.color=new cc.Color().fromHEX(i===index||cleared[i]?ivory:ink)
            num.fontSize=i===index?43:34
        })
    }
    function resize(w:number,h:number){
        for(const {n,xy} of tiles)n.setPosition((xy[0]/1440-.5)*w,(.5-xy[1]/720)*h)
    }
    select(current)
    resize(1440,720)
    return {select,resize}
}

// In the expanded route view, show the objective in the same space as the
// compact encampment strip. Leave the mountains, docks and sky uncovered.
export function voyage(p:cc.Node,chapter:number,life:number){
    const paper=box(p,"voyage",0,0,342,124)
    paper.addComponent(cc.Mask).type=cc.Mask.Type.RECT
    picture(paper,tables.chapters[chapter-1].river,0,-35,345,212).opacity=95
    const hull=picture(paper,"boat",86,-14,124,50)
    cc.tween(hull).repeatForever(cc.tween().by(1.45,{y:5},{easing:"sineInOut"}).by(1.45,{y:-5},{easing:"sineInOut"})).start()
    const enemy=tables.chapters[chapter-1].enemyPortrait
    const incoming=box(paper,"incoming",-121,-8,94,66)
    picture(incoming,"icon/monster/monster"+enemy,-11,9,55,55).scaleX=-1
    picture(incoming,"icon/monster/monster"+enemy,19,-14,57,57).scaleX=-1
    cc.tween(incoming).repeatForever(cc.tween().by(1.6,{x:24}).delay(.25).by(.2,{x:-24})).start()
    glyph(paper,"speed",-31,-11,36,red)
    glyph(paper,"shield",9,-11,42,teal)
    glyph(paper,"check",9,-10,25,ivory)
    wash(paper,76,37,life*23+25,33)
    for(let i=0;i<life;i++)glyph(paper,"heart",76+(i-(life-1)/2)*23,37,20,"#FF947A")
}

