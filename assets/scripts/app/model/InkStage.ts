import { Breath, Flow, School, projectile, score, trait } from "./InkBreath"
import InkTide, {TideKind} from "./InkTide"
import InkBlade from "./InkBlade"
import ActorBase from "./ActorBase"
import FlyItem from "../module/pve/FlyItem"
import InkResidue from "./InkResidue"
import InkWake from "./InkWake"
import InkSurface, {pigment} from "./InkSurface"
import InkContact from "./InkContact"
import InkHitSound from "./InkHitSound"
import { UI_ZORDER } from "../../framework/utils/Enumer"
import { DS } from "../other/Global"
import { BULLETTYPE, PVESTATE } from "../other/FightEnum"
import PlayerManager from "../manager/PlayerManager"
import FightManager from "./FightManager"

type Point = {x:number, y:number}
type Motion = {
    soft?:boolean, detail?:boolean, essential?:boolean, back?:boolean, delay?:number,
    paint?:TideKind, seed?:number, breath?:Breath, leader?:boolean,
    pivot?:number, drop?:boolean, dive?:boolean, arc?:number, taper?:boolean, draw?:boolean
}
const steady: Motion = {}
function family (id:number) {
    switch (Math.floor(id / 10)) {
        case 10004: case 10013: case 10040: return "wave"
        case 10006: case 10011: case 10060: return "fire"
        case 10008: case 10029: return "bolt"
        case 10027: return "wisp"
        case 10016: return "snow"
        case 10024: return "poison"
        case 10003: case 10015: case 10026: return "needle"
        case 10009: case 10012: case 10030: return "wash"
        default: return "flash"
    }
}

// Reuse the live data together with its sprite. Each entry is either in the
// active list or the idle stack, never both.
class Stroke {
    readonly node = new cc.Node()
    readonly sprite = this.node.addComponent(cc.Sprite)
    age: number; life: number; x: number; y: number
    dx: number; dy: number; scale: number; angle: number; turn: number
    alpha: number; motion: Motion

    constructor () { this.sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM }
}

class StrokePool {
    private idle: Stroke[] = []
    size () { return this.idle.length }
    get () { return this.idle.pop() || new Stroke() }
    put (stroke: Stroke) {
        stroke.node.removeFromParent(false)
        this.idle.push(stroke)
    }
    clear () {
        for (const a of this.idle) a.node.destroy()
        this.idle.length = 0
    }
}

// Uses the scene's clock. Positions are snapshots in Canvas coordinates, never
// references to a target that might have been recycled by the next frame.
@cc._decorator.ccclass
export default class InkStage extends cc.Component {
    fm: FightManager
    impacts?: InkHitSound
    onLoad () {
        if (cc.audioEngine && cc.AudioClip) this.impacts = new InkHitSound()
    }
    onDestroy () {
        this.impacts?.close()
    }
    atlas: cc.SpriteAtlas
    readonly surface = new InkSurface()
    readonly tide = new InkTide()
    readonly blade = new InkBlade()
    readonly residue = new InkResidue()
    private wake = new InkWake()
    private active: Stroke[] = []
    // Isolate frequently spawned children from the Canvas sibling sort.
    // Each layer has an identity transform, keeping physics in scene coordinates.
    private layers = new Map<number, cc.Node>()
    layer (order: number) {
        let group = this.layers.get(order)
        if (!group) {
            group = new cc.Node("InkLayer-" + order)
            this.node.addChild(group, order)
            this.layers.set(order, group)
        }
        return group
    }

    private pool = new StrokePool()
    private serial = 0
    private flowSerial = 0
    private jetPhase = 0
    private trails = 0
    private frost = 0
    private cuts = 0
    private clock = 0
    private hidden = false
    private contacts = new Map<cc.Node,InkContact>()
    private marks = new Map<cc.Node,{
        actor:ActorBase,seed:number,sprite:cc.Sprite,tail:cc.Sprite,stun:boolean
    }>()
    private rest = new Map<number,number>()
    private numbers: FlyItem[] = []

    get visible () {
        return !!this.atlas && !PlayerManager.isForbidEffect
    }

    // Keep each trail behind the contact plane. Recycled sprites always reset
    // their anchor, dimensions and opacity before they become visible again.
    private stroke (key: string, x: number, y: number, w: number, h: number,
                    life: number, angle = 0, turn = 0, dx = 0, dy = 0,
                    scale = .45, alpha = 255, motion: Motion = steady) {
        const limit = motion.detail ? 58 : motion.essential ? 96 : 84
        if (!this.visible || this.active.length >= limit) return
        const frame = this.tide.mask(key) || this.atlas.getSpriteFrame(key)
        if (!frame) return
        const stroke = this.pool.get()
        const {node, sprite} = stroke
        node.name = "ink-" + key
        sprite.spriteFrame = frame
        node.setAnchorPoint(.5,motion.pivot == null ? .5 : motion.pivot)
        node.setContentSize(w,h)
        node.setPosition(x,y)
        node.angle = angle
        node.scale = scale
        node.opacity = motion.delay || motion.soft ? 0 : alpha
        const order = motion.back ? UI_ZORDER.hitDownZoder :
            UI_ZORDER.hitUpZoder + (key === "star" || key === "flash" ? 3 : 1)
        this.layer(order).addChild(node)
        if (motion.paint!==undefined && !this.tide.bind(sprite,motion.paint,motion.seed || 0,motion.breath)) {
            this.pool.put(stroke)
            return
        }
        stroke.age=-(motion.delay || 0)
        stroke.life=life
        stroke.x=x
        stroke.y=y
        stroke.dx=dx
        stroke.dy=dy
        stroke.angle=angle
        stroke.turn=turn
        stroke.scale=scale
        stroke.alpha=alpha
        stroke.motion=motion
        this.active.push(stroke)
    }

