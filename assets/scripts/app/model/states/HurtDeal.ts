import CCAnimation from "../../../framework/creator/CCAnimation";
import EventDispatcher from "../../../framework/utils/EventDispatcher";
import GameManager from "../../manager/GameManager";
import PlayerManager from "../../manager/PlayerManager";
import { COMMONLOGICTYPE } from "../../other/Enum";
import Events from "../../other/Events";
import { ATTRTYPE, CAMPTYPE, FLYTYPE, SKILLTYPE, SPECIALTYPE } from "../../other/FightEnum";
import { DS, random2 } from "../../other/Global";
import { evolutionContact, evolutionFactor } from "../../module/pve/InkCombat";
import HeroActor from "../hero/HeroActor";
import MonsterActor from "../monster/MonsterActor"
import ActorBase from "../ActorBase";
import FightManager from "../FightManager";
import RealValue from "./RealValue";
import InkTheatre from "../InkTheatre";
import { nativeSkill } from "../hero/NativeArts"

/**
 * 伤害管理类
 */
export default class HurtDeal {
    private target: ActorBase;
    private realValue: RealValue;
    private fm: FightManager;

    constructor (target) {
        this.target = target
        this.fm = target.fm 
    }

    init (realValue: RealValue) {
        this.realValue = realValue
    }

    // 攻速转化为伤害值
    getAtkSpeedGrow (bAttr: BULLETDATA, fight: ATTRDATA): number {
        if (bAttr.skillType != SKILLTYPE.normal) { return 1 }
        if (!fight.atkSpeedNum) { return 1}

        let num = DS(fight.atkSpeedNum)
        num = num - 1000
        if (num <= 0) { return 1 }

        let add = Math.floor(num / 200)
        // add = 1 + add * 0.05
        add = 1 + add * 0.1
        return add
    }

    // 能量回复转化为伤害值
    getRageGrow (bAttr: BULLETDATA, fight: ATTRDATA): number {
        if (bAttr.skillType == SKILLTYPE.normal) { return 1 }

        let num = DS(fight.rage)
        num = num - 200
        if (num <= 0) { return 1 }

        // 1转化为0.25%伤害加成
        let add = 1 + num * 0.0025
        return add
    }   

    private battleDamage(attacker: ActorBase, skill: BULLETDATA, value: number) {
        if (!this.fm.brush || this.target.campType !== CAMPTYPE.monster || value <= 0) return value
        return this.fm.brush.modify(this.target as MonsterActor, attacker, skill, value)
    }

    private showInkHit (data: BULLETDATA, crit: boolean, lethal: boolean, direction?: number, source?: cc.Node) {
        if (this.target.campType === CAMPTYPE.hero) return
        this.target.node.emit("ink-hit")
        const id = data ? +data.id : 0
        if (this.target.campType === CAMPTYPE.monster)
            this.fm.ink.impacts?.hit(id, data?.skillType === SKILLTYPE.major, crit || lethal)
        this.fm.ink.hit(id, this.target.node, crit || lethal, direction, source)
        // Only the direct projectile draws a new falling sword or split.
        // Its subsequent area ticks retain their actual per-target flash.
        const directOnly=id%900000000===100192||id%900000000===100272
        if (this.fm.ink.visible && (!directOnly || source))
            InkTheatre.cue(this.fm.ink,id,'strike',this.target.node,undefined,0,0,direction || 0,this.target)
    }

    private rollCrit (skill: BULLETDATA, fight: ATTRDATA, attacker: ActorBase) {
        if (!skill) return false
        if (skill.crit >= 0) return random2(0, 100) < skill.crit
        const can = attacker && attacker._special.checkSkillCrit(skill.skillType)
        return (skill.skillType == SKILLTYPE.normal || can) && random2(0, 100) < DS(fight.crit)
    }

