import {bossForRegion,tables,uiCopy,formatCopy} from "./ModuTables"
import {jadeMilestone} from "./JadeService"
import { figureDistance2 } from "./InkTerrace"
import {school} from "./BrushSchools"
import { brushWash, glyph } from "./BrushGlyph"
import { hearts, waveTrail } from "./BrushSignals"
import {rankOf} from "./MartialKit"
import BrushScene from "./BrushScene"
import HuntOrders from "./HuntOrders"
import {battleButton} from "./BattleView"
import {TurnRail} from "./TurnRail"
import {portrait,towerPortrait} from "./AtlasUi"
import ShanhaiArt from "./ShanhaiArt"
import BrushSheets, {lines} from "./BrushSheets"
import { WAVES, pacts, trials } from "./BrushTypes"
import { box, button, picture, plaque, surface, text, theme } from "./BrushUi"
import { distance } from "./BrushField"
import HeroActor from "../../model/hero/HeroActor"
import HeroManager from "../../manager/HeroManager"
import { DS } from "../../other/Global"

const ivory="#FFF0CB",gold="#FFDB8A",ink="#182640",blood="#A7352F",jade="#21635E"
const mint="#7EE0C3",peach="#FF9578"
const color=(hex:string)=>new cc.Color().fromHEX(hex)

export function sealIcon(p:cc.Node,name:string,x:number,y:number,d:number,paint:string){
    const node=box(p,name,x,y,d,d)
    const g=node.addComponent(cc.Graphics)
    const r=d*.5
    g.fillColor=color(paint)
    g.circle(0,0,r);g.fill()
    g.lineWidth=Math.max(1.5,d*.026)
    g.strokeColor=color("#E7BD75")
    g.circle(0,0,r*.95);g.stroke()
    return node
}

// Keep the chapter and wave in exactly the same place when a camp closes.
export function chapterStrip(top:cc.Node,name:string,stage:string){
    const plate=box(top,name,0,0,408,76)
    plaque(plate,-13,0,382,76)
    const title=text(plate,stage,-102,12,151,30,gold,true)
    const wave=text(plate,"",43,12,130,26,ivory,true)
    const trail=waveTrail(plate,-34,-16)
    const crest=sealIcon(plate,"bossMark",157,0,80,blood)
    glyph(crest,"boss",0,0,48,gold)
    return {plate,title,wave,trail}
}

// A single sweep around each painted face replaces a separate progress rail.
function charge(row:cc.Node){
    const g=box(row,"charge",0,0,90,90).addComponent(cc.Graphics)
    let last=-1
    return (ratio:number)=>{
        const pct=Math.floor(Math.max(0,Math.min(1,ratio))*100)
        if(last===pct)return
        last=pct
        g.clear()
        if(!pct)return
        g.strokeColor=color(pct===100?gold:mint)
        g.lineWidth=6
        if(pct===100)g.circle(0,0,40)
        else g.arc(0,0,40,Math.PI/2,Math.PI*(.5-pct/50),false)
        g.stroke()
    }
}
const threats:Record<string,string>={boss:"boss",captain:"swords",charge:"speed",ward:"shield",coat:"shield",armor:"shield",drummer:"music",double:"team",crack:"crack",shears:"sword"}
const num="一二三四五六七八九"
const onPaper=(p:cc.Vec2)=>p.x>=-711&&p.x<=275&&p.y>=-229&&p.y<=277
function meter(p:cc.Node,x:number,y:number,w:number,paint="#FFAE5B",reverse=false) {
    const g=box(p,"meter",x,y,1,1).addComponent(cc.Graphics)
    let last=-1
    return (ratio:number)=>{
        const size=Math.round(w*Math.max(0,Math.min(ratio,1)))
        if(last===size)return
        last=size
        g.clear()
        if(!size)return
        g.fillColor=cc.color(29,40,64,155)
        g.roundRect(-w/2,-5,w,10,4)
        g.fill()
        g.fillColor=color(paint)
        g.roundRect(reverse?w/2-size:-w/2,-5,size,10,Math.min(4,size/2))
        g.fill()
    }
}
function set(l:cc.Label,s:string){if(l.string!==s)l.string=s}
function tone(l:cc.Label,color:string){l.node.color=new cc.Color().fromHEX(color)}
function press(b:cc.Button){
    b.target=b.node
    b.transition=cc.Button.Transition.SCALE
    b.zoomScale=.94
    b.duration=.075
}
type Tool={skill?:HeroActor, move?:HeroActor, shift?:HeroActor|true}

export default class BrushHud {
    private root:cc.Node
    private stageUI:()=>void
    private sheets:BrushSheets
    private trial=trials.find(r=>r.id===this.s.plan.trial)
    get sheet(){return this.sheets.sheet}
    private tool:Tool={}
    private guide:cc.Graphics
    private forecasting=false
    private objective:cc.Label
    private caption:cc.Label
    private callout:cc.Node
    private updates:(()=>void)[]=[]
    private tip=""
    private ttl=0
    private interval=0
    private count=0
    private touch:number=null
    private from:cc.Vec2
    private held=false
    private rangeTime=0

    private field:cc.Node
    private top:cc.Node
    private bottom:cc.Node
    private left:cc.Node
    private right:cc.Node
    private stock:cc.Node
    private clock:cc.Node
    private ribbon:cc.Node