    // Use a separate low-discrepancy sequence. Never advance the game's random
    // stream for debris, alternating cuts or any other visual decision.
    private scatter (key:string, p:Point, angle:number, count:number, reach:number, cone:number, lift:number) {
        if (this.active.length >= 56) return
        const seed=++this.serial
        // Detached vapour picks up the hue of the hit, never a solid chip.
        const fragment=key==="chip" ? "down" : key==="petal" ? "rouge" :
            key==="gold" ? "bloom" : key==="drops" ? "wisp" : key
        for (let i=0; i<count; i++) {
            const k=((seed*37 + 61*i)%101)/101
            const d=angle+cone*((i+.2+.6*k)/count-.5)
            const r=d*Math.PI/180
            const length=reach*(.52+k*.63)
            const w=(key==="petal"?10:7)+k*11
            this.stroke(fragment,p.x,p.y,w*1.73,w*1.06,.22+k*.19,d-45,(i%2?-1:1)*(40+k*135),
                Math.cos(r)*length,Math.sin(r)*length-lift*.44,.95,240,
                {detail:true,soft:true,delay:.016+k*.045,arc:lift*(.5+k),taper:true})
        }
    }

    prepare (id:number, p:Point, target:Point, lead:number) {
        if (!this.visible || !target || lead<=0 || this.active.length>38) return
        const r=Math.atan2(target.y-p.y,target.x-p.x)
        const dx=22*Math.cos(r), dy=22*Math.sin(r)
        const key=id===100101 ? "snow" : id===100021 ? "gold" : id===100171 ? "needle" : "star"
        this.stroke(key,p.x+dx*1.65,p.y+dy*1.65,22, key==="needle"?5:20,lead+.04,
            r*180/Math.PI,key==="needle"?0:48,-dx*.83,-dy*.83,.32,207,{detail:true,draw:true})
    }

    // A caster's seal, the trajectory, and a ground formation live in
    // different planes. Movement here never changes the actor or a collider.
    private circle (b:Breath,p:Point,span:number,life:number,seed:number,high=false) {
        const h=high ? span*.44 : span*.53
        this.stroke(b.key,p.x,p.y+(high ? 120 : -16),span,h,life,0,0,0,0,1,246,
            {paint:high ? TideKind.Wheel : TideKind.Formation,breath:b,seed,essential:b.major,back:true})
    }

    private veil (b:Breath,p:Point,dir:number,factor=1,back=false,delay=0) {
        const radius=b.size*factor
        const weapon=b.school===School.Sword
        const direct=weapon && b.owner!==10023 && b.owner!==10015 && b.owner!==10026
        const strike=b.school===School.Qi && (b.owner===10002 || b.owner===10004 ||
            b.owner===10007 || b.owner===10018 || b.owner===10031)
        const r=dir*Math.PI/180
        const len=strike ? b.drift*factor : 0
        const height=radius*(direct ? .71 : 1)
        const lift=b.motion===Flow.Leap ? radius*.19 : 0
        const spin=b.school===School.Array ? b.turn*.22 : 0
        this.stroke(b.key,p.x,p.y,radius,height,b.life,direct ? dir : 0,spin,
            Math.cos(r)*len,Math.sin(r)*len,.6,b.major ? 255 : 213,
            {paint:weapon ? TideKind.Jian : TideKind.Veil,breath:b,seed:(++this.flowSerial*2.37)%11,
                arc:lift,back,delay,essential:b.major,detail:!b.major})
    }

    private invoke (b:Breath,p:Point,dir:number,id:number) {
        if (!b.major && this.active.length>48) return
        const r=dir*Math.PI/180, dx=Math.cos(r),dy=Math.sin(r)
        if (id===100042 || id===100072) {
            const len=id===100042 ? 302 : 378
            this.stroke(b.key,p.x+dx*len*.38,p.y+dy*len*.38,len,188,.46,dir,0,0,0,1,250,
                {paint:TideKind.Wind,breath:b,seed:this.flowSerial++%9,essential:true,back:true})
        }
        if (id===100042 || id===100192) return
        if (b.major && b.school!==School.Sword && id!==100292 && id!==100112) {
            this.circle(b,p,b.school===School.Array ? 167 : 143,Math.min(.69,b.life+.12),b.cell)
        }
        const reach=b.school===School.Sword ? (b.major ? 41 : 20) : 0
        const size=b.major ? (id===100012 ? 1.17 : 1) : .82
        this.veil(b,{x:p.x+dx*reach,y:p.y+dy*reach},dir,size,true)
    }

    // Link only to the actual recipient, never a predicted ally.
    assist (id:number,p:Point,source?:Point) {
        const b=score(id)
        if (!b || !this.visible || !this.tide.flowing || this.active.length>70) return
        const dx=source ? p.x-source.x : 0, dy=source ? p.y-source.y : 0
        const distance=Math.sqrt(dx*dx+dy*dy)
        if (distance>36 && distance<=700 && id!==100152) {
            this.stroke(b.key,p.x-dx*.5,p.y-dy*.5,distance,Math.min(75,distance*.34),
                b.major ? .48 : .32,Math.atan2(dy,dx)*180/Math.PI,0,0,0,1,b.major ? 214 : 162,
                {paint:TideKind.Link,breath:b,seed:++this.flowSerial%11,back:true,detail:true})
        }
        if (distance>8 || !source) this.veil(b,p,90,b.major ? .56 : .72,true,.022)
    }

    traitCue (owner:number,p:Point) {
        const b=trait(owner)
        if (b && this.visible && this.tide.flowing && this.active.length<45) this.veil(b,p,90,.81,true)
    }

