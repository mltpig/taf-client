import {evolutionTick} from "./InkCombat"
import {classicScore,classicCycle,classicGroup,ClassicPulse} from "./ClassicBalance";
import BrushMonitor from "./BrushMonitor";
import BrushTelemetry from "./BrushTelemetry";
import UnitBase from "../../model/UnitBase"
import List from "../../../framework/creator/List";
import { UIACT, UI_ZORDER } from "../../../framework/utils/Enumer";
import AssetManager from "../../manager/AssetManager";
import GameManager from "../../manager/GameManager";
import HeroManager from "../../manager/HeroManager";
import LayerManager from "../../manager/LayerManager";
import PlayerManager from "../../manager/PlayerManager";
import StaticManager from "../../manager/StaticManager";
import BulletBase from "../../model/bullet/BulletBase";
import HurtRect from "../../model/bullet/HurtRect";
import FightManager from "../../model/FightManager";
import HeroActor from "../../model/hero/HeroActor";
import LaunchActor from "../../model/launcher/LaunchActor";
import MonsterActor from "../../model/monster/MonsterActor";
import UnitManager from "../../model/UnitManager";
import Contants from "../../other/Contants";
import { REFRESHINFOTYPE } from "../../other/Enum";
import Events from "../../other/Events";
import { DRAGTARGETTYPE, PVESTATE, STATETYPE, PVETYPE, MONSTERTYPE, SCENETYPE } from "../../other/FightEnum";
import GameUtils from "../../other/GameUtils";
import { DS, ES, random1, splice } from "../../other/Global";
import { PATHS } from "../../other/Paths";
import { TSCENE } from "../../other/Tool";
import GameView from "../GameView";
import FightLayer from "./FightLayer";
import HandleLayer from "./HandleLayer";
import HeroIcon from "./HeroIcon";
import InkScroll from "./InkScroll";
import MapView from "./MapView";
import SkillDrag from "./SkillDrag";

const {ccclass, property} = cc._decorator;

interface SELECTDATA {
    node: cc.Node,
    info: HEROINFO,
    isLine: boolean,
    newNode?: cc.Node,
    pos?: cc.Vec2,
    index?: number,
}

@ccclass
export default class PveScene extends GameView {
    public telemetry:BrushTelemetry;
    private classicPulses:ClassicPulse[];
    private classicPulse:ClassicPulse;
    private classicMeter:BrushMonitor;
    public fm: FightManager;
    public cm: cc.CollisionManager; 
    
    public heroIcon: cc.Prefab;
    public heroItem: cc.Prefab;
    public monsterItem: cc.Prefab;
    public bulletItem: cc.Prefab;
    public fightLayer: cc.Prefab;
    public handleLayer: cc.Prefab;
    public dragBase: cc.Prefab;
    public hurtRect: cc.Prefab;

    public isMove: boolean = false;
    public waveId: string;
    public waveData: WAVEDATA;
    public stageData: WAVESTAGEDATA;
    public isStageEnd: boolean = false;    // 最后一波？
    public isOutEnd: boolean = false;      // 所有怪物出完
    public stageIndex: string = ES(0);

    public outMonsters: Array<MONSTERQUEUE> = [];
    public heroData: Array<HEROINFO>;
    public selectData: SELECTDATA = null;
    public towers: Array<TOWERDATA> = [];
    public bullets: Array<BulletBase> = [];
    public launchs: Array<LaunchActor> = [];
    public hurtRects: Array<HurtRect> = [];
    
    public heroList: List = null;
    public tiledMap: cc.TiledMap;
    public mapView: MapView;
    public scroll: InkScroll;
    public tiledNode: cc.Node;
    public fightBtn: cc.Node;
    public downNode: cc.Node;
    public downRect: cc.Rect;
    public listNode: cc.Node;
    public canvas: cc.Node;
    public heroScroll: cc.ScrollView;
    public heroNum: cc.Label;

    public pveState: PVESTATE = PVESTATE.ready;
    public skillDrag: SkillDrag = null;

