import {tables,contract,startLife,onTables,uiCopy,formatCopy} from "./ModuTables"
import {rankOf} from "./MartialKit"
import {Voyage} from "./Voyage"
import HuntPlayback from "./HuntPlayback"
import {BattleView,huntViewIndex} from "./BattleView"
import {spawnPoint} from "./HuntMotion"
import {finishHunt,startHunt,huntPlan} from "./JadeService"
import MartialBattle from "./MartialBattle"
import InkTheatre from "../../model/InkTheatre"
import {raiseHand} from "../../model/InkRelease"
import {evolutionFactor,evolutionContact} from "./InkCombat"
import { figureDistance2 } from "./InkTerrace"
import {availableTeam,playable} from "../../model/SmithRoster"
import BrushSignals from "./BrushSignals"
import {picture} from "./BrushUi"
import BrushSchools from "./BrushSchools"
import BrushWorkshop from "./BrushWorkshop"
import BrushAtelier from "./BrushAtelier"
import BrushDiary from "./BrushDiary"
import BrushHarbor from "./BrushHarbor"
import BrushPrize from "./BrushPrize"
import { ATTRTYPE, PVESTATE, SCENETYPE, SKILLTYPE, FLYTYPE } from "../../other/FightEnum"
import { DS, ES } from "../../other/Global"
import GameUtils from "../../other/GameUtils"
import HeroManager from "../../manager/HeroManager"
import PlayerManager from "../../manager/PlayerManager"
import StaticManager from "../../manager/StaticManager"
import HeroActor from "../../model/hero/HeroActor"
import ActorBase from "../../model/ActorBase"
import MonsterActor from "../../model/monster/MonsterActor"
import UnitManager from "../../model/UnitManager"
import PveScene from "./PveScene"
import BrushChapter from "./BrushChapter"
import BrushArts from "./BrushArts"
import BrushTelemetry from "./BrushTelemetry"
import BrushMonitor from "./BrushMonitor"
import {pace} from "./BrushBalance"
import {TRAINED} from "./BrushGrowth"
import BrushEffects from "./BrushEffects"
import BrushHud from "./BrushHud"
import BrushField, { distance, pos } from "./BrushField"
import { best, saveBest, challenge, books, victims, onward, remember, Watch, BrushPlan, BrushWorld, Spawn, WAVES } from "./BrushTypes"

type Warning = {path:number,tag:string,in:number,count:number}
let foes:Record<string,string>
onTables(()=>foes={
        drummer:uiCopy.BrushScene.foe_drummer,
        retainer:uiCopy.BrushScene.foe_retainer,
        boss:uiCopy.BrushScene.foe_boss,
        captain:uiCopy.BrushScene.foe_captain,
        charge:uiCopy.BrushScene.foe_charge,
        ward:uiCopy.BrushScene.foe_ward,
        shears:uiCopy.BrushScene.foe_shears,
        coat:uiCopy.BrushScene.foe_coat,
        armor:uiCopy.BrushScene.foe_armor,
        double:uiCopy.BrushScene.foe_double,
        crack:uiCopy.BrushScene.foe_crack,
        normal:uiCopy.BrushScene.foe_normal
})
let priority:string[]
onTables(t=>priority=t.balance.priority)

type Status = Parameters<BrushWorld["status"]>[1]