    private atmosphere (id:number,p:Point,radius:number,delay:number,duration:number) {
        const b=score(id)
        if (!b || !this.tide.flowing) return false
        const seed=++this.flowSerial%19
        switch(id) {
            case 100292:
                this.circle(b,p,Math.min(296,radius*1.85),.53,seed)
                this.stroke(b.key,p.x,p.y,222,370,delay+.18,0,0,0,0,1,255,
                    {paint:TideKind.Thunder,breath:b,seed,leader:true,pivot:.215,essential:true})
                break
            case 100061: case 100062: case 100601: {
                const big=id===100062
                const w=big ? Math.min(242,Math.max(140,radius*2)) : 106
                this.stroke(b.key,p.x,p.y-16,w,w*.77,Math.max(.36,duration+.13),0,0,0,0,1,255,
                    {paint:TideKind.Cinder,breath:b,seed,pivot:.27,back:true,essential:big})
                if (big) this.circle(b,p,w,Math.max(.45,duration+.09),seed)
                break
            }
            case 100101: case 100102: case 100162: {
                const big=id===100102 || id===100162
                this.stroke(b.key,p.x,p.y-12,big ? 154 : 98,big ? 232 : 141,
                    delay>0 ? delay/.52 : .35,0,0,0,0,1,252,
                    {paint:TideKind.Cold,breath:b,seed:delay>0 ? seed : -1-seed,pivot:.18,back:true,essential:big})
                if (id===100162) this.circle(b,p,153,.43,seed)
                break
            }
            case 100192:
                this.stroke(b.key,p.x,p.y-10,133,205,delay>0 ? delay/.36 : .29,0,0,0,0,1,249,
                    {paint:TideKind.Gilded,breath:b,seed,pivot:.18,back:true})
                break
            case 100042: case 100041:
                this.stroke(b.key,p.x,p.y,137,142,.276,0,0,0,0,1,243,
                    {paint:TideKind.Palm,breath:b,seed:seed+20,essential:true,back:true})
                break
            case 100112:
                this.circle(b,p,221,delay+.12,seed)
                this.stroke(b.key,p.x,p.y+24,108,132,delay+.08,0,0,0,0,1,255,
                    {paint:TideKind.Veil,breath:b,seed,essential:true})
                break
            case 100262: case 100271: case 100272:
                this.veil(b,p,0,id===100262 ? .84 : .64,true)
                break
            default:
                if (b.school===School.Array || id===100401)
                    this.circle(b,p,Math.min(199,Math.max(88,radius*1.78)),Math.max(.31,duration+.15),seed)
                else this.veil(b,p,0,.79,true)
        }
        return true
    }

    private animateArt (a:Stroke,t:number) {
        const m=a.motion
        if (m.paint===TideKind.Veil || m.paint===TideKind.Jian) {
            const reach=Math.min(1,t/.44)
            const travel=reach*reach*(3-2*reach)
            const snap=Math.min(1,t*4.2)
            const size=.65+.35*snap*(2-snap)+.054*Math.sin(3.14*travel)
            a.node.setPosition(a.x+a.dx*travel,a.y+a.dy*travel+(m.arc||0)*Math.sin(travel*Math.PI))
            a.node.angle=a.angle+a.turn*t
            a.node.scale=size
        } else if (m.paint===TideKind.Palm && m.seed<20) {
            const windup=Math.min(1,t/.14)
            const snap=Math.max(0,Math.min(1,(t-.14)/.36))
            const u=snap*snap*(3-2*snap)
            const slide=1.04*u-.04*windup
            a.node.setPosition(a.x+a.dx*slide,a.y+a.dy*slide+9*Math.sin(u*Math.PI))
            a.node.setScale(.61+.49*u,(a.dx<0 ? -1 : 1)*(.64+.47*u))
        } else if (m.paint===TideKind.Spirit) {
            const up=Math.min(1,t*6.)
            a.node.setPosition(a.x,a.y+34*up*(2-up)+Math.sin(t*29)*3)
        }
    }

    cast (id:number, caster:cc.Node, target:Point, rapid:boolean, data?:BULLETDATA) {
        if (!this.visible) return
        const {x,y}=caster
        const r=target ? Math.atan2(target.y-y,target.x-x) : 0
        const dir=r*180/Math.PI, dx=Math.cos(r), dy=Math.sin(r)
        const profile=score(id)
        if (profile && this.tide.flowing) {
            this.invoke(profile,caster,dir,id)
            return
        }
        if (this.tide.ready && (id===100042 || id===100072 || id===100102 || id===100172)) {
            const large=id===100042 || id===100072
            const len=large ? 469 : id===100102 ? 309 : 197
            const facing=target && Math.abs(target.x-x)+Math.abs(target.y-y)>16 ? r : (x<0 ? 0 : Math.PI)
            this.stroke("wave",x+Math.cos(facing)*len*.26,y+Math.sin(facing)*len*.26,
                len,large ? 238 : 173,large ? .83 : .57,facing*180/Math.PI,0,0,0,1,
                large ? 191 : 155,{back:true,essential:true,paint:TideKind.Wind,seed:this.clock%6})
            if (large && (id!==100072 || !this.tide.flowing)) {
                const range=target ? Math.min(459,Math.max(130,Math.sqrt((target.x-x)**2+(target.y-y)**2))) : 360
                this.stroke("lion",x,y,259,157,.69,facing*180/Math.PI,0,Math.cos(facing)*range,
                    Math.sin(facing)*range,1,255,{paint:TideKind.Lion,seed:this.clock%5,essential:true})
            }
        }
        switch(id % 900000000) {
            case 100012:
                this.stroke("wash",x,y,90,87,.34,dir,110,0,0,.75,186,{back:true})
                this.stroke("rouge",x,y,118,35,.24,dir+26,-39,dx*62,dy*62,.4,210,{essential:true,taper:true})
                this.stroke("white",x+dx*45,y+dy*45,153,9,.19,dir,0,dx*65,dy*65,.58,232,{taper:true})
                this.scatter("petal",caster,dir+180,4,62,96,32)
                break
            case 100022:
                this.stroke("ribbon",x,y,110,85,.46,32,210,0,14,.4,219,{back:true})
                this.stroke("wisp",x,y,115,69,.32,18,214,0,0,.33,218,{essential:true,soft:true})
                this.stroke("haze",x,y,117,93,.34,199,190,0,0,.46,181,{delay:.075,soft:true})
                this.scatter("gold",caster,90,5,54,155,24)
                break
            case 100021:
                if (rapid) {
                    this.stroke("wisp",x,y,87,77,.2,dir+105,105,dx*25,dy*25,.5,247,{soft:true})
                    this.stroke("fork",x,y,78,20,.16,dir+180,0,dx*38,dy*38,.4,170,{taper:true})
                }
                break
            case 100102:
                this.stroke("cool",x,y,95,95,.44,0,80,0,12,.45,145,{back:true,soft:true})
                this.stroke("rime",x,y+9,111,83,.54,-37,57,0,23,.19,218,{essential:true,draw:true,soft:true})
                this.scatter("petal",caster,90,6,68,185,30)
                break
            case 100172:
                this.stroke("cloud",x,y,94,94,.28,0,12,-dx*8,-dy*8,1,153,{back:true,taper:true,soft:true})
                this.stroke("bloom",x+dx*27,y+dy*27,72,61,.15,dir,12,0,0,1,211,{essential:true,soft:true})
                this.stroke("fork",x,y,135,50,.18,dir,0,dx*62,dy*62,.35,210,{taper:true})
                break
            case 100192:
                this.stroke("haze",x,y+8,116,101,.42,0,58,0,0,.39,214,{back:true,soft:true})
                this.stroke("needle",x,y,149,13,.3,90,0,0,99,.35,235,{taper:true})
                break
            default:
                if (!data || data.skillType===3 || (profile && this.tide.flowing)) return
                if (!data.atk) {
                    if (data.skillType===2) this.stroke("aura",x,y,52,72,.4,0,0,0,22,.4,210,{back:true})
                } else {
                    const wide=data.skillType===2
                    const key=family(id)
                    this.stroke(key,x+dx*14,y+dy*14,wide?85:41,wide?66:27,wide ? .26 : .14,
                        dir,wide?45:12,dx*18,dy*18,.36,200,{detail:!wide,back:true})
                }
        }
    }

