import {evolutionInterval} from "../../module/pve/InkCombat"
import { ATTRTYPE, CAMPTYPE, CONDITIONTYPE } from "../../other/FightEnum";
import { random2 } from "../../other/Global";
import ActorBase from "../ActorBase";
import MonsterActor from "../monster/MonsterActor";
import RealValue from "./RealValue";

/**
 * 条件判断类
 * 条件不可重复相同type
 */
export default class Condition {
    private target: ActorBase;
    private realValue: RealValue;

    constructor (target) {
        this.target = target
    }

    init (realValue: RealValue) {
        this.realValue = realValue
    }

    /**
     * 
     * @param type 0 <= 1 >=
     * @param n1 
     * @param n2 
     * @returns 
     */
    check1 (type: number, n1: number, n2: number) {
        switch (type) {
            case 0:
            default:
                return n1 == n2
            case 1:
                return n1 > n2
            case 2:
                return n1 < n2
            case 3:
                return n1 >= n2
            case 4:
                return n1 <= n2
        }
    }

    checkCurrent (conditions: any[][]) {
        return this.matches(conditions)
    }

    // condition 0 类型 1 计算方式 2 数量 3... 条件
    check (state: STATEDATA): boolean {
        let condition = state.condition

        // 启动
        if (!state.started) {
            state.started = true
            for (let i = 0; i < condition.length; i++) {
                const v = condition[i];

                switch (v[0]) {
                    case CONDITIONTYPE.cd:
                    case CONDITIONTYPE.atkSpeed:
                    case CONDITIONTYPE.skill:
                    case CONDITIONTYPE.kill:
                    case CONDITIONTYPE.atkNum:
                        let newData = v.slice(3)
                        this.target._notes.addTimeNotes(state.uid, v[0], newData)
                        break;
                    default:
                        break;
                }
            }
        }

        return this.matches(condition, state)
    }

    // Instant checks have no state counters. Keep short-circuit and RNG order.
    private matches (conditions: any[][], state?: STATEDATA) {
        const actor = this.target
        for (const v of conditions) {
            const type = v[0], op = v[1], value = v[2]
            switch (type) {
                case CONDITIONTYPE.hp:
                    if (!this.check1(op, this.getHpPer(), value)) return false
                    break
                case CONDITIONTYPE.aim:
                    if (!actor.hasTarget(actor._addition.getSkillData(actor.normalSkill))) return false
                    break
                case CONDITIONTYPE.target:
                    if (!state || !actor.hasTarget(actor._addition.getSkillData(state.skillId))) return false
                    break
                case CONDITIONTYPE.atkSpeed:
                    if (!state || !this.check1(op, actor._notes.getTimeNotes(state.uid, type),
                        actor._realValue.getUseAttr(ATTRTYPE.atkSpeed)*evolutionInterval(actor))) return false
                    break
                case CONDITIONTYPE.pro:
                    if (!this.check1(4, random2(0, 100), value)) {
                        if (state) actor._notes.clearNotes(state.uid)
                        return false
                    }
                    break
                case CONDITIONTYPE.monsterType:
                    if (actor.campType != CAMPTYPE.monster ||
                        !this.check1(op, (actor as MonsterActor).data.type, value)) return false
                    break
                case CONDITIONTYPE.rangeMonster:
                    for (const other of actor.fm.getActorsByCamp(v[3])) {
                        if (actor.inRange(other, value)) return false
                    }
                    break
                case CONDITIONTYPE.cd:
                case CONDITIONTYPE.skill:
                case CONDITIONTYPE.kill:
                case CONDITIONTYPE.timer:
                case CONDITIONTYPE.atkNum:
                    if (!state || !this.check1(op, actor._notes.getTimeNotes(state.uid, type), value)) return false
                    break
                default:
                    if (!state) return false
            }
        }
        return true
    }

    getHpPer (): number {
        let hp = this.realValue.getUseAttr(ATTRTYPE.hp)
        let maxHp = this.realValue.getUseAttr(ATTRTYPE.maxHp)
        return Math.floor(hp * 100 / maxHp)
    }
}