    constructor(private s:BrushScene) {
        const r=this.root=box(s.screen,"BrushHud",0,0,1440,720)
        r.zIndex=26500
        this.sheets=new BrushSheets(s,r,()=>this.refresh())
        this.field=box(s.canvas,"brushInput",0,0,1,1)
        this.field.zIndex=26500
        if(s.plan.hunt){
            this.hunt()
            s.screen.on(cc.Node.EventType.SIZE_CHANGED,this.resize,this)
            this.resize()
            return
        }
        const board=box(this.field,"brushPaperTouch",-218,24,986,506)
        this.guide=box(this.field,"inkGuide",0,0,1,1).addComponent(cc.Graphics)
        this.wire(board)
        this.top=box(r,"battleHeader",0,0,1440,72)
        this.bottom=box(r,"rail",0,0,1440,92)
        this.left=box(this.bottom,"castWing",0,0,1,1)
        this.right=box(this.bottom,"actionWing",0,0,1,1)
        this.ribbon=box(r,"instruction",0,0,416,84)
        plaque(this.ribbon,0,0,416,84)
        this.caption=lines(this.ribbon,"",0,0,365,24,62,ivory)
        this.callout=glyph(this.ribbon,"target",-166,0,40,gold)
        this.header()
        this.warnings()
        this.party()
        if(s.rivers)this.order()
        this.controls()
        r.getComponentsInChildren(cc.Button).forEach(press)
        s.screen.on(cc.Node.EventType.SIZE_CHANGED,this.resize,this)
        this.resize()
        this.refresh()
    }

    // Combat fits in two shallow margins. Neither pan nor zoom of the paper
    // moves an equipped skill, and no control intersects either river bank.
    private resize(){
        const fit=this.root.scale=Math.min(cc.winSize.width/1440,cc.winSize.height/720)
        if(this.s.plan.hunt)return
        const width=cc.winSize.width/fit,height=cc.winSize.height/fit
        this.root.setContentSize(width,height)
        this.top.y=height/2-46
        this.top.width=this.bottom.width=width
        this.bottom.y=55-height/2
        this.ribbon.y=this.bottom.y
        this.left.x=-width/2
        this.right.x=width/2
        this.stock.x=-width/2+20
        this.clock.x=width/2-20
    }

