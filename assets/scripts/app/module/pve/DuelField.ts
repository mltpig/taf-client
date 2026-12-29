import {box,button,plaque,surface,text,theme} from "./BrushUi"
import {glyph} from "./BrushGlyph"
import {portrait,tone} from "./AtlasUi"
import {tables,uiCopy,formatCopy as fmt} from "./ModuTables"
import {DuelService,owns,Order,Round,Attack} from "./DuelService"
import {fieldFor,triggerHint,benefit} from "./MediumGuide"
import {clear,key,veil,ink,wine,teal,paper,faded,Encounter} from "./DuelPages"
import DuelStage from "./DuelStage"
import {beastFeedback} from "./MediumStage"
import DuelOrders,{orderReport} from "./DuelOrders"
import {BattleView,arenaView,battleButton} from "./BattleView"
import {TurnRail} from "./TurnRail"

import type StoryTeaching from "./StoryTeaching"


const {deep,pale,coral}=theme

// Both players see the same server timeline, projected from their own side.
// Only the campaign supplies animal artwork and progression controls.
export interface CampaignDuel {
    teaching?:StoryTeaching
    encounter:Encounter
    readonly sceneIndex:number
    readonly canvasWidth?:number
    bodies:Record<number,cc.Node>
    portrait:(parent:cc.Node,id:number,x:number,y:number,size:number)=>cc.Node
    beginTurn:(round:number)=>void
    results:(panel:cc.Node,review:()=>void)=>void
    speed:number
}

// Live state may advance while a previous round is still on screen. Keep a
// separate playback cursor. Only committed rounds ever reach DuelStage.
export default class DuelField {
    private readonly c=uiCopy.Duel
    private readonly stage:DuelStage
    private readonly view:BattleView
    private rate=1
    private readonly side=this.room.side
    private cursor=0
    private playing=false
    private hud:cc.Node
    private disposed=false
    private orders:DuelOrders
    private againClock:(seconds:number)=>void
    private get room(){return this.service.data.room}
    private get battle(){return this.room.battle}

    constructor(private page:cc.Node,private service:Pick<DuelService,"data"|"remaining"|"writing">,
        private submit:(order:Order)=>void,private leave:()=>void,private campaign?:CampaignDuel,private agree?:()=>void){
        const b=this.battle
        this.view=new BattleView(page,campaign?.sceneIndex??arenaView,campaign?.canvasWidth)
        this.stage=new DuelStage(page,b.units,this.side,b.rageMax,id=>this.orders?.pick(id),{},{
            max:service.data.rules.spiritMax,spirits:[]
        },campaign?.bodies)
        this.rate=this.stage.speed=campaign?.speed||1
        // A restored room already has a settled prefix. Locally queued
        // rounds, including the opponent's faster playback, play in order.
        this.cursor=b.rounds.length
        // On reconnect, use the remaining decision time immediately.
        if(!b.tactics&&this.cursor&&this.room.phase==="playing")this.cursor--
        this.update()
    }

    destroy(){this.disposed=true;this.stage.destroy()}

    tick(seconds:number){
        this.againClock?.(seconds)
        this.orders?.tick(seconds)
    }

    update(){
        if(this.disposed||this.playing||this.hud?.name==="duelLog")return
        const b=this.battle
        if(this.cursor<b.rounds.length){
            this.showRound(b.rounds[this.cursor++],()=>this.update())
            return
        }
        if(this.room.phase==="done"){
            this.stage.sync(b.units)
            this.result()
            return
        }
        if(b.tactics){
            if(this.orders)this.orders.refresh(this.room)
            else{
                const hud=this.reset("duelOrders"),round=b.round
                hud.zIndex=2
                this.orders=new DuelOrders(hud,this.stage,this.room,this.service.data.rules,o=>{
                    if(this.hud===hud&&!this.disposed&&!this.service.writing&&this.room.phase==="playing"&&
                        this.battle.round===round&&!this.room.mine&&this.service.remaining>0)this.submit(o)
                },()=>this.resign())
            }
            this.orders.tick(this.service.remaining)
            return
        }
        // Let the owner finish mounting or releasing the last HTTP request.
        // A simultaneous room refresh invalidates this callback via the HUD.
        const pending=this.hud||this.reset("duelAuto"),id=this.room.id,round=b.round
        const timer=pending.getComponent(cc.BlockInputEvents)||pending.addComponent(cc.BlockInputEvents)
        timer.unscheduleAllCallbacks()
        timer.scheduleOnce(()=>{
            if(this.disposed||this.hud!==pending||this.playing||this.room?.id!==id||
                this.room.phase!=="playing"||this.battle.round!==round||this.service.writing)return
            this.campaign?.beginTurn(round)
            this.submit({skill:0,target:0})
        },0)
    }