    // 角色
    public monsters: Array<MonsterActor> = [];
    public heros: Array<HeroActor> = [];

    public handleScript: HandleLayer;
    public fightScript: FightLayer;
    public cancelRect = cc.rect(0,0,0,0);

    private cancelTouch: boolean = false;
    private isLongTouch: boolean = false;

    /************************ 初始 ************************/

    onLoad () {
        super.onLoad()
        
        this.fm = GameManager.getFM()
        
        this.tiledMap = this.getCpByType("mapNode", cc.TiledMap)
        this.mapView = this.getCpByType("mapNode", MapView)
        this.tiledNode = this.getNode("mapNode")
        this.fightBtn = this.getNode("fightBtn")
        this.heroList = this.getCpByType("heroList", List)
        this.downNode = this.getNode("downNode")
        this.listNode = this.getNode("listNode")
        this.heroScroll = this.getCpByType("heroList", cc.ScrollView)
        this.heroNum = this.getCpByType("heroNum", cc.Label)
        this.canvas = TSCENE()

        this.heroIcon = this.fm.getPrefabByName("heroIcon");
        this.heroItem = this.fm.getPrefabByName("heroItem");
        this.monsterItem = this.fm.getPrefabByName("monsterItem");
        this.bulletItem = this.fm.getPrefabByName("bulletItem");
        this.fightLayer = this.fm.getPrefabByName("fightLayer");
        this.handleLayer = this.fm.getPrefabByName("handleLayer");
        this.hurtRect = this.fm.getPrefabByName("hurtRect");
        this.dragBase = this.fm.getPrefabByName("dragBase");

        this.addEventListener_(Events.fight_kill_exp_event, this.handExp)
        this.addEventListener_(Events.fight_random_event, this.handRandomLayer)
        this.addEventListener_(Events.fight_machine_event, this.handMachineLayer)
    }

    start () { 
        this.addMaskUse()
        
        // 开启
        this.cm = cc.director.getCollisionManager()
        this.cm.enabled = true
        // this.cm.enabledDebugDraw = true
        
        let rect: cc.Rect = this.downNode.getBoundingBoxToWorld()
        let newPos: cc.Vec2 = this.canvas.convertToNodeSpaceAR(cc.v2(rect.x, rect.y))
        this.downRect = new cc.Rect(newPos.x, newPos.y, rect.width, rect.height)
        this.showBattle(false)

        // logic
        this.fm.init(this, this.tiledNode)
        this.heroNum.string = this.heros.length + "/" + DS(this.fm.maxUp)

        this.init()
        this.initView()
        this.initListener()
        this.initMap()
    }

    init () {
        this.waveId = this.fm.waveId;
        this.waveData = StaticManager.getWaveData(this.waveId) as WAVEDATA
        this.fm.maxMonster = this.waveData.monster_num_limit
        this.fm.stageDatas = StaticManager.getPveStages(this.waveData.stage_id.toString())

        this.initWaveDataModel()
        this.telemetry = new BrushTelemetry()
        const endless = this.waveData.type === PVETYPE.endless
        const mode = this.waveData.pveType
        this.classicPulses = classicScore(this.fm.stageDatas.map(row => row.type), endless, mode)
        this.refreshStageData()
        const cycle = classicCycle(this.fm.stageDatas.length,endless,mode)
        const pressure = this.classicPulses.slice(0, cycle).map(row => row.pressure)
        this.classicMeter = new BrushMonitor(this.canvas, () => {
            const p = this.classicPulse
            return {...this.telemetry.read(),time:DS(this.fm.timer),wave:(p.wave-1)%cycle+1,waves:cycle,
                phase:p.phase,title:p.title,pressure,life:0,maxLife:0,enemyLimit:DS(this.fm.maxMonster)}
        })
    }

    initWaveDataModel () {}

