import MonsterActor from "../../model/monster/MonsterActor"
import { BrushWorld, Spawn } from "./BrushTypes"

type XY = {x:number, y:number}
type Track = {points:cc.Vec2[], offsets:number[], length:number}
type Mark = {until:number, value:number}
type Traveller = {slows?:Mark[],docked?:boolean, spec:Spawn, path:number, along:number, effects:{[key:string]:Mark}, opacity:number}
export const distance = (a:XY,b:XY) => Math.hypot(a.x-b.x,a.y-b.y)
export const pos = (v:XY) => cc.v2(v.x,v.y)

export default class BrushField {
    private tracks = new Map<number,Track>()
    private walking = new WeakMap<MonsterActor,Traveller>()
    constructor (private world:BrushWorld, private arrived:(m:MonsterActor,s:Spawn)=>void) {}

    put(path:number, points:cc.Vec2[]) {
        const offsets=[0]
        for(let i=1;i<points.length;i++) offsets.push(offsets[i-1]+distance(points[i-1],points[i]))
        this.tracks.set(path,{points,offsets,length:offsets[offsets.length-1]})
    }
    length(path:number){return this.tracks.get(path)?.length||0}
    point(path:number,i:number) {
        const pts=this.tracks.get(path).points
        return pos(pts[Math.min(pts.length-1,Math.max(0,i<0?pts.length+i:i))])
    }
    bind(m:MonsterActor,spec:Spawn) {
        this.walking.set(m,{spec,path:spec.path,along:0,effects:{},opacity:m.node.opacity})
    }
    get(m:MonsterActor) {return this.walking.get(m)}
    remaining(m:MonsterActor) {
        const d=this.walking.get(m)
        return d ? Math.max(0,this.tracks.get(d.path).length-d.along) : Infinity
    }
    ahead(m:MonsterActor,pixels:number) {
        const d=this.walking.get(m)
        return this.plot(d.path,Math.max(0,d.along+pixels))
    }
    back(m:MonsterActor,pixels:number) {
        const d=this.walking.get(m)
        if(!d||m.isDead)return
        d.along=Math.max(0,d.along-pixels)
        d.docked=false
        m.node.setPosition(this.plot(d.path,d.along))
    }
    private plot(path:number,along:number) {
        const t=this.tracks.get(path)
        for(let i=1;i<t.offsets.length;i++) {
            if(along>t.offsets[i]) continue
            const a=t.points[i-1], b=t.points[i]
            const k=(along-t.offsets[i-1])/(t.offsets[i]-t.offsets[i-1]||1)
            return cc.v2(a.x+(b.x-a.x)*k, a.y+(b.y-a.y)*k)
        }
        return pos(t.points[t.points.length-1])
    }
    landing(m:MonsterActor,path:number){
        const d=this.get(m)
        return this.plot(path,d.along/this.length(d.path)*this.length(path))
    }
    // Redirect onto a real path, preserving progress. Never teleport back to the entrance.
    redirect(m:MonsterActor,path:number) {
        const data=this.get(m),next=this.tracks.get(path)
        if(!data || !next || m.isDead || data.path===path)return
        data.along=next.length*data.along/this.tracks.get(data.path).length
        data.path=path
        data.docked=false
        m.node.setPosition(this.plot(path,data.along))
    }
    mark(m:MonsterActor,kind:string,seconds:number,value?:number) {
        const data=this.get(m)
        if(!data||m.isDead)return
        if(seconds<=0) {
            delete data.effects[kind]
            if(kind==="slow")data.slows=undefined
            return
        }
        // A weaker frost hit must not speed up a rider during its wind-up.
        // Keep the strongest active amount without extending that amount
        // beyond its own timeout. Entries are bounded by distinct slow values.
        if(kind==="slow"){
            const amount=value==null?.5:value
            const rates=data.slows||(data.slows=[])
            const last=rates.find(x=>x.value===amount)
            const until=this.world.time+seconds
            if(last)last.until=Math.max(last.until,until)
            else rates.push({value:amount,until})
        }
        const old=data.effects[kind]
        data.effects[kind]={until:Math.max(this.world.time+seconds,old?old.until:0),
            value:value==null?(kind==="slow"||kind==="armor" ? .5 : .6):value}
    }
    has(m:MonsterActor,key:string) {
        const data=this.get(m)
        return !!data && !!data.effects[key] && data.effects[key].until>this.world.time
    }
    factor(m:MonsterActor) {
        const data=this.get(m)
        if(!data)return 1
        const a=this.has(m,"weak")?1+data.effects.weak.value:1
        const b=this.has(m,"armor")?1-Math.min(.95,data.effects.armor.value):1
        return a*b
    }
    move(m:MonsterActor,speed:number,dt:number):cc.Vec2 {
        const data=this.get(m)
        if(!data||m.isDead||data.docked)return null
        const opacity=this.has(m,"blind")?95:data.opacity
        if(m.node.opacity!==opacity)m.node.opacity=opacity
        if(this.has(m,"freeze")||this.has(m,"brace"))return null
        if(this.has(m,"slow")){
            let slow=0
            for(const entry of data.slows)if(entry.until>this.world.time)slow=Math.max(slow,entry.value)
            speed*=Math.max(.05,1-slow)
        }
        if(this.has(m,"shallows"))speed*=.62
        if(this.has(m,"haste"))speed*=1+data.effects.haste.value
        data.along=Math.max(0,data.along+speed*dt)
        if(data.along>=this.tracks.get(data.path).length) {
            m.node.opacity=data.opacity
            data.along=this.tracks.get(data.path).length
            data.docked=true
            this.arrived(m,data.spec)
            return this.plot(data.path,data.along)
        }
        return this.plot(data.path,data.along)
    }

    dispose() {
        this.tracks.clear()
    }
}