    private reset(name:string){
        clear(this.hud)
        this.orders=undefined
        this.againClock=undefined
        return this.hud=box(this.page,name,0,0,1,1)
    }
    private unit(id:number){return this.battle.units.find(u=>u.id===id)}
    private portrait(parent:cc.Node,id:number,x:number,y:number,size:number){
        return this.campaign&&id<0?this.campaign.portrait(parent,id,x,y,size):portrait(parent,Math.abs(id),x,y,size)
    }
    private team(side:number){return this.battle.units.filter(u=>owns(side,u.id))}
    private field(side:number){
        const owner=this.team(side).find(u=>fieldFor(u.id))
        return owner&&fieldFor(owner.id)
    }
    private move(e:Attack){
        return e.kind==="ultimate"?e.frame?.beast?.name||this.unit(e.hero).ultimate:
            tables.medium.find(h=>h.id===Math.abs(e.hero))?.normalName||this.c.basic
    }
    private targetName(e:Attack){
        if(!(e.frame?.events.length>1))return this.unit(e.target).name
        return e.frame.beast?fmt(uiCopy.Shanhai.beastVictims,e.frame.events.length):uiCopy.Medium.all
    }

    private panel(hud:cc.Node,side:number,round:Round){
        const ally=side===this.side,dir=ally?1:-1,color=ally?"#80EAD2":"#FF9A82"
        const c=uiCopy.Medium,rule=tables.channel[0]
        const team=round.start.filter(u=>owns(side,u.id)),hero=team.find(u=>fieldFor(u.id))
        const field=hero&&fieldFor(hero.id)
        const enemies=this.campaign&&!ally
        const face=hero||team.find(u=>u.guard)||team[0]
        const panel=button(hud,"channel"+side,-dir*450,306,350,87,()=>{detail.active=!detail.active})
        surface(panel,0,0,348,72,"#091D29",36,undefined,195)
        const crop=surface(panel,-dir*138,0,64,64,color,32)
        const disk=box(crop,"portraitMask",0,0,59,59)
        disk.addComponent(cc.Mask).type=cc.Mask.Type.ELLIPSE
        surface(disk,0,0,59,59,deep,30)
        this.portrait(disk,face.id,0,0,enemies?72:59)
        const title=hero?hero.name:enemies?this.campaign.encounter.name:this.room.names[side]
        const header=text(panel,title,-dir*24,17,147,23,color,true,ally)
        const state=text(panel,"",dir*104,17,105,20,paper,true)
        const name=text(panel,"",-dir*25,-10,147,19,paper,true,ally)
        const amount=text(panel,"",dir*105,-10,106,19,paper,true)
        if(!ally)for(const label of [header,name])label.horizontalAlign=cc.Label.HorizontalAlign.RIGHT
        amount.node.name="channelValue"+side
        const width=236
        surface(panel,dir*22,-27,width,6,deep,3)
        const gauge=surface(panel,dir*22,-27,width,6,color,3)
        if(!enemies)for(const pct of [.25,.5,.75])surface(panel,dir*(22+width*(pct-.5)),-27,2,6,deep,0)
        const detail=surface(panel,dir*57,-69,461,52,"#091D29",26,undefined,210)
        const caption=text(detail,"",0,0,431,21,color,true)
        caption.node.name="fieldState"+side
        detail.active=false
        glyph(panel,"info",dir*38,17,18,pale)
        const previous=this.battle.rounds[round.round-2]?.events
        const draw=(e?:Attack)=>{
            const frame=e?.frame,value=frame?.value[side]||0
            const members=frame?frame.after.filter(u=>owns(side,u.id)):team
            const open=hero&&(frame?.active?.includes(hero.id)||frame?.opened?.includes(hero.id))
            const owner=hero&&members.find(u=>u.id===hero.id)
            const alive=members.filter(u=>u.hp>0).length
            const hp=members.reduce((n,u)=>n+u.hp,0)/team.reduce((n,u)=>n+u.maxHp,0)
            const ratio=enemies?hp:value/rule.threshold
            gauge.scaleX=ratio
            gauge.x=dir*(22-width*(1-ratio)/2)
            gauge.color=tone(open?theme.gold:theme.white)
            state.string=hero&&owner.hp?fmt(c.rageNow,owner.rage):fmt(c.teamHp,alive)
            name.string=field?field.name:enemies?this.campaign.encounter.mechanic:c.energy
            amount.string=enemies?fmt(c.vitality,Math.round(100*hp)):open?owner.hp?c.ready:c.retained:value+" / "+rule.threshold
            amount.node.color=tone(open?theme.gold:color)
            caption.string=field?open?benefit(field):owner.hp?triggerHint(field):c.gone:
                enemies?this.campaign.encounter.hint:c.free
            caption.node.color=tone(open?theme.gold:color)
        }
        draw(previous?.[previous.length-1])
        return draw
    }