    refreshStageData () {
        if (this.isStageEnd) {
            // 本关卡波次全部结束
            return
        }
        
        const pulse = this.classicPulse = this.classicPulses[DS(this.stageIndex)]
        // Clone/special modes may replace routes. Keep the source rows immutable.
        this.stageData = {...this.fm.stageDatas[pulse.source], time_limit:ES(pulse.seconds)}
        this.initStageDataModel()
        this.fm.countTime = this.stageData.time_limit
        this.fm.curWaveDes = this.stageData.waves_des
        this.fm.curWave = ES(this.stageData.round)
        this.fm.isBoss = this.stageData.type == 2
        this.fm.awards = JSON.parse(this.stageData.award)

        this.stageIndex = ES(DS(this.stageIndex) + 1)
        if (DS(this.stageIndex) >= this.classicPulses.length) {
            this.isStageEnd = true
        }
        if (!this.fm.seasonOpen && DS(this.fm.curWave) > 100) {
            this.fm.seasonOpen = true
            this.dispatchEvent_(Events.open_fight_season)
        }

        // 出怪
        let outs: Array<Array<number>> = JSON.parse(this.stageData.monsters) 
        let paths: Array<number> = JSON.parse(this.stageData.route)
        if (this.scroll) this.scroll.routes(paths)
        const now = DS(this.fm.timer)
        for (const [id,amount] of outs) {
            const base = this.fm.getCacheMonster(String(id))
            const hp = DS(base.hp)+(DS(this.stageData.lv)-1)*DS(base.hpGrow)
            const group = classicGroup(pulse,id,amount,base.type,hp,DS(this.stageData.hp_rate))
            const rate = ES(group.hp/hp)
            for (let j = 0; j < group.count; j++) {
                let t = {
                    delayStep: now + group.at + j * group.gap,
                    id: String(id),
                    pathId: paths[random1(0,paths.length)].toString(),
                    rate,
                    level: this.stageData.lv,
                }
                this.outMonsters.push(t)
            }
        }

        this.initStageDataModel2()
    }

    initStageDataModel () {}
    
    initStageDataModel2 () {}

    onTouchEnd (name: string) {
        switch (name) {
            case "fightBtn":
                if (this.fm.checkDown()) {
                    return
                }
                
                this.startFight()
                break;
            default:
                break;
        }
    }

    /************************ 进入战斗界面 ************************/

    initMap () {
        const backdrop = this.getNode("gameBg")
        const windowNode = new cc.Node("ScrollWindow")
        this.canvas.addChild(windowNode)
        if(backdrop.parent===this.canvas)windowNode.setSiblingIndex(backdrop.getSiblingIndex() + 1)
        else windowNode.zIndex=-1
        windowNode.setPosition(-218,295)
        const mount = new cc.Node("Handscroll")
        windowNode.addChild(mount)
        mount.setPosition(218,-295)
        this.scroll = mount.addComponent(InkScroll)
        // Hunts use the full-screen BattleView and the report's spawn points.
        // Keep the same canvas transform, but do not wait for the hidden TMX
        // tiles or unroll a placement grid that is never used in this mode.
        if (this.fm.brush?.plan.hunt) {
            this.initData()
            return
        }
        cc.resources.load("map/" + this.waveData.map, cc.TiledMapAsset, (error, map) => {
            if (error || !cc.isValid(this, true)) return
            this.tiledMap.tmxAsset = map as cc.TiledMapAsset
            this.mapView.init()
            this.tiledNode.opacity = 0
            this.scroll.open(this.fm, backdrop, this.waveData.map, this.mapView, () => {
                this.tiledNode.opacity = 255
                this.initData()
            })
        })
    }

    initView () {
        // 操作界面
        let handle = cc.instantiate(this.handleLayer)
        handle.setPosition(0,0)
        this.canvas.addChild(handle, UI_ZORDER.dragUpZoder)
        this.handleScript = handle.getComponent(HandleLayer)

        this.initModel()
    }

    initModel () {
        // 显示界面
        let view = cc.instantiate(this.fightLayer)
        view.setPosition(0,0)
        this.canvas.addChild(view, UI_ZORDER.dragUpZoder)
        this.fightScript = view.getComponent(FightLayer)
    }

