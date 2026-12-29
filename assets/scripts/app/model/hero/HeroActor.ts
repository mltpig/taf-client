import { rankPower, supportRage } from "../../module/pve/BrushGrowth";
import { setAttackRange } from "./AttackRange";
import HeroManager from "../../manager/HeroManager";
import Contants from "../../other/Contants";
import { REFRESHINFOTYPE } from "../../other/Enum";
import Events from "../../other/Events";
import { ASYNTYPE, ATTRTYPE, CAMPTYPE, INSTANTTYPE, SKILLTYPE, STATETYPE } from "../../other/FightEnum";
import GameUtils from "../../other/GameUtils";
import { checkArrayIn, clone, DS, ES, mergeArray, spliceByValue } from "../../other/Global";
import InkCast from "./InkCast";
import ActorBase from "../ActorBase";
import AutoSkill from "../states/AutoSkill";
import SkillMg from "../states/SkillMg";
import { heroState } from "../states/StateBase";
import UnitBase from "../UnitBase";
import { UI_ZORDER } from "../../../framework/utils/Enumer";

/**
 * 英雄角色
 */
const {ccclass, menu, property} = cc._decorator;

@ccclass
@menu("model/HeroActor")
export default class HeroActor extends ActorBase {
    private headIcon: cc.Node;
    private cast: InkCast;
    public skillIcon: cc.Node;
    private heroIde: cc.Label;

    public data: HEROINFO;
    public towerIndex: number;
    public IdeIndex: number;        // 几号位

    public _skill: SkillMg;
    public _auto: AutoSkill;
    public startPos: cc.Vec2 = cc.v2(0,0);
    public _upJob: boolean = false; // 转职
    public jobData: JOBDATA;
    public _normalStates: Array<STATEDATA> = [];  // 记录消失的普攻

    onLoad () {
        super.onLoad()
        this.headIcon = this.getNode("headIcon")
        this.skillIcon = this.getNode("skillIcon")
        this.heroIde = this.getCpByType("heroIde", cc.Label)
        this.heroIde.node.color = cc.color(78, 30, 17)
        const outline = this.heroIde.node.addComponent(cc.LabelOutline)
        outline.color = cc.color(255, 243, 205, 220)
        outline.width = 1

        this.skillIcon.active = false
        this._skill = new SkillMg(this)
        this._auto = new AutoSkill(this)
    }

    setData (data: HEROINFO) {
        this.data = data
        this._pid = data.id.toString()
        
        this.initFightData()
        this.nsize = this.data.size
        this.bodyCollider.size = this.nsize
        this.headIcon.setContentSize(this.nsize)

        this.cast = this.getComponent(InkCast)
        if (this.fm.brush?.plan.hunt) this.cast.retire()
        else this.cast.dress(this._pid, this.nsize, this.fm)

        this.normalSkill = this.data.normalSkill.toString()
        this.initiativeSkill = this.data.initiativeSkill.toString()
        
        this.states = this.fm.getStates(heroState)
        let extraStates = this.fm.getStatesByIds(this.data.extraStates)
        this.states = mergeArray(this.states, extraStates)

        this.checkWinkStates()

        for (let i = 0; i < this.states.length; i++) {
            const v = this.states[i];
            if (v.pid == STATETYPE.skill && v.pos == SKILLTYPE.normal) {
                if (parseInt(this.normalSkill) == 0) {
                    // 无普攻
                    this._normalStates.push(this.states[i])
                    this.states.splice(i,1)
                    i--
                } else {
                    this.states[i].skillId = this.normalSkill
                }
            }
        }

        this.campType = CAMPTYPE.hero

        this._skill.setSkillId(this.initiativeSkill)
        this._skill.setRecoveryRage(this._realValue.getUseAttr(ATTRTYPE.rage))
        this._skill.setMaxRage(this._realValue.getUseAttr(ATTRTYPE.maxRage))
        
        this.upLevel()

        this.bloodItem = this.addBloodItem()
        this.placeIndicators()
        if (this.fm.brush) this.node.on(cc.Node.EventType.POSITION_CHANGED, this.placeIndicators, this)
        this.bloodItem.rageActive = true
        this.bloodItem.rageProgress = this.fm.brush ? 0 : 1

        this.startPos = cc.v2(this.node.x, this.node.y)
    }

    private placeIndicators() {
        const brush = this.fm.brush
        if (brush && !brush.plan.hunt) {
            // Depth follows the feet, including free placement, swaps and undo.
            this.node.zIndex = UI_ZORDER.heroZoder - Math.round(this.node.y)
        }
        // The six lights sit 57 above the ferry. Reserve their flashing halo
        // plus the half-width of the number and gauge, in battle coordinates.
        const boat = this.fm.brush?.boat
        const overLights = boat && Math.abs(this.node.x - boat.x) < 100 &&
            Math.abs(this.node.y - 55 - (boat.y + 57)) < 31
        const y = !boat ? -36 : overLights || this.node.y < -160 ? 58 : -55
        const bar = this.bloodItem.node
        bar.getChildByName("rageLoad").setPosition(6, y - bar.y)
        this.heroIde.node.setPosition(-26, y)
    }

    setIde (ide: number) {
        this.IdeIndex = ide
        this.heroIde.string = ide.toString()
    }
    