    private controls(hud:cc.Node){
        const y=-304
        if(this.room.phase==="playing"){
            const exit=battleButton(hud,"duelResign",-565,y,119,()=>this.resign())
            glyph(exit,"back",-34,0,25,theme.gold)
            text(exit,this.campaign?uiCopy.Shanhai.exit:this.c.resign,13,0,77,24,paper,true)
        }
        this.view.switcher(hud,this.room.phase==="playing"?-408:-541,y)
        const speed=battleButton(hud,"storySpeed",470,y,132,()=>{
            this.rate=this.rate===1?2:this.rate===2?4:1
            if(!this.view.paused)this.stage.speed=this.rate
            if(this.campaign)this.campaign.speed=this.rate
            value.string=fmt(uiCopy.Shanhai.speed,this.rate)
        })
        const fast=glyph(speed,"speed",-34,0,32,theme.gold)
        const value=text(speed,fmt(uiCopy.Shanhai.speed,this.rate),16,0,77,25,paper,true)
        // A live decision deadline keeps running during playback.
        if(this.battle.tactics&&this.room.phase==="playing"){
            const skip=battleButton(hud,"duelSkip",587,y,85,()=>this.stage.skip())
            text(skip,this.c.tacticSkip,0,0,76,22,theme.gold,true)
            return
        }
        const pause=battleButton(hud,"battlePause",590,y,70,()=>{
            const frozen=this.view.paused=!this.view.paused
            this.stage.speed=frozen?0:this.rate
            stop.active=!frozen
            play.active=frozen
            fast.active=!frozen
            speed.getComponent(cc.Button).interactable=!frozen
            value.node.x=frozen?0:16
            value.node.width=frozen?120:77
            value.string=frozen?uiCopy.BattleView.paused:fmt(uiCopy.Shanhai.speed,this.rate)
        })
        const stop=glyph(pause,"pause",0,0,31,theme.white)
        const play=glyph(pause,"play",1,0,31,theme.gold)
        play.active=false
    }