    // A high lotus gate accompanies every pair of real frost drops.
    wheel (p:Point,index:number) {
        if (!this.visible || !this.tide.flowing) return
        this.circle(score(100102),p,179,.59,index*1.89,true)
    }

    meteor (start:Point,target:Point,index:number) {
        if (!this.visible || !this.tide.flowing || this.active.length>72) return
        const dx=target.x-start.x,dy=target.y-start.y
        const w=Math.sqrt(dx*dx+dy*dy)
        if (w<60) return
        const b=score(100192),dir=Math.atan2(dy,dx)*180/Math.PI
        if (index%6===0) this.stroke(b.key,start.x,start.y,132,114,.302,dir,0,dx*.92,dy*.92,1,255,
            {paint:TideKind.Palm,breath:b,seed:index,essential:true})
        if (index%3===0) this.stroke(b.key,start.x+dx*.5,start.y+dy*.5,w,70,.196,dir,0,0,0,1,238,
            {paint:TideKind.Comet,breath:b,seed:index,back:true})
    }

    summon (p:Point,duration=1.79) {
        if (!this.visible) return
        const b=score(100192)
        if (!this.tide.flowing) {
            this.stroke("guard",p.x,p.y+51,119,134,.56,0,0,0,0,1,239,{back:true,soft:true})
            return
        }
        // A single golden guardian sits behind the combatants. Its aura
        // and ground seal are independent of the fifteen real landing sites.
        this.stroke(b.key,p.x,p.y-17,279,135,duration,0,0,0,0,1,255,
            {paint:TideKind.Gate,breath:b,back:true,essential:true})
        this.stroke("guard",p.x,p.y+84,212,217,duration,0,0,0,0,1,248,
            {paint:TideKind.Spirit,breath:b,back:true,essential:true})
    }

    field (id:number, p:Point, radius:number, delay:number, duration=.25, damaging=true) {
        if (!damaging || !this.atlas) return false
        if (!this.visible) return true
        id %= 900000000
        const {x,y}=p
        // The legacy area loop resets mid-cut. Use a single sweep per pulse.
        if (id===100021 || this.atmosphere(id,p,radius,delay,duration)) return true
        if (id===100061 || id===100062 || id===100262) {
            const span=Math.max(68,Math.min(158,radius*1.42))
            const life=Math.max(.31,duration+.15)
            if (this.tide.ready && id!==100061) {
                this.stroke("fire",x,y-11,span*1.67,span*.94,life,0,0,0,0,1,251,
                    {paint:TideKind.Cinder,seed:this.clock%6,back:true,pivot:.29,essential:true})
            }
            this.stroke("haze",x,y,span*1.4,span*.87,life,6,15,0,14,.42,203,{soft:true,back:true})
            for (const side of [-1,1]) this.stroke("embers",x+side*span*.17,y-12,span*.54,span*.73,
                life*.68,side*-8,side*17,side*12,40,.34,196,{back:true,soft:true,delay:side>0 ? .064 : 0})
            this.stroke("motes",x,y,span,span,life+.16,0,20,0,29,.52,227,{soft:true,delay:.051,detail:true})
            return true
        }
        if (id===100102 || id===100101) {
            const side=++this.frost%2 ? -1 : 1
            this.stroke("rime",x,y,2.1*radius,1.55*radius,delay+.15,0,37,0,13,.52,186,{back:true,soft:true})
            this.stroke("down",x+side*23,y+110,46,109,delay+.13,side*-12,side*6,-side*23,-103,.46,197,
                {essential:true,dive:true,soft:true})
        } else if (id===100192) {
            this.stroke("filament",x,y+98,132,24,.21,-90,0,0,-82,.52,223,{dive:true,soft:true})
            this.stroke("haze",x,y+43,65,111,.31,0,0,0,-29,.73,176,{back:true,soft:true})
        } else {
            if (id===100162) this.wheel(p,this.frost++)
            // Footprint stays under the puppets. Actual bursts occur only
            // on the configured pulses and the damage paths below.
            const span=Math.min(214,Math.max(48,radius*1.58))
            const c=pigment(id)
            this.stroke(c.w===2 ? "rime" : c.w===3 ? "haze" : c.w===5 ? "pool" : "wash",
                x,y-6,span,span*.43,Math.max(.25,duration+.11),0,7,0,5,.37,163,{back:true,soft:true})
            if (delay>.1) this.stroke("motes",x,y,span*.73,span*.54,delay+.13,
                0,15,0,18,.8,186,{back:true,soft:true,detail:true})
        }
        return true
    }