    // 养成数据
    initFightData () {
        // Trial formations use a session copy of the base hero, including locked heroes.
        if (this.fm.brush) {
            this._realValue.initBaseData(this.data)
            return
        }
        let upData = HeroManager.getCurHeroData(this.data.id)
        for (let i = 0; i < Contants.SHOWATTR.length; i++) {
            let key = Contants.SHOWATTR[i]
            if (this.data[key] && upData[key]) {
                this.data[key] = ES(upData[key])
            }
        }
        this._realValue.initBaseData(this.data)

        let exp = HeroManager.getCurHeroExpData(this.data.id)
        this.addExp(exp)
    }
    
    // 普攻范围
    showRange (show: boolean) {
        setAttackRange(this.node, this.data, show && this.towerIndex >= 0, true)
    }

    checkWinkStates () {
        super.checkWinkStates()

        for (let i = 0; i < this.winkStates.length; i++) {
            let v = this.winkStates[i]
            if (v.pid == INSTANTTYPE.tSkill && v.pos == SKILLTYPE.major) {
                this.winkStates[i].skillId = this.initiativeSkill
                this.winkStates[i].extra = JSON.stringify([this.initiativeSkill.toString()]) 
            }
        }
    }
    
    private majorGesture = false

    private faceX (x: number) {
        const dx = x - this.node.x
        // A launch samples the hand before InkTerrace projects the next
        // frame. Flip the current projection without resetting its scale.
        if (dx) this.headIcon.scaleX = (dx < 0 ? -1 : 1) * Math.abs(this.headIcon.scaleX)
    }

    addLaunchStart (id: string, arg: ActorBase | cc.Vec2, special = false) {
        const target = arg as ActorBase
        if (target && target.uid && !target.onState(STATETYPE.finish) && target.campType === CAMPTYPE.monster) {
            this.faceX(target.node.x)
        }
        // Possession swaps the pending skill when queued. Classify the actual launch, including the deputy.
        this.majorGesture = +id === +this.data.initiativeSkill || +id === +(this as any).deputySkillId
        super.addLaunchStart(id, arg, special)
    }

    get attackProgress () { return this.cast.attackProgress }

    dodead (state: STATEDATA) {
        super.dodead(state)
        this.cast.fall()
    }

    dorevive (state: STATEDATA) {
        super.dorevive(state)
        if (this.fm.brush?.plan.hunt) this.cast.retire()
        else this.cast.dress(this._pid, this.nsize, this.fm)
    }

    addAtkAct (jump: number, targetX?: number) {
        if (targetX !== undefined) this.faceX(targetX)
        this.cast.strike(jump, this.majorGesture)
    }

    addHandSkill (target: ActorBase | cc.Vec2) {
        let id = this.initiativeSkill
        let def = this._addition.getSkillData(id)
        this.addLaunch(id, target)
        this._skill.costRage()

        let t = target as ActorBase
        if (t && t.uid && t.campType == CAMPTYPE.hero) {
            this._recordTarget.set(id.toString(), t)
        }

        // let self = this
        // let cb = function () {
        //     self.addLaunch(id, target)
        //     self._skill.costRage()
        // }
        // this.setAsynData({
        //     type: ASYNTYPE.hand,
        //     act: def.actTime / 1000,
        //     ended: def.endTime / 1000,
        //     timer: 0,
        //     callback: cb,
        //     did: false,
        // })
    }

    setTowerIndex (index: number) {
        this.towerIndex = index
    }

    update2 (dt: number) {
        super.update2(dt)

        this._skill.update2(dt)
        this.updateState()
        this.updateWinkStates()
        this._auto.updateAuto()
    }

    addExp (exp: number) {
        exp = this._realValue.getRealExp(exp)
        let newExp = DS(this._exp) + exp
        let upExp = this._realValue.getUseAttr(ATTRTYPE.upExp)
        let addLevel = Math.floor(newExp / upExp)    // 升级
        let addExp = newExp % upExp

        if (addLevel > 0) {
            this._level = ES(DS(this._level) + addLevel)
            this.upLevel()
        }
        this._exp = ES(addExp)

        this.dispatchEvent_(Events.fight_hero_change_event, { 
            id: this.uid,
            type: REFRESHINFOTYPE.exp,
        })
    }

    battleBase=0
    // 升级
    upLevel () {
        const base=DS(this.data.attack), growth=DS(this.data.atkGrow),level=DS(this._level)
        const value=(n:number)=>base ? rankPower(base,growth,n) : supportRage(DS(this.data.rage),n)
        const power=value(level)
        this.battleBase=base?power:0
        if(base)this._realValue.resetUseAttr(ATTRTYPE.attack,power)
        else this._skill.setRecoveryRage(power)
        if(level>1)this.fm.pveScene?.telemetry?.upgrade(value(level-1),power)
        
        this._special.checkLv2Atk()
        this._special.checkLvAddCritHurt()
    }

    refresh () { 
        this.dispatchEvent_(Events.fight_hero_change_event, { 
            id: this.uid,
            type: REFRESHINFOTYPE.attr,
        })
    }
    
    // 转职
    setJob (data: JOBDATA) {
        this._upJob = true
        this.jobData = data
        let ids = JSON.parse(data.buff)
        this._buffs.addBuffs(ids, this._realValue.realFight)

        this.dispatchEvent_(Events.hero_job_event)
    }
    
    /*************************** 表现 ***************************/

    talkSkill () {
        let id = this.initiativeSkill
        let def = this._addition.getSkillData(id)
        GameUtils.talk(def.name, cc.v2(this.node.x, this.node.y))
    }
    
    showCanCastSkill (can: boolean) {
        this.skillIcon.active = can
    }

    clear () {
        this.node.destroy()
    }

}