/** A separate run using the existing tower positions, actors, launches and collision system. */
@cc._decorator.ccclass
export default class BrushScene extends PveScene implements BrushWorld {
    plan:BrushPlan
    wave=0
    time=0
    paths:number[]=[]
    chapter:BrushChapter
    arts:BrushArts
    schools:BrushSchools
    workshop:BrushWorkshop
    private atelier:BrushAtelier
    private signals:BrushSignals
    private monitor:BrushMonitor
    private waveTimes:number[]=[]
    private pressure:number[]=[]
    readBalance(){
        const step=pace(Math.max(1,this.wave))
        return {...this.telemetry.read(),time:this.time,wave:this.wave,waves:WAVES,
            phase:step.index,title:step.name,pressure:this.pressure,life:this.life,maxLife:tables.progression.life}
    }
    private shifted=0
    // Positions and collisions stay in the authored paper space. Only this
    // parent moves, so attacks, telegraphs and touch previews share one matrix.
    screen:cc.Node
    private painting:cc.Node
    huntView:BattleView
    // InkScroll checks this flag when drawing the shared stone grid.
    readonly painted:boolean=true
    private forecasts:Warning[]=[]
    private forecastAt=-1
    private effects:BrushEffects
    field:BrushField
    hud:BrushHud
    private queue:Spawn[]=[]
    private since=0
    private silenceUntil=0
    private entering=false
    private step=0
    private clock=0
    private nextBlood=0
    private resolved=new WeakSet<MonsterActor>()
    private bossDefeated=false
    private countdown=0
    life=tables.progression.life
    harbor:BrushHarbor
    private prize:BrushPrize
    private diary:BrushDiary
    private checkpoint:Watch
    private chooseRisk=false
    private hitStop=0
    private won=false
    private endDelay=0
    safeSpeed=true
    shield=false
    get rivers(){return !!this.plan.rivers}
    get practice(){return !!this.plan.checkpoint}
    get boat(){return this.harbor.boat}
    get routePoints(){return this.harbor.routes}
    get warning(){return this.harbor.warning}
    get victim(){return victims[this.plan.chapter-1]}
    get note(){return this.prize.note}
    get riskHint(){return this.prize.hint}
    get objective(){
        if(this.plan.hunt)return formatCopy(uiCopy.Hunt.start,this.plan.hunt.units.find(u=>u.id===-1).name,this.plan.hunt.roundLimit)
        if(this.practice)return uiCopy.BrushScene.objective
        if(!this.started||this.wave<=1)return formatCopy(uiCopy.BrushScene.objective2, this.victim)
        if(this.wave===WAVES){
            if(!this.bossDefeated)return uiCopy.BrushScene.objective3
            const count=this.monsters.filter(m=>!m.isDead).length+this.remaining
            return formatCopy(uiCopy.BrushScene.objective4, count)
        }
        return uiCopy.BrushScene.objective5
    }
    forecast(seconds:number){
        if(this.time>=this.forecastAt){
            this.forecastAt=this.time+.1
            this.forecasts.length=0
            for(const e of this.queue){
                if(e.id===tables.balance.cargo||e.tag==="letter"||e.tag==="skiff")continue
                const t=Math.max(0,e.at-this.since),tag=e.tag||"normal"
                const f=this.forecasts.find(row=>row.path===e.path)
                if(!f)this.forecasts.push({path:e.path,tag,in:t,count:1})
                else if(t-f.in<=1.05){
                    f.count++
                    if(priority.indexOf(tag)>priority.indexOf(f.tag))f.tag=tag
                }
            }
            this.forecasts.sort((a,b)=>a.in-b.in||priority.indexOf(b.tag)-priority.indexOf(a.tag))
        }
        return this.forecasts.filter(f=>f.in<=seconds)
    }
    get incoming(){
        const f=this.forecast(4)[0]
        if(!f)return ""
        const when=f.in<.15?uiCopy.BrushScene.incoming:formatCopy(uiCopy.BrushScene.incoming2, Math.ceil(f.in))
        return this.harbor.gateForPath(f.path)+" · "+(foes[f.tag]||uiCopy.BrushScene.foe_normal)+(f.count>1?formatCopy(uiCopy.BrushScene.incoming3, f.count):"")+" · "+when
    }
    private get challengeProgress(){
        const task=challenge(this.plan.chapter)
        const progress=task.kind==="rush"?this.workshop?.rushes||0:
            task.kind==="ship"?Number(!!(this.prize.gifts&1))+Number(!!(this.prize.gifts&2)):this.schools?.branches.filter(Boolean).length||0
        return {task,progress}
    }
    get challengeInfo(){
        const {task,progress}=this.challengeProgress
        const action=task.kind==="rush"?uiCopy.BrushScene.challengeInfo:task.kind==="ship"?uiCopy.BrushScene.challengeInfo2:uiCopy.BrushScene.challengeInfo3
        return action+" "+progress+" / "+task.goal+(task.kind==="ship"?uiCopy.BrushScene.challengeInfo4:task.kind==="train"?uiCopy.BrushScene.challengeInfo5:uiCopy.BrushScene.challengeInfo6)
    }
    get merits(){
        const {task,progress}=this.challengeProgress
        return [
            {name:uiCopy.BrushScene.merits,desc:uiCopy.BrushScene.merits2,earned:this.won},
            {name:uiCopy.BrushScene.merits3,desc:uiCopy.BrushScene.merits4,earned:this.won&&!this.harbor.hits.length},
            {name:uiCopy.BrushScene.merits5,desc:task.name,earned:this.won&&progress>=task.goal}
        ]
    }
    playback:HuntPlayback
    voyage:Voyage
    private martial=new MartialBattle(this)
    get advice(){
        if(this.practice)return uiCopy.BrushScene.advice
        if(this.won){
            const task=challenge(this.plan.chapter)
            if(!this.merits[2].earned)return task.kind==="ship"?uiCopy.BrushScene.advice2:
                formatCopy(uiCopy.BrushScene.advice3, task.name)
            if(!this.harbor.hits.length)return uiCopy.BrushScene.advice4
        }
        const hits=this.harbor.hits,last=hits[hits.length-1]
        if(!last)return uiCopy.BrushScene.advice5
        if(this.wave===WAVES&&!this.won&&!this.bossDefeated&&last.source===this.boss?.data?.name)return uiCopy.BrushScene.advice6
        const side=last.gate
        if(this.shifted!==this.wave)return formatCopy(uiCopy.BrushScene.advice7, side)
        if(this.workshop?.silver>=tables.progression.train&&this.schools.branches.some(b=>!b))return formatCopy(uiCopy.BrushScene.advice8, tables.progression.train, side)
        return formatCopy(uiCopy.BrushScene.advice9, side)
    }
    get cause(){
        const events=this.harbor.hits
        if(this.ended&&this.won){
            const feat=formatCopy(uiCopy.BrushScene.cause, this.life)
            if(this.practice)return formatCopy(uiCopy.BrushScene.cause2, feat)
            return feat+(this.plan.trial?uiCopy.BrushScene.cause3:formatCopy(uiCopy.BrushScene.cause4, this.victim))
        }
        const e=events[events.length-1]
        if(!e)return ""
        const count=events.filter(a=>a.at>=e.at-5).length
        return formatCopy(uiCopy.BrushScene.cause5, e.gate, e.source, e.cost)+(count>1?formatCopy(uiCopy.BrushScene.cause6, count):uiCopy.BrushScene.cause7)
    }
    // 回放只读取战斗记录，不重放命中声。
    replay(parent:cc.Node,onClose?:()=>void){this.diary.replay(parent,onClose)}
    retryWave(){
        if(!this.ended||!this.checkpoint||this.plan.pact!=="none")return
        this.leave(true,this.checkpoint)
    }
    pickRisk(chase:boolean){this.prize.take(chase)}
    cutChain(m:MonsterActor){if(this.harbor)this.harbor.cut(m)}
    snipe(p:cc.Vec2){
        if(!this.started||this.fm.isPause)return false
        const target=this.monsters.find(m=>!m.isDead&&this.field.get(m).spec.tag==="shears"&&figureDistance2(m.node,p)<44*44)
        if(!target)return false
        this.hit(this.heroes[0],target,target._realValue.getUseAttr(ATTRTYPE.hp),"snip",p)
        this.notice(uiCopy.BrushScene.snipe,p)
        return true
    }
    kills=0
    casts=0
    get combos(){return this.arts?this.arts.combos:0}
    automatic=true
    speed=1
    boss:MonsterActor
    get heroes(){return this.heros}
    get enemies(){return this.monsters}
    get silenced(){return this.time<this.silenceUntil}
    get started(){return this.pveState===PVESTATE.battle}
    get ended(){return this.pveState===PVESTATE.ended}
    get remaining(){return this.queue.length}
    get title(){return books[this.plan.chapter-1].name}