    private showRound(round:Round,done:()=>void){
        this.playing=true
        const hud=this.reset("duelReveal"),c=this.c,m=uiCopy.Medium
        hud.zIndex=2
        const panels=[this.panel(hud,0,round),this.panel(hud,1,round)]
        // The live room may already be one round ahead of the animation.
        // Replays always use the cue saved with this particular round.
        const forecast=this.campaign&&this.service.data.rules.automatic&&round.forecast
        const sweep=(e:Attack)=>e?.frame?.beast?.targets>1
        const hasSweep=this.campaign&&round.events.some(sweep)
        const y=forecast?17:0
        const header=surface(hud,0,309,forecast||hasSweep?504:206,forecast?84:59,"#091D29",30,undefined,193)
        header.name="duelHeader"
        const counter=box(header,"roundNumber",0,y,250,38)
        text(counter,fmt(uiCopy.BattleView.begin,round.round,this.battle.roundLimit),0,0,174,24,paper,true)
        if(forecast)text(header,forecast,0,-16,472,23,theme.gold,true).node.name="storyForecast"
        if(round.tactic){
            const strip=surface(hud,0,-232,1120,43,theme.deep,21,undefined,218)
            strip.name="duelTacticReport"
            for(const seat of [this.side,1-this.side]){
                const ally=seat===this.side
                text(strip,orderReport(this.battle,round,seat),ally?-273:273,0,530,22,ally?teal:coral,true)
            }
        }
        for(const sign of [-1,1]){
            surface(counter,sign*99,0,7,7,theme.gold,0).angle=45
            surface(counter,sign*115,0,19,2,theme.gold,0,undefined,173)
        }
        // Show the committed targets one action before a group attack. The
        // next round may already be live, so take positions from this replay.
        const warning=hasSweep?text(header,"",0,y,476,24,coral,true):undefined
        if(warning)warning.node.name="beastWarning"
        const warn=(e:Attack)=>{
            if(!warning)return
            const cast=sweep(e)?e:round.events[round.events.indexOf(e)+1]
            const visible=sweep(cast)
            counter.active=!visible
            warning.node.active=visible
            if(!visible)return
            const seats=cast.frame.events.map(v=>{
                const target=round.start.find(u=>u.id===v.target)
                return this.service.data.rules.numbers[target.cell]
            })
            warning.string=fmt(uiCopy.Shanhai.beastWarning,round.round,cast.frame.beast.name,seats.join("、"))
        }
        const rail=new TurnRail(hud,(n,id,size)=>{
            this.portrait(n,id,0,0,this.campaign&&id<0?size*1.28:size)
        },id=>owns(this.side,id))
        const footer=box(hud,"duelFooter",0,-303,474,82)
        const banner=footer.addComponent(cc.Graphics)
        // A tapered stroke leaves a clear gap between the caption and
        // either control group, even with a long target or shield notice.
        for(let i=0;i<22;i++){
            const d=i*3
            banner.fillColor=cc.color(5,19,31,16)
            banner.moveTo(-249+d,33);banner.lineTo(-120,40);banner.lineTo(263-d,35)
            banner.lineTo(240-d,6);banner.lineTo(257-d,-31);banner.lineTo(17,-40)
            banner.lineTo(-260+d,-35);banner.lineTo(-235+d,-11)
            banner.close();banner.fill()
        }
        for(const side of [-1,1]){
            surface(footer,side*165,13,45,1.4,theme.gold,0,undefined,148)
            surface(footer,side*139,13,6,6,theme.gold,0).angle=45
        }
        const action=text(footer,m.auto,0,14,265,30,theme.gold,true)
        action.node.name="duelAction"
        const procs=[0,1].map(i=>{
            const line=text(footer,"",i===this.side?-107:107,-19,208,19,pale)
            line.node.name="duelProc"+i
            return line
        })
        const details=()=>{
            const sole=!procs[0].string||!procs[1].string
            procs.forEach((label,i)=>{
                label.node.x=sole?0:i===this.side?-96:96
                label.node.width=sole?378:187
            })
        }
        this.controls(hud)
        // Keep the committed queue, including seats that may be eliminated
        // later. Only remove them once that change has reached the screen.
        const pending=new Set(round.queue||round.events.map(e=>e.hero))
        const refresh=(actor?:number)=>{
            const ids=actor?[actor]:[]
            pending.forEach(id=>{if(id!==actor)ids.push(id)})
            rail.show(ids)
        }
        refresh()
        this.stage.onAwaken=id=>{
            refresh(id)
            action.string=fmt(m.begin,fieldFor(id).name)
            action.node.color=tone(theme.gold)
            procs.forEach((line,i)=>line.string=owns(i,id)?fmt(m.casting,this.unit(id).name,m.awakening):"")
            details()
        }
        this.stage.onAction=e=>{
            pending.delete(e.hero)
            refresh(e.hero)
            warn(e)
            action.string=fmt(m.casting,this.unit(e.hero).name,this.move(e))
            action.node.color=tone(owns(this.side,e.hero)?theme.gold:coral)
            procs.forEach((line,i)=>{
                line.string=owns(i,e.hero)?e.frame?.beast?.hint||fmt(m.attackLine,this.unit(e.hero).name,this.targetName(e)):""
            })
            details()
        }
        // A fast opponent may already have finished several rounds ahead.
        // Only the committed last round can carry the winning blow.
        const b=this.battle
        const victory=this.room.phase==="done"&&round.round===b.rounds.length&&b.winner===this.side&&
            (b.reason==="wipe"||!!this.campaign&&b.reason==="limit")
        this.stage.play(round,()=>{
            this.playing=false
            if(!this.disposed&&cc.isValid(this.page,true))done()
        },(lines,attack,resolved)=>{
            if(!cc.isValid(hud,true))return
            if(resolved){
                panels.forEach(draw=>draw(attack))
                for(const u of attack.frame.after)if(!u.hp)pending.delete(u.id)
                refresh(attack.hero)
                return
            }
            procs.forEach((line,i)=>{
                if(lines[i])line.string=lines[i]
                else if(owns(i,attack.target)&&attack.guard)line.string=this.unit(attack.target).name+" · "+c.guarded
                else if(owns(i,attack.hero)&&attack.frame?.events.length>1)line.string=fmt(m.splash,attack.frame.events.length)
                else if(owns(i,attack.target))line.string=this.unit(attack.target).name+" · "+fmt(m.vitality,
                    Math.round(100*attack.hits[0].hp/this.unit(attack.target).maxHp))
            })
            details()
        },victory)
    }

