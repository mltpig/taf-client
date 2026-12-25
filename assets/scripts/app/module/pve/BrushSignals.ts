import {tables,uiCopy} from "./ModuTables"
import { UI_ZORDER } from "../../../framework/utils/Enumer"
import PlayerManager from "../../manager/PlayerManager"
import MonsterActor from "../../model/monster/MonsterActor"
import { ATTRTYPE } from "../../other/FightEnum"
import { layer, path, oval, ink, red, light, clamp } from "./BrushLamp"
import BrushScene from "./BrushScene"
import { box, text } from "./BrushUi"
import { glyph } from "./BrushGlyph"
import { WAVES } from "./BrushTypes"

type Point = {x:number,y:number}
type Move = {from:cc.Vec2,to:cc.Vec2,age:number}
const jade=0x14695f
const cargo=(tag:string)=>tag==="skiff"||tag==="lamp"||tag==="night"||tag==="letter"

export {brushWash} from "./BrushGlyph"

// The same six hearts and route to the boss appear on both sides of deployment.
export function hearts(parent:cc.Node,x:number,y:number,dark=false){
    const row=box(parent,"lampGauge",x,y,146,26)
    const slots=Array.from({length:tables.progression.life},(_,i)=>{
        const at=(i-(tables.progression.life-1)/2)*24
        glyph(row,"heart",at,0,24,dark?"#536078":"#CCAB7B")
        return glyph(row,"heart",at,0,24,dark?"#FF856D":"#AB3425")
    })
    return (life:number,pending=0,progress=0)=>{
        for(let i=0;i<slots.length;i++){
            const n=slots[i]
            n.active=i<life
            n.opacity=i>=life-pending?140+115*Math.cos(6*Math.PI*progress):255
        }
    }
}
export function waveTrail(parent:cc.Node,x:number,y:number){
    const row=box(parent,"bossTrail",x,y,244,18)
    const g=row.addComponent(cc.Graphics),gold=0xffd18a
    let prev=-1
    return (wave:number)=>{
        if(wave===prev)return
        prev=wave
        g.clear()
        path(g,[-119,0,119,0],gold,95,2)
        const spacing=238/(WAVES-1)
        if(wave>1)path(g,[-119,0,spacing*(wave-1)-119,0],gold,235,3)
        for(let i=1;i<=WAVES;i++){
            const x=spacing*(i-1)-119
            if(i===wave)oval(g,x,0,6.5,6.5,0xff693f)
            if(tables.waves[i-1].groups.some(g=>g.tag==="captain"||g.tag==="boss"))path(g,[x-5,0,x,5,x+5,0,x,-5],i<=wave?light:gold)
            else oval(g,x,0,3.3,3.3,i<=wave?light:0x7c7878)
        }
    }
}

// Two ink chevrons point along the actual first segment, even on reversed routes.
export function gateArrow(g:cc.Graphics,a:Point,b:Point,offset:number){
    const d=Math.hypot(b.x-a.x,b.y-a.y)
    if(!d)return
    const u=(b.x-a.x)/d,v=(b.y-a.y)/d
    for(const k of [offset-12,offset]){
        const x=a.x+k*u,y=a.y+k*v
        const tip=[x-u*7-v*10,y-v*7+u*10,x+u*3,y+v*3,x-u*7+v*10,y-v*7-u*10]
        path(g,tip,light,225,10)
        path(g,tip,red,255,5)
    }
}

// A split brush tip follows the local tangent, even on routes that double back.
function brushTip(g:cc.Graphics,a:Point,b:Point,c:number,alpha:number) {
    const d=Math.hypot(b.x-a.x,b.y-a.y)
    if(d<1)return
    const u=(b.x-a.x)/d,v=(b.y-a.y)/d,x=b.x,y=b.y
    path(g,[x-11*u-7*v,y-11*v+7*u,x+3*u,y+3*v,x-11*u+7*v,y-11*v-7*u],light,alpha*.8,5)
    path(g,[x-13*u-8*v,y-13*v+8*u,x+4*u,y+4*v,x-10*u+7*v,y-10*v-7*u,x-3*u,y-3*v],c,alpha)
}

function alarm(g:cc.Graphics,x:number,y:number,r:number) {
    path(g,[x-r,y,x,y+r+1,x+r,y,x,y-r-1],light)
    path(g,[x-r+2,y,x,y+r-1,x+r-2,y,x,y-r+1],red)
    path(g,[x-2,y+6,x+2,y+6,x+.6,y-1,x-1,y-1],light)
    oval(g,x,y-4,1.45,1.6,light)
}

