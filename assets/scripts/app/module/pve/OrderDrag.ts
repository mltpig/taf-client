import {box,button,surface,text,theme} from "./BrushUi"
import {clear} from "./DuelPages"
import {Order,owns,Skill,Unit} from "./DuelService"
import {formatCopy as fmt,uiCopy} from "./ModuTables"

type Board={
    targetNode:(id:number)=>cc.Node
    select:(available:number[],target:number)=>void
}
type Picker={
    units:Unit[],side:number,mana:number,selected?:Skill,target:number
    send:(order:Order)=>void
}

export function orderTargets(units:Unit[],side:number,mana:number,skill?:Skill){
    if(!skill||skill.cost>mana)return []
    return units.filter(u=>u.hp>0&&owns(side,u.id)===(skill.aim==="ally")).map(u=>u.id)
}

// One gesture per order panel. Hovering never changes the tap selection or
// sends an order, so dragging away also preserves a previously picked unit.
export function orderCards(panel:cc.Node,board:Board,pick:Picker){
    const {units,side,mana,selected,target}=pick,c=uiCopy.Duel,ev=cc.Node.EventType
    let finger:cc.Touch,drag:cc.Node
    return (skill:Skill,key:string,x:number,y:number,w:number,h:number,tap:()=>void)=>{
        const card=button(panel,key,x,y,w,h,()=>{
            if(!drag&&panel.activeInHierarchy)tap()
        })
        const ids=orderTargets(units,side,mana,skill)
        if(!ids.length)return card
        const hit=(world:cc.Vec2)=>units.find(u=>{
            if(!ids.includes(u.id)||u.hp<=0)return false
            const n=board.targetNode(u.id)
            return n.activeInHierarchy&&n.getBoundingBox().contains(n.parent.convertToNodeSpaceAR(world))
        })
        let label:cc.Label
        card.on(ev.TOUCH_START,(e:cc.Event.EventTouch)=>{
            if(!finger)finger=e.touch
        })
        card.on(ev.TOUCH_MOVE,(e:cc.Event.EventTouch)=>{
            if(e.touch!==finger||!panel.activeInHierarchy)return
            const world=e.getLocation(),p=panel.convertToNodeSpaceAR(world)
            if(!drag){
                if(p.sub(panel.convertToNodeSpaceAR(e.getStartLocation())).mag()<16)return
                drag=box(panel,"orderDrag",0,0,4800,4000)
                drag.zIndex=10
                drag.addComponent(cc.BlockInputEvents)
                const color=skill.aim==="ally"?theme.strong:theme.red
                const badge=surface(drag,0,83,254,54,color,16,theme.white)
                label=text(badge,"",0,0,232,26,theme.white,true)
                const pointer=drag.addComponent(cc.Graphics)
                pointer.strokeColor=cc.color(255,255,255)
                pointer.lineWidth=4
                pointer.circle(0,0,20)
                pointer.stroke()
                card.opacity=150
            }
            const u=hit(world)
            drag.setPosition(p)
            label.node.parent.x=Math.max(-500,Math.min(500,p.x))-p.x
            label.string=u?fmt(c.drop,skill.name,u.name):fmt(c.drag,skill.name,skill.aim==="ally"?c.ally:c.enemy)
            board.select(ids,u?.id||0)
        })
        const finish=(e:cc.Event.EventTouch)=>{
            if(e.touch!==finger)return
            finger=undefined
            if(!drag||!panel.activeInHierarchy)return
            clear(drag)
            drag=undefined
            card.opacity=255
            board.select(orderTargets(units,side,mana,selected),target)
            // Creator reports release outside the source as TOUCH_CANCEL.
            // Only the underlying ENDED event is a drop, never an OS cancel.
            const ended=(cc.Event.EventTouch as typeof cc.Event.EventTouch & {ENDED:number}).ENDED
            if(e.getEventCode()!==ended)return
            const u=hit(e.getLocation())
            if(u)pick.send({skill:skill.id,target:u.id})
        }
        card.on(ev.TOUCH_END,finish)
        card.on(ev.TOUCH_CANCEL,finish)
        return card
    }
}
