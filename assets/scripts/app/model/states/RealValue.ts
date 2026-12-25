import PlayerManager from "../../manager/PlayerManager";
import Contants from "../../other/Contants";
import { ATTRTYPE, BUFFGROWTYPE, CAMPTYPE, MONSTERTYPE, SCENETYPE, SKILLTYPE } from "../../other/FightEnum";
import GameUtils from "../../other/GameUtils";
import { clone, DS, ES } from "../../other/Global";
import ActorBase from "../ActorBase";
import HeroActor from "../hero/HeroActor";
import MonsterActor from "../monster/MonsterActor";

/**
 * 真实战斗数据管理类
 */
export default class RealValue {
    public target: ActorBase;
    public buffAdd: Array<BUFFADD> = [];        // 属性增幅
    public buffList: Array<BUFFADD> = [];       // 其他增幅
    public fight: ATTRDATA;                     // 基础属性
    public realFight: ATTRDATA;                 // 最终数据
    private showAtkSpeed: string;               // 用于展示攻速的

    // 特殊
    public buffAddSpecial: Array<BUFFADD> = [];         // 固定属性增幅
    public buffListSpecial: Array<BUFFADD> = [];        // 固定其他增幅

    // 其他加成
    public otherAddAttr: Array<BUFFADD> = [];           // 其他加成

    getBuffAdd (): BUFFADD[] {
        return this.buffAdd.concat(this.buffAddSpecial, this.otherAddAttr)
    }

    getbuffList (): BUFFADD[] {
        return this.buffList.concat(this.buffListSpecial)
    }

    constructor (target) {
        this.target = target
    }

    // 基础数据
    initBaseData (data) {
        let attr = {}
        for (let i = 0; i < ATTRTYPE.length; i++) {
            let key = Contants.ATTRINFO[i]
            if (data[key]) {
                attr[key] = data[key]
            } else {
                attr[key] = ES(0)
            }
        }
        this.fight = <ATTRDATA> attr
        this.refresh()
    }
    
    // 获取加成后的数据
    getFinalAttr (key: string, list = this.getBuffAdd()): string {
        let base = DS(this.fight[key])
        
        let num = base
        for (let i = 0; i < list.length; i++) {
            const e = list[i];
            if (e.key == key) {
                if (e.per) {
                    num = num + base * e.value / 100
                } else {
                    num = num + e.value
                }
            }
        }
        num = Math.floor(num * 100) / 100
        num = num < 0? 0 : num

        // 暴击和暴击率特殊变化形式
        if (key == "crit") {
            num = num * this.target._special.checkCrit()
        } else if (key == "critHurt") {
            num = num * this.target._special.checkCritHurt()
        } else if (key == "atkSpeed") {
            num = num * this.target._special.checkAtkSpeed()
        }
        
        // 特殊模式
        if (this.target.fm.pveType == SCENETYPE.lord) {
            if (key == "speed") {
                let d = DS(this.target.fm["speedLimit"])
                num = num < d ? d : num
            }
        }
        
        return ES(num)
    }

    // 攻速切换
    atkSpeedSwitch (m: string): string {
        let n = 2 / (0.01* (DS(m) + 1)) * 0.97 + 0.03
        n = Math.floor(n * 100) / 100
        return ES(n)
    }

    // 更新最新数据
    refresh () {
        const show = this.target.campType == CAMPTYPE.hero && this.target.isFight
        const oldReal = show && this.realFight ? clone(this.realFight) : {}
        const oldAtkSpeed = this.showAtkSpeed
        const list = this.getBuffAdd()

        // Projectiles hold this object by reference. Refresh it in place, never
        // resetting a wounded unit's current HP when a modifier changes.
        const initial = !this.realFight
        if (initial) this.realFight = {uid: this.target.uid, pid: this.target._pid}
        const live = this.realFight
        live.attack = this.getFinalAttr("attack", list)
        live.maxHp = this.getFinalAttr("hp", list)
        if (initial) {
            live.hp = live.maxHp
            if (DS(live.hp) <= 0) live.maxHp = ES(1)
        }
        this.showAtkSpeed = live.atkSpeedNum = this.getFinalAttr("atkSpeed", list)
        live.atkSpeed = this.atkSpeedSwitch(live.atkSpeedNum)
        live.speed = this.getFinalAttr("speed", list)
        live.hpGrow = this.getFinalAttr("hpGrow", list)
        live.atkGrow = this.getFinalAttr("atkGrow", list)
        live.crit = this.getFinalAttr("crit", list)
        live.critHurt = this.getFinalAttr("critHurt", list)
        live.rage = this.getFinalAttr("rage", list)
        live.maxRage = this.getFinalAttr("maxRage", list)
        live.exp = this.getFinalAttr("exp", list)
        live.upExp = this.getFinalAttr("upExp", list)
        if (!show) return

        // 表现
        let change: boolean = false
        let index = 0
        let pos: cc.Vec2 = cc.v2(this.target.node.x, this.target.node.y)
        let fly = function (key: string, num: number, pos: cc.Vec2) {
            if (num == 0) { return }

            num = Math.floor(num)
            change = true

            if (num == 0) { return }
            
            if (PlayerManager.isForbidNumber) { return }    // 不显示文字

            setTimeout(()=>{
                GameUtils.flyUp(key, num, pos)
            }, index * 0.6)
            index = index + 1
        }
        
        for (let i = 0; i < ATTRTYPE.length; i++) {
            if (i == ATTRTYPE.atkSpeed) continue
            const key = Contants.ATTRINFO[i]
            fly(key, DS(live[key]) - DS(oldReal[key]), pos)
        }
        fly(Contants.ATTRINFO[ATTRTYPE.atkSpeed], DS(this.showAtkSpeed) - DS(oldAtkSpeed), pos)
        if (change) {
            this.target.refresh()
        }
    }