    private resign(){
        const c=this.c,p=veil(this.hud,"duelConfirm")
        const speed=this.stage.speed
        // A live round can resolve underneath this confirmation.
        if(!this.battle.tactics)this.stage.speed=0
        plaque(p,0,0,708,270,"paper")
        text(p,this.campaign?uiCopy.Shanhai.ask:c.ask,0,63,627,31,ink,true)
        key(p,"duelContinue",c.continue,-151,-50,250,()=>{this.stage.speed=speed;clear(p)})
        key(p,"duelSurrender",this.campaign?uiCopy.Shanhai.exit:c.resign,151,-50,250,()=>{
            this.stage.speed=speed
            clear(p)
            this.leave()
        },"red")
    }

    private result(){
        const b=this.battle,c=this.c,w=b.winner,r=this.room
        const p=veil(this.reset("duelDone"),"duelResult",182)
        plaque(p,0,0,1060,599,"paper")
        const fill=w===-1?deep:w===this.side?theme.strong:wine
        const stamp=surface(p,0,this.campaign?222:207,88,88,fill,14)
        stamp.name="stamp"
        text(stamp,w===-1?c.draw:w===this.side?c.victory:c.defeat,0,1,79,62,paper,true)
        const reason=b.reason==="resign"?fmt(c.resigned,w===this.side?c.enemy:c.ally)
            :b.reason==="timeout"?(w===-1?c.both:w===this.side?c.enemy:c.ally)+c.timeout
            :this.campaign&&b.reason==="wipe"?uiCopy.Shanhai.wipe:c[b.reason]
        const diff=r.difference
        text(p,fmt(c.report,b.rounds.length,reason),0,diff?131:104,993,diff?25:29,ink,true)
        if(diff){
            const a=uiCopy.DuelPractice
            const hit=(v:typeof diff.before)=>fmt(a.changeHit,owns(this.side,v.hero)?c.ally:c.enemy,this.unit(v.hero).name,this.unit(v.target).name,v.damage)
            text(p,fmt(a.change,diff.round,hit(diff.before),hit(diff.after)),0,91,988,23,teal,true)
        }
        for(const seat of [this.side,1-this.side]){
            const ally=seat===this.side,x=ally?-250:250,team=this.team(seat),color=ally?teal:coral
            surface(p,x,-51,484,230,theme.panel)
            text(p,r.names[seat],x,34,454,29,color,true)
            let hp=0,full=0,damage=0,block=0,dodge=0,immune=0,crit=0
            team.forEach((u,i)=>{
                hp+=u.hp;full+=u.maxHp
                const a=this.portrait(p,u.id,x+(i-2)*86,-27,76)
                if(!u.hp)a.opacity=97
            })
            // A multi-hit ultimate counts only once. Attribute its critical to
            // the acting team and defensive results to the receiving team.
            for(const t of b.rounds)for(const e of t.events){
                if(owns(seat,e.hero)){
                    if(e.crit)crit++
                    for(const h of e.hits)damage+=h.damage
                    for(const v of e.frame&&e.frame.changes||[])if(v.side===seat&&["bell","lamp","feather","thunder"].includes(v.reason))damage+=Math.abs(v.amount)
                }else{
                    for(const target of e.frame?e.frame.events:[e]){
                        if(target.block)block++
                        if(target.dodge)dodge++
                        if(target.immune)immune++
                    }
                }
            }
            const totals=fmt(c.totals,team.filter(u=>u.hp).length,+(100*hp/full).toFixed(2),damage)
            text(p,totals,x,-99,453,24,color,true).node.name="duelTotalsDamage"+seat
            if(this.service.data.rules.critDamagePct){
                text(p,fmt(c.traits,block,dodge,immune,crit),x,-139,460,23,faded).node.name="duelTotals"+seat
            }
        }
        const review=()=>this.review(b.rounds.length-1)
        if(this.campaign){
            this.campaign.results(p,review)
            this.campaign.teaching?.detour(p)
            return
        }
        const repeat=r.again&&this.agree&&!this.service.data.archive
        if(b.rounds.length)key(p,"duelReview",c.history,repeat?-335:-170,-222,290,review)
        key(p,"duelFinish",c.return,repeat?335:b.rounds.length?170:0,-222,290,this.leave,repeat?"plain":"red",90)
        if(repeat){
            const a=uiCopy.DuelPractice,pending=r.again.accepted[this.side]
            const title=pending?a.waiting:r.again.accepted[1-this.side]?a.invited:a.again
            const btn=key(p,"duelAgain","",0,-222,316,this.agree,pending?"ink":"red",90)
            const line=btn.getComponentInChildren(cc.Label)
            this.againClock=seconds=>{
                line.string=fmt(title,seconds)
                btn.getComponent(cc.Button).interactable=!pending&&seconds>0
            }
            this.againClock(this.service.remaining)
        }
    }