    pulse (id:number,p:Point,last:boolean,rapid:boolean,finale:boolean) {
        if (!this.visible) return
        const {x,y}=p
        id %= 900000000
        const phase=score(id)
        if (this.tide.flowing && phase && id!==100292) {
            if (id===100021) {
                const side=++this.cuts%2 ? 1 : -1
                this.stroke(phase.key,x,y,rapid ? 146 : 115,103,rapid ? .147 : .19,side*29,0,0,0,1,252,
                    {paint:TideKind.Jian,breath:phase,seed:side,essential:true})
            } else if (id===100112 || id===100102 || id===100162 || id===100042 || id===100262 || id===100192) {
                const span=id===100112 ? 206 : finale ? 132 : 97
                this.stroke(phase.key,x,y,span,span,.212,90,0,0,0,1,233,
                    {paint:TideKind.Burst,breath:phase,seed:this.flowSerial%17,back:true})
            }
            return
        }
        switch (id) {
            case 100112:
                if (this.tide.flowing) this.atmosphere(100601,p,82,0,.37)
                this.scatter("gold",p,90,6,74,149,31)
                break
            case 100102: case 100101:
                this.stroke("rime",x,y+8,136,99,.39,0,13,0,20,.29,221,{soft:true,back:true})
                for (const side of [-1,1]) this.stroke("down",x+side*9,y-12,45,65,.32,
                    side*-18,side*-16,side*23,35,.18,214,{pivot:.08,soft:true,back:true})
                this.stroke("flurry",x,y,124,104,.43,0,29,0,19,.31,238,{soft:true,delay:.044})
                this.scatter("chip",p,90,finale?8:4,finale?85:50,155,35)
                if (finale && last) {
                    for (const side of [-1,1]) this.stroke("rime",x,y,86,102,.36,side*70,side*68,side*33,24,.44,255,{delay:.04})
                    this.scatter("petal",p,90,5,75,172,42)
                }
                break
            case 100021: {
                const side=++this.cuts%2 ? 1 : -1
                this.stroke("dry",x,y,102,24,rapid ? .19 : .25,side*31,side*21,side*17,8,.55,211,{soft:true,back:true})
                if (rapid) {
                    this.stroke("filament",x,y,143,32,.19,side*32,0,side*18,13,.63,244,{soft:true})
                    this.scatter("gold",p,side>0 ? 42 : 143,3,39,57,17)
                }
                break
            }
            case 100061: case 100062: case 100601:
                this.stroke("embers",x+13*Math.sin(this.clock*28),y-13,47,61,.27,
                    0,16,7,35,.27,219,{soft:true,back:true,detail:true})
                if (last) this.scatter("gold",p,90,5,67,152,27)
                break
            case 100241: case 100242:
                this.stroke("wash",x,y,137,59,.37,0,18,0,9,.4,148,{back:true,detail:true})
                break
            case 100262: case 100271: case 100272:
                this.scatter("drops",p,90,id===100262 ? 4 : 2,45,156,13)
                break
            case 100292: {
                const bolt=this.active.find(a=>a.motion.leader && a.x===x && a.y===y)
                if (bolt) {
                    bolt.motion.leader=false
                    bolt.life=.422
                    bolt.age=0
                } else if (this.tide.flowing) {
                    this.stroke(score(100292).key,x,y,222,370,.422,0,0,0,0,1,255,
                        {paint:TideKind.Thunder,breath:score(100292),seed:this.clock%6,pivot:.215,essential:true})
                }
                if (!this.tide.flowing) this.stroke("bolt",x,y+57,72,154,.22,0,0,0,-10,.88,238,{essential:true,soft:true})
                this.stroke("cool",x,y,137,54,.214,0,0,0,8,.38,237,{soft:true,essential:true})
                this.scatter("chip",p,90,4,77,97,39)
                this.scatter("gold",p,90,6,61,146,29)
                break
            }
            case 100192:
                this.stroke(last?"pool":"haze",x,y-9,last?127:90,59,.35,0,0,0,8,.31,221,{back:true,soft:true})
                if (!last) this.stroke("embers",x,y-5,72,53,.22,0,0,0,11,.39,207,{soft:true})
                if (!last) this.scatter("gold",p,90,3,50,144,28)
                if (finale && last) this.scatter("gold",p,90,7,79,165,31)
                break
        }
    }

    releaseContact (node: cc.Node) {
        this.surface.release(node)
        const response=this.contacts.get(node)
        if (!response) return
        response.clear()
        this.contacts.delete(node)
    }

    hit (id:number,p:cc.Node,heavy:boolean,direction=0,source?:Point) {
        id %= 900000000
        if (id===100192 || id===100102 || id===100101 || id===100292 || id===100291) direction=-90
        const vow=id===100022 && this.visible
        if (vow) heavy=true
        const dye=pigment(id)
        if (source && this.visible && (id===100012 || id===110005)) this.blade.touch(source)
        const side=(id===100021 ? this.cuts : this.serial)%2 ? 1 : -1
        const variation=((Math.floor(p.x*13 + p.y*31 + this.clock*97)%127)/127 + 1)%1
        const angle=direction+(id===100021 ? side*(23+variation*19) : id===100012 ? -13 : 0)
        const rad=angle*Math.PI/180, dx=Math.cos(rad),dy=Math.sin(rad)
        const head=p.getChildByName("headIcon")
        const art=head && head.getChildByName("inkRig")
        if (art && art.active) {
            let response=this.contacts.get(p)
            if (!response) {
                response=new InkContact(head,art)
                this.contacts.set(p,response)
            }
            response.push(direction,heavy,vow)
            if (this.visible) this.surface.start(p,art,dye,rad,heavy,variation)
        }
        if (!this.visible) return
        const cell=Math.floor(p.x/50)*128+Math.floor(p.y/50)
        const radius=head ? Math.max(12,Math.min(46,Math.min(head.width,head.height)*.42)) : 20
        const short=this.clock<(this.rest.get(cell)||0)
        if (!short) {
            this.rest.set(cell,this.clock+.08)
            this.wake.hit(p,rad,radius,dye,heavy,source,side,this.active.length>=61,variation)
            const b=score(id)
            if (id===100291 && this.tide.ready)
                this.stroke(b.key,p.x,p.y,112,205,.225,0,0,0,0,1,221,
                    {paint:TideKind.Thunder,breath:b,seed:-1-variation*9,pivot:.215,back:true})
            if (this.tide.flowing && this.active.length<58 && (heavy || id===100012 || id===100262)) {
                const art=b||projectile(id)||score(100051)
                const span=heavy ? 96 : 68
                this.stroke(art.key,p.x,p.y,span,span*.67,heavy ? .159 : .108,angle,0,0,0,1,206,
                    {paint:TideKind.Burst,breath:art,seed:variation*19,detail:true})
            }
        }
        if (short || this.active.length>=83) return
        if (this.tide.flowing) {
            this.scatter(dye.w===2 ? "chip" : dye.w===0 ? "petal" : "gold",p,
                dye.w===5 || dye.w===3 ? 90 : angle,heavy ? 4 : 2,heavy ? 55 : 35,90,11)
            return
        }
        const cold=dye.w===2 || dye.w===4
        const x=p.x-dx*radius*.68, y=p.y-dy*radius*.68
        const size=heavy ? 55 : 38
        // The incoming edge is covered by the silhouette. Ink and fragments
        // lift from the far side after the edge has crossed the painted body.
        this.stroke(cold?"cool":"bloom",x,y,size*1.2,size,.18,angle,0,dx*16,dy*16,.35,174,
            {soft:true,back:true,essential:true})
        const endX=p.x+dx*radius*.51, endY=p.y+dy*radius*.51
        this.stroke(cold?"rime":"cloud",endX,endY,size*1.46,size*.79,.31,angle,side*16,
            dx*29,dy*24+10,.34,158,{back:true,soft:true,delay:.026})
        this.stroke(cold?"down":id===100012?"rouge":"dry",endX,endY,size*1.15,size*.39,.24,
            angle,-side*14,dx*39,dy*32+8,.48,157,{soft:true,detail:true,delay:.053})
        if (dye.w===5 || dye.w===3) {
            this.scatter(cold?"chip":dye.w===3?"drops":"gold",p,90,heavy?4:2,heavy?53:38,145,24)
        } else {
            this.scatter(cold?"chip":id===100012?"petal":"drops",{x:endX,y:endY},
                angle,heavy?4:2,heavy?65:49,82,13)
        }
        if (heavy) {
            this.stroke("motes",endX,endY,68,48,.41,angle,19,dx*27,dy*22+14,.54,223,
                {soft:true,detail:true,back:true,delay:.055,arc:13})
        }
    }

