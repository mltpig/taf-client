import {tables} from "./ModuTables"
import {heartShape} from "./BrushGlyph"
import {picture,box} from "./BrushUi"
import { UI_ZORDER } from "../../../framework/utils/Enumer"

type Point = {x:number,y:number}
type Route = {points:Point[],at:number[],length:number}
const ink=0x171c21, wood=0x4c2c20, gold=0xffb534, light=0xfff4be, red=0xc42618
const left=-711, right=275, bottom=-218, top=266
const clamp=(v:number,lo=0,hi=1)=>Math.max(lo,Math.min(v,hi))
const tint=new cc.Color()
function color(hex:number,alpha=255) {
    tint.r=hex>>16;tint.g=hex>>8&255;tint.b=hex&255;tint.a=Math.round(clamp(alpha,0,255))
    return tint
}
function layer(parent:cc.Node,name:string,z=0) {
    const n=new cc.Node(name)
    parent.addChild(n,z)
    const g=n.addComponent(cc.Graphics)
    g.lineJoin=cc.Graphics.LineJoin.BEVEL
    return g
}
function path(g:cc.Graphics,p:number[],c:number,a=255,w=0) {
    g.moveTo(p[0],p[1])
    for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1])
    if(w){g.strokeColor=color(c,a);g.lineWidth=w;g.stroke()}
    else {g.close();g.fillColor=color(c,a);g.fill()}
}
function oval(g:cc.Graphics,x:number,y:number,w:number,h:number,c:number,a=255) {
    g.fillColor=color(c,a);g.ellipse(x,y,w,h);g.fill()
}
function gleam(g:cc.Graphics,x:number,y:number,r:number,c:number,alpha:number) {
    for(let i=8;i>0;i--)oval(g,x,y,r*i/8,r*i/8,c,(10-i)*alpha)
}

// The approach signs share the lamp's palette, geometry and Canvas coordinates.
export { layer, path, oval, ink, red, light, clamp }

// All points are in battle Canvas space. Only the boat and its fittings rock with the tide.
export default class BrushLamp {
    private river:cc.Node
    private ferry:cc.Node
    private lamp:cc.Node
    private halo:cc.Node
    private reflection:cc.Node
    private shine:cc.Node
    private wick:Point
    private ticket:cc.Graphics
    private guide:cc.Graphics
    private warning:cc.Graphics
    private gauge:cc.Graphics
    private spray:cc.Graphics
    private stains:cc.Graphics[]=[]
    private lanes:Route[]=[]
    private time=0
    private intro=0
    private life=tables.progression.life
    private ropes=0
    private steadyLights=-1
    private last:cc.Node=null
    private from:Point
    private flash=0
    private burst:Point
    private hue=gold
    private shut=false
    private ending:cc.Tween=null

    hide(){this.river.active=this.warning.node.active=false}
    constructor(canvas:cc.Node,chapter:number,private boat:cc.Vec2) {
        this.river=new cc.Node("FerryWater")
        canvas.addChild(this.river,UI_ZORDER.hitDownZoder-4)
        this.guide=layer(this.river,"Passage")
        // Hull, lantern and reflection share the same transform and waterline.
        // Only the art mirrors at Letter Shoal. The boarding coordinate never moves.
        this.ferry=box(this.river,"Homeward",boat.x,boat.y,0,0)
        const row=tables.chapters[chapter-1]
        const scale=row.boatScale
        const dir=row.boatFacing
        this.ferry.setScale(dir*scale,scale)
        this.wick={x:boat.x-71*dir*scale,y:boat.y+15*scale}
        this.reflection=picture(this.ferry,"inkScroll/pixelHull",11,-46,222,35)
        this.reflection.scaleY=-1
        this.reflection.opacity=56
        const hull=picture(this.ferry,"inkScroll/pixelHull",11,13,222,90)
        if(row.boatTint)hull.color=new cc.Color().fromHEX("#"+row.boatTint)
        this.ticket=layer(this.ferry,"PassageStub")
        this.ticket.node.setPosition(-39,2)
        this.drawTicket(false)
        this.lamp=box(this.ferry,"Lantern",-71,39,0,0)
        const glow=layer(this.lamp,"Aureole")
        this.halo=glow.node
        this.halo.y=-24
        gleam(glow,0,0,43,gold,6)
        picture(this.lamp,"inkScroll/pixelLamp",0,-24,28,48)
        this.waterline()
        this.warning=layer(canvas,"Boarding",UI_ZORDER.flyZoder+1)
        this.gauge=layer(this.warning.node,"SixLights")
        this.spray=layer(this.warning.node,"Embers")
        this.from={x:boat.x-75,y:boat.y}
        this.tick(0,6,null,0,0,0)
    }