/** Battle-time cues on the paper. No director timers or actor state changes. */
export default class BrushSignals {
    private water:cc.Graphics
    private front:cc.Graphics
    private stamp:cc.Graphics
    private number:cc.Label
    private kills:number
    private streak=0
    private age=0
    private move:Move=null
    private leaders=new Map<number,MonsterActor>()
    private closed=false

    constructor(private s:BrushScene) {
        this.kills=s.kills
        this.water=layer(s.canvas,"InkCurrent",UI_ZORDER.hitDownZoder-5)
        this.front=layer(s.canvas,"LampWatch",UI_ZORDER.flyZoder)
    }

    private mouths() {
        const s=this.s,g=this.water,seen:cc.Vec2[]=[]
        for(const row of s.forecast(3.2)){
            const p=s.point(row.path,0),q=s.point(row.path,1)
            const x=p.x,y=p.y,soon=1-clamp(row.in/3.2)
            // Multiple branches can share a painted entrance. Use one eye per mouth.
            if(!seen.some(a=>a.x===x&&a.y===y)){
                seen.push(p)
                const pulse=.5+.5*Math.cos(row.in*6),h=4+soon*4+2*pulse
                oval(g,x,y,31,h+4,ink,32)
                path(g,[x-32,y+2,x-15,y+h*.63,x-7,y+h,x+6,y+h+1,x+18,y+4,x+31,y,
                    x+13,y-5,x+3,y-h,x-11,y-h*.9,x-23,y-3],ink)
                path(g,[x-28,y+4,x-13,y+h+2,x+3,y+h+3,x+23,y+4,x+6,y+h,x-10,y+h],ink,205)
                path(g,[x-23,y-7,x-10,y-h-2,x+4,y-h-3,x+14,y-7,x+31,y-3],ink,174,1.2)
                oval(g,x+23,y+7,2.5,1.6,ink,218)
                oval(g,x+28,y+6,1,1,ink,179)
                oval(g,x-26,y-6,2.3,1.5,ink,201)
                path(g,[x-17,y-1,x-4,y+h*.68,x+4,y+h*.72,x+17,y+1,x+4,y-h*.67,x-6,y-h*.65],red)
                path(g,[x-3,y,x+1,y+h*.67,x+2,y,x-2,y-h*.72],light)
                if(row.tag!=="normal"||row.count>=3)alarm(g,x,y+(y>211?-29:29),12+pulse*2)
                gateArrow(g,p,q,48+10*soon+4*pulse)
            }
        }
    }

    private approach() {
        const s=this.s,f=s.field,leaders=this.leaders
        leaders.clear()
        for(const m of s.enemies){
            if(m.isDead)continue
            const a=f.get(m)
            if(!a||a.docked||a.spec.id===tables.balance.cargo||cargo(a.spec.tag))continue
            const lead=leaders.get(a.path)
            if(lead&&f.get(lead).along>=a.along)continue
            if(!s.has(m,"freeze")&&!s.has(m,"brace"))leaders.set(a.path,m)
        }
        let threat:MonsterActor,soon=2.6
        if(!s.harbor.active)leaders.forEach(m=>{
            const e=f.get(m).effects
            let speed=m._realValue.getUseAttr(ATTRTYPE.speed)
            if(s.has(m,"slow"))speed*=Math.max(.05,1-e.slow.value)
            if(s.has(m,"haste"))speed*=1+e.haste.value
            const eta=f.remaining(m)/Math.max(1,speed)
            if(eta<soon){soon=eta;threat=m}
        })
        const t=s.time*1.25%1
        leaders.forEach(m=>{
            const urgent=m===threat,remaining=f.remaining(m)
            const pixels=Math.min(remaining,44+38*t)
            if(pixels>24)brushTip(this.water,f.ahead(m,pixels-10),f.ahead(m,pixels),
                urgent?red:ink,urgent?233:70+68*Math.sin(Math.PI*t))
        })
        if(!threat)return
        const g=this.front,{x,y}=threat.node,pulse=.5+.5*Math.sin(s.time*11)
        const r=24+5*pulse
        for(const u of [-1,1]){
            const a=x+u*r
            path(g,[a+10*u,y-1,a-1*u,y-7,a+11*u,y-13],light,216,5)
            path(g,[a+10*u,y,a-2*u,y-7,a+11*u,y-14,a+7*u,y-7],red)
        }
        alarm(g,x,Math.min(254,y+49+pulse*4),14)
    }