    private hunt(){
        const s=this.s,c=uiCopy.Hunt,b=s.plan.hunt
        const p=box(this.root,"huntStatus",0,0,1440,720)
        const dark="#091D29",aqua="#80EAD2",red="#FF9A82",sand="#FFDD9C"
        const panel=(name:string,x:number,y:number,w:number,h:number)=>{
            const n=surface(p,x,y,w,h,dark,h/2,undefined,195)
            n.name=name
            return n
        }
        const left=panel("huntTeam",-441,306,438,74)
        const right=panel("huntBoss",441,306,438,74)
        glyph(left,"swords",-174,8,28,aqua)
        glyph(right,"boss",174,8,29,red)
        text(left,formatCopy(c.teamTitle,s.voyage.area.name,s.voyage.tier.name),-54,8,192,26,ivory,true,true)
        const number=text(left,"",123,8,130,24,aqua,true)
        const who=text(right,formatCopy(c.hpBoss,b.units.find(u=>u.id<0).name),37,8,220,26,ivory,true)
        who.horizontalAlign=cc.Label.HorizontalAlign.RIGHT
        const percent=text(right,"",-142,8,100,26,red,true)
        for(const wing of [left,right])surface(wing,0,-19,372,10,theme.deep,5)
        const friendly=meter(left,0,-19,372,aqua,true)
        const hostile=meter(right,0,-19,372,red)
        const order=panel("turnOrder",0,306,212,60)
        const clock=text(order,"",-34,0,118,31,sand,true)
        text(order,c.round,51,0,67,25,ivory,true)

        // Use the same signed queue as the duels. The raid reserves -1 for
        // every boss, so select the painting by the immutable encounter.
        const boss=bossForRegion(b.region)
        const rail=new TurnRail(p,(parent,id,size)=>{
            if(id>0)return portrait(parent,id,0,0,size)
            // TurnRail supplies a round clip. Offset wide silhouettes so the
            // fox, bird and bull show their face rather than their torso.
            const offset=boss.id===7?.35:boss.id===5||boss.id===6?.28:0
            const face=box(parent,"huntPortrait",size*offset,-size*.98,1,1)
            face.scale=size/(boss.id===1||boss.id===6?166:201)
            ShanhaiArt.raidPreview(face,boss.id).catch(()=>{
                if(cc.isValid(parent,true))glyph(parent,"boss",0,0,size*.74,red)
            })
        },id=>id>0)
        rail.node.x=-649

        const actions=box(p,"huntControls",0,0,1440,720)
        const compact=box(actions,"huntFocus",0,-304,490,70)
        const scenery=s.huntView.switcher(actions,-418,-304)
        const field=tables.field.find(row=>b.team.includes(row.id))
        const two=!!field
        surface(compact,0,0,two?530:382,70,dark,35,undefined,195)
        const acting=text(compact,"",two?-118:0,0,two?251:351,28,sand,true)
        acting.node.name="huntAction"
        const channel=two&&box(compact,"huntChannel",123,0,207,56)
        if(channel){
            surface(compact,13,0,2,36,theme.line,0)
            const label=text(channel,"",0,6,211,23,sand,true)
            surface(channel,0,-14,181,10,theme.deep,5)
            const progress=meter(channel,0,-14,181,aqua)
            this.updates.push(()=>{
                const frame=s.playback?.resolved?.frame
                const value=frame?.value[0]||0,cap=tables.channel[0].threshold
                const open=frame?.active.includes(field.id)||frame?.opened?.includes(field.id)
                progress(open?1:value/cap)
                set(label,open?formatCopy(uiCopy.Medium.opened,field.name):formatCopy(uiCopy.Medium.channeling,field.name,value,cap))
            })
        }
        // Expand the live damage readout in place of the move caption and
        // the scenery key. It stays clear of the nearest row of fighters.
        const details=box(actions,"huntDetails",-34,-302,940,92)
        details.active=false
        const report=battleButton(actions,"huntReport",-596,-304,146,()=>{
            if(this.sheet||s.ended||!s.started)return
            details.active=!details.active
            compact.active=scenery.active=!details.active
            set(toggle,details.active?c.fold:c.report)
            this.refresh()
        })
        glyph(report,"folio",-41,0,31,sand)
        const toggle=text(report,c.report,18,0,81,25,theme.white,true)
        const rate=battleButton(actions,"huntSpeed",505,-304,132,()=>{
            if(this.sheet||s.ended||!s.started)return
            s.speed=s.speed===1?2:s.speed===2?4:1
            set(speed,formatCopy(uiCopy.Shanhai.speed,s.speed))
        })
        glyph(rate,"speed",-35,0,34,sand)
        const speed=text(rate,formatCopy(uiCopy.Shanhai.speed,s.speed),16,0,80,24,theme.white,true)
        const pause=battleButton(this.root,"brushPause",629,-304,70,()=>{
            if(!this.sheet&&!s.ended&&s.started)this.sheets.pause()
        })
        glyph(pause,"pause",0,0,30,sand)

        const orders=b.strategy?new HuntOrders(p,b):undefined
        let last=-1
        this.stageUI=()=>{
            const log=s.playback
            if(!log)return
            orders?.tick(log)
            actions.active=!log.waiting
            p.opacity=Math.round(255*(1-log.blackout))
            p.active=log.blackout<1
            if(last===log.turn)return
            last=log.turn
            const ids:number[]=[]
            for(let i=last;i<b.events.length&&b.events[i].round===log.round;i++)ids.push(b.events[i].hero)
            rail.show(ids)
            const actor=log.current.hero
            const unit=log.fighters[actor].unit
            const move=log.current.kind==="ultimate"?unit.ultimate:
                tables.medium.find(h=>h.id===actor)?.normalName||uiCopy.Duel.basic
            set(acting,formatCopy(uiCopy.Medium.casting,unit.name,move))
            tone(acting,log.current.kind==="ultimate"?sand:actor>0?aqua:red)
            set(clock,formatCopy(c.roundCount,log.round,b.roundLimit))
        }
        const notice=b.spiritMax?panel("huntMeterNotice",317,241,540,38):undefined
        const trigger=notice&&text(notice,"",0,0,512,22,sand,true)
        // Show the actual first cast after its last bonus contact. A killing
        // blow can truncate the sequence before the configured beat count.
        const proc=b.spiritMax&&b.events.find(e=>e.hero>0&&e.hits.some(h=>h.kind==="jade"&&h.fx!=="echo"))
        if(b.tide){
            const tide=panel("huntTide",-317,241,540,38)
            const label=text(tide,"",0,0,512,22,ivory,true)
            const path=b.tide.path?.join("→")||c.tideNoPath
            const procAt=proc?.hits.filter(h=>h.kind==="jade"&&h.fx!=="echo").pop().at
            let caption=formatCopy(c.tideStart,b.tide.firstRound,path),until=Infinity
            let cursor=0
            this.updates.push(()=>{
                const log=s.playback
                if(!log)return
                while(cursor<=log.turn){
                    const e=b.events[cursor++]
                    if(!e.tide)continue
                    const id=e.hero>0?e.hero:e.target
                    caption=formatCopy(c["tide_"+e.tide.stage],log.fighters[id].unit.name,e.tide.pct||0)
                    if(e.tide.stage==="surge")until=e.end
                    else until=Infinity
                }
                const now=s.time*1000
                tide.active=now<until&&!(now>=procAt&&now<procAt+2700)
                if(tide.active)set(label,caption)
            })
        }
        if(proc){
            const actor=b.units.find(u=>u.id===proc.hero)
            const hits=proc.hits.filter(h=>h.kind==="jade"&&h.fx!=="echo")
            if(actor.jadeSet){
                const at=hits[hits.length-1].at
                const ribbon=panel("huntFirstChase",-317,241,540,38)
                ribbon.active=false
                text(ribbon,formatCopy(uiCopy.JadeJourney.live,actor.name,actor.jadeSet,hits.length,
                    hits.reduce((sum,h)=>sum+h.damage,0)),0,0,512,22,aqua,true)
                let observed=false
                this.updates.push(()=>{
                    ribbon.active=s.time*1000>=at&&s.time*1000<at+2700
                    if(!observed&&s.time*1000>=at){
                        observed=true
                        jadeMilestone("triggered")
                    }
                })
            }
        }
        const seats=b.team.map((id,i)=>{
            const step=details.width/b.team.length
            const n=box(details,"damage"+id,(i-(b.team.length-1)/2)*step,0,step-6,91)
            surface(n,0,0,n.width,n.height,dark,13,undefined,215)
            const icon=box(n,"anger",-51,0,84,84)
            icon.scale=.74
            portrait(icon,id,0,0,76)
            const arc=charge(icon)
            const name=text(n,b.units.find(u=>u.id===id).name,32,b.spiritMax?25:15,109,22,ivory,true)
            const label=text(n,"",32,b.spiritMax?0:-15,109,21,sand,true)
            const trait=b.spiritMax?text(n,"",32,-24,110,19,aqua,true):undefined
            if(trait)trait.node.name="huntMeter"+id
            return {n,arc,name,label,trait,id}
        })
        // Rows are recorded per cast by the server. Historical battles have
        // no snapshot and keep their original HUD.
        const spirit=tables.spirits.find(v=>v.id===b.spirit)
        let source:cc.Label,stacks:cc.Label,debuff:cc.Label,reduction:cc.Label
        if(spirit){
            const tactics=panel("huntTactics",0,241,1160,38)
            source=text(tactics,"",-392,0,318,22,mint,true)
            stacks=text(tactics,"",-29,0,394,22,ivory,true)
            debuff=text(tactics,"",259,0,159,22,gold,true)
            reduction=text(tactics,"",447,0,205,22,ivory,true)
        }
        const health=b.units.filter(u=>u.id>0).reduce((sum,u)=>sum+u.hp,0)
        this.updates.push(()=>{
            const log=s.playback
            if(!log)return
            const e=log.current,major=e.kind==="ultimate"
            const state=e.tactic
            if(state&&spirit){
                const detail=state.guard?c.intercept:e.hero<0&&major?c.ambush:
                    state.rally?formatCopy(c.boost,state.rally):spirit.desc
                set(source,formatCopy(c.allySpirit,spirit.name,detail))
                set(stacks,formatCopy(c.tactics,state.armorBreak,state.resistBreak,state.weaken))
                set(debuff,state.open?c.opening:c.sealed)
                tone(debuff,state.open?gold:peach)
                set(reduction,formatCopy(c.liveDefense,state.armor,state.resist))
            }
            if(log.bond&&log.bond.at>=e.at&&log.bond.at<=e.end){
                set(acting,formatCopy(uiCopy.Medium.casting,log.fighters[e.hero].unit.name,log.bond.name))
                tone(acting,sand)
            }
            set(percent,formatCopy(c.pct,s.bossHealth))
            set(number,formatCopy(c.allies,log.alive(true),b.team.length))
            hostile(log.hp/b.hp)
            friendly(b.team.reduce((sum,id)=>sum+log.fighters[id].hp,0)/health)
            if(notice){
                notice.active=!!log.meterNotice
                if(notice.active)set(trigger,log.meterNotice)
            }
            if(!details.active)return
            for(const {n,arc,name,label,trait,id} of seats){
                const f=log.fighters[id],full=f.rage>=b.rageMax,special=f.action?.kind==="ultimate"
                if(trait)set(trait,f.unit.passive.name+"  "+(f.meter??0)+"/"+b.spiritMax)
                arc(f.hp?f.rage/b.rageMax:0)
                n.opacity=f.hp?255:141
                n.y=id===e.hero?4:0
                tone(name,special||full?gold:id===e.hero?mint:ivory)
                tone(label,special?mint:gold)
                set(label,!f.hp?c.gone:f.shield?formatCopy(uiCopy.Orders.shield,f.shield):
                    f.negative?tables.intents.find(i=>i.effect===f.negative)?.name||uiCopy.Orders.negative:special?f.unit.ultimate:full?formatCopy(c.rage,f.rage):formatCopy(c.dmg,log.byHero[id]||0))
            }
        })
    }
    private header(){
        const s=this.s
        const stock=this.stock=box(this.top,"riverStock",0,0,1,1)
        const clock=this.clock=box(this.top,"clock",0,0,1,1)
        const w=s.workshop?385:254
        const hull=box(stock,"hull",w/2,0,w,74)
        plaque(hull,0,0,w,74)
        const lamp=button(stock,"brushLamp",120,0,234,82,()=>this.recall())
        const lantern=picture(lamp,"lamp",-80,-2,34,68)
        const cover=glyph(lamp,"shield",-80,1,46,mint)
        const hp=text(lamp,"",17,13,145,24,ivory,true)
        const life=hearts(lamp,17,0,true)
        const gauge=lamp.getChildByName("lampGauge")
        let silver:cc.Label
        if(s.workshop){
            const wallet=box(stock,"roundStatus",298,0,120,60)
            glyph(wallet,"coin",-49,0,36,gold)
            silver=text(wallet,"",12,0,84,31,gold,true)
        }
        const stage=this.trial?.name||s.title
        const {plate,title,wave,trail}=chapterStrip(this.top,"chapterStatus",stage)
        const pact=pacts.find(t=>t.id===s.plan.pact)
        const dots=plate.getChildByName("bossTrail")
        const health=meter(plate,-34,-16,248)

        // Secondary tools sit by the pause clock. Reserve the lower corners
        // exclusively for active combat commands and hero portraits.
        const tools=box(clock,"tactics",-224,0,267,72)
        plaque(tools,0,0,267,72)
        for(const [key,symbol,x] of [["brushRules","info",-310],["brushInfo","map",-230]] as const){
            const n=button(clock,key,x,0,80,82,()=>this.pause(key==="brushRules"))
            glyph(n,symbol,0,0,43,ivory)
        }
        const speedKey=button(clock,"brushSpeed",-138,0,104,82,()=>{
            if(this.touch!=null)return
            s.speed=s.speed%3+1
            s.fm.setTimeScale(s.speed)
            this.refresh()
        })
        glyph(speedKey,"speed",-22,0,40,gold)
        const speed=text(speedKey,"1×",18,0,48,29,ivory,true)
        const stop=button(clock,"brushPause",-43,0,84,82,()=>this.pause())
        sealIcon(stop,"rim",0,0,74,ink)
        glyph(stop,"pause",0,0,41,gold)

        const badge=pact?.id==="none"?"":pact?.name
        let lastLife=-1
        this.updates.push(()=>{
            const boss=s.bossHealth
            const phase=boss&&s.chapter.phaseOf(s.boss)
            const extra=boss>0?(phase?formatCopy(uiCopy.BrushHud.header, s.boss.data.name, num[phase-1]):uiCopy.BrushHud.header2)+" "+boss+"%":
                s.started&&s.time<3?badge:""
            set(title,extra||stage)
            dots.active=!boss
            health(boss>0?boss/100:0)
            trail(boss>0?0:s.wave)
            set(wave,s.started||s.ended?formatCopy(uiCopy.BrushHud.header3, s.wave, WAVES):uiCopy.BrushHud.header4)
            lantern.active=!s.shield
            cover.active=s.shield
            life(s.life,s.shield?0:s.harbor.damage,s.harbor.progress)
            hp.node.active=!s.started||s.life<=2||!!s.shield
            gauge.y=hp.node.active?-13:0
            set(hp,(s.shield?uiCopy.BrushHud.header5:s.rivers?uiCopy.BrushHud.header6:uiCopy.BrushHud.header7)+s.life+" / "+tables.progression.life)
            if(lastLife!==s.life){
                lastLife=s.life
                tone(hp,s.life<=2?peach:ivory)
            }
            set(speed,s.speed+"×")
            if(silver)set(silver,String(s.workshop.silver))
        })
    }

