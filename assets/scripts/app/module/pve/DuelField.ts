import {box,button,picture,plaque,surface,text,theme} from "./BrushUi"
import {glyph} from "./BrushGlyph"
import {portrait,tone} from "./AtlasUi"
import {uiCopy,formatCopy as fmt} from "./ModuTables"
import {DuelService,owns,Order,Round,Skill} from "./DuelService"
import {clear,key,veil,guide,rates,passiveStats,statLabel,illustrations,ink,wine,teal,paper,faded,mint,coral,Encounter} from "./DuelPages"
import DuelStage from "./DuelStage"
import {bloomReady} from "./TurnMarks"
import type StoryTeaching from "./StoryTeaching"

const modeIcon={focus:"target",ward:"shield",drain:"slow",charge:"bolt"}
const night="#143837",muted="#C0D6D0"

// Both opponents publish the same roster, sealed orders and round reports.
// Only the campaign supplies animal artwork and progression controls.
export interface CampaignDuel {
    teaching?:StoryTeaching
    encounter:Encounter
    readonly forecast?:string
    bodies:Record<number,cc.Node>
    portrait:(parent:cc.Node,id:number,x:number,y:number,size:number)=>cc.Node
    beginTurn:(round:number)=>void
    results:(panel:cc.Node,review:()=>void)=>void
    readonly canPractice?:boolean
    practice?:(panel:cc.Node,round:number)=>void
    speed:number
}

// Live state may advance while a previous round is still on screen. Keep a
// separate playback cursor. Only committed rounds ever reach DuelStage.
export default class DuelField {
    private readonly c=uiCopy.Duel
    private readonly stage:DuelStage
    private readonly names:Record<number,string>={}
    private readonly side=this.room.side
    private cursor=0
    private playing=false
    private selected:Skill
    private target=0
    private hud:cc.Node
    private clock:cc.Label
    private get room(){return this.service.data.room}
    private get battle(){return this.room.battle}
    private get locked(){return this.room.locked[this.side]}

    constructor(private page:cc.Node,private service:Pick<DuelService,"data"|"remaining"|"writing">,
        private submit:(order:Order)=>void,private leave:()=>void,private campaign?:CampaignDuel){
        const b=this.battle
        picture(page,"abyssTerrace",0,78,1800,900)
        for(const s of b.skills)this.names[s.id]=s.name
        this.stage=new DuelStage(page,b.units,this.side,b.rageMax,id=>this.tap(id),this.names,illustrations(),{
            max:service.data.rules.spiritMax,
            spirits:(b.spirits||[]).map(id=>service.data.rules.spirits.find(v=>v.id===id))
        },campaign?.bodies)
        if(campaign)this.stage.speed=campaign.speed
        this.stage.brisk=!!campaign?.teaching?.intro
        // On re-entry, do not spend a player's decision time replaying old
        // attacks. If we joined during the reveal, catch that one round.
        this.cursor=b.rounds.length
        if(this.cursor&&this.room.phase==="playing"&&service.remaining>service.data.rules.turnSeconds)this.cursor--
        this.update()
    }

    destroy(){this.stage.destroy()}

    tick(seconds:number){
        if(!this.clock)return
        this.clock.string=this.campaign?.teaching?.paused?uiCopy.StoryGuide.paused:fmt(this.c.clock,seconds)
        this.clock.node.color=tone(seconds<10?coral:paper)
    }
    update(){
        if(this.playing)return
        const b=this.battle
        if(this.cursor<b.rounds.length){
            // A long pause can span more than one reveal and decision.
            if(b.rounds.length-this.cursor===1){
                const round=b.rounds[this.cursor++]
                this.showRound(round,()=>{
                    this.selected=undefined
                    this.target=0
                    this.update()
                })
                return
            }
            this.cursor=b.rounds.length
            this.selected=undefined
            this.target=0
        }
        this.stage.sync(b.units)
        if(this.room.phase==="done")this.result()
        else{
            this.campaign?.beginTurn(b.round)
            this.decide()
        }
    }