    initData () {
        // tower
        let towers = this.mapView.towers
        for (const v of towers) {
            let pos = this.fm.getCachPos(v)
            this.towers.push({
                index: v,
                pos: pos,
                node: null,
                rect: cc.rect(pos.x - Contants.MAP_CLEN, pos.y - Contants.MAP_CLEN, Contants.MAP_LEN, Contants.MAP_LEN)
            })
        }

        this.initModelData()

        // if (this.fm.fightBack) {
        //     this.startFightLeave()
        //     return
        // }

        // 检测布阵失效
        let unInvalid: boolean = false
        let battle: Array<BATTLEHEROLOCALDATA> = PlayerManager.getFightBattle(this.fm.mapId)
        for (let i = 0; i < battle.length; i++) {
            let can = false
            for (let j = 0; j < this.towers.length; j++) {
                if (battle[i].index == this.towers[j].index && battle[i].pos.x == this.towers[j].pos.x && battle[i].pos.y == this.towers[j].pos.y) {
                    can = true
                    break
                }
            }
            if (!can) {
                unInvalid = true
                break
            }
        }

        if (!unInvalid) {
            // 布阵
            for (let i = 0; i < battle.length; i++) {
                let hero: HEROINFO = HeroManager.getHeroDataById(battle[i].heroId)
                this.createHero(hero, battle[i].pos, battle[i].index)
            }
        }
        // hero
        this.refreshListRender()
    }
    
    initModelData () { }

    initListener () {
        this.node.on(cc.Node.EventType.TOUCH_START, this.onTouchStart, this, true);
        this.node.on(cc.Node.EventType.TOUCH_MOVE, this.onTouchMove, this, true);
        this.node.on(cc.Node.EventType.TOUCH_END, this.onTouchEnds, this, true);
        this.node.on(cc.Node.EventType.TOUCH_CANCEL, this.onTouchCancel, this, true);
    }

    /************************ 英雄选择和点击 ************************/

    onListRender (item: cc.Node, idx: number) {
        let cell = item.getComponent(HeroIcon)
        cell.setData(this.heroData[idx])
    }

    refreshListRender () {
        this.heroData = this.fm.getDownBattle()
        this.heroList.numItems = this.heroData.length
    }

    showBattle (up: boolean) {
        if (up) {
            this.downNode.opacity = 255
            this.listNode.opacity = 0
        } else {
            this.downNode.opacity = 0
            this.listNode.opacity = 255
        }
    }

    checkInList (pos: cc.Vec2) {
        let children = this.heroList.content.children
        for (let i = 0; i < children.length; i++) {
            const element = children[i];
            let rect: cc.Rect = element.getBoundingBoxToWorld()
            let newPos: cc.Vec2 = this.canvas.convertToNodeSpaceAR(cc.v2(rect.x, rect.y))
            let newRect: cc.Rect = new cc.Rect(newPos.x, newPos.y, rect.width, rect.height)
            if (newRect.contains(pos)) {
                let script = element.getComponent(HeroIcon)
                return {
                    node: element,
                    info: script.data,
                    isLine: false,
                }
            }
        }
        return
    }

    checkInLine (pos: cc.Vec2) {
        for (let i = 0; i < this.towers.length; i++) {
            const element = this.towers[i];
            if (element.rect.contains(pos)) {
                let script = null
                let info = null
                if (element.node) {
                    script = element.node.getComponent(HeroActor)
                    info = script.data
                }
                return {
                    node: element.node,
                    info: info,
                    script: script,
                    isLine: true,
                    pos: element.pos,
                    index: element.index,
                }
            }
        }
        return
    }

    getShowItem (): cc.Node {
        let node = cc.instantiate(this.heroIcon) as cc.Node
        let script = node.getComponent(HeroIcon)
        this.canvas.addChild(node, UI_ZORDER.selectZoder)
        script.setData(this.selectData.info)
        script.showRange(true)
        return node
    }