    onLoad(){
        super.onLoad()
        this.screen=this.canvas
        this.canvas=new cc.Node("RiverWorld")
        this.screen.addChild(this.canvas,1)
        this.screen.on(cc.Node.EventType.SIZE_CHANGED,this.frameRiver,this)
    }
    init() {
        this.fm.brush=this
        this.plan={...this.fm.customData.brush,team:this.fm.customData.brush.hunt?.team.slice()||availableTeam(this.fm.customData.brush.team)}
        this.voyage=new Voyage(this.plan.hunt)
        this.waveId=this.fm.waveId
        this.waveData=StaticManager.getWaveData(this.waveId)
        this.stageData={...StaticManager.getPveStage(String(this.waveData.stage_id))}
        this.paths=JSON.parse(this.stageData.route)
        const append=tables.chapters[this.plan.chapter-1].appendPaths
        if(append)this.paths.push(...append)
        this.stageData.route=JSON.stringify(this.paths)
        // One crossing in the source table contains two cell numbers joined by a decimal.
        // The map cache is session-local. Never edit a shared campaign route.
        const fix=tables.chapters[this.plan.chapter-1].routeFix
        if(fix){
            const map=this.fm.getCacheMap(fix.path)
            map.data=map.data.replace(fix.from,fix.to)
        }
        this.fm.stageDatas=[this.stageData]
        this.fm.maxMonster=ES(tables.balance.maxMonster)
        this.fm.maxUp=ES(this.plan.team.length)
        this.listNode.active=this.downNode.active=this.fightBtn.active=false
        this.effects=new BrushEffects(this.canvas,!!this.plan.hunt)
        this.field=new BrushField(this,(m,s)=>this.harbor.arrive(m,s))
        this.arts=new BrushArts(this)
    }
    initView() {}
    initListener() {}
    // Experience and extra choices in this mode belong to this run only.
    handExp() {}
    handRandomLayer() {}
    handMachineLayer() {}