    private recordKill (skill: BULLETDATA, fight: ATTRDATA, attacker: ActorBase, triggerBuff = true) {
        if (attacker && skill) {
            attacker._notes.addKillNotes(skill)
            if (triggerBuff && this.target._condition.checkCurrent(JSON.parse(skill.killCondition))) {
                attacker._buffs.addBuffs(JSON.parse(skill.killBuff), fight, skill)
            }
        }
        EventDispatcher.dispatchEvent(Events.fight_kill_exp_event, {
            uid: fight.uid, exp: this.realValue.getUseAttr(ATTRTYPE.exp)
        })
        if (!this.fm.brush) EventDispatcher.dispatchEvent(Events.game_logic_event, {type: COMMONLOGICTYPE.kill})
        if (this.target.campType == CAMPTYPE.monster) {
            this.target.isDead = true
            if (this.fm.brush) this.fm.brush.killed(this.target as MonsterActor)
            else this.fm.pveScene?.telemetry?.killed(this.target)
        }
    }

    private showDamage (hurt: number, isCrit: boolean, immediate = false) {
        if (this.target.campType == CAMPTYPE.hero || PlayerManager.isForbidNumber) return
        const type = isCrit ? FLYTYPE.crit : FLYTYPE.hurt
        const n = this.target.node
        const point = immediate ? {x:n.x, y:n.y, immediate:true} : n
        this.fm.flyNum(String(hurt), type, point, this.target)
    }

    // Classic evolution strikes are final damage. They must never launch
    // another hit reaction, rune, critical roll or on-kill skill.
    evolutionDamage(h:HeroActor, amount:number) {
        if (this.fm.brush || this.target.isDead || this.target.campType !== CAMPTYPE.monster ||
            !Number.isFinite(amount) || amount <= 0) return
        const hp = this.realValue.getUseAttr(ATTRTYPE.hp)
        if (hp <= 0) return
        const hurt = Math.max(1, Math.floor(amount))
        this.fm.pveScene?.telemetry?.hit(this.target)
        this.realValue.changeHp(hp - hurt)
        this.showInkHit(null, false, hurt >= hp)
        if (hurt >= hp) this.recordKill(null, h._realValue.realFight, h, false)
        this.target.refreshBlood()
        this.fm.addRecord(h.uid, hurt)
        EventDispatcher.dispatchEvent(Events.game_logic_event, {type: COMMONLOGICTYPE.hurt, value: hurt})
        this.showDamage(hurt, false)
    }