    // Taper the reflection strokes into the water. Their one shared mesh
    // drifts independently from the ferry, with no per-frame path rebuild.
    private waterline(){
        const g=layer(this.ferry,"Glints")
        this.shine=g.node
        const stroke=(x:number,y:number,w:number,h:number,hue:number,alpha:number)=>{
            path(g,[x-w,y,x-w*.22,y+h,x+w,y+h*.16,x+w*.17,y-h*.73],hue,alpha)
        }
        oval(g,3,-29,93,3.8,ink,57)
        for(let i=0;i<12;i++){
            const y=-28-i*3,x=-71+Math.sin(13*i)*6
            const w=4+(12-i)*(1+.5*Math.cos(i*4))
            stroke(x,y,w,1.65-.075*i,i%3?gold:light,246-i*17)
            stroke(Math.sin(i*7)*65,y+1,28-i,1.1,i%2?ink:light,104-i*6)
        }
    }

    private drawTicket(full:boolean) {
        const g=this.ticket
        g.clear()
        path(g,[0,0,0,-4],red,255,1.8)
        path(g,[-6,-4,6,-4,6,-21,2,-18,-2,-21,-6,-19],wood)
        path(g,[-5,-5,5,-5,5,-19,2,-17,-2,-20,-5,-18],light)
        path(g,[-3,-7,3,-7,3,-13,-3,-13],red)
        path(g,[0,-8,0,-12],light,255,1)
        if(full){
            path(g,[-5,-18,-2,-20,2,-17,5,-19,5,-29,-5,-29],light)
            for(let i=0;i<3;i++)path(g,[-3,-21-2*i,3,-21-2*i],wood,220,1)
        }
    }

    routes(paths:cc.Vec2[][]):void {
        if(this.shut||this.ending)return
        this.intro=0
        this.lanes=paths.filter(p=>p.length>0).map(pts=>{
            const points:Point[]=pts.map(p=>({x:p.x,y:p.y}))
            const end=points[points.length-1], b=this.boat
            points.push({x:b.x+(end.x<b.x?-65:65),y:b.y-8})
            const at=[0]
            for(let i=1;i<points.length;i++)at.push(at[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y))
            return {points,at,length:at[at.length-1]}
        })
    }

    // Reuse the approach guide during deployment. Its geometry is read-only.
    showCoverage(covered:((p:Point)=>boolean)|null){
        const g=this.guide
        this.intro=3.6
        g.clear()
        if(!covered)return
        const laneColor=(p:Point)=>covered(p)?0x126e65:0x93402b
        for(const {points,at} of this.lanes){
            let arrow=208
            // The last point is the decorative line between the gangway and the hull.
            for(let i=1;i<points.length-1;i++){
                const a=points[i-1],b=points[i],d=at[i]-at[i-1]
                if(d<.1)continue
                const u=(b.x-a.x)/d,v=(b.y-a.y)/d
                const steps=Math.ceil(d/14)
                let start=0,last=0
                path(g,[a.x,a.y,b.x,b.y],light,98,3.9)
                for(let j=0;j<steps;j++){
                    const mid=(j+.5)*d/steps
                    const c=laneColor({x:a.x+u*mid,y:a.y+v*mid})
                    if(j&&c!==last){
                        const end=j*d/steps
                        path(g,[a.x+start*u,a.y+start*v,a.x+end*u,a.y+end*v],last,152,2.3)
                        start=end
                    }
                    last=c
                }
                path(g,[a.x+start*u,a.y+start*v,b.x,b.y],last,152,2.3)
                for(;arrow<=d;arrow+=350){
                    const x=a.x+u*arrow,y=a.y+v*arrow
                    path(g,[x+8*u,y+8*v,x-7*u-5*v,y-7*v+5*u,x-3*u,y-3*v,x-7*u+5*v,y-7*v-5*u],laneColor({x,y}),181)
                }
                arrow-=d
            }
        }
    }