    private review(index:number){
        const c=this.c,b=this.battle,t=b.rounds[index],details=!!this.service.data.rules.spiritMax
        const p=veil(this.reset("duelLog"),"duelReviewSheet")
        plaque(p,0,0,1140,676,"paper")
        text(p,fmt(c.playing,index+1,b.roundLimit),0,287,340,36,ink,true)
        if(details)text(p,c.passiveDetails,411,287,252,24,teal,true)
        for(const d of [-1,1]){
            if(!b.rounds[index+d])continue
            const n=button(p,d<0?"duelPrevious":"duelNext",d*220,286,122,81,()=>this.review(index+d))
            glyph(n,d<0?"back":"arrow",0,0,40,ink)
        }
        for(const i of [this.side,1-this.side]){
            const ally=i===this.side,x=ally?-270:270
            const caption=t.tactic?orderReport(b,t,i):this.field(i)?.name||uiCopy.Medium.empty
            text(p,fmt(c.vs,ally?c.ally:c.enemy,caption),x,224,524,t.tactic?22:28,ally?teal:coral,true)
        }
        const step=Math.min(72,416/t.events.length)
        t.events.forEach((e,i)=>{
            const u=this.unit(e.hero),v=this.unit(e.target),y=190-(i+.5)*step,ally=owns(this.side,e.hero)
            const id="duelEvent"+i
            const row=details?button(p,id,0,y,1080,step,()=>this.detail(p,t,i)):box(p,id,0,y,1080,step)
            if(i%2===0)surface(row,0,0,1080,step,theme.panel,8)
            if(details)glyph(row,"arrow",517,0,21,teal)
            text(row,ally?c.ally:c.enemy,-501,0,72,24,ally?teal:coral,true)
            text(row,fmt(c.record,u.name,this.targetName(e)),-341,0,239,26,ink,true)
            text(row,this.move(e),-132,0,170,24,teal)
            const defense=e.immune?c.immune:e.dodge?c.dodge:e.block?c.block:""
            const marks=[e.guard&&c.guarded,e.crit&&fmt(c.passiveSource,u.passive?.name||"",c.crit),
                defense&&fmt(c.passiveSource,v.passive?.name||"",defense),e.hits.some(h=>h.absorbed)&&c.absorbed].filter(Boolean)
            if(e.frame?.opened?.length)marks.unshift(e.frame.opened.map(id=>fmt(uiCopy.Medium.begin,fieldFor(id).name)).join(" · "))
            if(e.frame?.events.length>1)marks.push(fmt(uiCopy.Medium.splash,e.frame.events.length))
            if(!marks.length){
                if(e.heroMeter!=null)marks.push(fmt(c.passiveCharge,u.passive.name))
                if(e.targetMeter!=null)marks.push(fmt(c.passiveCharge,v.passive.name))
            }
            if(marks.length)text(row,marks.join("·"),149,0,373,23,e.crit?coral:teal,true).node.name="duelMarks"+i
            text(row,fmt(c.hit,e.hits.reduce((n,h)=>n+h.damage,0)),420,0,151,25,ink)
        })
        key(p,"duelReportBack",c.back,-163,-277,256,()=>this.result())
        key(p,"duelReplay",c.replay,163,-277,282,()=>this.showRound(t,()=>{
            this.stage.sync(b.units)
            this.review(index)
        }),"red")
    }