    private warnings(){
        const s=this.s
        const info=box(this.bottom,"waveNotice",0,0,368,68)
        const normal=box(info,"brief",0,0,368,68)
        plaque(normal,0,0,378,74)
        const flare=box(info,"alarm",0,0,368,68)
        plaque(flare,0,0,378,74,"red")
        glyph(flare,"target",-148,0,42,gold)
        const alert=meter(flare,16,-19,266)
        const objective=this.objective=lines(info,"",0,0,328,25,58,ivory)
        objective.enableBold=true
        const entry=box(info,"entryForecast",0,0,310,55)
        const direction=glyph(entry,"arrow",-144,0,42,peach)
        const gate=text(entry,"",-69,0,110,25,ivory,true)
        const count=text(entry,"",48,0,49,27,peach,true)
        const icons:Record<string,cc.Node>={}
        let tag:string
        glyph(entry,"clock",92,0,29,ivory)
        const timer=text(entry,"",133,0,54,25,gold,true)
        this.updates.push(()=>{
            const danger=!!s.warning,f=s.started&&!danger?s.forecast(2.5)[0]:null
            flare.active=danger
            normal.active=!danger
            alert(s.harbor.progress)
            entry.active=this.forecasting=!!f
            objective.node.active=!f
            if(f){
                const a=s.point(f.path,0),b=s.point(f.path,1)
                direction.angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI
                set(gate,s.harbor.gateForPath(f.path))
                const next=threats[f.tag]||"flag"
                if(tag!==next){
                    if(tag)icons[tag].active=false
                    tag=next
                    if(!icons[tag])icons[tag]=glyph(entry,tag,9,0,32,peach)
                    icons[tag].active=true
                }
                set(count,"×"+f.count)
                set(timer,formatCopy(uiCopy.BrushHud.warnings, Math.ceil(f.in)))
            }else{
                const threat=s.harbor.active&&(s.harbor.chains?uiCopy.BrushHud.warnings2:uiCopy.BrushHud.warnings3)
                objective.node.setPosition(danger?18:0,danger?5:0)
                objective.node.width=danger?272:328
                set(objective,s.warning||threat||s.chapter.hint||s.objective)
            }
        })
    }