    private trace(dt:number) {
        if(!this.lanes.length||this.intro>=3.6)return
        const g=this.guide
        this.intro+=dt
        g.clear()
        if(this.intro>=3.6)return
        this.lanes.forEach((l,index)=>{
            const t=clamp((this.intro-.12*(index%3))/2.65)
            const fade=clamp((3.6-this.intro)*1.55)
            const head=l.length*t,tail=Math.max(0,head-162)
            let x=l.points[0].x,y=l.points[0].y
            for(let i=1;i<l.points.length&&l.at[i-1]<head;i++){
                if(l.at[i]<=tail)continue
                const a=l.points[i-1],b=l.points[i]
                const d=l.at[i]-l.at[i-1]||1
                const k=clamp((head-l.at[i-1])/d),start=clamp((tail-l.at[i-1])/d)
                const ax=a.x+(b.x-a.x)*start,ay=a.y+(b.y-a.y)*start
                x=a.x+(b.x-a.x)*k;y=a.y+(b.y-a.y)*k
                const alpha=fade*clamp(1-(head-l.at[i])/162)
                path(g,[ax,ay,x,y],light,154*alpha,4)
                const u=x-ax,v=y-ay,n=1/Math.max(1,Math.hypot(u,v))
                const rx=-v*n,ry=u*n
                path(g,[ax,ay,x+rx*1.7,y+ry*1.7,x-rx,y-ry],red,185*alpha)
                path(g,[ax+rx*2,ay+ry*2,x+rx*2,y+ry*2],red,111*alpha,.8)
                if(k<1){
                    path(g,[x+u*n*12,y+v*n*12,x-u*n*8+rx*6,y-v*n*8+ry*6,x-u*n*4,y-v*n*4,x-u*n*8-rx*6,y-v*n*8-ry*6],red,248*fade)
                }
            }
            oval(g,x,y,6,5,light,197*fade)
            oval(g,x,y,4.5,4,red,255*fade)
        })
    }

    private lantern() {
        const t=this.time,lit=this.life>0
        const pulse=.5+.5*Math.sin(t*(this.life<=2?8:3))
        this.lamp.angle=4*Math.sin(t*1.7)
        this.lamp.opacity=lit?255:52
        this.halo.active=this.shine.active=lit
        this.halo.scale=.92+pulse*.21
        this.halo.opacity=179+76*pulse
        this.shine.x=Math.sin(t*2)*4
        this.shine.scaleY=1+.025*Math.sin(t*2.3)
        this.shine.opacity=173+82*pulse
        this.reflection.x=11-2*Math.sin(t*2)
        this.reflection.y=-46+.7*Math.sin(t*2.3)
    }

    private lights(damage:number,p:number) {
        const steady=damage===0&&this.life>2
        if(steady&&this.steadyLights===this.life)return
        this.steadyLights=steady?this.life:-1
        const g=this.gauge
        g.clear()
        g.node.setPosition(this.boat.x,Math.min(top-14,this.boat.y+57))
        const danger=this.life<=2&&this.life>0
        const blink=.5+.5*Math.sin(this.time*10)
        if(danger)oval(g,0,0,66,17,red,75+65*blink)
        for(let i=0;i<tables.progression.life;i++){
            const x=(i-(tables.progression.life-1)/2)*20, lit=i<this.life, risk=lit&&i>=this.life-damage
            g.fillColor=color(ink)
            heartShape(g,x,.23)
            g.fillColor=color(lit?0xff6e55:0x536078,risk?135+120*blink:255)
            heartShape(g,x,.177)
            if(risk){
                path(g,[x-7,7,x+7,7,x+7,7-p*14,x-7,7-p*14],ink,117)
                path(g,[x-6,18,x,10,x+6,18],red)
                path(g,[x-4,5,x+4,-5],light,245,1.65)
            }
        }
    }