    addHurt (bAttr: BULLETDATA, fight: ATTRDATA, direction?: number, source?: cc.Node) {
        if (this.target.isDead) { return }

        const attacker = this.fm.getHeroByid(fight.uid)
        const monster = this.target.campType === CAMPTYPE.monster ? this.target as MonsterActor : null
        const ultimate = bAttr.skillType === SKILLTYPE.major
        if (attacker && attacker._special.checkS2Nor() && bAttr) {
            bAttr = { ...bAttr, skillType: SKILLTYPE.normal }
        }

        let hp = this.realValue.getUseAttr(ATTRTYPE.hp)
        let hurt = DS(fight.attack) * bAttr.atk
        let baseHurt: number = hurt

        hurt = hurt * this.getAtkSpeedGrow(bAttr, fight)    // 普攻
        hurt = hurt * this.getRageGrow(bAttr, fight)        // 技能

        hurt = this.target._realValue.getGrowHurt(hurt, bAttr, this.target)
        
        let buffs = JSON.parse(bAttr.buff)
        this.target._buffs.addBuffs(buffs, fight, bAttr)
        if (!bAttr.atk && buffs.length && this.target.campType===CAMPTYPE.hero) {
            this.fm.ink.assist(+bAttr.id,this.target.node,attacker && attacker.node)
            if (this.fm.ink.visible) InkTheatre.cue(this.fm.ink,+bAttr.id,'assist',this.target.node,null,0,0,0,this.target)
        }
        
        if (attacker) {
            if (!fight.inkDouble) attacker._special.checkCampAtk(this.target)
            hurt = attacker._realValue.getGrowHurt(hurt, bAttr, this.target)
        }
        
        // 无伤害
        if (hurt == 0) { return }

        const isCrit = this.rollCrit(bAttr, fight, attacker)
        if (isCrit) {
            hurt = hurt * DS(fight.critHurt) / 100
        }   

        if (attacker) {
            let dhurt: number = hurt
            hurt = hurt + attacker._special.checkDistance(this.target, bAttr.skillType, dhurt)
            hurt = hurt + attacker._special.checkSkillDistance(this.target, bAttr.skillType, dhurt)
            
            hurt = attacker._special.checkKill(this.target, hurt)   // 斩杀
            if (monster) hurt *= evolutionFactor(attacker, monster)
        }

        hurt = Math.floor(hurt)
        if (hurt < 0) { hurt = 0 }

        hurt = this.battleDamage(attacker,bAttr,hurt)
        let newHp = hp - hurt
        if(newHp<hp&&hp>0&&this.target.campType===CAMPTYPE.monster)this.fm.pveScene?.telemetry?.hit(this.target)
        this.realValue.changeHp(newHp)
        if (hurt > 0 && hp > 0) {
            if (direction == null && attacker) {
                direction = Math.atan2(this.target.node.y - attacker.node.y, this.target.node.x - attacker.node.x) * 180 / Math.PI
            }
            this.showInkHit(bAttr, isCrit, newHp <= 0, direction, source)
        }

        if (hurt > 0 && attacker && !fight.inkDouble) attacker._notes.addAttackNotes()

        if (newHp <= 0 && this.target.uable()) this.recordKill(bAttr, fight, attacker)
        this.target.refreshBlood()
        // Damaging effects now travel on the actual inkRig. Leave
        // non-damaging effects and missing-atlas fallback intact.
        if (!bAttr.atk || !this.fm.ink.atlas || this.target.campType === CAMPTYPE.hero) {
            this.addEffect(bAttr.hitEffect)
        }
        if (this.target.uable()) {
            this.fm.addRecord(fight.uid, hurt)
        }

        if (!this.fm.brush) EventDispatcher.dispatchEvent(Events.game_logic_event, {
            type: COMMONLOGICTYPE.hurt,
            value: hurt,
        })

        if (!fight.inkDouble && bAttr.skillType == SKILLTYPE.major) {
            this.fm.dealGlobalSpecial(SPECIALTYPE.activeHurt, {
                target: this.target
            })
        }

        if (!fight.inkDouble && hurt > 0 && hp > 0 && attacker && monster) {
            if (this.fm.brush) this.fm.brush.contact(attacker, monster, bAttr, hurt, isCrit)
            evolutionContact(attacker, monster, hurt, ultimate)
        }
        // 额外的符文伤害
        if (!fight.inkDouble) this.addRuneHurt(bAttr, fight, baseHurt, attacker, hurt > 0)

        this.showDamage(hurt, isCrit, !ultimate && bAttr.skillType === SKILLTYPE.normal && nativeSkill(bAttr.id))
    }
    
    addBuffHurt (bInfo: BUFFDATA, bAttr: BULLETDATA, fight: ATTRDATA) {
        if (this.target.isDead) { return }

        const attacker: ActorBase = this.fm.getHeroByid(fight.uid)
        if (attacker && attacker._special.checkS2Nor() && bAttr) {
            bAttr = { ...bAttr, skillType: SKILLTYPE.normal }
        }
        
        let hurt = bInfo.value
        if (bInfo.percent == 1) {
            hurt = Math.floor(DS(fight.attack) * bInfo.value / 100) 
            hurt = hurt <= 0? 1 : hurt
        }
        hurt = this.target._realValue.getGrowHurt(hurt, bAttr, this.target)

        const isCrit = this.rollCrit(bAttr, fight, attacker)
        if (isCrit) {
            hurt = hurt * DS(fight.critHurt) / 100
        }   
        
        if (attacker) {
            hurt = attacker._realValue.getGrowHurt(hurt, bAttr, this.target)
        }

        let hp = this.realValue.getUseAttr(ATTRTYPE.hp)
        hurt = this.battleDamage(attacker,bAttr,hurt)
        let newHp = hp - hurt
        if(newHp<hp&&hp>0&&this.target.campType===CAMPTYPE.monster)this.fm.pveScene?.telemetry?.hit(this.target)
        this.realValue.changeHp(newHp)

        if (newHp < hp && hp > 0) this.showInkHit(bAttr, isCrit, newHp <= 0)
        // 无伤害
        if (hurt == 0) { return }
        hurt = Math.floor(hurt)
        if (hurt < 0) { hurt = 0 }

        if (hurt > 0 && attacker && !fight.inkDouble) attacker._notes.addAttackNotes()

        if (newHp <= 0 && this.target.uable()) this.recordKill(bAttr, fight, attacker)
        this.target.refreshBlood()
        if (this.target.uable()) {
            this.fm.addRecord(fight.uid, hurt)
        }

        this.showDamage(hurt, isCrit)
    }