    initData() {
        this.life=startLife(this.plan.trial)
        this.telemetry=new BrushTelemetry()
        this.harbor=new BrushHarbor(this)
        this.harbor.setup()
        this.chapter=new BrushChapter(this)
        this.diary=new BrushDiary(this)
        this.prize=new BrushPrize(this)
        for(const index of this.mapView.towers){
            const p=this.fm.getCachPos(index)
            this.towers.push({index,pos:p,node:null,rect:cc.rect(p.x-37.5,p.y-37.5,75,75)})
        }
        const cp=this.plan.checkpoint
        if(this.rivers){
            this.scroll.battle()
            this.schools=new BrushSchools(this)
            this.workshop=new BrushWorkshop(this)
            if(cp?.river)this.workshop.restore(cp.river,cp.wave)
        }else if(this.plan.hunt){
            for(const id of this.plan.team){
                // Medium artwork is owned by HuntPlayback alone. These
                // heroes have no tower-mode HeroActor or local attack AI.
                if(tables.medium.some(h=>h.id===id))continue
                const unit=this.plan.hunt.units.find(u=>u.id===id)
                this.arrange(id,spawnPoint(unit),1).node.scale=tables.stage[0].heroScale/100
            }
        }else this.deploy(cp?cp.wave:1,cp&&cp.seats)
        this.displayPaper()
        if(!this.plan.hunt)this.signals=new BrushSignals(this)
        if(cp)this.restore(cp)
        this.harbor.redraw(0)
        this.hud=new BrushHud(this)
        for(let i=1;i<=WAVES;i++)this.pressure.push(pace(i).pressure)
        this.monitor=new BrushMonitor(this.screen,()=>this.readBalance())
        if(this.rivers&&!this.practice)this.prepareShore()
        if(this.plan.hunt)this.scheduleOnce(()=>this.startFight(),0)
    }
    private deploy(n:number,formation?:number[]){
        const size=Math.min(this.plan.team.length,tables.progression.arrivals.filter(at=>at<=n).length)
        while(this.heroes.length<size){
            const seats=this.towers.filter(t=>!t.node)
            const i=this.heroes.length
            const score=(t:TOWERDATA)=>{
                let near=180
                for(const unit of this.heros)near=Math.min(near,distance(unit.node,t.pos))
                return near-.36*distance(t.pos,{x:-218,y:21})-Math.max(0,104-distance(t.pos,this.boat))*1.9
            }
            seats.sort((a,b)=>score(b)-score(a))
            const seat=(formation&&seats.find(t=>t.index===formation[i]))||seats[0]
            if(!seat)break
            if(!this.arrange(this.plan.team[i],seat.pos,n,seat.index))break
        }
    }
    arrange(id:number,p:cc.Vec2,n:number,index=300+this.heroes.length):HeroActor{
        if(!playable(id))return null
        const data=HeroManager.getHeroDataById(String(id)),count=this.heroes.length
        if(!data)return null
        this.createHero({...data,extraStates:data.extraStates.slice()},pos(p),index)
        const h=this.heroes[count]
        if(!h)return null
        if(this.started){
            this.martial.enlist(h)
            h.isFight=true
            h._auto.auto=this.automatic
            this.fm.equipProp.set(h.uid,new Map())
            this.fm.heroHurt.set(h.uid,0)
            this.fm.jobMax=ES(this.heroes.length)
            this.rage(h,h._skill.getMaxRage()*tables.balance.arrivalRage)
            if(!this.workshop){
                this.fx("summon",pos(h.node),pos(h.node),54,.85)
                this.notice(formatCopy(uiCopy.BrushScene.arrange, h.data.name),pos(h.node))
            }
        }
        if(n>2)h.addExp(Math.floor((n-1)/2)*h._realValue.getUseAttr(ATTRTYPE.upExp))
        return h
    }
    dismiss(h:HeroActor){
        this.martial.remove(h)
        this.fm.equipProp.delete(h.uid)
        this.fm.heroHurt.delete(h.uid)
        this.deleteHero(h)
        this.fm.jobMax=ES(this.heroes.length)
    }
    flanked(m:MonsterActor){return !!this.workshop?.covered(m.node,2)}
    routeLength(path:number){return this.rivers?this.field.length(path):0}
    private frameRiver(){
        if(!this.painting)return
        const full=!this.workshop?.open
        const {width,height}=cc.winSize
        // The planning board shares the battle's world coordinates. Reserve a
        // horizontal hand below it and use the same transform for hit testing.
        const unit=Math.min(width/1440,height/720)
        // The skill hand sits below the field. Keep room for the bottom row
        // and the health strip, with only a small margin at each bank.
        // Keep the raid's feet in the same 1440 × 720 safe area as the HUD.
        const scale=this.plan.hunt?unit*1.1:full?Math.min((width-150)/1050,(height-210)/463):unit*1.11
        const pitch=full?scale*.915:Math.min(scale*.92,(height-276*unit)/506)
        this.scroll.framePaper(false)
        this.canvas.setScale(scale,pitch)
        this.canvas.setPosition(218*scale,(full?0:54*unit)-24*pitch)
        this.painting.setPosition(-218,-this.canvas.y/pitch)
        if(this.plan.hunt){
            // Undo just the paper's pitch. Camera punches still move the
            // projected floor and the characters' contact points together.
            this.painting.setScale(unit/scale,unit/pitch)
            this.huntView.resize()
            this.playback?.resize()
        }else this.painting.setContentSize(width/scale,height/pitch)
        this.atelier?.resize()
    }
    private displayPaper(){
        if(!this.painting){
            if(this.plan.hunt){
                // Cold river, fire, thunder, swords, and the underworld.
                const scene=huntViewIndex(this.plan.hunt.region)
                this.huntView=new BattleView(this.scroll.node,scene,1440)
                this.painting=this.huntView.node
            }else this.painting=picture(this.scroll.node,"inkStage/passage"+this.plan.chapter,-218,24,986,506)
            this.painting.zIndex=-9
        }
        this.scroll.showGrid(!this.plan.hunt)
        this.frameRiver()
    }
    get shiftReady(){
        return this.rivers&&this.started&&!this.workshop.open&&this.wave!==this.shifted&&this.countdown===0
    }
    shiftError(h:HeroActor,to:cc.Vec2){
        const i=this.heroes.indexOf(h)
        if(i<0)return uiCopy.BrushScene.shiftError
        const error=this.workshop.position(to,i)
        if(error)return error
        return distance(h.node,to)<tables.balance.shift.distance?uiCopy.BrushScene.shiftError2:""
    }
    shift(h:HeroActor,to:cc.Vec2){
        if(!this.shiftReady||this.fm.isPause)return uiCopy.BrushScene.shift
        const error=this.shiftError(h,to)
        if(error)return error
        const i=this.heroes.indexOf(h),from=pos(h.node)
        this.shifted=this.wave
        this.closeHeroRangeShow()
        this.workshop.setPosition(i,to)
        this.signals.shift(from,to)
        const attacker=this.harbor.active
        const shift=tables.balance.shift
        const counter=attacker&&distance(attacker.node,to)<=shift.radius
        const dmg=this.power(h)*(counter?shift.counter:shift.damage)
        for(const m of this.enemies.slice()){
            if(m.isDead||distance(m.node,to)>shift.radius)continue
            const row=this.field.get(m)?.spec
            if(!row||row.id===tables.balance.cargo||row.tag==="letter"||row.tag==="skiff")continue
            this.harbor.repel(m)
            if(row.tag!=="boss"&&rankOf(+h.pid)>=2)this.status(m,"freeze",shift.freeze)
            this.hit(h,m,dmg,"cross",to)
        }
        if(counter){
            this.hitStop=.075
            this.fx("cross",from,to,shift.radius,.42)
            this.notice(uiCopy.BrushScene.shift2,to)
        }else this.notice(formatCopy(uiCopy.BrushScene.shift3, h.data.name))
        return ""
    }
    private prepareShore(){
        this.signals.clear()
        this.workshop.open=true
        this.frameRiver()
        this.harbor.showCoverage()
        this.closeHeroRangeShow()
        this.hud.planning(true)
        if(this.started)this.fm.pauseGame()
        this.atelier=new BrushAtelier(this,this.screen)
    }
    march(){
        this.atelier.dispose()
        this.atelier=null
        this.frameRiver()
        this.hud.planning(false)
        this.closeHeroRangeShow()
        if(!this.started){this.startFight();return}
        this.fm.resumeGame()
        this.nextWave()
        this.hud.refresh()
    }
    private restore(cp:Watch){
        this.voyage.study={...cp.study}
        this.wave=cp.wave-1
        this.life=cp.life
        this.shield=cp.shield
        this.automatic=cp.automatic
        this.prize.gifts=cp.gift
    }
    private snapshot(){
        this.checkpoint={study:{...this.voyage.study},river:this.workshop?.save(),wave:this.wave,life:this.life,
            seats:this.heroes.map(h=>h.towerIndex),shield:this.shield,
            gift:this.prize.gifts,
            automatic:this.automatic,enemy:this.queue.map(q=>({...q}))}
    }
    relocate(hero:HeroActor,to:cc.Vec2){
        if(this.started||this.ended||this.rivers)return
        const dest=this.towers.find(t=>distance(t.pos,to)<53)
        if(!dest){this.notice(uiCopy.BrushScene.relocate);return}
        const origin=this.towers.find(t=>t.node===hero.node)
        if(!origin || dest===origin)return
        const other=this.heros.find(h=>h.node===dest.node)
        this.changeHeroTower(origin.index,false)
        const move=(h:HeroActor,t:TOWERDATA)=>{
            this.fm.delBattleIndex(h.data.id)
            h.startPos=pos(t.pos)
            h.node.setPosition(t.pos)
            h.setTowerIndex(t.index)
            this.fm.addBattleIndex(t.index,h.data.id)
            this.changeHeroTower(t.index,true,h.node)
        }
        if(other)move(other,origin)
        move(hero,dest)
    }

