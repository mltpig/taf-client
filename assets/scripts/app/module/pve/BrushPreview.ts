import {tables,uiCopy} from "./ModuTables"
import { box, button, picture, plaque, text, theme } from "./BrushUi"
import { glyph, brushWash } from "./BrushGlyph"
import { costumeId,playable } from "../../model/SmithRoster"
import TowerFigure from "../../model/hero/TowerFigure"

// Index exactly as the combat rig does, including the retired #10014.
// A still cropped from the atlas would be missing hands, hair and clothing.
export function figure(p:cc.Node,id:number,x:number,y:number,w:number,h:number){
    const n=box(p,"inkFigure"+id,x,y,w,h)
    if(playable(id)){
        n.addComponent(TowerFigure).dress(id,Math.min(w,h),0,true).catch(()=>{
            if(cc.isValid(n,true))picture(n,"icon/hero/cast"+id,0,0,Math.min(w,h),Math.min(w,h))
        })
        return n
    }
    id=costumeId(id)
    const index=id-(id>10014?10002:10001)
    const src="inkCast/riverPlayers"+(1+Math.floor(index/2))+"_ske"
    const url="inkCast/paperPlayers"+["","B","C","D"][Math.floor(index/8)]+"_tex"
    const show=(skeleton:dragonBones.DragonBonesAsset,atlas:dragonBones.DragonBonesAtlasAsset)=>{
        if(!cc.isValid(n,true))return
        if(!skeleton||!atlas){
            picture(n,"icon/hero/hero"+id,0,0,Math.min(w,h),Math.min(w,h))
            return
        }
        const rig=n.addComponent(dragonBones.ArmatureDisplay)
        rig.dragonAsset=skeleton
        rig.dragonAtlasAsset=atlas
        rig.armatureName="h"+id
        const extent=rig.armature().armatureData.aabb
        n.scale=Math.min(w/extent.width,h/extent.height)
        rig.playAnimation("idle",0)
    }
    let skeleton=cc.resources.get(src,dragonBones.DragonBonesAsset) as dragonBones.DragonBonesAsset
    let atlas=cc.resources.get(url,dragonBones.DragonBonesAtlasAsset) as dragonBones.DragonBonesAtlasAsset
    if(atlas&&skeleton)show(skeleton,atlas)
    else {
        // Load the two halves together only on the first visit from the map.
        let pending=2
        const loaded=()=>{if(!--pending)show(skeleton,atlas)}
        cc.resources.load<dragonBones.DragonBonesAsset>(src,dragonBones.DragonBonesAsset,(_,a)=>{skeleton=a;loaded()})
        cc.resources.load<dragonBones.DragonBonesAtlasAsset>(url,dragonBones.DragonBonesAtlasAsset,(_,a)=>{atlas=a;loaded()})
    }
    return n
}

export function sweep(n:cc.Node,hue:string){
    brushWash(n,n.width,n.height,hue)
    return n
}