    private reset(name:string){
        clear(this.hud)
        this.clock=undefined
        return this.hud=box(this.page,name,0,0,1,1)
    }
    private unit(id:number){return this.battle.units.find(u=>u.id===id)}
    private portrait(parent:cc.Node,id:number,x:number,y:number,size:number){
        return this.campaign&&id<0?this.campaign.portrait(parent,id,x,y,size):portrait(parent,Math.abs(id),x,y,size)
    }
    private team(side:number){return this.battle.units.filter(u=>owns(side,u.id))}
    private spirit(side:number){return this.service.data.rules.spirits?.find(s=>s.id===this.battle.spirits?.[side])}
    private order(o:Order,auto=false){
        return auto?this.c.skipped:!o?.skill?this.c.pass:fmt(this.c.vs,this.names[o.skill],this.unit(o.target).name)
    }
    private bar(hud:cc.Node,n:number,live:boolean,trial=false){
        const c=this.c,r=this.room,b=this.battle
        const procs:cc.Label[]=[]
        surface(hud,0,314,4800,100,night,0).name="duelHeader"
        surface(hud,0,-282,4800,188,theme.paper,0).name="duelFooter"
        surface(hud,0,264,4800,2,night,0).name="topRule"
        surface(hud,0,-188,4800,2,theme.line,0).name="bottomRule"
        text(hud,fmt(c.playing,n,b.roundLimit),0,331,265,24,muted)
        const control=(id:string,x:number,icon:string,title:string,action:()=>void)=>{
            const n=button(hud,id,x,312,146,86,action)
            surface(n,0,0,140,58,"#28504D",12)
            glyph(n,icon,-44,0,28,paper)
            return text(n,title,18,0,90,24,paper,true)
        }
        if(live){
            this.clock=text(hud,"",0,292,226,32,paper,true)
            this.clock.node.name="duelClock"
            this.tick(this.service.remaining)
            control("duelResign",552,"flag",this.campaign?uiCopy.Shanhai.exit:c.resign,()=>this.resign())
            control("duelInstruct",-552,"info",this.campaign?.encounter.mechanic||c.guide,
                ()=>guide(hud,this.service.data.rules,this.campaign?.encounter))
        }else{
            text(hud,trial?fmt(uiCopy.StoryPractice.stamp,n):c.reveal,0,292,226,30,paper,true)
            if(this.campaign){
                const rate=control("storySpeed",552,"speed",fmt(uiCopy.Shanhai.speed,this.stage.speed),()=>{
                    this.stage.speed=this.campaign.speed=this.campaign.speed===1?2:1
                    rate.string=fmt(uiCopy.Shanhai.speed,this.stage.speed)
                })
            }
        }
        for(const i of [this.side,1-this.side]){
            const ally=i===this.side,x=ally?-300:300,color=ally?mint:coral
            const spirit=this.spirit(i)
            const label=spirit?fmt(c.spiritSide,r.names[i],spirit.name):r.names[i]
            text(hud,label,x,330,332,26,color,true).node.name="duelSide"+i
            if(live){
                const preview=!ally&&this.campaign?.teaching?.preview
                if(preview){
                    text(hud,preview,x,292,337,24,paper,true).node.name="storyPreview"
                    continue
                }
                text(hud,fmt(c.mana,b.mana[i],b.manaMax),x-68,292,129,25,paper,true)
                surface(hud,x,292,2,18,"#537672",0)
                text(hud,r.locked[i]?c.locked:c.active,x+63,292,114,23,muted)
            }else{
                procs[i]=text(hud,ally?c.ally:c.enemy,x,292,345,23,muted)
                procs[i].node.name="duelProc"+i
            }
        }
        return procs
    }
    private showRound(round:Round,done:()=>void,trial=false){
        this.playing=true
        const hud=this.reset("duelReveal")
        const procs=this.bar(hud,round.round,false,trial)
        const c=this.c
        glyph(hud,"swords",0,-272,44,faded)
        const spells=round.orders.map(o=>this.battle.skills.find(v=>v.id===o.skill))
        const ward=spells.find(s=>s?.mode==="ward"),offense=spells.find(s=>s?.aim==="enemy")
        const blocked=ward&&offense&&round.orders[0].target===round.orders[1].target&&
            round.start.some(u=>u.id===round.orders[0].target&&u.shield>0)
        for(const i of [this.side,1-this.side]){
            const ally=i===this.side,x=ally?-325:325
            const o=round.orders[i],s=spells[i]
            text(hud,this.order(o,round.auto[i]),x,-246,515,32,ally?teal:wine,true)
            const counter=blocked&&s===offense
            text(hud,counter?fmt(c.counter,ward.name,offense.name):s?s.hint:c.held,x,-301,550,25,counter?wine:faded,counter)
        }
        this.stage.play(round,()=>{
            this.playing=false
            if(cc.isValid(this.page,true))done()
        },(lines,attack)=>{
            if(!cc.isValid(hud,true))return
            if(!trial&&attack.guard)this.campaign?.teaching?.intercept(hud,round,attack)
            procs.forEach((label,i)=>{
                label.string=lines[i]||(i===this.side?c.ally:c.enemy)
                label.node.color=tone(lines[i]?paper:muted)
            })
        })
    }
    private get available(){
        if(!this.selected||this.selected.cost>this.battle.mana[this.side])return []
        const ally=this.selected.aim==="ally"
        return this.battle.units.filter(u=>u.hp&&owns(this.side,u.id)===ally).map(u=>u.id)
    }
    private tap(id:number){
        if(this.locked||this.playing||this.service.writing||this.room.phase!=="playing")return
        if(this.selected&&!this.available.includes(id))return
        this.target=this.target===id?0:id
        this.decide()
    }
    private decide(){
        const hud=this.reset(this.locked?"duelLocked":"duelOrders"),b=this.battle,r=this.room,c=this.c
        this.bar(hud,b.round,true)
        const mana=b.mana[this.side],s=this.selected,available=this.available
        if(this.locked){
            const order=r.mine
            this.stage.select([],order?.target||0)
            glyph(hud,"lock",-166,-249,34,teal)
            text(hud,c.wait,21,-249,348,31,ink,true)
            if(order)text(hud,this.order(order),0,-304,640,26,teal,true)
            return
        }
        this.stage.select(available,this.target)
        const target=this.unit(this.target),ready=s&&available.includes(this.target)
        const e=this.campaign?.encounter
        const hint=target?fmt(c.inspected,owns(this.side,target.id)?c.ally:c.enemy,target.name,target.hp,target.maxHp,target.rage,target.speed,target.ultimate)
            :s?s.cost>mana?c.short:e&&s.aim==="enemy"?uiCopy.Shanhai.target:fmt(c.target,s.aim==="ally"?c.ally:c.enemy)
            :r.misses[this.side]?fmt(c.late,this.service.data.rules.missLimit):e?fmt(c.vs,e.mechanic,this.campaign.forecast||e.hint):c.choose
        const rules=this.service.data.rules
        const guardian=target&&rules.spiritMax?this.spirit(target.id>0?0:1):undefined
        let stats=target&&(rules.spiritMax?passiveStats(target,rules,guardian):rates(target,rules))
        if(target&&bloomReady(target,b.rounds[b.rounds.length-1]?.events||[])){
            const a=target.passive,bonus=guardian?.effect===a.effect?guardian.bonus:0
            const ready=(target.meter??0)+a.gain+bonus>=rules.spiritMax
            stats=stats.replace(a.hint,ready?c.bloomArmed:c.bloomCharge)
        }
        // One line of guidance follows the current step. Keep the full skill
        // description available until a target replaces it with live stats.
        if(stats){
            text(hud,hint,-327,-218,590,24,ink,true)
            surface(hud,-19,-218,2,30,theme.line,0)
            statLabel(text(hud,stats,306,-218,628,24,teal,true),rules,true)
        }else if(s&&!target){
            text(hud,hint,335,-218,565,25,available.length?teal:wine,true)
        }else if(!this.campaign?.teaching?.hint(hud)){
            text(hud,b.priority===this.side?c.next:c.later,-510,-218,217,23,faded)
            text(hud,hint,120,-218,965,25,!target&&r.misses[this.side]?wine:ink,true)
        }
        const step=864/b.skills.length
        b.skills.forEach((v,i)=>{
            const active=s?.id===v.id,afford=v.cost<=mana
            const detail=text(hud,v.hint,-300,-218,640,24,ink)
            detail.node.name="duelHint"+v.id
            detail.node.active=active&&!target
            const w=step-12
            const n=button(hud,"duelSkill"+v.id,-196+(i-(b.skills.length-1)/2)*step,-296,w,96,()=>{
                if(this.service.writing||!hud.activeInHierarchy)return
                this.selected=active?undefined:v
                this.target=0
                this.decide()
            })
            surface(n,0,0,w,96,active?teal:afford?paper:theme.paper,12,active?undefined:theme.line)
            const color=active?paper:afford?ink:faded
            glyph(n,modeIcon[v.mode],-40,18,29,color)
            text(n,v.name,19,18,w-80,29,color,true)
            text(n,fmt(c.vs,v.aim==="ally"?c.ally:c.enemy,fmt(c.cost,v.cost)),0,-20,w-16,22,
                active?paper:afford?faded:wine)
        })
        const send=(o:Order)=>{
            if(!this.service.writing&&hud.activeInHierarchy&&!this.locked)this.submit(o)
        }
        const pass=button(hud,"duelPass",320,-296,128,96,()=>send({skill:0,target:0}))
        surface(pass,0,0,128,96,theme.tint)
        text(pass,c.pass,0,0,110,28,teal,true)
        if(!s&&!target&&this.campaign?.teaching?.choice(hud,send))return
        const lock=button(hud,"duelLock",509,-296,226,96,()=>{
            if(ready)send({skill:s.id,target:this.target})
        })
        lock.getComponent(cc.Button).interactable=!!ready
        surface(lock,0,0,226,96,ready?wine:theme.line)
        text(lock,c.lock,0,ready?18:0,180,30,ready?paper:faded,true)
        if(ready)text(lock,this.order({skill:s.id,target:this.target}),0,-20,207,23,paper)
    }
    private resign(){
        const c=this.c,p=veil(this.hud,"duelConfirm")
        plaque(p,0,0,708,270,"paper")
        text(p,this.campaign?uiCopy.Shanhai.ask:c.ask,0,63,627,31,ink,true)
        key(p,"duelContinue",c.continue,-151,-50,250,()=>clear(p))
        key(p,"duelSurrender",this.campaign?uiCopy.Shanhai.exit:c.resign,151,-50,250,()=>{clear(p);this.leave()},"red")
    }