    private party(){
        const s=this.s
        s.plan.team.forEach((id,i)=>{
            const data=HeroManager.getHeroDataById(String(id))
            const actor=()=>s.heroes.find(h=>+h.pid===id)
            const row=box(this.left,"brushRow"+i,70+i*108,0,104,98)
            const icon=button(row,"brushSkill"+i,0,0,104,98,()=>{
                if(this.touch!=null)return
                const h=actor()
                if(!h){
                    if(this.tool.shift)this.select({})
                    s.notice(s.workshop?data.name+" · "+(s.workshop.nextStop?formatCopy(uiCopy.BrushHud.party, s.workshop.fee(i)):uiCopy.BrushHud.party2)+"\n"+school(id).desc:formatCopy(uiCopy.BrushHud.party3, data.name, tables.progression.arrivals[i]))
                    return
                }
                if(!s.started){
                    s.closeHeroRangeShow();h.showRange(true);this.rangeTime=2
                    s.notice(data.name+" · "+school(id).name+"\n"+(s.rivers?uiCopy.BrushHud.party4:uiCopy.BrushHud.party5))
                    return
                }
                if(s.rivers&&(this.tool.shift||s.automatic)){
                    if(this.tool.shift||s.shiftReady)this.select(this.tool.shift===h?{}:{shift:h})
                    else s.notice(uiCopy.BrushHud.party6)
                    return
                }
                if(!h._skill.isFull()){s.notice(formatCopy(uiCopy.BrushHud.party7, data.name, school(id).name));return}
                this.select(this.tool.skill===h?{}:{skill:h})
            })
            const frame=sealIcon(icon,"portrait",0,0,94,ink)
            towerPortrait(frame,id,0,0,75)
            const qi=charge(icon)
            const lock=sealIcon(row,"reserve",32,24,34,ink)
            glyph(lock,"lock",0,0,23,gold)
            const aim=sealIcon(icon,"skillPrompt",31,25,38,blood)
            const hand=glyph(aim,"hand",0,0,28,ivory)
            const change=glyph(aim,"move",0,0,28,ivory)
            const cancel=glyph(aim,"close",0,0,28,ivory)
            const status=box(icon,"brushReady"+i,0,-30,100,33)
            plaque(status,0,0,102,36)
            const command=text(status,"",0,0,88,22,ivory,true)
            const reserve=box(row,"price",0,-29,90,33)
            plaque(reserve,0,0,96,36)
            const waiting=text(reserve,"",0,0,78,22,gold,true)
            this.updates.push(()=>{
                const h=actor(),active=!!h&&(this.tool.shift===h||this.tool.skill===h)
                frame.opacity=h?255:156
                status.active=!!h
                reserve.active=!h&&!s.started
                lock.active=!h
                if(!h){
                    aim.active=false
                    qi(0)
                    set(waiting,s.workshop?(s.workshop.nextStop?formatCopy(uiCopy.BrushHud.party, s.workshop.fee(i)):uiCopy.BrushHud.party2):formatCopy(uiCopy.BrushHud.party8, tables.progression.arrivals[i]))
                    return
                }
                const full=h._skill.isFull(),move=!!this.tool.shift
                aim.active=active||move||full&&!s.automatic
                cancel.active=active
                change.active=!active&&move
                hand.active=!active&&!move
                if(aim.active)aim.scale=active?1:1+.075*Math.sin(s.time*6)
                const value=full?1:Math.min(.999,DS(h._skill.getRage())/Math.max(1,h._skill.getMaxRage()))
                const msg=active?uiCopy.BrushHud.cancel:!s.started?formatCopy(uiCopy.BrushHud.party9, Math.floor(100*value)):
                    this.tool.shift?uiCopy.BrushHud.party10:full&&!s.automatic?uiCopy.BrushHud.party11:""
                status.opacity=msg?255:0
                set(command,msg)
                qi(value)
            })
        })
    }