type Diagram={form:string,symbol:string,id:number,count:number,status:string,ice:number}
const hues:Record<string,string>={
    fire:"#BC3819",sword:"#245373",swords:"#80301F",snow:"#1576A0",bolt:"#8A4804",wind:"#006858",
    poison:"#4F9834",wave:"#175F84",music:"#803A68",bleed:"#A22023",slow:"#085C91",shield:"#844515"
}
// Attack pattern and the effects unlocked at 1, 2, 3A, 3B.
export function heroGlyph(id:number,rank:number,path:number){
    return tables.roster[id]?.preview?.icons[1+rank+(rank===3?path:0)]||"sword"
}
export function heroPreview(p:cc.Node,id:number,rank:number,path:number,x:number,y:number,w:number,h:number){
    return draw(p,heroDiagram(id,rank,path),x,y,w,h)
}
export function heroDiagram(id:number,rank:number,path:number):Diagram{
    const preview=tables.roster[id]?.preview||tables.roster[tables.progression.starters[0]].preview
    return {form:rank>=preview.chain?"Chain":preview.icons[0],symbol:preview.icons[1],id,
        status:rank?heroGlyph(id,rank,path):"",ice:preview.ice?rank+(rank===3?path:0):0,count:preview.count}
}
export function detailPage(p:cc.Node,title:string,desc:string[],diagram?:Diagram,choice?:{label:string,icon:"shield"|"boss",confirm:()=>void}){
    if(p.getChildByName("brushCardInfo"))return
    const layer=box(p,"brushCardInfo",0,0,6000,4000)
    layer.addComponent(cc.BlockInputEvents)
    const wash=layer.addComponent(cc.Graphics)
    wash.fillColor=cc.color(8,14,31,237)
    wash.rect(-3000,-2000,6000,4000)
    wash.fill()
    const frame=plaque(layer,0,0,1090,550,"paper")
    const close=()=>{layer.removeFromParent();layer.destroy()}
    text(frame,title,0,204,886,43,theme.gold,true)
    const lines=Array.from(new Set(desc.filter(Boolean)))
    if(diagram){
        draw(frame,diagram,-269,32,461,185)
        text(frame,lines.shift(),-269,-88,408,30,theme.jade,true)
    }else{
        const kind=choice?.icon||"shield"
        glyph(frame,kind,-269,0,141,kind==="boss"?theme.coral:theme.jade)
    }
    lines.forEach((line,i)=>text(frame,line,240,8+(lines.length-1-2*i)*25,
        505,i===0?32:28,i===0?theme.gold:theme.ink,i===0,true))
    const action=(id:string,label:string,x:number,kind:string,act:()=>void)=>{
        const b=button(frame,id,x,-196,268,83,act)
        plaque(b,0,0,268,83,kind==="check"?"red":"ink")
        glyph(b,kind,-78,0,39,theme.gold)
        text(b,label,28,0,161,32,theme.white,true)
    }
    action("brushDetailBack",uiCopy.BrushPreview.back,choice?-156:0,"back",close)
    if(choice)action("brushDetailTake",choice.label,156,"check",()=>{close();choice.confirm()})
}
type XY=[number,number]
const color=(value:string,opacity=255)=>{const c=new cc.Color().fromHEX(value);c.a=opacity;return c}
function shape(g:cc.Graphics,points:number[],fill:cc.Color){
    g.fillColor=fill
    g.moveTo(points[0],points[1])
    for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1])
    g.close()
    g.fill()
}
// A compact ink silhouette. Keep the red eyes and scarf visible even when
// projected onto an 844px-wide landscape phone.
function foe(p:cc.Node){
    const n=box(p,"inkFoe",0,0,42,50),g=n.addComponent(cc.Graphics)
    g.fillColor=color("#432715",49)
    g.ellipse(2,-20,21,5);g.fill()
    shape(g,[2,5,20,11,26,9,18,5,25,1,16,2,3,-4],color("#A32621"))
    shape(g,[-14,22,-7,15,3,16,11,22,9,11,7,5,14,-2,19,-17,8,-13,5,-20,-2,-14,-11,-20,-10,-11,-19,-14,-12,1,-16,10,-11,10],color("#1A1B29"))
    shape(g,[-14,9,-2,6,-9,4],color("#FF7049"))
    shape(g,[-13,2,10,6,5,0,0,-5],color("#A72520"))
    return n
}
@cc._decorator.ccclass
class BrushPreview extends cc.Component {
    paint:(t:number)=>void
    private age=.45
    private next=0
    update(dt:number){
        this.age+=dt/(cc.director.getScheduler().getTimeScale()||1)
        if(this.age<this.next||!this.paint)return
        this.next=this.age+1/24
        this.paint((this.age%1.95)/1.95)
    }
}