    flight (id:number,p:Point,dir:number,age:number,child:cc.Node) {
        if (!this.visible) return
        id %= 900000000
        if (this.tide.sample(child,age)) {
            child.opacity=255*Math.min(1,age/.035)
            return
        }
        if (id===100012 || id===110005 || id===100172 || id===100171) {
            child.opacity=255*Math.min(1,age/.04)
            if (!this.blade.move(child,age)) this.wake.flight(this.node,id,p,dir*Math.PI/180,age)
        }
    }

    // An attached sprite travels with the original collider. Local -X is forward.
    dress (data: BULLETDATA, node: cc.Node) {
        if (!this.atlas) return false
        const id = +data.id % 900000000
        let key: string, w: number, h: number
        const b=this.tide.flowing ? projectile(id) : null
        const mask=this.tide.mask(b ? b.key : "jet")
        if (mask && this.tide.ready && (+data.atk>0 || id===100152) && data.speed<9000 &&
            (data.type===BULLETTYPE.one || data.type===BULLETTYPE.gun || data.type===BULLETTYPE.cell) &&
            parseInt(data.res)!==100012) {
            const sprite=node.getComponent(cc.Sprite)
            const wide=id===100172
            const mode=pigment(id).w
            sprite.sizeMode=cc.Sprite.SizeMode.CUSTOM
            sprite.spriteFrame=mask
            const flying=id===100262 || id===100409 || id===100302 || id===100071
            const slim=id===100031 || id===100032
            const w=wide ? 146 : flying ? 118 : id===100011 ? 105 : 81
            node.setContentSize(w,wide ? 46 : flying ? 69 : slim ? 22 : id===100011 ? 51 : 35)
            node.x=wide ? .45*w-100 : id===100011 || id===100171 ? .42*w : 11
            node.angle=180
            const hue=mode===2 || mode===4 || mode===5 ? 1 : id===100021 || mode===3 ? 2 : 0
            if (this.tide.bind(sprite,TideKind.Jet,hue+(++this.jetPhase%13)*.031,b)) return true
            node.x=0
            node.angle=180*data.res_dir
            sprite.sizeMode=cc.Sprite.SizeMode.TRIMMED
            sprite.spriteFrame=null
        }
        if (id === 100012 || parseInt(data.res) === 100012) {
            node.opacity=0
            node.getComponent(cc.Sprite).sizeMode=cc.Sprite.SizeMode.CUSTOM
            if (this.blade.bind(node,this.tide.sword,id===100012 ? 125 : 6)) return true
            key = "rouge"; w = 117; h = 27
            node.x = id===100012 ? -61 : 22
        } else if (id === 100172 || id === 100171) {
            node.opacity=0
            key = "arrow"; w = id === 100172 ? 56 : 48; h = w*.22
            node.x = id===100172 ? -77 : 0
        } else if (id === 100011 || id === 100021 || id === 100101) {
            key = id === 100011 ? "silk" : id === 100021 ? "sabre" : "frost"
            w = 51; h = id === 100011 ? 15 : 40
        } else if (parseInt(data.res) === 0 && data.atk > 0 &&
                   (data.type === BULLETTYPE.one || data.type === BULLETTYPE.cell) && data.speed < 9000) {
            key = "flare"; w = 43; h = 15
        } else return false
        const sp = node.getComponent(cc.Sprite)
        sp.sizeMode = cc.Sprite.SizeMode.CUSTOM
        sp.spriteFrame = this.atlas.getSpriteFrame(key)
        node.angle = key === "arrow" || key === "flare" || key === "rouge" ? 180 : 0
        node.setContentSize(w,h)
        return true
    }