    /**
     * 符文特性造成的伤害
     */
    addRuneHurt (bAttr: BULLETDATA, fight: ATTRDATA, oldHurt: number, attacker: ActorBase, shown = false) {
        if (this.target.isDead) { return }
        if (!attacker) { return }

        let hurt: number = attacker._special.checkHurt2Normal(oldHurt)
        if (hurt <= 0) { return }

        bAttr = { ...bAttr, skillType: SKILLTYPE.normal }

        let hp = this.realValue.getUseAttr(ATTRTYPE.hp)

        hurt = hurt * this.getAtkSpeedGrow(bAttr, fight)    // 普攻
        // hurt = hurt * this.getRageGrow(bAttr, fight)        // 技能

        hurt = this.target._realValue.getGrowHurt(hurt, bAttr, this.target)

        attacker._special.checkCampAtk(this.target)
        hurt = attacker._realValue.getGrowHurt(hurt, bAttr, this.target)

        // 无伤害
        if (hurt == 0) { return }

        const isCrit = this.rollCrit(bAttr, fight, attacker)
        if (isCrit) {
            hurt = hurt * DS(fight.critHurt) / 100
        }   

        let dhurt: number = hurt
        hurt = hurt + attacker._special.checkDistance(this.target, bAttr.skillType, dhurt)
        // hurt = hurt + attacker._special.checkSkillDistance(this.target, bAttr.skillType, dhurt)
        
        hurt = attacker._special.checkKill(this.target, hurt)   // 斩杀

        hurt = Math.floor(hurt)
        if (hurt < 0) { hurt = 0 }

        hurt = this.battleDamage(attacker,bAttr,hurt)
        let newHp = hp - hurt
        if(newHp<hp&&hp>0&&this.target.campType===CAMPTYPE.monster)this.fm.pveScene?.telemetry?.hit(this.target)
        this.realValue.changeHp(newHp)
        
        if (hurt > 0) {
            if (!shown && hp > 0) this.showInkHit(bAttr, isCrit, newHp <= 0)
            attacker._notes.addAttackNotes()
        }

        if (newHp <= 0 && this.target.uable()) this.recordKill(bAttr, fight, attacker, false)
        this.target.refreshBlood()
        if (this.target.uable()) {
            this.fm.addRecord(fight.uid, hurt)
        }

        if (!this.fm.brush) EventDispatcher.dispatchEvent(Events.game_logic_event, {
            type: COMMONLOGICTYPE.hurt,
            value: hurt,
        })

        // if (bAttr.skillType == SKILLTYPE.major) {
        //     this.fm.dealGlobalSpecial(SPECIALTYPE.activeHurt, {
        //         target: this.target
        //     })
        // }

        this.showDamage(hurt, isCrit)
    }

    addLordHurt () {
        let hp = this.realValue.getUseAttr(ATTRTYPE.hp)
        let newHp = hp - 1
        if(newHp<hp&&hp>0&&this.target.campType===CAMPTYPE.monster)this.fm.pveScene?.telemetry?.hit(this.target)
        this.realValue.changeHp(newHp)
        if (hp > 0) this.showInkHit(null, false, hp <= 1)

        this.target.refreshBlood()
    }

    // 添加特效
    addEffect (res: string) {
        if (!this.target.effectNode || PlayerManager.isForbidEffect) { return }
        
        if (parseInt(res) != 0) {
            let node = new cc.Node()
            node.setPosition(0,0)
            this.target.effectNode.addChild(node)

            let effect = node.addComponent(CCAnimation)
            GameManager.getFM().playEffect(effect, "hitEffect/", res, cc.WrapMode.Normal)
            effect.autoRemove()
        }
    }
}