    private controls(){
        const s=this.s
        const mode=button(this.right,"brushGo",-111,0,193,96,()=>{
            if(this.touch!=null)return
            this.select({})
            if(s.started)s.auto(!s.automatic)
            else s.startFight()
            this.refresh()
        })
        const skin=(key:string,symbol:string,paint:"red"|"jade"|"ink")=>{
            const n=box(mode,key,0,0,188,82)
            plaque(n,0,0,188,82,paint)
            glyph(n,symbol,-57,0,42,gold)
            return n
        }
        const call=skin("march","play","red")
        const auto=skin("autoCast","auto","jade")
        const hand=skin("manualCast","hand","ink")
        const go=text(mode,uiCopy.BrushHud.controls,23,0,114,27,ivory,true)
        const rush=s.workshop&&!s.practice?button(this.right,"brushRush",-410,0,180,92,()=>{
            if(this.touch==null&&s.canRush){this.select({});s.rush();this.refresh()}
        }):null
        if(rush){
            plaque(rush,0,0,172,78,"red")
            glyph(rush,"speed",-50,0,47,gold)
            text(rush,uiCopy.BrushHud.controls2,22,14,106,24,ivory,true)
            glyph(rush,"coin",-5,-13,24,gold)
        }
        const amount=rush?text(rush,"",39,-13,65,24,gold,true):null
        this.updates.push(()=>{
            call.active=!s.started
            auto.active=s.started&&s.automatic
            hand.active=s.started&&!s.automatic
            set(go,!s.started?uiCopy.BrushHud.controls:s.automatic?uiCopy.BrushHud.controls3:uiCopy.BrushHud.controls4)
            if(rush){
                rush.active=s.canRush
                if(rush.active)set(amount,"+"+s.workshop.worth)
            }
        })
    }