    trail (id:number, p:Point, dir:number, dx:number, dy:number) {
        if (!this.visible || this.active.length>=65) return
        id %= 900000000
        const r=dir*Math.PI/180
        const nx=-Math.sin(r),ny=Math.cos(r)
        const lead=id===100012 ? 93 : id===100172 ? 72 : 0
        const x=p.x-dx*.5+ny*lead, y=p.y-dy*.5-nx*lead
        const len=Math.sqrt(dx*dx+dy*dy)
        if (id===100012 || id===110005) {
            const sway=Math.sin(this.clock*25)*9
            const side=++this.trails%2 ? 1 : -1
            const a=x+nx*side*28,b=y+ny*side*28
            this.stroke(id===100012 ? "silk" : "mist",a,b,len+49,9,.22,dir+side*15,side*9,
                nx*sway,ny*sway,1,110,{taper:true,back:true,soft:true})
            this.stroke("white",x+nx*9,y+ny*9,len+54,5,.16,dir+180,0,0,0,1,153,{taper:true,back:true})
            this.scatter(id===100012 ? "petal" : "chip",{x:a,y:b},dir+180,2,48,94,19)
        } else if (id===100172 || id===100171) {
            this.stroke("rouge",x,y,len+61,8,.17,dir,0,0,0,1,117,{taper:true,back:true,soft:true})
        } else {
            const key=id===100011?"bloodInk":id===100101?"mist":id===100021?"wisp":"cloud"
            this.stroke(key,x,y,len+32,id===100021?17:10,.16,dir,0,0,0,1,192,{detail:true,taper:true})
        }
    }

    bindBeam (id:number,node:cc.Node) {
        const b=projectile(id)
        if (!b || !this.tide.flowing) return false
        const sprite=node.getComponent(cc.Sprite)
        sprite.spriteFrame=this.tide.mask(b.key)
        sprite.sizeMode=cc.Sprite.SizeMode.CUSTOM
        sprite.type=cc.Sprite.Type.SIMPLE
        node.setContentSize(64,28)
        node.angle=0
        node.opacity=this.visible ? 255 : 0
        return this.tide.bind(sprite,TideKind.Beam,++this.flowSerial%11,b)
    }

    beam (from:Point,to:Point,width:number) {
        if (!this.visible) return
        const x=to.x-from.x, y=to.y-from.y
        const dir=Math.atan2(y,x)*180/Math.PI
        this.stroke("filament",from.x+x*.27,from.y+y*.27,
            Math.min(142,Math.sqrt(x*x+y*y)*.68),Math.max(7,width*.68),.13,
            dir,0,x*.65,y*.65,.74,224,{soft:true,detail:true,taper:true})
    }

    // BuffOwner owns the node and its lifetime. Slow and stun share the
    // same table resource, so read the active statuses on the next tick.
    mark (node:cc.Node) {
        if (!this.atlas || !node.parent) return false
        const actor=this.fm.getMonsters().find(m=>m.buffNode===node.parent)
        if (!actor) return false
        if (this.marks.has(node)) return true
        const sprite=node.getComponent(cc.Sprite) || node.addComponent(cc.Sprite)
        const child=new cc.Node("ink-mote")
        node.addChild(child)
        const tail=child.addComponent(cc.Sprite)
        sprite.sizeMode=tail.sizeMode=cc.Sprite.SizeMode.CUSTOM
        node.opacity=0
        this.marks.set(node,{actor,sprite,tail,seed:actor.node.x*.19+actor.node.y*.3,stun:null})
        return true
    }

    private updateMarks () {
        this.marks.forEach((mark,node)=>{
            const {actor,seed,sprite,tail}=mark
            if (!cc.isValid(node,true) || !cc.isValid(actor,true) || !node.parent || actor.buffNode!==node.parent) {
                this.marks.delete(node)
                return
            }
            if (!this.visible) {
                node.opacity=0
                return
            }
            const stun=actor._buffs.buffList.some(b=>+b.id===30046 || +b.id===30001)
            if (stun!==mark.stun) {
                mark.stun=stun
                sprite.spriteFrame=this.atlas.getSpriteFrame(stun ? "glint" : "cool")
                tail.spriteFrame=this.atlas.getSpriteFrame(stun ? "gold" : "flurry")
                node.setContentSize(stun ? 16 : 12,stun ? 14 : 16)
                tail.node.setContentSize(stun ? 11 : 33,stun ? 11 : 19)
            }
            const h=actor.node.getChildByName("headIcon")
            const radius=h ? Math.min(38,h.height*.36) : 20
            const t=this.clock*(stun ? 10.2 : 4.7)+seed
            const x=radius*(stun ? .62 : .78)*Math.cos(t)
            const y=(stun ? .77 : -.85)*radius
            const z=Math.sin(t)
            node.setPosition(x,y+3*z)
            tail.node.setPosition(-x*1.86,-5*z)
            node.opacity=186+54*z
            tail.node.opacity=180-65*z
            tail.node.angle=t*29
        })
    }

    trackNumber (item:FlyItem, word:string, crit:boolean, pos:Point, target?:ActorBase) {
        // Stagger the three flight paths independently for each target.
        let previous: FlyItem
        for (let i=this.numbers.length-1;i>=0;--i) {
            const prev=this.numbers[i]
            if (target ? prev.owner!==target.uid : prev.owner!=null || prev.x!==pos.x || prev.y!==pos.y) continue
            if (prev.age<.34) previous=prev
            break
        }
        const ceiling=this.node.convertToNodeSpaceAR(cc.v2(0,cc.winSize.height-85)).y
        item.show(word,crit,pos,target,previous,ceiling)
        this.numbers.push(item)
    }