    onTouchStart (event) {
        if (this.fm.isPause) { return }

        this.onModelTouchStart(event)
        let pos = this.canvas.convertToNodeSpaceAR(event.getLocation())

        if (this.pveState == PVESTATE.ready) {
            this.closeHeroRangeShow()
            // 布阵
            let check1 = this.checkInList(pos)
            if (check1) {
                this.selectData = {
                    node: check1.node,
                    info: check1.info,
                    isLine: false,
                }

                // 长按
                this.isLongTouch = true
                this.scheduleOnce(this.longTouch, 0.6);
                return
            }

            let check2 = this.checkInLine(pos)
            if (check2 && check2.node) {
                this.selectData = {
                    node: check2.node,
                    info: check2.info,
                    isLine: true,
                    pos: check2.pos,
                    index: check2.index,
                }
                let hero = this.selectData.node.getComponent(HeroActor)
                if (hero) {
                    hero.showRange(true)
                }
                return
            }
        } else if (this.pveState == PVESTATE.battle){
            // 施法
            let heroClick = this.checkInLine(pos)
            if (heroClick && heroClick.script) {
                let actor = <HeroActor>heroClick.script
                
                // 自动施法
                if (actor._auto.auto) { return }

                if (actor._skill.isFull()) {
                    this.showStartSkill()
                    let bAttr: BULLETDATA = actor._skill.getSkillData()
                    this.handleScript.showSkillDes(bAttr.des)
                    this.skillDrag = new SkillDrag({
                        pos: actor.startPos,
                        attacker: actor,
                        bAttr: bAttr,
                        type: DRAGTARGETTYPE.hero,
                        prefab: this.dragBase,
                    })
                }
            }
        }
    }

    onModelTouchStart (event) { }

    closeHeroRangeShow () {
        for (let i = 0; i < this.heros.length; i++) {
            this.heros[i].showRange(false)
        }
    }
    
    onTouchMove (event) {
        if (this.fm.isPause) { return }
        if (this.cancelTouch) { return }

        this.onModelTouchMove(event)
        let pos = this.canvas.convertToNodeSpaceAR(event.getLocation())
        let startPoint = this.canvas.convertToNodeSpaceAR(event.touch._startPoint)
        let isMove = Math.abs(pos.x - startPoint.x) > 5 || Math.abs(pos.y - startPoint.y) > 5

        //纵向移动
        if (this.pveState == PVESTATE.ready) {
            if (isMove) { this.cancelLongTouch() }

            if (this.selectData && this.selectData.newNode) {
                this.selectData.newNode.setPosition(pos)
            } else {
                if (!this.selectData) { return }
                if (this.selectData.isLine) {
                    // 场上
                    this.isMove = isMove
                } else {
                    // 列表
                    this.isMove = Math.abs(pos.y - startPoint.y) > 15
                }
                if (this.isMove) {
                    if (this.selectData.isLine) this.closeHeroRangeShow()
                    this.showBattle(true)
                    // Keep touch capture through release, even when a drag leaves the roster.
                    this.heroScroll.horizontal = false
                    this.selectData.node.active = false
                    this.selectData.newNode = this.getShowItem()
                    this.selectData.newNode.setPosition(pos)
                }
            }
        } else if (this.pveState == PVESTATE.skill) {
            this.skillDrag.onTouchMove(pos)
            let cancel = this.checkCancel(pos)
            this.handleScript.changeCancel(cancel)
        }
    }

    onModelTouchMove (event) { }

    onTouchEnds (event) {
        if (this.fm.isPause) { return }

        this.onModelTouchEnds(event)
        let pos = this.canvas.convertToNodeSpaceAR(event.getLocation())

        if (this.pveState == PVESTATE.ready) {
            this.checkPlace(pos)
            this.cancelLongTouch()
            this.heroScroll.horizontal = true
        } else if (this.pveState == PVESTATE.skill) {
            let cancel = this.checkCancel(pos)
            this.skillDrag.onTouchEnds(pos, cancel)
            this.showEndSkill()
        }
    }

    onModelTouchEnds (event) { }

