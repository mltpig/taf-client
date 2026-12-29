import PlayerManager from "../../manager/PlayerManager"
import {box,surface,theme} from "./BrushUi"
import {tone} from "./AtlasUi"

// IDs retain their signs all the way into the portrait cache. In a mirror
// match the two copies of a hero can have consecutive turns.
type Token={node:cc.Node,marker:cc.Node}
type Paint=(root:cc.Node,id:number,size:number)=>void

export class TurnRail {
    readonly node:cc.Node
    private readonly line:cc.Graphics
    private readonly pool=new Map<string,Token>()
    private last=""

    constructor(parent:cc.Node,private paint:Paint,private friendly:(id:number)=>boolean){
        this.node=box(parent,"turnRail",-584,0,86,480)
        this.line=box(this.node,"turnLine",0,0,1,1).addComponent(cc.Graphics)
    }

    private portrait(id:number):Token{
        const node=box(this.node,"turnActor"+id,0,0,48,48)
        const edge=this.friendly(id)?"#69EBD0":"#FF8C73"
        const g=node.addComponent(cc.Graphics)
        g.fillColor=cc.color(8,22,31,222)
        g.circle(0,0,24);g.fill()
        g.strokeColor=tone(edge)
        g.lineWidth=2.6
        g.circle(0,0,21);g.stroke()
        const clip=box(node,"turnPortrait",0,0,38,38)
        clip.addComponent(cc.Mask).type=cc.Mask.Type.ELLIPSE
        surface(clip,0,0,38,38,"#2A3944",19)
        this.paint(clip,id,40)
        const marker=box(node,"turnCurrent",0,0,64,64)
        const m=marker.addComponent(cc.Graphics)
        m.lineWidth=2
        m.strokeColor=tone(theme.gold)
        m.circle(0,0,25);m.stroke()
        m.fillColor=tone("#FFDF9C")
        // The long gold tip on the right points into the field. The player's
        // team colour remains visible inside the active ring.
        m.moveTo(26,6);m.lineTo(37,0);m.lineTo(26,-6);m.close();m.fill()
        m.moveTo(-24,0);m.lineTo(-29,5);m.lineTo(-33,0);m.lineTo(-29,-5);m.close();m.fill()
        return {node,marker}
    }

    show(order:number[]){
        const ids=order.slice(0,10),signature=ids.join(",")
        this.node.active=!!ids.length
        if(signature===this.last)return
        const slide=!!this.last&&!PlayerManager.isForbidEffect
        this.last=signature
        const g=this.line,top=199,gap=46,toY=(i:number)=>i===0?top:top-65-(i-1)*gap
        g.clear()
        if(ids.length>1){
            const last=toY(ids.length-1)
            g.lineWidth=7
            g.strokeColor=cc.color(8,24,34,180)
            g.moveTo(0,last-17);g.lineTo(0,top);g.stroke()
            g.lineWidth=1.8
            g.strokeColor=cc.color(252,225,159,226)
            g.moveTo(0,last-17);g.lineTo(0,top);g.stroke()
            g.moveTo(-5,top-43);g.lineTo(0,top-38);g.lineTo(5,top-43);g.stroke()
        }

        const active=new Set<string>()
        ids.forEach((id,i)=>{
            let key=String(id)
            while(active.has(key))key+="+"
            active.add(key)
            const cached=this.pool.get(key),token=cached||this.portrait(id)
            if(!cached)this.pool.set(key,token)
            const {node,marker}=token
            marker.active=i===0
            const target={y:toY(i),scale:i===0?1.39:i===1?1:.9}
            node.zIndex=10-i
            cc.Tween.stopAllByTarget(node)
            if(slide&&cached&&node.active)cc.tween(node).to(.16,target,{easing:"quadOut"}).start()
            else{node.y=target.y;node.scale=target.scale}
            node.active=true
        })
        this.pool.forEach(({node},key)=>{
            if(active.has(key))return
            cc.Tween.stopAllByTarget(node)
            node.active=false
        })
    }
}