function draw(p:cc.Node,d:Diagram,x:number,y:number,w:number,h:number) {
    const n=box(p,"skillPreview",x,y,w,h)
    const page=box(n,"inkScene",0,0,300,118)
    page.scale=Math.min(w/300,h/118)
    const {form,symbol,status}=d,number=d.count
    const hue=hues[symbol]||"#AA431B",colour=color(hue),ink=color("#2C303D",115)
    const under=page.addComponent(cc.Graphics)
    // Dark silhouettes and attack trails need a lighter field than the surrounding panel.
    under.fillColor=color("#AEC8C7")
    under.roundRect(-150,-59,300,118,6);under.fill()
    shape(under,[-149,-40,-70,-34,5,-36,150,-40,57,-40,-73,-41],ink)
    const src:XY=[-102,0],aim:XY=[62,-4]
    const points:XY[]=form==="Flurry"?[[60,-5]]:
        form==="Line"?[[0,-7],[53,-6],[110,-5]]:[[7,-13],[61,8],[109,-14]]
    const ground=box(page,"landing",0,0,300,118).addComponent(cc.Graphics)
    const enemies=points.map(()=>foe(page))
    const origin=box(page,"caster",src[0],src[1],68,68)
    under.fillColor=color("#BB4524",64)
    under.circle(src[0],11,33);under.fill()
    figure(origin,d.id,0,2,98,102)
    const g=box(page,"trajectory",0,0,300,118).addComponent(cc.Graphics)
    const helpful=["music","team","speed","up","coin","heart","shield"].includes(status)
    const mark=status&&glyph(page,status,helpful?src[0]+26:-11,helpful?30:37,32,hues[status]||"#9F2816")
    const ice=d.ice||(status==="snow"?2:0)
    const crystal=color("#259ABA",204),white=color("#DEFFFF",215)
    function freeze(x:number,y:number){
        shape(g,[x-22,y-13,x-17,y+18,x-4,y+29,x+14,y+18,x+21,y-6,x+10,y-23,x-12,y-24],crystal)
        shape(g,[x-17,y+18,x-4,y+29,x+11,y+18,x-4,y+14,x-12,y-18],white)
        shape(g,[x+2,y-21,x+15,y+11,x+21,y-6,x+10,y-23],white)
    }
    const stroke=(a:XY,b:XY,k:number,alpha=1)=>{
        const c=color(hue,alpha*255)
        g.lineWidth=k;g.strokeColor=c
        g.moveTo(...a);g.lineTo(...b);g.stroke()
    }
    const arrow=(a:XY,b:XY,u:number)=>{
        const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.max(1,Math.hypot(dx,dy))
        const x=a[0]+dx*u,y=a[1]+dy*u,m=dx/len,l=dy/len
        stroke(a,b,3,.52)
        shape(g,[x+9*m,y+9*l,x-8*m+5*l,y-8*l-5*m,x-46*m,y-46*l,x-8*m-5*l,y-8*l+5*m],colour)
    }
    const area=(a:XY,radius:number,v:number)=>{
        ground.fillColor=color(hue,60)
        ground.ellipse(a[0],a[1]-9,radius,radius*.42);ground.fill()
        ground.lineWidth=4
        ground.strokeColor=color(hue,177)
        ground.ellipse(a[0],a[1]-9,radius,radius*.42);ground.stroke()
        ground.strokeColor=color(hue,239*(1-v))
        ground.ellipse(a[0],a[1]-9,radius*v,radius*.42*v);ground.stroke()
    }
    const paint=(t:number)=>{
        g.clear();ground.clear()
        const phase=Math.min(1,t*1.25),v=phase*number%1
        origin.scale=1+Math.sin(phase*Math.PI)*.06
        if(mark){mark.opacity=t>.11&&t<.93?255:0;mark.scale=1+.13*Math.sin(t*Math.PI*8)}
        if(["Pool","Burst","Lamp","Rain","Crash"].includes(form))area(aim,form==="Burst"?47+30*phase:78,v)
        if(form==="Flurry")area(aim,43,v)
        for(let i=0;i<points.length;i++){
            const [x,y]=points[i]
            const slow=status==="slow"||ice>0
            const stopped=(ice>=2||status==="lock")&&i===1&&t>.25&&t<.83
            const impact=stopped?0:Math.max(0,Math.sin((phase*(form==="Flurry"?number:2)-i*.12)*Math.PI*2))
            const back=status==="wind"?14*phase:stopped?0:
                (slow?8:17)*Math.cos(Math.PI*t)
            const step=stopped?0:Math.abs(Math.sin(t*Math.PI*(slow?3:9)))*4
            enemies[i].setPosition(x+back+impact*4,y+impact*4+step)
            enemies[i].angle=-7*impact
            if(ice>=2&&stopped){
                if(ice!==4||t<.5)freeze(x,y)
                else for(let j=0;j<8;j++){
                    const k=j*Math.PI/4,delta=(t-.5)*125
                    const u=x+Math.cos(k)*(18+delta),v=y+Math.sin(k)*(12+.5*delta)
                    shape(g,[u-6,v-8,u-1,v+12,u+6,v],crystal)
                }
            }
            if(slow&&(ice===3||ice<2)&&t>.13&&t<.92&&(ice===3||i===1)){
                const u=enemies[i].x,v=y-23
                for(const a of [v,v-7])shape(g,[u-13,a+5,u,a,u+13,a+5,u+13,a,u,a-7,u-13,a],color("#147395"))
            }
            if(phase<1&&impact>.65){
                shape(g,[x-18,y-12,x-8,y+4,x-23,y+11,x-5,y+8,x+4,y+22,x+1,y+7,x+15,y+3,x-2,y],color("#FFBB35",225))
            }
        }
        if(phase===1)return
        switch(form){
            case "Line": case "Fan": case "Song":{
                const count=form==="Song"?3:number
                for(let i=0;i<count;i++){
                    const z=((i+.5)/count-.5)*79
                    arrow([-78,form==="Fan"?0:z],[128,z],phase)
                }
                break
            }
            case "Mark":
                for(let i=0;i<points.length&&i<number;i++){
                    const [x,y]=points[i]
                    g.strokeColor=colour
                    g.lineWidth=3
                    g.circle(x,y,23+v*7);g.stroke()
                    stroke([x,y+17],[x,y+34],5)
                }
                break
            case "Chain":
                for(let i=0;i<points.length&&i<number;i++){
                    const u=phase*Math.min(number,points.length)-i
                    if(u>0)arrow(i?points[i-1]:[-78,0],points[i],Math.min(1,u))
                }
                break
            case "Rain":
                for(let i=0;i<Math.min(number,7);i++){
                    const a=points[i%points.length],u=(phase+i*.31)%1
                    stroke([a[0]+22,52],[a[0],a[1]],3,.32)
                    stroke([a[0]+22*(1-u),48*(1-u)+a[1]*u],[a[0]+22*(1-u)+5,48*(1-u)+a[1]*u+12],5)
                }
                break
            case "Flurry":
                arrow([-78,0],aim,v)
                break
            case "Burst":
                for(let i=0;i<10;i++){
                    const angle=i*Math.PI/5,dx=Math.cos(angle),dy=Math.sin(angle)*.6
                    const r=31+v*40
                    stroke([aim[0]+dx*(r-18),aim[1]+dy*(r-18)],[aim[0]+dx*r,aim[1]+dy*r],6,1-.35*v)
                }
                break
            case "Pool":
                for(let i=0;i<3;i++){
                    const u=(v+i/3)%1,y=-22+u*18
                    stroke([-8+i*24,y],[87+i*24,y],5,1-u*.8)
                }
                break
            case "Crash":
                if(symbol==="bolt"){
                    shape(g,[85,54,67,17,85,21,49,-19,60,9,45,5,66,54],colour)
                }else arrow([62,36],aim,Math.min(1,phase*2))
                break
            default:
                arrow([-78,2],aim,Math.min(1,phase*3))
        }
    }
    const player=page.addComponent(BrushPreview)
    player.paint=paint
    paint(.25)
    return n
}