    private order(){
        const s=this.s
        const seal=button(this.right,"brushShift",-263,0,102,96,()=>{
            if(this.touch!=null)return
            if(this.tool.shift)this.select({})
            else if(!s.shiftReady)s.notice(uiCopy.BrushHud.order)
            else this.select({shift:true})
        })
        const step=sealIcon(seal,"moveSeal",0,0,85,ink)
        const direction=glyph(step,"move",0,0,48,ivory)
        const cancel=glyph(step,"close",0,0,42,gold)
        const stamp=sealIcon(seal,"movesLeft",31,24,34,jade)
        const count=text(stamp,"1",0,0,28,23,ivory,true)
        this.updates.push(()=>{
            seal.active=s.started
            cancel.active=!!this.tool.shift
            direction.active=stamp.active=!cancel.active
            set(count,s.shiftReady?"1":"0")
            seal.opacity=s.shiftReady?255:165
        })
    }

    private select(t:Tool) {
        const s=this.s
        // The order stops the clock while either a hero or a landing is being
        // chosen. Return control before issuing the command or opening a sheet.
        if(t.shift&&!this.tool.shift)s.fm.pauseGame()
        if(this.tool.shift&&!t.shift)s.fm.resumeGame()
        this.tool=t
        this.ttl=0
        this.guide.clear()
        s.closeHeroRangeShow()
        if(t.shift){
            for(const h of s.heroes)if(t.shift===true||h===t.shift){
                const g=this.guide
                g.strokeColor=cc.color(172,45,26,195)
                g.lineWidth=3
                g.ellipse(h.node.x,h.node.y-5,28,9)
                g.stroke()
            }
        }
        this.refresh()
    }
    private cancelTouch(){
        this.touch=null
        this.guide.clear()
        if(this.held){this.s.fm.resumeGame();this.held=false}
    }

    private landing(h:HeroActor,p:cc.Vec2){
        const g=this.guide
        g.clear()
        if(!onPaper(p)){set(this.caption,uiCopy.BrushHud.landing);return}
        const error=this.s.shiftError(h,p)
        const color=error?cc.color(172,45,25,240):cc.color(6,83,70,239)
        const a=h.node
        // A light keyline keeps the trajectory legible across dark mountains.
        for(const w of [6,3]){
            g.lineWidth=w
            g.strokeColor=w===6?cc.color(255,244,198,185):color
            g.moveTo(a.x,a.y)
            g.quadraticCurveTo((a.x+p.x)/2,Math.min(273,Math.max(a.y,p.y)+64),p.x,p.y)
            g.stroke()
        }
        if(!error){
            g.fillColor=cc.color(21,119,103,35)
            g.circle(p.x,p.y,118)
            g.fill()
            g.lineWidth=3
            g.circle(p.x,p.y,118)
            g.stroke()
        }
        g.lineWidth=4
        g.moveTo(p.x,p.y+13)
        g.lineTo(p.x+13,p.y)
        g.lineTo(p.x,p.y-13)
        g.lineTo(p.x-13,p.y)
        g.close()
        g.stroke()
        set(this.caption,error||(rankOf(+h.pid)>=2?uiCopy.BrushHud.landing2:uiCopy.BrushHud.landing3)+uiCopy.BrushHud.landing4)
    }

    private target(p:cc.Vec2){
        const g=this.guide
        g.clear()
        if(!onPaper(p))return
        for(const w of [6,3]){
            g.strokeColor=w===6?cc.color(255,240,195):cc.color(150,41,27)
            g.lineWidth=w
            g.circle(p.x,p.y,23)
            for(const d of [-1,1]){
                g.moveTo(p.x+15*d,p.y);g.lineTo(p.x+33*d,p.y)
                g.moveTo(p.x,p.y+15*d);g.lineTo(p.x,p.y+33*d)
            }
            g.stroke()
        }
    }
    private heroAt(p:cc.Vec2){
        let nearest:HeroActor,best=43*43
        for(const hero of this.s.heroes){
            const d=figureDistance2(hero.node,p)
            if(d<best){nearest=hero;best=d}
        }
        return nearest
    }