    private detail(parent:cc.Node,t:Round,index:number){
        if(parent.getChildByName("duelDetail"))return
        const c=this.c,r=this.service.data.rules,e=t.events[index],p=veil(parent,"duelDetail")
        const actor=this.unit(e.hero),target=this.unit(e.target)
        plaque(p,0,0,1020,554,"paper")
        const many=e.frame?.events.length>1
        const effects=(e.frame?.changes||[]).filter(v=>beastFeedback[v.reason]).map(v=>
            this.unit(v.target).name+" "+beastFeedback[v.reason]+(v.amount>0?" +":" −")+Math.abs(v.amount))
        text(p,fmt(c.record,actor.name,this.targetName(e)),0,225,890,38,ink,true)
        const move=e.frame?.beast?fmt(c.vs,this.move(e),e.frame.beast.hint):this.move(e)
        text(p,fmt(c.vs,move,fmt(c.hit,e.hits.reduce((n,h)=>n+h.damage,0))),
            0,171,904,27,coral,true)
        if(many){
            e.frame.events.forEach((event,i)=>{
                const row=surface(p,0,113-(effects.length?52:57)*i,870,effects.length?48:52,theme.panel,6)
                const victim=this.unit(event.target)
                this.portrait(row,victim.id,-378,0,45)
                text(row,victim.name,-231,0,206,25,paper,true)
                const defense=event.dodge?c.dodge:event.immune?c.immune:event.block?c.block:event.crit?c.crit:""
                text(row,defense,0,0,194,22,teal,true)
                text(row,fmt(c.hit,event.hits.reduce((n,h)=>n+h.damage,0)),263,0,260,25,coral,true)
            })
        }else for(const u of [actor,target]){
            const attack=u===actor,side=u.id>0?0:1,ally=side===this.side,a=u.passive
            const row=surface(p,0,effects.length?(attack?68:-55):(attack?63:-80),936,effects.length?112:129,theme.panel)
            row.name="duelSource"+side
            this.portrait(row,u.id,-394,0,90)
            text(row,fmt(c.vs,ally?c.ally:c.enemy,u.name),-226,0,202,27,ally?teal:coral,true)
            if(!a){
                text(row,c.passiveNone,164,0,554,24,ink)
                continue
            }
            const fired=attack?e.crit:e.block||e.dodge||e.immune
            text(row,fmt(fired?c.passiveTrigger:c.passiveWait,a.name,c[a.effect],a.hint),
                164,25,554,26,fired?coral:ink,true)
            // The final unit snapshot may be many rounds ahead. Read the
            // last recorded change before this strike, including a reset to 0.
            let before=t.start.find(v=>v.id===u.id).meter??0
            for(let i=0;i<index;i++){
                const prev=t.events[i]
                if(prev.frame){
                    before=prev.frame.after.find(v=>v.id===u.id).meter??0
                    continue
                }
                if(prev.hero===u.id)before=prev.heroMeter??before
                if(prev.target===u.id)before=prev.targetMeter??before
            }
            const after=attack?e.heroMeter:e.targetMeter,bonus=attack?e.heroBonus:e.targetBonus
            const extra=bonus?fmt(c.meterSpirit,this.field(side)?.name||"",bonus):""
            const miss=attack&&a.effect==="crit"&&(e.dodge||e.immune)
            const line=after==null?fmt(miss?c.meterMiss:c.meterSame,before,r.spiritMax)
                :fmt(c.meterChange,before,after,r.spiritMax,a.name,a.gain,extra)
            text(row,line,164,-26,554,25,teal,true).node.name="duelMeter"+side
        }
        if(effects.length)text(p,effects.join("   ·   "),0,-151,920,24,theme.gold,true).node.name="beastEffects"
        key(p,"duelDetailBack",c.back,0,effects.length?-220:-209,250,()=>clear(p))
    }
}
