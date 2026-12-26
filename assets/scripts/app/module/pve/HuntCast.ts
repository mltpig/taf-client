import {UI_ZORDER} from "../../../framework/utils/Enumer"
import type HuntFighter from "./HuntFighter"
import {score} from "./HuntCastScore"
import {InkScene} from "./HuntInk"
import HuntPigment from "./HuntPigment"
import {tables} from "./ModuTables"

export default class HuntCast {
    readonly pose={id:0,cel:0,x:0,y:0,tipX:0,tipY:0,index:0,age:0,flight:0,frame:0}
    readonly root:cc.Node
    readonly pigment:HuntPigment
    private readonly scene=new InkScene()

    constructor(board:cc.Node){
        this.pigment=new HuntPigment(board,UI_ZORDER.hitUpZoder+2)
        this.root=this.pigment.node
    }
    ready(id:number){return this.pigment.available(id)}
    hide(){this.pigment.hide()}
    paint(actor:HuntFighter,target:HuntFighter,now:number,fade:number){
        const id=actor.artId,card=score[id],p=this.pose,s=this.scene
        if(fade<.02||!this.ready(id))return this.hide()
        const source=actor.action,first=actor.beats[0].at
        const age=now-first,dir=id>0?1:-1
        const span=Math.min(1,Math.max(.001,(first-source.at)*.69/card.windup))
        const lead=age/span
        s.time(id,actor.style.art,source,now,card.flight*span)
        const total=(id<0?tables.enemies.find(u=>u.id===-id):tables.units.find(u=>u.id===id)).beats
        // A single opaque character at its normal scale, even as the spell fades.
        actor.node.opacity=0
        this.pigment.draw(s,total,dir,fade,actor.foot,target.foot,actor.height,id>0?172:155)
        const body=target.node
        if(target.artId<0||target.miss){
            // Keep the boss's live flinch and fall between the ground wash
            // and the stroke. An avoided cast keeps the live hero, too:
            // the substitute reaction sheet depicts a landed blow.
            this.pigment.receiver.active=false
            body.zIndex=this.pigment.receiver.zIndex
        }else{
            const level=body.y-target.height*.5,guardHeight=target.height
            if(this.pigment.respond(s,target.artId,dir,body.x,level,guardHeight,body.opacity/255,target.hp<=0))
                target.receiveDrawing(1,target.foot.y+guardHeight)
        }
        p.id=id;p.frame=this.pigment.frame
        p.cel=lead< -card.windup?0:lead< -card.flight-39?1:lead< -card.flight?2:3
        p.x=this.pigment.x;p.y=this.pigment.y
        p.tipX=this.pigment.tipX;p.tipY=this.pigment.tipY
        p.flight=s.flight;p.index=0
        while(p.index+1<actor.beats.length&&actor.beats[p.index+1].at<=now)p.index++
        p.age=now-actor.beats[p.index].at
    }
    dispose(){this.pigment.dispose()}
}