    private boarding(m:cc.Node,p:number,ropes:number) {
        const g=this.warning,b=this.boat
        const dx=m.x-b.x,dy=m.y-b.y,side=dx<0?-1:1
        const x=clamp(m.x,left+24,right-24)
        let y=Math.min(top-24,m.y+66)
        if(Math.abs(x-b.x)<82&&Math.abs(y-b.y-57)<35)y=clamp(b.y+90,bottom+25,top-22)
        const base=b.x+side*58
        for(let i=0;i<ropes;i++){
            const tx=base-i*side*33,ty=b.y-15+i*10
            const ax=m.x,ay=m.y+19+i*12
            const cx=(ax+tx)/2,cy=(ay+ty)/2-(1-p)*19
            const rope=[ax,ay,cx,cy,tx,ty]
            path(g,rope,light,242,7);path(g,rope,ink,255,5);path(g,rope,red,244,2)
            for(let j=1;j<7;j++){
                const k=j/7
                oval(g,ax+(tx-ax)*k,ay+(ty-ay)*k-(1-p)*19*(1-Math.abs(k*2-1)),2,2,light)
            }
            path(g,[tx,ty+11,tx,ty-6,tx-8,ty-1,tx-7,ty+3,tx-3,ty-1,tx,ty-5,tx+7,ty+2],ink,255,3)
        }
        if(!ropes){
            const a=Math.atan2(dy,dx)
            const r=24+8*p
            path(g,[m.x,m.y+10,m.x-Math.cos(a)*r,m.y+10-Math.sin(a)*r],red,194,3)
        }
        oval(g,x,y,21,21,light)
        oval(g,x,y,19.5,19.5,ink)
        oval(g,x,y,13,13,red)
        path(g,[x-6,y-17,x,y-28,x+6,y-17],red)
        // Same warning as the approach marker, now with time to impact.
        path(g,[x-3,y+9,x+3,y+9,x+1,y-2,x-1,y-2],light)
        oval(g,x,y-6,2,2,light)
        const arc:number[]=[]
        for(let i=0;i<=32;i++){
            const a=Math.PI*2*(p+(1-p)*i/32)
            arc.push(x+16.5*Math.sin(a),y+16.5*Math.cos(a))
        }
        if(p<.999)path(g,arc,p>.72?0xff4b27:gold,255,4)
    }

    private stain(index:number) {
        const g=layer(this.river,"InkTide",-1)
        this.stains.push(g)
        let d=Infinity,origin=this.from
        for(const lane of this.lanes){
            const end=lane.points[lane.points.length-2]
            const range=Math.hypot(end.x-this.from.x,end.y-this.from.y)
            if(range<d){d=range;origin=lane.points[0]}
        }
        const gaps=[origin.x-left,right-origin.x,top-origin.y,origin.y-bottom]
        const edge=gaps.indexOf(Math.min(...gaps)),vertical=edge<2
        const length=vertical?top-bottom:right-left
        const center=vertical?origin.y-bottom:origin.x-left
        const point=(s:number,h:number)=>vertical?[edge===0?left+h:right-h,bottom+s]:[left+s,edge===2?top-h:bottom+h]
        // Broken capillary edge. Seeded math keeps decoration off the battle RNG stream.
        for(let j=0;j<3;j++){
            const line=[...point(0,0),...point(length,0)]
            for(let i=100;i>=0;i--){
                const s=length*i/100
                const k=.35+.65*clamp(1-Math.abs(s-center)/230)
                const h=k*(19+index*7)*(1-.26*j)*(1+.25*Math.sin(i*.29+index)+.27*Math.cos(i*19+j))
                line.push(...point(s,h))
                if(i%4===2){
                    const q=point(s,h+4)
                    oval(g,q[0],q[1],2+i%3,2,ink,93)
                }
            }
            path(g,line,ink,58+j*42)
        }
        g.node.opacity=0
        cc.tween(g.node).to(.36,{opacity:255}).start()
    }

    private burstAt(x:number,y:number,hue:number) {
        this.burst={x,y};this.hue=hue;this.flash=.54
    }
    private particles(dt:number) {
        if(this.flash<=0)return
        this.flash=Math.max(0,this.flash-dt)
        const g=this.spray,t=1-this.flash/.54
        g.clear()
        if(t>=1)return
        const a=255*(1-t),c=this.hue
        const x=this.burst.x,y=this.burst.y
        oval(g,x,y,33*(1-t),26*(1-t),c,a*.7)
        for(let i=0;i<21;i++){
            const f=i*2.4,r=(16+i*2.3)*Math.sqrt(t),u=Math.cos(f),v=Math.sin(f)
            const X=x+r*u,Y=y+r*v+16*t-33*t*t
            path(g,[X,Y,X+3*v,Y-3*u,X+u*11,Y+v*11,X-2*v,Y+2*u],i%3?c:light,a)
        }
    }