    onTouchCancel (event) {
        if (this.fm.isPause) { return }
        
        this.onModelTouchCancel(event)
        this.closeHeroRangeShow()
        let pos = this.canvas.convertToNodeSpaceAR(event.getLocation())

        if (this.pveState == PVESTATE.ready) {
            this.checkPlace(pos)
            this.cancelLongTouch()
            this.heroScroll.horizontal = true
        } else if (this.pveState == PVESTATE.skill) {
            this.skillDrag.onTouchCancel(pos)
            this.showEndSkill()
        }
    }

    onModelTouchCancel (event) { }

    // 检测放置
    checkPlace (pos: cc.Vec2) {
        this.cancelTouch = false
        if (!this.selectData || !this.selectData.newNode) { return }

        if (this.selectData.isLine) {
            if (this.downRect.contains(pos)) {
                // 下阵
                let script = this.selectData.node.getComponent(HeroActor)
                this.deleteHero(script)
            } else {
                let check = this.checkInLine(pos)
                if (check) {
                    if (check.node) {
                        // 相等表示归位
                        if (check.info.id != this.selectData.info.id) {
                            
                            // 替换
                            let script = check.node.getComponent(HeroActor)
                            this.deleteHero(script)

                            let script2 = this.selectData.node.getComponent(HeroActor)
                            this.deleteHero(script2)

                            this.createHero(check.info, this.selectData.pos, this.selectData.index)
                            this.createHero(this.selectData.info, check.pos, check.index)
                        }
                    } else {
                        // 换位
                        let script = this.selectData.node.getComponent(HeroActor)
                        this.deleteHero(script)
                        this.createHero(this.selectData.info, check.pos, check.index)
                    }
                }
            }
        } else {
            let check = this.checkInLine(pos)
            if (check) {
                if (check.node) {
                    // 替换
                    let script = check.node.getComponent(HeroActor)
                    this.deleteHero(script)
                    this.createHero(this.selectData.info, check.pos, check.index)
                } else {
                    // 上阵
                    this.createHero(this.selectData.info, check.pos, check.index)
                }
            }
        }
        
        this.isMove = false
        this.showBattle(false)
        this.refreshListRender()
        if (this.selectData) {
            this.selectData.node.active = true
            if (this.selectData.newNode) {
                this.selectData.newNode.destroy()
            }
            this.selectData = null
        }
    }

    /************************ 是否长按 ************************/

    cancelLongTouch () {
        if (!this.isLongTouch) { return }

        this.isLongTouch = false
        this.unschedule(this.longTouch);
    }
    
    longTouch () {
        this.cancelTouch = true
        let heroId = this.selectData.info.id
        this.isMove = false
        this.showBattle(false)
        if (this.selectData) {
            this.selectData.node.active = true
            if (this.selectData.newNode) {
                this.selectData.newNode.destroy()
            }
            this.selectData = null
        }

        LayerManager.pop({
            script: "FightHero",
            prefab: PATHS.common + "/fightHero",
            data: heroId,
            backClick: true,
        }) 
    }

    /************************ 释放技能状态 ************************/

    showStartSkill () {
        this.pveState = PVESTATE.skill
        this.handleScript.showCancel(true)
    }

    showEndSkill () {
        this.pveState = PVESTATE.battle
        this.handleScript.showCancel(false)
        this.skillDrag = null
    }

    // 取消施法
    checkCancel (pos: cc.Vec2) {
        if (this.cancelRect.contains(pos)) {
            return true
        }
        return false
    }
    
    /************************ 开始战斗 ************************/

    startFight () {
        let rect = this.handleScript.getCancelRect()
        let newPos: cc.Vec2 = this.canvas.convertToNodeSpaceAR(cc.v2(rect.x, rect.y))
        this.cancelRect = cc.rect(newPos.x, newPos.y, rect.width, rect.height)
        
        this.scroll.battle()
        this.fm.startFight()
        this.handleScript.startFight()
        this.startModel()
        this.fightBtn.active = false
        this.downNode.active = false
        this.listNode.active = false
        this.pveState = PVESTATE.battle
    }