    private wire(n:cc.Node){
        const local=(e:cc.Event.EventTouch)=>this.s.canvas.convertToNodeSpaceAR(e.getLocation())
        const id=(e:cc.Event.EventTouch)=>e.touch.getID()
        const ev=cc.Node.EventType
        n.on(ev.TOUCH_START,(e:cc.Event.EventTouch)=>{
            if(this.sheet||this.touch!=null||this.s.ended)return
            this.touch=id(e)
            const p=this.from=local(e),s=this.s,t=this.tool
            if(t.shift){
                if(t.shift!==true)this.landing(t.shift,p)
                return
            }
            if(!t.skill){
                const h=this.heroAt(p)
                if(h){
                    if(!s.started)t.move=h
                    else s.notice(h.data.name+" · "+school(+h.pid).name)
                    s.closeHeroRangeShow();h.showRange(true);this.rangeTime=1.6
                }
            }
            if(s.started&&!s.fm.isPause&&t.skill){this.held=true;s.fm.pauseGame();this.target(p)}
        })
        n.on(ev.TOUCH_MOVE,(e:cc.Event.EventTouch)=>{
            if(this.touch!==id(e))return
            const p=local(e),t=this.tool
            if(t.shift){
                if(t.shift!==true)this.landing(t.shift,p)
                return
            }
            if(!t.skill&&!t.move)return
            const g=this.guide
            g.clear()
            if(!onPaper(p))return
            this.target(p)
        })
        const end=(e:cc.Event.EventTouch)=>{
            if(this.touch!==id(e))return
            const p=local(e),s=this.s,t=this.tool
            const a=this.from
            this.cancelTouch()
            if(s.ended||this.sheet)return
            if(e.type===ev.TOUCH_CANCEL){this.select({});return}
            if(t.shift){
                if(!onPaper(p)){this.select({});return}
                if(t.shift===true){
                    const target=this.heroAt(p)
                    this.select(target?{shift:target}:{})
                    return
                }
                const err=s.shiftError(t.shift,p)
                if(err){
                    this.select(t)
                    set(this.caption,formatCopy(uiCopy.BrushHud.end, err))
                    return
                }
                this.select({})
                const failed=s.shift(t.shift,p)
                if(failed)s.notice(failed)
                this.refresh()
                return
            }
            const tap=distance(p,a)<24
            if(tap&&s.started&&onPaper(p)&&!t.skill&&s.snipe(p)){
                this.tool={}
                this.refresh()
                return
            }
            if(!t.move&&!t.skill){
                if(tap&&distance(p,s.boat)<73)this.recall()
                return
            }
            this.select({})
            if(!onPaper(p))return
            if(t.move){
                if(tap){t.move.showRange(true);this.rangeTime=1.45}
                else s.relocate(t.move,p)
            }
            else if(t.skill)s.pressSkill(t.skill,p)
            this.refresh()
        }
        n.on(ev.TOUCH_END,end)
        n.on(ev.TOUCH_CANCEL,end)
    }
    private recall(){
        const s=this.s
        if(this.sheet||!s.started||this.touch!=null)return
        if(this.tool.shift)this.select({})
        if(!s.cause){s.notice(uiCopy.BrushHud.recall);return}
        s.fm.pauseGame()
        s.replay(this.root,()=>{if(!s.ended)s.fm.resumeGame()})
    }
    refresh(){
        const s=this.s,t=this.tool
        for(const f of this.updates)f()
        if(s.plan.hunt)return
        const hint=t.shift===true?uiCopy.BrushHud.refresh:
            t.shift?uiCopy.BrushHud.refresh2+(rankOf(+t.shift.pid)>=2?uiCopy.BrushHud.refresh3:uiCopy.BrushHud.refresh4)+uiCopy.BrushHud.refresh5:
            t.skill?formatCopy(uiCopy.BrushHud.refresh6, t.skill.data.name):
            this.ttl>0&&!this.tip.startsWith(formatCopy(uiCopy.BrushHud.party8, s.wave))?this.tip:!s.started?(s.practice?uiCopy.BrushHud.refresh7:
                this.trial?this.trial.hint:uiCopy.BrushHud.refresh8):
            s.silenced?uiCopy.BrushHud.refresh9:""
        set(this.caption,hint)
        this.callout.active=!!t.skill
        this.caption.node.x=t.skill?25:0
        this.caption.node.width=t.skill?301:374
        this.ribbon.active=!!hint&&(!s.warning||!!t.shift||!!t.skill)
        this.objective.node.parent.active=!this.ribbon.active&&(this.forecasting||!!s.warning||!!s.harbor.active)
    }
    tick(dt:number){
        this.stageUI?.()
        this.ttl-=dt
        if(this.rangeTime>0&&(this.rangeTime-=dt)<=0)this.s.closeHeroRangeShow()
        this.interval+=dt
        if(this.interval<.08)return
        this.interval=0
        this.refresh()
    }
    notice(message:string,p?:cc.Vec2) {
        this.tip=message
        this.ttl=2.7
        if(!p||this.count>=2||message.length>12)return
        const w=Math.min(254,38+message.length*28)
        const n=box(this.field,"inkNotice",Math.max(-711+w/2,Math.min(275-w/2,p.x)),Math.min(214,p.y+58),w,38)
        brushWash(n,w,42)
        text(n,message,0,0,w-32,22,gold,true)
        this.count++
        cc.tween(n).by(.48,{y:32}).to(.25,{opacity:0}).call(()=>{this.count--;n.destroy()}).start()
    }
    private prepare(){
        this.cancelTouch()
        this.select({})
    }
    private pause(help=false) {
        if(this.touch!=null||this.sheet)return
        this.prepare()
        this.sheets.pause(help)
    }
    planning(on:boolean){
        if(on)this.prepare()
        this.root.active=this.field.active=!on
        this.ttl=0
    }
    study(risk:boolean){this.prepare();this.sheets.study(risk)}
    risk(){this.prepare();this.sheets.risk()}
    result(win:boolean){if(!this.s.plan.hunt)this.prepare();this.sheets.result(win)}
    dispose(){
        this.s.screen.off(cc.Node.EventType.SIZE_CHANGED,this.resize,this)
        if(cc.isValid(this.field,true))this.field.destroy()
        if(cc.isValid(this.root,true))this.root.destroy()
    }
}
