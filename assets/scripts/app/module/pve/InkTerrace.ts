import {tables} from "./ModuTables"
import type HeroActor from "../../model/hero/HeroActor"
import type MonsterActor from "../../model/monster/MonsterActor"
import type FightManager from "../../model/FightManager"
import type MapView from "./MapView"
import { inkBones } from "../../model/hero/InkBones"
import { brushHeroZoom } from "../../model/hero/InkCast"
import Contants from "../../other/Contants"

// The route, collision bodies, placement and aiming all keep their original
// coordinates. Only the painted surfaces converge slightly towards the horizon.
const pitch=.00024
const side=Contants.MAP_LEN
// Keep the reference formation size at every seat, independent of depth or neighbours.
const brushBodyScale=.628

const stone=(hex:string)=>new cc.Color().fromHEX("#"+hex)
const far=(y:number)=>Math.max(0,Math.min(1,(y+157)/375))
const perspective=(y:number)=>1.052-.1*far(y)
// Taper the lift near the top edge so two neighbouring rows keep their separation.
const heroLift=(y:number)=>Math.min(31*perspective(y),Math.max(0,(232-y)*.25))
type Actor=HeroActor|MonsterActor
type Foot={body:cc.Node,badge:cc.Node,strip:cc.Node,ready:cc.Node,mark?:HeroMark}
type Shadow={shade:cc.Node,platform?:cc.Node}

// The standard bar still owns progress and visibility. Draw a shallow half
// ellipse across the feet, leaving the middle of the next row clear.
class HeroMark {
    private gauge:cc.ProgressBar
    private ink:cc.Graphics
    private last=-1

    constructor(private badge:cc.Node,private strip:cc.Node){
        this.gauge=strip.getComponent(cc.ProgressBar)
        strip.getComponent(cc.Sprite).enabled=false
        this.gauge.barSprite.enabled=false
        strip.skewX=0
        strip.opacity=255
        const mark=new cc.Node("FootSeal")
        strip.addChild(mark)
        this.ink=mark.addComponent(cc.Graphics)
        badge.zIndex=2
        badge.color=stone("fff3d2")
        badge.getComponent(cc.LabelOutline).enabled=false
        const label=badge.getComponent(cc.Label)
        label.fontSize=label.lineHeight=32
        badge.scale=.45
    }

    place(dx:number,y:number,extra:number){
        this.strip.setPosition(dx,y-this.strip.parent.y)
        this.ink.node.scaleY=extra
        this.badge.setPosition(dx-25,y)
        this.badge.scaleY=.45*extra
        const step=Math.floor(this.gauge.progress*100)
        if(step===this.last)return
        this.last=step
        const g=this.ink
        g.clear()
        g.fillColor=stone("aa3927")
        g.roundRect(-33,-8,16,16,3)
        g.fill()
        g.strokeColor=stone("ffe4a6")
        g.lineWidth=1
        g.roundRect(-33,-8,16,16,3)
        g.stroke()
        g.lineCap=cc.Graphics.LineCap.ROUND
        if(step===100){
            this.arc(1,9,cc.color(255,200,82,90))
            this.arc(1,6,stone("ffdb83"))
        }
        this.arc(1,4,stone("283e39"))
        if(step)this.arc(step/100,2.5,stone(step===100?"ffefb3":"50dabe"))
    }

    private arc(part:number,width:number,color:cc.Color){
        const g=this.ink
        g.lineWidth=width
        g.strokeColor=color
        g.moveTo(-11,3)
        const count=Math.ceil(part*24)
        for(let i=1;i<=count;i++){
            const angle=Math.PI*part*i/count
            g.lineTo(7-18*Math.cos(angle),3-7*Math.sin(angle))
        }
        g.stroke()
    }
}

// A tap can land on the puppet or its footing. The raised drawing never
// changes a collider or the position used to calculate range and damage.
export function figureDistance2(n:cc.Node,p:cc.Vec2){
    const dx=p.x-n.x,dy=p.y-n.y
    const body=n.getChildByName("headIcon")
    const feet=dx*dx+dy*dy
    if(!body||!body.active)return feet
    return Math.min(feet,(dx-body.x)**2+(dy-body.y)**2)
}

function variation(i:number){
    let h=Math.imul(i^(i>>>16),0x45d9f3b)
    h=Math.imul(h^(h>>>16),0x45d9f3b)
    return (h^(h>>>16))>>>0
}

function sprite(parent:cc.Node,name:string,frame:cc.SpriteFrame,x:number,y:number,w:number,h:number,z=0){
    const n=new cc.Node(name)
    parent.addChild(n,z)
    const art=n.addComponent(cc.Sprite)
    art.sizeMode=cc.Sprite.SizeMode.CUSTOM
    art.spriteFrame=frame
    n.setPosition(x,y)
    n.setContentSize(w,h)
    return n
}