    private result(){
        const b=this.battle,c=this.c,w=b.winner,r=this.room
        const p=veil(this.reset("duelDone"),"duelResult",182)
        plaque(p,0,0,1060,599,"paper")
        const fill=w===-1?ink:w===this.side?teal:wine
        const stamp=surface(p,0,this.campaign?222:207,88,88,fill,14)
        stamp.name="stamp"
        text(stamp,w===-1?c.draw:w===this.side?c.victory:c.defeat,0,1,79,62,paper,true)
        const reason=b.reason==="resign"?fmt(c.resigned,w===this.side?c.enemy:c.ally)
            :b.reason==="timeout"?(w===-1?c.both:w===this.side?c.enemy:c.ally)+c.timeout
            :this.campaign&&b.reason==="wipe"?uiCopy.Shanhai.wipe:c[b.reason]
        text(p,fmt(c.report,b.rounds.length,reason),0,104,993,29,ink,true)
        for(const seat of [this.side,1-this.side]){
            const ally=seat===this.side,x=ally?-250:250,team=this.team(seat),color=ally?teal:wine
            surface(p,x,-51,484,230,paper)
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
                }else{
                    if(e.block)block++
                    if(e.dodge)dodge++
                    if(e.immune)immune++
                }
            }
            const totals=fmt(c.totals,team.filter(u=>u.hp).length,+(100*hp/full).toFixed(2),damage)
            text(p,totals,x,-99,453,24,color,true)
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
        if(b.rounds.length)key(p,"duelReview",c.history,-170,-222,290,review)
        key(p,"duelFinish",c.return,b.rounds.length?170:0,-222,290,this.leave,"red",90)
    }

    // The trial owns a temporary HUD. Restore the real units and the exact
    // comparison sheet when playback finishes, without advancing the cursor.
    playPractice(clips:Round[]){
        if(!this.campaign?.canPractice||this.room.phase!=="done"||this.playing||!clips.length)return
        const saved=this.hud
        saved.active=false
        this.hud=undefined
        const play=(i:number)=>this.showRound(clips[i],()=>{
            if(i+1<clips.length){play(i+1);return}
            this.stage.sync(this.battle.units)
            clear(this.hud)
            this.hud=saved
            saved.active=true
        },true)
        play(0)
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
            text(p,fmt(c.vs,ally?c.ally:c.enemy,this.order(t.orders[i],t.auto[i])),x,224,512,28,ally?teal:wine,true)
        }
        const step=Math.min(72,416/t.events.length)
        t.events.forEach((e,i)=>{
            const u=this.unit(e.hero),v=this.unit(e.target),y=190-(i+.5)*step,ally=owns(this.side,e.hero)
            const id="duelEvent"+i
            const row=details?button(p,id,0,y,1080,step,()=>this.detail(p,t,i)):box(p,id,0,y,1080,step)
            if(i%2===0)surface(row,0,0,1080,step,paper,8)
            if(details)glyph(row,"arrow",517,0,21,teal)
            text(row,ally?c.ally:c.enemy,-501,0,72,24,ally?teal:wine,true)
            text(row,fmt(c.record,u.name,v.name),-341,0,239,26,ink,true)
            text(row,e.kind==="ultimate"?u.ultimate:c.basic,-132,0,170,24,teal)
            const defense=e.immune?c.immune:e.dodge?c.dodge:e.block?c.block:""
            const marks=[e.guard&&c.guarded,e.crit&&fmt(c.passiveSource,u.passive?.name||"",c.crit),
                defense&&fmt(c.passiveSource,v.passive?.name||"",defense),e.hits.some(h=>h.absorbed)&&c.absorbed].filter(Boolean)
            if(!marks.length){
                if(e.heroMeter!=null)marks.push(fmt(c.passiveCharge,u.passive.name))
                if(e.targetMeter!=null)marks.push(fmt(c.passiveCharge,v.passive.name))
            }
            if(marks.length)text(row,marks.join("·"),149,0,373,23,e.crit?wine:teal,true).node.name="duelMarks"+i
            text(row,fmt(c.hit,e.hits.reduce((n,h)=>n+h.damage,0)),420,0,151,25,ink)
        })
        const practice=this.campaign?.canPractice
        if(practice)key(p,"practiceRound",uiCopy.StoryPractice.change,0,-277,258,()=>this.campaign.practice(p,t.round))
        key(p,"duelReportBack",c.back,practice?-331:-163,-277,256,()=>this.result())
        key(p,"duelReplay",c.replay,practice?331:163,-277,282,()=>this.showRound(t,()=>{
            this.stage.sync(b.units)
            this.review(index)
        }),"red")
    }

    private detail(parent:cc.Node,t:Round,index:number){
        if(parent.getChildByName("duelDetail"))return
        const c=this.c,r=this.service.data.rules,e=t.events[index],p=veil(parent,"duelDetail")
        const actor=this.unit(e.hero),target=this.unit(e.target)
        plaque(p,0,0,1020,554,"paper")
        text(p,fmt(c.record,actor.name,target.name),0,225,890,38,ink,true)
        text(p,fmt(c.vs,e.kind==="ultimate"?actor.ultimate:c.basic,fmt(c.hit,e.hits.reduce((n,h)=>n+h.damage,0))),
            0,171,904,27,wine,true)
        for(const u of [actor,target]){
            const attack=u===actor,side=u.id>0?0:1,ally=side===this.side,a=u.passive
            const row=surface(p,0,attack?63:-80,936,129,paper)
            row.name="duelSource"+side
            this.portrait(row,u.id,-394,0,90)
            text(row,fmt(c.vs,ally?c.ally:c.enemy,u.name),-226,0,202,27,ally?teal:wine,true)
            if(!a){
                text(row,c.passiveNone,164,0,554,24,ink)
                continue
            }
            const fired=attack?e.crit:e.block||e.dodge||e.immune
            text(row,fmt(fired?c.passiveTrigger:c.passiveWait,a.name,c[a.effect],a.hint),
                164,25,554,26,fired?wine:ink,true)
            // The final unit snapshot may be many rounds ahead. Read the
            // last recorded change before this strike, including a reset to 0.
            let before=t.start.find(v=>v.id===u.id).meter??0
            for(let i=0;i<index;i++){
                const prev=t.events[i]
                if(prev.hero===u.id)before=prev.heroMeter??before
                if(prev.target===u.id)before=prev.targetMeter??before
            }
            const after=attack?e.heroMeter:e.targetMeter,bonus=attack?e.heroBonus:e.targetBonus
            const extra=bonus?fmt(c.meterSpirit,this.spirit(side).name,bonus):""
            const miss=attack&&a.effect==="crit"&&(e.dodge||e.immune)
            const line=after==null?fmt(miss?c.meterMiss:c.meterSame,before,r.spiritMax)
                :fmt(c.meterChange,before,after,r.spiritMax,a.name,a.gain,extra)
            text(row,line,164,-26,554,25,teal,true).node.name="duelMeter"+side
        }
        key(p,"duelDetailBack",c.back,0,-209,250,()=>clear(p))
    }
}