    startFight() {
        if(!this.hud||this.started||this.ended||this.workshop?.open||(!this.plan.hunt&&this.fm.checkDown()))return
        remember(this.plan)
        this.closeHeroRangeShow()
        this.scroll.battle()
        this.fm.startFight()
        this.pveState=PVESTATE.battle
        if(this.plan.hunt){
            this.wave=1
            this.fm.curWave=ES(this.wave)
            const battle=this.plan.hunt
            this.fm.countTime=ES(battle.durationMs/1000)
            this.playback=new HuntPlayback(this,battle)
        }else{
            this.auto(this.automatic)
            for(const h of this.heros){
                this.martial.enlist(h)
                this.rage(h,h._skill.getMaxRage()*tables.balance.openingRage)
            }
            this.nextWave()
        }
        this.hud.refresh()
    }
    get canRush(){
        return !tables.martial.waves.includes(this.wave)&&!!this.workshop?.rushable&&this.remaining>0&&this.since>=tables.balance.rushWait&&this.countdown===0&&!this.fm.isPause&&
            !this.chooseRisk&&!this.harbor.active
    }
    rush(){
        if(!this.canRush)return
        const pay=this.workshop.worth
        // Keep all unspawned enemies and their deadlines. Only the
        // next wave's clock starts early. An empty lane can't print silver.
        const rest=this.queue.map(e=>({...e,at:Math.max(0,e.at-this.since)}))
        this.workshop.silver+=pay
        this.workshop.rushes++
        this.wavePrize()
        this.nextWave(rest)
        this.notice(formatCopy(uiCopy.BrushScene.rush, pay))
    }
    private nextWave(carry:Spawn[]=[]){
        this.countdown=0
        this.wave++
        this.waveTimes.push(this.time)
        this.since=0
        this.forecastAt=-1
        this.fm.curWave=ES(this.wave)
        this.fm.countTime=ES(pace(this.wave).seconds)
        if(!this.rivers)this.deploy(this.wave)
        this.queue=this.chapter.wave(this.wave)
        this.prize.addShip(this.queue)
        if(carry.length)this.queue=this.queue.concat(carry).sort((a,b)=>a.at-b.at)
        if(this.practice)this.queue=this.plan.checkpoint.enemy.map(e=>({...e}))
        if(this.wave>1){
            for(const h of this.heros) {
                if(this.wave%tables.progression.expPeriod===0)h.addExp(h._realValue.getUseAttr(ATTRTYPE.upExp))
                if(!this.practice)this.rage(h,Math.min(tables.progression.maxWaveRage,h._skill.getMaxRage()*tables.progression.waveRage))
            }
        }
        this.snapshot()
        this.notice(formatCopy(uiCopy.BrushScene.nextWave, this.wave, this.chapter.hint))
    }
    private wavePrize(){
        this.workshop?.clear()
        if(tables.trials.find(t=>t.id===this.plan.trial)?.heal?.indexOf(this.wave)>=0&&this.life<tables.progression.life)this.harm(-1)
    }
    private progress(dt:number) {
        this.time+=dt
        this.since+=dt
        this.telemetry?.advance(dt)
        if(this.countdown>0){
            this.countdown-=dt
            if(this.countdown<=0){
                if(this.workshop?.stopsHere){
                    this.countdown=0
                    this.prepareShore()
                    return
                }
                this.nextWave()
            }
        }
        let kept=0
        for(const e of this.queue){
            if(e.at<=this.since)this.spawn(e)
            else this.queue[kept++]=e
        }
        this.queue.length=kept
        this.chapter.tick(dt)
        this.martial.tick(dt)
        this.schools?.tick(dt)
        this.arts.tick(dt)
        if(this.harbor)this.harbor.tick(dt)
        this.signals?.tick(dt)
        if(this.diary)this.diary.record()
        if(this.life<=0){this.finish(false);return}
        const clear=!this.monsters.some(m=>!m.isDead)
        if(clear&&!this.queue.length&&this.countdown<=0){
            if(this.wave===WAVES||this.practice){
                if(this.wave!==WAVES||this.bossDefeated)this.finish(true)
                return
            }
            this.countdown=this.rivers?tables.balance.riverDelay:tables.balance.fixedDelay
            this.wavePrize()
            const risk=this.chooseRisk
            this.chooseRisk=false
            if(tables.martial.waves.includes(this.wave))this.hud.study(risk)
            else if(risk)this.hud.risk()
        }
    }
    update(dt:number) {
        if(!this.hud)return
        const delta=Math.min(.18,dt)
        this.monitor?.tick(delta)
        if(this.huntView)this.huntView.paused=this.fm.isPause||this.ended
        if(this.ended){
            if(this.endDelay>0){
                this.endDelay-=delta
                this.effects.tick(delta)
                if(this.endDelay<=0)this.hud.result(this.won)
            }
            return
        }
        if(this.fm.isPause)return
        if(this.plan.hunt){
            // Network hunts only play the server timeline. Never advance local
            // tower AI, monster AI, collision damage or campaign settlement.
            if(!this.playback)return
            const before=this.time
            // Playback speed is local to the report. A pause, disconnect or
            // departure must leave the rest of the game's clocks untouched.
            this.time=this.playback.advance(delta*this.speed)
            this.effects.tick(this.time-before)
            if(this.playback.tick()&&!this.plan.hunt.decision)this.finish(this.plan.hunt.win)
            this.hud.tick(delta)
            return
        }
        if(this.hitStop>0){this.hitStop-=delta;return}
        this.effects.tick(delta)
        if(this.started){
            this.clock+=delta
            while(this.clock>=1/60 && !this.fm.isPause && !this.ended){
                this.clock-=1/60
                this.updateMove(1/60)
                if(++this.step===3) {
                    this.step=0
                    this.fm.update2(.05)
                    this.fm.curMonster=ES(this.monsters.length)
                    this.fm.superFast=!this.monsters.length
                    this.updateActors(.05)
                    this.progress(.05)
                }
            }
        }else this.harbor.redraw(delta)
        this.hud.tick(delta)
    }
    auto(enabled:boolean) {
        this.automatic=enabled
        for(const h of this.heros)h._auto.auto=enabled
    }
    pressSkill(h:HeroActor,aim:cc.Vec2) {
        if(!this.started||this.fm.isPause||!h._skill.isFull()){this.notice(uiCopy.BrushScene.pressSkill);return}
        const skill=h._skill.getSkillData()
        const ally=JSON.parse(skill.campType).indexOf(0)>=0
        const nearest=this.nearest(aim)
        if(!ally&&!nearest){this.notice(uiCopy.BrushScene.pressSkill2);return}
        const target=ally?(h.checkTarget(skill)||h):
            [1,11].indexOf(+skill.type)>=0?nearest:aim
        h.addHandSkill(target)
        h.clearCd(String(skill.id))
    }
    point(path:number,index:number){return this.field.point(path,index)}
    origin(m:MonsterActor){return this.field.get(m).path}
    landing(m:MonsterActor,path:number){return this.field.landing(m,path)}
    redirect(m:MonsterActor,path:number){this.field.redirect(m,path)}
    travel(m:MonsterActor,speed:number,dt:number){return this.plan.hunt?null:this.field.move(m,speed,dt)}
    status(m:MonsterActor,k:Status,seconds:number,value?:number){
        this.field.mark(m,k,seconds,value)
    }
    has(m:MonsterActor,k:string){return this.field.has(m,k)}
    spawn(s:Spawn) {
        const m=UnitManager.createMonster(this.monsterItem,String(s.id))
        m.node.opacity=255
        m.setRate(ES(s.hp/DS(m.data.hp)),ES(1))
        m.setPath(String(s.path))
        this.field.bind(m,s)
        if(s.id!==tables.balance.cargo&&s.tag!=="letter"&&s.tag!=="skiff")this.telemetry?.spawn(m,this.wave===1&&s.tag==="normal")
        this.monsters.push(m)
        if(s.tag==="boss"||s.tag==="captain")this.boss=m
        this.chapter.enter(m,s)
        if(this.prize)this.prize.decorate(m,s)
        return m
    }
    killed(m:MonsterActor) {
        if(!this.field.get(m)||this.resolved.has(m))return
        this.resolved.add(m)
        this.telemetry?.killed(m)
        m.isDead=true
        if(this.field.get(m).spec.tag==="boss")this.bossDefeated=true
        this.kills++
        const tag=this.field.get(m).spec.tag
        this.chapter.killed(m)
        if(!this.field.get(m).spec.reinforcement)this.workshop?.earn(tag)
        if(tag==="captain"&&!this.practice){
            this.chooseRisk=true
        }
        if(tag==="skiff")this.prize?.reward()
    }
    harm(amount:number){
        this.life=Math.max(0,Math.min(tables.progression.life,this.life-amount))
        if(amount<0&&this.harbor)this.harbor.heal()
    }
    reward(){
        if(this.workshop){
            this.workshop.silver+=tables.progression.parcelSilver
            this.notice(formatCopy(uiCopy.BrushScene.reward, tables.progression.parcelSilver))
        }
    }
    silence(seconds:number){this.silenceUntil=this.time+seconds}
    // Some legacy passives stack on every cast. Keep each stack useful while
    // limiting runaway growth across the uninterrupted eighteen-wave run.
    private effective(raw:number,actor:ActorBase){
        const p=tables.progression
        const regular=Math.max((actor as HeroActor).battleBase||0,p.attackBase+Math.floor(this.wave/p.attackPeriod)*p.attackStep)
        return raw<=regular?raw:regular+(raw-regular)*p.surplus
    }
    power(h:HeroActor){return this.effective(Math.max(tables.progression.attackFloor,h._realValue.getUseAttr(ATTRTYPE.attack)),h)}
    get bossHealth(){
        if(this.playback)return Math.ceil(100*this.playback.hp/this.plan.hunt.hp)
        if(!this.boss||this.boss.isDead||!cc.isValid(this.boss,true))return 0
        return Math.ceil(100*this.boss._realValue.getUseAttr(ATTRTYPE.hp)/this.field.get(this.boss).spec.hp)
    }
    rage(h:HeroActor,amount:number){h._skill.changeRage(amount)}
    notice(text:string,p?:cc.Vec2){if(this.hud)this.hud.notice(text,p)}
    fx(kind:string,from:cc.Vec2,to:cc.Vec2,r:number,seconds:number){
        this.effects.cast(kind,from,to,r,seconds)
    }
    private training(a:ActorBase){
        return this.schools&&this.schools.branches[this.heroes.indexOf(a as HeroActor)]?TRAINED:1
    }
    private boost(m:MonsterActor,from:cc.Vec2) {
        const zone=this.workshop?(this.workshop.covered(m.node)?tables.balance.covered:tables.balance.exposed):1
        return zone*(this.plan.pact==="solo"?contract("solo").damage:this.plan.pact==="resolve"&&this.harbor.active===m?contract("resolve").breach:1)*this.field.factor(m)*this.chapter.multiplier(m,from)
    }
    modify(m:MonsterActor,a:ActorBase,skill:BULLETDATA,damage:number) {
        if(!a||!skill||damage<=0)return damage
        const raw=a._realValue.getUseAttr(ATTRTYPE.attack)
        if(raw>0)damage*=this.effective(raw,a)/raw
        if(this.schools&&this.heroes.indexOf(a as HeroActor)>=0){
            damage*=this.schools.factor(a as HeroActor,m)*this.training(a)
        }
        const ultimate=+(a as HeroActor).initiativeSkill===+skill.id
        damage*=this.martial.factor(+(a as HeroActor).pid,ultimate)
        const sky=this.plan.pact==="sky"
        const scale=ultimate ? tables.progression.ultimate*(sky?contract("sky").ultimate:1) : sky&&skill.skillType===SKILLTYPE.normal ? contract("sky").normal : 1
        const hit=Math.max(1,Math.floor(damage*scale*this.boost(m,pos(a.node))))
        return m===this.boss ? this.chapter.limitDamage(m,hit) : hit
    }
    contact(a:ActorBase,m:MonsterActor,skill:BULLETDATA,amount:number,crit:boolean){
        if(this.ended||!this.field.get(m))return
        const h=a as HeroActor
        if(amount>0&&!this.silenced)this.martial.contact(h,m)
        if(!m.isDead&&amount>0)this.chapter.focus(m,+h.pid,amount)
        if(!m.isDead&&!this.silenced)this.arts.strike(h,m,+skill.id,amount,crit)
        if(crit && this.plan.pact==="blood" && this.time>=this.nextBlood){
            this.nextBlood=this.time+contract("blood").cooldown
            const p=pos(m.node)
            this.fx("cross",pos(h.node),p,86,.4)
            this.blast(h,p,contract("blood").radius,this.power(h)*contract("blood").damage,"cross",pos(h.node))
        }
    }
    hit(h:HeroActor,m:MonsterActor,amount:number,kind:string,from?:cc.Vec2) {
        if(!m||m.isDead||!m.node||!cc.isValid(m,true)||amount<=0||this.ended)return
        const hp=m._realValue.getUseAttr(ATTRTYPE.hp)
        if(hp<=0)return
        const direct=kind!=="martial"&&kind!=="evolution"&&kind!=="execute"&&kind!=="snip"
        const raw=kind==="snip"||kind==="execute"?hp:
            Math.max(1,Math.floor(amount*this.martial.factor(+h.pid)*this.training(h)*this.boost(m,from||pos(h.node))*evolutionFactor(h,m)))
        const damage=m===this.boss ? this.chapter.limitDamage(m,raw) : raw
        if(!Number.isFinite(damage)||damage<=0)return
        this.telemetry?.hit(m)
        m._realValue.changeHp(hp-damage)
        m.refreshBlood()
        this.fm.ink.impacts?.hit()
        m.node.emit("ink-hit")
        const id=tables.balance.impact[kind]??tables.balance.impact.default
        this.fm.ink.hit(id,m.node,hp<=damage,Math.atan2(m.node.y-h.node.y,m.node.x-h.node.x)*180/Math.PI,h.node)
        if(!PlayerManager.isForbidNumber)this.fm.flyNum(String(damage),FLYTYPE.hurt,m.node,m)
        this.fm.addRecord(h.uid,damage)
        if(hp<=damage){m.isDead=true;this.killed(m)}
        if(direct){
            if(!m.isDead)this.chapter.focus(m,+h.pid,damage)
            evolutionContact(h,m,damage,false)
        }
    }
    private blast(h:HeroActor,p:cc.Vec2,r:number,dmg:number,kind:string,from:cc.Vec2){
        for(const m of this.monsters.slice())if(distance(m.node,p)<=r)this.hit(h,m,dmg,kind,from)
    }
    private nearest(p:cc.Vec2){
        let best=Infinity,chosen:MonsterActor
        for(const m of this.monsters)if(!m.isDead){
            const d=distance(m.node,p)
            if(d<best){best=d;chosen=m}
        }
        return chosen
    }
    studyArt(id:string){
        const study=this.voyage.study
        study[id]=(study[id]||0)+1
        if(id==="echo")for(const h of this.heroes)this.martial.enlist(h)
    }
    doubleOf(h:HeroActor){return this.martial.doubles.get(h)}
    mirror(actor:ActorBase,def:BULLETDATA,target:ActorBase,aim:cc.Vec2,direct:boolean) {
        const h=actor as HeroActor, shadow=this.doubleOf(h)
        if(!shadow||this.ended||this.silenced)return
        const id=+def.id
        shadow.strike(id===+h.initiativeSkill)
        if(aim)shadow.face(aim.x)
        this.fm.ink.cast(id,shadow.node,aim,id===100021&&h.inkRapid(),def)
        InkTheatre.draw(this.fm.ink,id,shadow,aim,target,direct?raiseHand(shadow.node):undefined)
        const fight={...h._realValue.realFight,inkDouble:true}
        if(direct){
            if(!target.isDead)target._hurtDeal.addHurt(def,fight,
                Math.atan2(aim.y-shadow.node.y,aim.x-shadow.node.x)*180/Math.PI)
            return
        }
        // Bypass the owner's resource, combo, volley and cast-count hooks.
        super.createLaunch({attacker:h,target,targetPos:aim,startPos:pos(shadow.node),fight,bAttr:def})
    }
    createLaunch(data:launchData) {
        const result=super.createLaunch(data)
        const h=data.attacker as HeroActor
        if(!h||!h._skill||+h.initiativeSkill!==+data.bAttr.id)return result
        const target=data.targetPos||pos(h.node)
        this.casts++
        this.prize.volley()
        if(!this.silenced)this.arts.cast(h,target)
        return result
    }