/** One painted atlas shared by the roadway, exposed stone sides, water and feet. */
export default class InkTerrace {
    private tiles:cc.SpriteFrame[]=[]
    private stones=new Set<number>()
    private feet=new WeakMap<cc.Node,Foot>()
    private shade:cc.Node
    private wash:cc.Node
    private ground:cc.Node
    private color:cc.Color
    private marks:Shadow[]=[]
    private used=0
    private firstX=0
    private firstY=0
    private light=false

    constructor(private fm:FightManager,private grid:cc.Node,view:MapView,chapter:number,sheet:cc.Texture2D){
        this.color=stone(tables.chapters[chapter-1].tint)
        for(let k=0;k<20;k++)this.tiles.push(new cc.SpriteFrame(sheet,cc.rect(k%4*196+2,Math.floor(k/4)*196+2,192,192)))
        this.wash=new cc.Node("StoneWater")
        this.shade=new cc.Node("StoneShadows")
        this.ground=new cc.Node("Footprints")
        grid.parent.addChild(this.wash,-6)
        grid.parent.addChild(this.shade,-5)
        grid.parent.addChild(this.ground,-1)
        const water=sprite(this.wash,"Wash",this.tiles[17],-218,-22,1310,640)
        water.color=this.color
        water.opacity=tables.chapters[chapter-1].waterAlpha
        const boat=fm.brush?.harbor?.boat
        if(boat){
            const pool=sprite(this.wash,"Dock",this.tiles[17],boat.x,boat.y-9,305,153)
            pool.color=this.color
            pool.opacity=220
        }
        const seats=new Set(view.towers)
        const indices=new Set(view.roads.concat(view.towers))
        const first=fm.getCachPos(view.roads[0]??view.towers[0])
        this.firstX=first.x
        this.firstY=first.y
        indices.forEach(i=>{
            const p=fm.getCachPos(i)
            if(!this.dock(p,seats.has(i)))this.stones.add(this.at(p.x,p.y))
        })
        indices.forEach(i=>{
            const p=fm.getCachPos(i),seat=seats.has(i)
            const below=this.stones.has(this.at(p.x,p.y-side))
            const lift=seat?7:0
            const depth=below?lift:21+lift-7*far(p.y)
            const k=variation(i+chapter*197)
            const cell=new cc.Node(seat?"SeatCell":"RoadCell")
            grid.addChild(cell,Math.round(-p.y))
            cell.setPosition(p)
            cell.setContentSize(side,side)
            if(this.dock(p,seat)){
                const surf=sprite(cell,"Mooring",this.tiles[17],0,-5,113,92)
                surf.opacity=128
                surf.color=this.color
                return
            }
            const dx=this.inset(p.x,p.y),w=side*(1-pitch*(p.y-30))+1.44
            const toe=this.inset(p.x,p.y-side/2)
            const face=sprite(cell,"Stone",this.tiles[seat?8+(chapter-1)%4:(k%11<8?k%4:4+k%4)],dx,lift,w,side+1)
            face.skewX=-Math.atan((p.x+218)*pitch)*180/Math.PI
            face.color=this.color
            face.opacity=seat?238:Math.round(241-14*far(p.y))
            if(depth>0){
                const y=lift-side*.5
                const wall=sprite(cell,"StoneEdge",this.tiles[12+k%4],toe,y-depth*.5,w,depth+1,-1)
                wall.color=cc.color(this.color.r*.85,this.color.g*.91,this.color.b*.91)
                wall.opacity=below?202:242
                if(below){
                    const foot=sprite(cell,"Lip",this.tiles[19],toe,y-depth,w,9,-2)
                    foot.opacity=80
                }else{
                    const low=p.y+y-depth
                    const dark=sprite(this.shade,"Cast",this.tiles[19],p.x+toe+3,low+1,w+66,49)
                    dark.opacity=207
                    const wet=sprite(this.shade,"Waterline",this.tiles[16],p.x+toe,low-9,w+17,23)
                    wet.opacity=208
                    wet.color=this.color
                    if(k%2)wet.scaleX=-1
                }
            }
            if(!this.stones.has(this.at(p.x+side,p.y))){
                const sideShadow=sprite(this.shade,"Overhang",this.tiles[19],p.x+dx+side/2-2,p.y-9,26,side+23)
                sideShadow.opacity=83
            }
        })
    }