    startModel () {
        this.fightScript.startFight()
    }

    updateMonster (dt) {
        // Each enemy type starts its own schedule. Preserve table order when
        // multiple groups spawn together and compact the remaining queue once.
        const queue = this.outMonsters
        const now = DS(this.fm.timer)
        let kept = 0
        for (let i = 0; i < queue.length; i++) {
            const item = queue[i]
            if (now >= item.delayStep) this.createMonster(item)
            else queue[kept++] = item
        }
        queue.length = kept
        this.isOutEnd = kept === 0
    }

    update (dt: number) {
        if (this.pveState != PVESTATE.battle) { return }
        if (this.fm.isPause) { return }
        
        this.fm.nextFrame()

        // move
        let sdt = DS(this.fm.gameSpeed) / 60
        this.updateMove(sdt)

        if (!this.fm.checkFrame()) { return }
        dt = this.fm.getFrame()

        this.fm.updateMonsterNum()
        this.fm.update2(dt)
        this.telemetry.advance(dt)
        this.handleScript.update2(dt)
        this.updateMonster(dt)
        this.updateActors(dt)
        this.updateModel(dt)
        this.classicMeter.tick(dt)
        
        // 检测结束
        let ended = this.checkFightEnd()
        if (ended) { return }
        
        this.updateRefreshModel()
    }

    updateRefreshModel () {
        // 检测刷新
        if (DS(this.fm.countTime) <= 0) {
            // this.updateFightLeave()
            this.refreshStageData()
        }
    }

    // 检测刷新暂离数据
    updateFightLeave () {
        if (this.stageData.type != 2) { return }        // boss波次
        this.fm.updateFightLeave()

    }

    updateModel (dt: number) {
        this.fightScript.update(dt)
    }

    protected lostObjective() {
        const fm = this.fm
        return (fm.upMonster && DS(fm.slowTime) <= 0) ||
            (fm.isBoss && DS(fm.countTime) <= 0 && DS(fm.curMonster) > 0)
    }

    checkFightEnd (): boolean {
        // Loss takes precedence over a simultaneous final kill.
        const lost = this.fm.forceEnd || this.lostObjective()
        if (!lost && !(this.isStageEnd && this.isOutEnd && this.monsters.length === 0)) return false
        this.fm.isWin = lost ? this.fm.pveLose : this.fm.pveWin
        this.showFightEnd()
        return true
    }

    // 胜利失败
    showFightEnd () {
        let isWin = this.fm.isWin == this.fm.pveWin
        let isLose = this.fm.isWin == this.fm.pveLose

        if (!isWin && !isLose) { return }
        this.pveState = PVESTATE.ended
        this.fm.setTimeScale(1);
        
        this.showEndView(isWin)
        // 清除暂离数据
        PlayerManager.clearFightLeave()
    }
    
    showEndView (isWin: boolean) {
        const special = this.fm.pveType >= SCENETYPE.common
        LayerManager.pop({
            script: special ? "PveCommonResult" : "PveResult",
            prefab: PATHS.fight + (special ? "/pveCommonResult" : "/pveResult"),
            data: isWin,
            type: UIACT.drop_down,
        })   
    }

    updateMove (dt: number) {
        // monster
        for (let i = 0; i < this.monsters.length; i++) {
            let v = this.monsters[i]
            if (!v.onState(STATETYPE.finish)) {
                v.updateMove(dt)
            }
        }
        
        this.advanceUnits(this.bullets, dt)
    }

    // Launchers can append to a list in the same tick. Keep the original
    // iteration order and remove finished units before the next target lookup.
    private advanceUnits (list: UnitBase[], dt: number) {
        for (let i = 0; i < list.length; i++) {
            const unit = list[i]
            if (unit.onState(STATETYPE.finish)) {
                unit.clear()
                list.splice(i--, 1)
            } else unit.update2(dt)
        }
    }