    tick(dt:number,life:number,attacker:cc.Node|null,progress:number,damage:number,chains:number):void {
        if(this.shut||this.ending)return
        this.time+=dt
        // A practice run may start below full light, without a strike event.
        this.life=clamp(life,0,tables.progression.life)
        this.syncStains()
        this.trace(dt)
        const m=attacker&&cc.isValid(attacker,true)?attacker:null
        if(m||this.last)this.warning.clear()
        if(m){
            this.from.x=m.x
            this.from.y=m.y
            if(m===this.last&&chains<this.ropes)this.burstAt(this.boat.x+(m.x<this.boat.x?-43:43),this.boat.y,light)
            this.boarding(m,clamp(progress),chains)
        }
        if(!m&&this.ropes&&this.flash===0)this.burstAt(this.from.x,this.from.y+16,light)
        this.last=m
        this.ropes=m?chains:0
        const shake=this.hue===ink?this.flash:0
        this.ferry.y=this.boat.y+1.45*Math.sin(this.time*2.2)+shake*10*Math.sin(this.time*67)
        this.ferry.angle=.65*Math.sin(this.time*1.5)+shake*6*Math.sin(this.time*44)
        this.ticket.node.angle=11+9*Math.sin(this.time*3)
        this.lantern()
        this.lights(m?damage:0,clamp(progress))
        this.particles(dt)
    }

    strike(life:number):void {
        if(this.shut||this.ending)return
        this.life=clamp(life,0,tables.progression.life)
        this.burstAt(this.wick.x,this.wick.y,ink)
        this.tick(0,this.life,null,0,0,0)
    }
    private syncStains(){
        const lost=tables.progression.life-Math.round(this.life)
        while(this.stains.length<lost)this.stain(this.stains.length)
        while(this.stains.length>lost){
            const n=this.stains.pop().node
            cc.Tween.stopAllByTarget(n)
            cc.tween(n).to(.42,{opacity:0}).call(()=>n.destroy()).start()
        }
    }
    heal(life:number):void {
        if(this.shut||this.ending)return
        this.life=clamp(life,0,tables.progression.life)
        this.syncStains()
        this.burstAt(this.boat.x,this.boat.y+42,gold)
        this.lights(0,0)
    }

    finish(win:boolean):void {
        if(this.shut||this.ending)return
        this.tick(0,win?this.life:0,null,0,0,0)
        this.guide.clear()
        this.gauge.node.active=false
        const g=this.warning
        if(win)this.drawTicket(true)
        // The simulation is already paused at settlement. Run only the end wash on director time.
        this.ending=cc.tween({phase:0}).to(1.2,{phase:1},{progress:(_a,_b,_c,t:number)=>{
            if(this.shut||!cc.isValid(g,true))return t
            g.clear()
            const k=clamp((t-.1)*1.25)
            this.particles(Math.max(0,(t-_c)*1.2))
            if(win){
                gleam(g,this.wick.x,this.wick.y,42+205*k,light,6*(1-k)+1)
                for(let i=0;i<16;i++){
                    const x=this.boat.x+Math.sin(i*5+t)*70,y=this.boat.y+(30+i*6)*k
                    path(g,[x-2,y,x,y+6,x+3,y+2,x,y-4],gold,240*(1-k))
                }
            }else {
                for(let i=0;i<3;i++){
                    const h=clamp(k*1.35-i*.12)
                    const line=[left,bottom,right,bottom]
                    for(let j=64;j>=0;j--)line.push(left+986*j/64,bottom+h*(top-bottom)+(Math.sin(j*.4)+Math.sin(j*6.9))*70*h*(1-h))
                    if(h>0)path(g,line,ink,105+i*22)
                }
            }
            return t
        }}).start()
    }

    dispose():void {
        if(this.shut)return
        this.shut=true
        if(this.ending)this.ending.stop()
        for(const n of [this.river,this.warning.node])if(cc.isValid(n,true))n.destroy()
        this.last=null
        this.stains.length=this.lanes.length=0
    }
}