    private combo(dt:number) {
        this.age+=dt
        const add=this.s.kills-this.kills
        if(add>0){
            this.kills+=add
            this.streak=add+(this.age<=1.05?this.streak:0)
            this.age=0
            if(this.streak>=2){
                if(!this.stamp){
                    const g=this.stamp=layer(this.front.node,"Streak")
                    path(g,[-66,-11,-57,6,-61,5,-47,16,17,20,59,17,52,8,63,7,46,-16,-44,-19],ink,239)
                    path(g,[-61,-19,53,-13,33,-18,-35,-21],ink,164)
                    path(g,[-44,18,35,23,66,20,-11,18],ink,132)
                    oval(g,-65,-3,2.3,2.9,ink,192)
                    oval(g,52,-12,2.5,2.2,ink,216)
                    oval(g,59,-9,1.2,1.5,ink,229)
                    path(g,[-47,-16,-45,14,10,15,9,-14,-38,-17],red)
                    path(g,[-43,-13,-43,11,7,12,6,-12,-43,-13],light,174,1)
                    text(g.node,uiCopy.BrushSignals.combo,-18,0,47,21,"#fff4be",true)
                    this.number=text(g.node,"",30,0,42,35,"#ffd375",true)
                    g.node.angle=3
                }
                this.number.string=String(this.streak)
            }
        }
        if(!this.stamp)return
        const n=this.stamp.node
        n.active=this.streak>=2&&this.age<1.05
        if(!n.active)return
        n.scale=1+.22*clamp(1-this.age/.18)
        n.opacity=255*clamp((1.05-this.age)/.36)
        n.setPosition(-218,234+12*this.age)
    }

    shift(from:cc.Vec2,to:cc.Vec2) {
        if(this.closed||PlayerManager.isForbidEffect)return
        this.move={from,to,age:0}
    }

    private crossing(dt:number) {
        const m=this.move
        if(!m)return
        m.age+=dt
        if(m.age>=.58||PlayerManager.isForbidEffect){
            this.move=null
            return
        }
        const g=this.water,a=m.from,b=m.to,k=clamp(m.age/.25),dx=b.x-a.x,dy=b.y-a.y
        const lift=clamp(244-Math.max(a.y,b.y),0,39)
        const x=a.x+dx*k,y=a.y+dy*k+Math.sin(k*Math.PI)*lift
        const t=clamp((m.age-.21)/.37),fade=1-t
        const tail=Math.max(0,k-.51+t*.51)
        const endX=a.x+dx*tail,endY=a.y+dy*tail+Math.sin(tail*Math.PI)*lift
        const mid=(tail+k)*.5,mx=a.x+dx*mid,my=a.y+dy*mid+Math.sin(mid*Math.PI)*lift
        const d=Math.hypot(x-endX,y-endY)||1,u=(x-endX)/d,v=(y-endY)/d
        path(g,[endX,endY,mx-3*v,my+3*u,x-5*v,y+5*u,x+5*v,y-5*u,mx+2*v,my-2*u],jade,153*fade)
        path(g,[endX+4*v,endY-4*u,mx+6*v,my-6*u,x+8*v,y-8*u],jade,171*fade,1.4)
        path(g,[endX,endY,mx-v,my+u,x-2*v,y+2*u],light,225*fade,1.7)
        oval(g,x,y,5,4,ink,212*fade)
        oval(g,x+9*u+3*v,y+9*v-3*u,2,1.6,jade,210*fade)
        oval(g,x-4*u-10*v,y-4*v+10*u,1.5,1.3,ink,177*fade)
        if(!t)return
        const r=16+93*Math.sqrt(t)
        for(const u of [-1,1]){
            const x=b.x+r*u,y=b.y-23
            const arc:number[]=[]
            for(let i=-7;i<=6;i++){
                const theta=i*.215
                arc.push(b.x+r*u*Math.cos(theta),y+r*.24*Math.sin(theta))
            }
            path(g,arc,light,215*fade,5)
            path(g,arc,jade,245*fade,2.5)
            path(g,[x-13*u,y+3,x-6*u,y+12,x+12*u,y+19,x-4*u,y+3],jade,221*fade)
            oval(g,x-14*u,y+15,2.6,1.7,jade,245*fade)
            oval(g,x-22*u,y+22,1.6,1.2,jade,219*fade)
        }
    }

    tick(dt:number) {
        if(this.closed)return
        this.water.clear()
        this.front.clear()
        this.mouths()
        this.approach()
        this.combo(dt)
        this.crossing(dt)
    }

    clear(){
        if(this.closed)return
        this.water.clear()
        this.front.clear()
        this.leaders.clear()
        this.kills=this.s.kills
        this.streak=0
        if(this.stamp)this.stamp.node.active=false
        this.move=null
    }

    dispose(){
        if(this.closed)return
        this.closed=true
        // On scene exit the Canvas can release the Graphics assemblers before
        // BrushScene.onDestroy. Only clear live buffers when returning to camp.
        this.leaders.clear()
        this.move=null
        for(const g of [this.water,this.front])if(cc.isValid(g,true)&&cc.isValid(g.node,true))g.node.destroy()
    }
}