    // 解密后数据
    getUseAttr (type: number) {
        let key = Contants.ATTRINFO[type]
        return DS(this.realFight[key])
    }
    
    // 重设基础数据
    resetUseAttr (type: number, num: number) {
        let key = Contants.ATTRINFO[type]
        if (num < 0) { num = 0 }
        this.fight[key] = ES(num)
        this.refresh()
    }

    // 重设血量
    changeHp (num: number) {
        if (this.target.campType == CAMPTYPE.hero) { return }
        
        if (num < 0) { num = 0 }
        this.realFight.hp = ES(num)
    }
    
    forceDead () {
        this.realFight.hp = ES(0)
    }

    forceSeason () {
        this.realFight.hp = ES(Math.floor(DS(this.realFight.hp) * 0.15))
        this.target.refreshBlood()
    }
    
    // 获取攻速转化值
    getAtkSpeed () {
        if (this.realFight.atkSpeedNum) {
            return DS(this.realFight.atkSpeedNum)
        }
        return 0
    }
    
    /************************ buff设置 ************************/

    private mergePermanent (list: BUFFADD[], item: BUFFADD) {
        for (const prev of list) {
            if (prev.key == item.key && prev.per == item.per) {
                prev.value += item.value
                return
            }
        }
        list.push(item)
    }

    setBuffAdd (item: BUFFADD, special = false) {
        if (special) this.mergePermanent(this.buffAddSpecial, item)
        else this.buffAdd.push(item)
        this.refresh()
        this.updateBuffAddTarget(item.key)
    }

    // 清除
    clearBuffAdd (uid: string) {
        for (let i = 0; i < this.buffAdd.length; i++) {
            if (this.buffAdd[i].uid == uid) {
                let v = this.buffAdd[i]
                this.buffAdd.splice(i,1)
                this.refresh()
                this.updateBuffAddTarget(v.key)
                return
            }
        }
    }
        
    // 更新buff数据
    updateBuffAdd (uid: string, newValue: number) {
        for (let i = 0; i < this.buffAdd.length; i++) {
            if (this.buffAdd[i].uid == uid) {
                this.buffAdd[i].value = newValue
                this.refresh()
                this.updateBuffAddTarget(this.buffAdd[i].key)
                return
            }
        }
    }

    updateBuffAddTarget (key: string) {
        switch (key) {
            case "rage":
                let t = this.target as HeroActor
                if (t && t._skill) {
                    t._skill.setRecoveryRage(this.getUseAttr(ATTRTYPE.rage))
                }
                break;
            case "maxRage":
                let t1 = this.target as HeroActor
                if (t1 && t1._skill) {
                    t1._skill.setMaxRage(this.getUseAttr(ATTRTYPE.maxRage))
                }
                break;
            default:
                break;
        }
    }

    setOtherAddAttr (item: BUFFADD) {
        this.mergePermanent(this.otherAddAttr, item)
        this.refresh()
    }

    setBuffList (item: BUFFADD, special = false) {
        if (special) this.mergePermanent(this.buffListSpecial, item)
        else this.buffList.push(item)
    }

    // 清除
    clearBuffList (uid: string) {
        for (let i = 0; i < this.buffList.length; i++) {
            if (this.buffList[i].uid == uid) {
                this.buffList.splice(i,1)
                i--;
            }
        }
    }

    // Temporary modifiers always precede permanent ones. The details panel
    // includes only percent modifiers and has no boss/elemental target.
    private grow (base: number, type: SKILLTYPE, target?: ActorBase) {
        let result = base
        const mob = target && target.campType == CAMPTYPE.monster ? target as MonsterActor : null
        for (let i = 0; i < 2; i++) {
            const list = i === 0 ? this.buffList : this.buffListSpecial
            for (const item of list) {
                const key = parseInt(item.key)
                if (key === BUFFGROWTYPE.hurt ||
                    key === BUFFGROWTYPE.normalHurt && type == SKILLTYPE.normal ||
                    key === BUFFGROWTYPE.skillHurt && type != SKILLTYPE.normal ||
                    key === BUFFGROWTYPE.boss && mob && mob.data.type == MONSTERTYPE.boss ||
                    key === BUFFGROWTYPE.season && mob && mob.season) {
                    if (item.per) result += base * item.value / 100
                    else if (target) result += item.value
                }
            }
        }
        return result
    }

    getGrowHurt (hurt: number, bAttr: BULLETDATA, target: ActorBase): number {
        if (!this.buffList.length && !this.buffListSpecial.length) return hurt
        return this.grow(hurt, bAttr && bAttr.skillType, target)
    }

    getHurtDetails (type: SKILLTYPE): number {
        return this.grow(100, type)
    }

    // 获取最终经验
    getRealExp (exp: number): number {
        let num: number = exp
        let list = this.getBuffAdd()
        for (let i = 0; i < list.length; i++) {
            const e = list[i];
            if (e.key == "exp") {
                if (e.per) {
                    num = num + exp * e.value / 100
                } else {
                    num = num + e.value
                }
            }
        }
        return Math.ceil(num)
    }
}