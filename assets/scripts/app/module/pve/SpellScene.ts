// Project the report onto the actual battle seats. The origin is the top
// left of the paint plane; only the seat IDs change when sides are swapped.
import {Contact,Point,smooth,SpiritFrame} from "./SpiritFx"

export type Seat=Point&{height:number,tip?:Point}
export type Target=Seat&{
    id:number,main:boolean,beats:number[],hit?:Contact,active:boolean
}
export type SpellView={
    c:CanvasRenderingContext2D,front:boolean,sign:number,width:number,height:number,
    source:Seat,targets:Target[],ms:number,at:number,first:number,last:number,end:number,
    wind:number,progress:number,fade:number
}

export function spellView(c:CanvasRenderingContext2D,front:boolean,frame:SpiritFrame,
                          party:Record<number,Seat>,dir:number,
                          width=c.canvas.width,height=c.canvas.height):SpellView{
    const {ms,action,wind,progress,contacts,fx,volleys}=frame
    const {hero,at,end}=action
    const source=party[hero*dir],targets:Target[]=[]
    if(!source||!volleys)return null
    let last=0,first=end
    for(const volley of volleys){
        const {target,beats}=volley,id=target*dir,p=party[id]
        if(!p)continue
        const hit=contacts.find(h=>h.target===target)
        const final=beats[beats.length-1]
        first=Math.min(first,beats[0])
        last=Math.max(last,final)
        // Retain old anchors for the composition of the overhead light.
        // Spent seats never get another projectile, spark or impact.
        targets.push({id,x:p.x,y:p.y,height:p.height,main:target===action.target,
            beats,hit,active:!!hit||ms<final})
    }
    // Even a completely evaded cast needs a windup. Let the first volley
    // approach those seats, then break off without painting a contact.
    for(const h of action.hits){
        const id=h.target*dir,p=party[id]
        if(!p||targets.some(t=>t.id===id))continue
        first=Math.min(first,h.at)
        last=Math.max(last,h.at)
        targets.push({id,x:p.x,y:p.y,height:p.height,main:h.target===action.target,
            beats:[h.at],active:ms<h.at})
    }
    if(!targets.some(p=>p.active))return null
    const tail=Math.max(1,Math.min(fx.impactMs,end-last))
    const fade=1-smooth(((ms-last)/tail-.25)/.75)
    if(fade<=0)return null
    return {c,front,sign:Math.sign(hero*dir),width,height,source,targets,ms,at,first,last,end,wind,progress,fade}
}