    lateUpdate (dt: number) {
        if (!this.fm) return
        const paused = this.fm.isPause || this.fm.pveState !== PVESTATE.battle
        this.impacts?.tick(paused)
        if (this.fm.pveState === PVESTATE.ended) {
            if (this.active.length || this.numbers.length || this.pool.size() || this.contacts.size ||
                this.wake.pending || this.residue.pending || this.blade.pending || this.marks.size) this.flush()
            return
        }
        // Creator 2.4 scales scheduler animations but passes unscaled dt to
        // components. Match PveScene.updateMove's step for the painted strokes.
        const step = DS(this.fm.gameSpeed) / 60
        const clipStep = dt * cc.director.getScheduler().getTimeScale()
        if (this.hidden !== PlayerManager.isForbidEffect) {
            this.hidden = PlayerManager.isForbidEffect
            const alpha = this.hidden ? 0 : 255
            for (const b of this.fm.pveScene.bullets) b.aniNode.opacity = alpha
            for (const area of this.fm.pveScene.hurtRects) area.inkOpacity(alpha)
            for (const a of [...this.fm.getHeros(), ...this.fm.getMonsters()]) {
                if (a.effectNode) a.effectNode.opacity = alpha
                if (a.buffNode) a.buffNode.opacity = alpha
            }
        }
        if (!paused) {
            this.clock+=step
            if (this.contacts.size) this.contacts.forEach((response,node)=>{
                if (!response.advance(step)) this.releaseContact(node)
            })
        }
        if (this.marks.size) this.updateMarks()
        const visible = this.visible
        this.surface.tick(paused ? 0 : step,visible)
        this.wake.tick(this.node,paused ? 0 : step,visible)
        this.residue.tick(this.node,paused ? 0 : step,visible)
        if (this.numbers.length) {
            let first=this.numbers.length
            for (let i=first-1;i>=0;--i) {
                const item=this.numbers[i]
                if (!cc.isValid(item.node,true)) this.fm.flyNumber--
                else if (PlayerManager.isForbidNumber || (!paused && item.advance(clipStep))) {
                    this.fm.recycleInkNumber(item.node)
                } else this.numbers[--first]=item
            }
            if (first) this.numbers.splice(0,first)
        }
        // Compact surviving strokes in order. Keep the reverse release order
        // for the node pool without splicing the entire array for every death.
        let head = this.active.length
        for (let i=head-1; i>=0; --i) {
            const a = this.active[i]
            if (!paused) a.age += step
            const t = a.age/a.life
            if (t>=1 || !visible) {
                if (a.motion.paint!==undefined) this.tide.release(a.node)
                this.pool.put(a)
                continue
            }
            if (--head !== i) this.active[head] = a
            if (t<0) continue
            const m=a.motion
            if (m.paint!==undefined) {
                this.tide.sample(a.node,m.leader ? -1+Math.min(.999,t*1.73) : t)
                const rise=m.paint===TideKind.Burst ? .008 : m.paint===TideKind.Comet ? .011 :
                    m.paint===TideKind.Thunder || m.paint===TideKind.Spark || m.paint===TideKind.Gilded ||
                    (m.paint===TideKind.Cold && m.seed<0) ? .023 : .045
                const on=m.paint===TideKind.Thunder && !m.leader ? 1 : Math.min(1,a.age/rise)
                const off=Math.min(1,(1-t)*(m.paint===TideKind.Spirit || m.paint===TideKind.Gate ? 5.7 : 2.7))
                a.node.opacity=a.alpha*on*on*(3-2*on)*off*off*(3-2*off)
                if (m.breath) this.animateArt(a,t)
                else if (m.paint===TideKind.Wheel) {
                    const crest=Math.min(1,a.age/.30)
                    const up=t*t*(3-2*t)
                    const size=.39+.61*(1-(1-crest)**2)+.21*up
                    a.node.setPosition(a.x+a.dx*(up-.2)+6*Math.sin(t*7+m.seed),
                        a.y-34*(1-crest)**2+a.dy*up+6*Math.sin(t*9))
                    a.node.setScale(size,size)
                } else if (m.paint===TideKind.Lion || m.paint===TideKind.Palm) {
                    const u=1-(1-t)**2
                    a.node.setPosition(a.x+a.dx*u,a.y+a.dy*u+13*Math.sin(t*Math.PI))
                    const flip=m.paint===TideKind.Palm && a.dx<0 ? -1 : 1
                    a.node.setScale(.51+.65*u,flip*(.48+.68*u))
                } else if (m.paint===TideKind.Spirit) {
                    // Ground the figure first. Pivot the weapon at the grip
                    // and let its recovery lag slightly behind the shoulders.
                    const fall=Math.min(1,a.age/.116)
                    const age=Math.max(0,a.age-.116)
                    const recoil=Math.sin(age*38)*Math.exp(-age*13)
                    const lift=Math.sin(age*6)*3.8
                    const t1=Math.min(1,a.age/.142)
                    const strike=t1*t1*(3-2*t1)
                    const turn=.5-.5*Math.cos(4*Math.PI*age)
                    const x=a.x+4*strike+2.3*turn
                    a.node.setPosition(x,a.y+a.dy*fall*fall-9*recoil+lift)
                    a.node.angle=m.seed ? a.angle+a.turn*strike+turn*75-9*recoil : 3-7*strike+turn*6
                }
                continue
            }
            const u=1-(1-t)*(1-t)
            const travel=m.drop ? Math.min(1,t*4)**2 : m.dive ? Math.min(1,t*1.22)**2 : u
            const lift=m.arc ? m.arc*4*t*(1-t) : 0
            if (a.dx || a.dy || lift) a.node.setPosition(a.x+a.dx*travel,a.y+a.dy*travel+lift)
            if (a.turn) a.node.angle=a.angle+a.turn*(m.drop ? Math.min(1,Math.max(0,(t-.25)*3.7)) : u)
            const size=a.scale+(1-a.scale)*u
            a.node.setScale(m.draw ? size*(.22+.78*Math.min(1,t*4)) : size, m.taper ? size*(1-t*t) : size)
            if (m.soft) {
                // One to two frames to bloom, then a continuous fade into the paper.
                const peak=Math.min(.24,.035/a.life)
                const v=t<peak ? t/peak : (1-t)/(1-peak)
                a.node.opacity=a.alpha*v*v*(3-2*v)
            } else {
                a.node.opacity=a.alpha*Math.min(1,(1-t)*(m.drop || m.dive ? 5 : 1.85))
            }
        }
        if (head) {
            this.active.copyWithin(0,head)
            this.active.length -= head
        }
    }

    flush () {
        this.tide.clear()
        for (const a of this.active) if (cc.isValid(a.node,true)) a.node.destroy()
        for (const n of this.numbers) if (cc.isValid(n.node,true)) n.node.destroy()
        if (this.fm) this.fm.flyNumber = 0
        this.active.length = this.numbers.length = 0
        this.contacts.forEach(response=>response.clear())
        this.contacts.clear()
        this.marks.forEach((mark,node)=>{
            if (cc.isValid(node,true)) node.opacity=0
        })
        this.marks.clear()
        this.surface.clear()
        this.blade.clear()
        this.wake.clear()
        this.residue.clear()
        this.rest.clear()
        this.pool.clear()
    }

    close () {
        this.impacts?.close()
        this.flush()
        this.layers.clear()
        this.fm = null
        this.surface.effect = null
        this.tide.close()
        this.blade.effect = null
        this.atlas = null
    }
}