    finish(win:boolean) {
        if(this.ended)return
        this.pveState=PVESTATE.ended
        this.won=win
        this.martial.dispose()
        this.signals?.dispose()
        this.signals=null
        if(this.plan.hunt){
            this.fm.pauseGame()
            this.fm.setTimeScale(1)
            this.settleHunt()
            return
        }
        this.endDelay=win?1.15:1.05
        this.diary.record(true)
        this.harbor.finish(win)
        this.fm.pauseGame()
        this.fm.setTimeScale(1)
        if(this.practice)return
        const key=this.plan.trial||this.plan.chapter
        const old=best(key)
        try {
            saveBest(key,{
                medals:(old.medals||0)|(this.rivers?this.merits.reduce((bits,m,i)=>m.earned?bits|(1<<i):bits,0):0),
                ticket:!this.plan.trial&&(!!old.ticket||win),wins:old.wins+(win?1:0),kills:Math.max(this.kills,old.kills),wave:Math.max(this.wave,old.wave)
            })
            if(win&&!this.plan.trial){
                const missing=books.findIndex((_,i)=>!best(i+1).ticket)
                remember({...this.plan,chapter:missing<0?this.plan.chapter:missing+1})
            }
        } catch (_) { this.notice(uiCopy.BrushScene.finish) }
    }
    private sending=false
    async settleHunt(){
        if(this.sending||!this.ended||!this.plan.hunt||this.voyage.saved)return
        this.sending=true
        try{
            const result=await finishHunt(this.plan.hunt)
            this.won=result.win
            this.voyage.loot=result.loot
            this.voyage.dust=result.dust
            this.voyage.saved=true
        }catch(_){
            // The server retains the battle. Retry by id, without rerolling.
        }finally{
            this.sending=false
            if(cc.isValid(this,true)&&!this.entering)this.hud.result(this.won)
        }
    }
    async again(){
        if(this.sending||this.entering||!this.voyage.saved)return
        this.sending=true
        try{
            const old=this.plan.hunt
            const battle=await startHunt(old.region,old.tier)
            if(!cc.isValid(this,true)||this.entering)return
            this.entering=true
            const brush=huntPlan(battle),book=books[brush.chapter-1]
            GameUtils.loadScene({name:"pve",type:SCENETYPE.pve,mapId:String(book.mapId),
                waveId:String(book.waveId),customData:{brush}})
        }catch(_){
            if(cc.isValid(this,true))GameUtils.messageHint(uiCopy.Hunt.error)
        }finally{this.sending=false}
    }
    nextChapter(){
        if(this.entering||this.plan.hunt||!this.won||this.practice)return
        this.entering=true
        const brush=onward(this.plan),book=books[brush.chapter-1]
        GameUtils.loadScene({name:"pve",type:SCENETYPE.pve,mapId:String(book.mapId),
            waveId:String(book.waveId),customData:{brush}})
    }
    leave(retry=false,watch?:Watch) {
        if(this.plan.hunt&&retry){this.again();return}
        if(this.entering||this.sending)return
        this.entering=true
        this.fm.setTimeScale(1)
        if(!this.fm.isPause)this.fm.pauseGame()
        GameUtils.loadScene(retry?{name:"pve",type:SCENETYPE.pve,mapId:this.fm.mapId,waveId:this.waveId,customData:{brush:watch?{...this.plan,checkpoint:watch}:this.plan}}:
            {name:"main",type:SCENETYPE.none})
    }
    onDisable(){
        // Close pooled strokes before the world and its children are destroyed.
        if(this.entering&&this.fm?.ink?.fm===this.fm)this.fm.ink.close()
    }
    onDestroy() {
        this.screen?.off(cc.Node.EventType.SIZE_CHANGED,this.frameRiver,this)
        this.signals?.dispose()
        this.monitor?.dispose()
        this.atelier?.dispose()
        this.martial.dispose()
        this.schools?.dispose()
        this.playback?.dispose()
        if(this.hud)this.hud.dispose()
        if(this.diary)this.diary.dispose()
        if(this.harbor)this.harbor.dispose()
        if(this.chapter)this.chapter.dispose()
        if(this.field)this.field.dispose()
        if(this.arts)this.arts.dispose()
        if(this.effects)this.effects.dispose()
        super.onDestroy()
    }
}