    // Only the unoccupied stones beneath the hull give way to water.
    // A berth is visual; never cut a tower or edit the route underneath it.
    private dock(p:cc.Vec2,seat:boolean){
        if(seat||!this.fm.brush?.harbor)return false
        const boat=this.fm.brush.boat
        return Math.abs(p.x-boat.x)<100&&Math.abs(p.y-boat.y)<51
    }
    private at(x:number,y:number){
        return Math.round((x-this.firstX)/side)*64+Math.round((y-this.firstY)/side)
    }
    private inset(x:number,y:number){return -(x+218)*(y-30)*pitch}

    // On plain paper, keep every cell visible without a large pool of colour.
    show(visible:boolean,painted:boolean){
        this.grid.active=this.shade.active=this.ground.active=visible
        this.wash.active=visible&&painted
        this.grid.opacity=painted?255:174
        this.shade.opacity=painted?255:142
        this.light=!painted
    }

    private foot(unit:Actor,hero:boolean){
        const n=unit.node
        let foot=this.feet.get(n)
        if(!foot){
            const body=n.getChildByName("headIcon")
            if(!body)return
            foot={body,badge:hero?n.getChildByName("heroIde"):null,ready:hero?n.getChildByName("skillIcon"):null,
                strip:hero?unit.bloodItem?.node.getChildByName("rageLoad"):null}
            if(this.fm.brush&&foot.badge&&foot.strip)foot.mark=new HeroMark(foot.badge,foot.strip)
            this.feet.set(n,foot)
        }
        const {body,badge,ready,strip}=foot
        if(!body.active||unit.isDead)return
        // All footprints are drawn together below the unit layer. Reuse them
        // even if a pooled actor is returned with an entirely different skin.
        let mark=this.marks[this.used++]
        if(!mark){
            mark={shade:sprite(this.ground,"FootShadow",this.tiles[18],0,0,74,25)}
            this.marks.push(mark)
        }
        const {shade}=mark
        shade.active=true
        const {x,y}=n
        const dx=this.inset(x,y)
        const factor=perspective(y)
        const brush=this.fm.brush
        const extra=brush ? brush.canvas.scaleX/brush.canvas.scaleY : 1
        const bar=unit.bloodItem?.node
        const scale=hero&&brush?brushBodyScale:factor
        let h=0
        if(hero){
            // Free deployment may leave the original tile footprint. A small
            // stepping stone follows that hero without adding a playable cell.
            const outside=brush?.rivers&&!this.stones.has(this.at(x,y))
            if(outside&&!mark.platform){
                const rock=mark.platform=sprite(this.ground,"Step",this.tiles[8],0,0,65,56,-3)
                rock.color=this.color
                sprite(rock,"Edge",this.tiles[13],0,-33,64,11,-1)
                sprite(rock,"Wake",this.tiles[18],2,-38,100,26,-2)
            }
            if(mark.platform){
                mark.platform.active=!!outside
                if(outside)mark.platform.setPosition(x+dx,y)
            }
            h=brush?heroLift(y):Math.min(18*factor,Math.max(0,232-y))
            if(ready&&ready.active)ready.setPosition(dx,h*.77)
            if(foot.mark){
                const halfHeight=body.height*brushHeroZoom*scale*.5
                foot.mark.place(dx,h-(halfHeight-1)*extra,extra)
            }else if(badge&&bar){
                const by=y< -174?h*2+10:-24
                badge.setPosition(-25+dx,by)
                if(strip)strip.setPosition(6+dx,by-bar.y)
            }
        }else{
            if(mark.platform)mark.platform.active=false
            const bones=inkBones[unit.pid]
            const zoom=brush?1.14:1
            const height=bones?Math.min(body.width*bones[1]/bones[0],body.height)*zoom:body.height
            h=Math.min(36,height*.35)*factor
            if(bar)bar.setPosition(dx,Math.min(253-y,h+height*factor*.5+5))
        }
        h=Math.min(h,Math.max(0,267-y-(hero?33:21)))
        body.setPosition(dx,h)
        // Cancel the board's vertical compression only once, after uniform zoom.
        body.setScale((body.scaleX<0?-1:1)*scale,scale*extra)
        shade.setPosition(x+dx+4,y-4)
        shade.setScale(scale*(hero?1:Math.min(1.4,body.width/67)),scale)
        shade.opacity=(this.light?141:211)*(n.opacity/255)
    }
    update(){
        if(!this.grid.activeInHierarchy)return
        const scene=this.fm.pveScene
        if(!scene)return
        this.used=0
        for(const h of scene.heros)if(h?.node?.active)this.foot(h,true)
        for(const m of scene.monsters)if(m?.node?.active)this.foot(m,false)
        for(let i=this.used;i<this.marks.length;i++){
            const m=this.marks[i]
            if(!m.shade.active)break
            m.shade.active=false
            if(m.platform)m.platform.active=false
        }
    }
    dispose(){
        for(const f of this.tiles)f.destroy()
        this.tiles=[]
    }
}