    updateActors (dt: number) {
        evolutionTick(this,dt)
        this.advanceUnits(this.monsters, dt)
        this.advanceUnits(this.heros, dt)
        this.advanceUnits(this.launchs, dt)
        this.advanceUnits(this.hurtRects, dt)
    }

    /************************ 创建怪物 ************************/

    createMonster (data: MONSTERQUEUE) {
        let script = UnitManager.createMonster(this.monsterItem, data.id)
        script.setRate(data.rate, data.level)
        script.setPath(data.pathId)
        this.monsters.push(script)
        this.addMonsterSeason(script)
    }

    addMonsterSeason (monster: MonsterActor) {
        // Standard, clone and shield scenes all finish admission here.
        if (monster.data.type === MONSTERTYPE.normal || monster.data.type === MONSTERTYPE.boss)
            this.telemetry.spawn(monster, this.classicPulse.opening && monster.data.type === MONSTERTYPE.normal)
        let buffs = this.fm.seasonMonsterBuffs
        if (buffs.length == 0) { return }

        let curBuff = buffs[0]
        monster._buffs.addBuffs(curBuff, monster._realValue.realFight, null, buffs.length)

    }

    createHero (data: HEROINFO, pos: cc.Vec2, index: number) {
        if (this.fm.checkUp()) {
            return
        }
        
        let hero = UnitManager.createHero(this.heroItem, data, pos)
        hero.script.setTowerIndex(index)
        this.heros.push(hero.script)

        // 重设ide
        for (let i = 0; i < this.heros.length; i++) {
            this.heros[i].setIde(i+1)
        }
        
        this.fm.addBattleIndex(index, data.id)
        this.changeHeroTower(index, true, hero.node)
        this.heroNum.string = this.heros.length + "/" + DS(this.fm.maxUp)
    }

    deleteHero (hero: HeroActor) {
        splice(this.heros, function (script: HeroActor) {
            return script.towerIndex == hero.towerIndex
        }.bind(this))

        // 重设ide
        for (let i = 0; i < this.heros.length; i++) {
            this.heros[i].setIde(i+1)
        }

        this.fm.delBattleIndex(hero.data.id)
        this.changeHeroTower(hero.towerIndex, false)
        hero.clear()
    }

    changeHeroTower (index: number, add: boolean, node?: cc.Node) {
        this.scroll.occupy(index,add)
        for (let i = 0; i < this.towers.length; i++) {
            const e = this.towers[i];
            if (e.index == index) {
                if (add) {
                    this.towers[i].node = node
                } else {
                    this.towers[i].node = null
                }
            }
        }
    }

    createBullet (data: BULLETDATA) {
        let bullet = UnitManager.createBullet(this.bulletItem, data)
        this.bullets.push(bullet)

        return bullet
    }

    createLaunch (data: launchData) {
        let launch = UnitManager.createLaunch(data)
        this.launchs.push(launch)

        return launch
    }

    createHurtRects (data: HURTRECTDATA) {
        let rect = UnitManager.createHurtRects(this.hurtRect, data)
        this.hurtRects.push(rect)

        return rect
    }

    /************************ 部分逻辑 ************************/
    
    // 击杀经验
    handExp (event) {
        for (const v of this.heros) {
            v.addExp(event.exp)
        }
    }

    // 随机事件
    handRandomLayer (event) {
        this.fm.addRandom()
    }

    // 随机事件
    handMachineLayer (event) {
        this.fm.addMachine()
    }

    /****************************** 暂离 ******************************/

    startFightLeave () {
        this.fm.backFightStart()
        this.startFight()
        this.fm.backFightEnd()
        for (let i = 0; i < this.heros.length; i++) {
            this.dispatchEvent_(Events.fight_hero_change_event, { 
                id: this.heros[i].uid,
                type: REFRESHINFOTYPE.skill,
            })
        }
    }

    /************************ 清除 ************************/
    onDestroy() {
        this.classicMeter?.dispose()
        super.onDestroy()
        GameManager.clearFM()
        this.fm.setTimeScale(1);
    }

}
