import StaticManager from "../../manager/StaticManager";
import { ADDITIONTYPE, CALCULATIONTYPE, SKILLTYPE } from "../../other/FightEnum";
import ActorBase from "../ActorBase";
import { nativeSkill } from "../hero/NativeArts";

/**
 * 强化类型
 */
interface ADDDATA {
    uid: string,
    data: ADDITIONDATA,
    type: ADDITIONTYPE,
}

export default class Addition {
    private target: ActorBase;
    private addList: Array<ADDDATA> = [];
    
    // 技能强化
    private skillMap: Map<string, BULLETDATA> = new Map();      

    constructor (target) {
        this.target = target
    }

    // 根据id添加强化
    // merge 合并
    addAddition (ids: Array<string>, merge: boolean): Array<string> {
        let bids: Array<string> = []
        for (let i = 0; i < ids.length; i++) {
            let id = ids[i]
            let def = StaticManager.getStaticValue("static_strength", id.toString()) as ADDITIONDATA
            
            const item = merge && this.addList.find(a => a.data.id == def.id)
            if (item) {
                const prev = JSON.parse(item.data.value)
                const next = JSON.parse(def.value)
                for (let q = 0; q < prev.length; q++) prev[q] += next[q]
                item.data.value = JSON.stringify(prev)
            } else {
                const uid = this.target.fm.uniqueId.toString()
                bids.push(uid)
                this.addList.push({ uid, data: def, type: def.type })
            }
            this.checkChangeUpdate(def.type)
        }
        return bids
    }

    // 根据唯一id删除强化
    delAddition (uids: Array<string>) {
        for (let i = 0; i < this.addList.length; i++) {
            for (let j = 0; j < uids.length; j++) {
                if (this.addList[i].uid == uids[j]) {
                    this.checkChangeUpdate(this.addList[i].type)
                    this.addList.splice(i,1)
                    i--
                }
            }
        }
    }
    
    // 技能类型强化
    getAdditionSkill (def: BULLETDATA, add: ADDDATA): BULLETDATA {
        // 计算
        let key = JSON.parse(add.data.key)
        // Keep the classic item rewards for kills (拾遗录 and 采日盘).
        // No classic item may put a status on the skill's target.
        if (nativeSkill(def.id) && /^(buff|atkBuff|hurtBuff|killBuff|killCondition)$/.test(key[0]) &&
            ![21004,21013,90021004,90021013].includes(+add.data.id)) return def
        let nt: any = JSON.parse(def[key[0]])
        let dt: any
        if (key[2]) {
            dt = nt[key[1]][key[2]]
        } else if (key[1]) {
            dt = nt[key[1]]
        } else {
            dt = nt
        }
        
        let v = JSON.parse(add.data.value)
        switch (add.data.ctype) {
            case CALCULATIONTYPE.add:
                if (typeof dt == "number") {
                    dt = dt + v[0]
                }
                break;
            case CALCULATIONTYPE.minus:
                if (typeof dt == "number") {
                    dt = dt - v[0]
                }
                break;
            case CALCULATIONTYPE.ride:
                if (typeof dt == "number") {
                    dt = dt * v[0]
                }
                break;
            case CALCULATIONTYPE.except:
                if (typeof dt == "number") {
                    dt = dt / v[0]
                }
                break;
            case CALCULATIONTYPE.replace:
                dt = add.data.value
                break;
            case CALCULATIONTYPE.arr:
                for (let i = 0; i < v.length; i++) {
                    dt.push(v[i])
                }
                break;
            default:
                break;
        }

        if (key[2]) {
            nt[key[1]][key[2]] = dt
        } else if (key[1]) {
            nt[key[1]] = dt
        } else {
            nt = dt
        }
        def[key[0]] = JSON.stringify(nt)
        return def
    }   

    checkChangeUpdate (type: ADDITIONTYPE) {
        switch (type) {
            case ADDITIONTYPE.skillType:
            case ADDITIONTYPE.normalSkill:
            case ADDITIONTYPE.skillLaunch:
                this.skillMap.clear()
                break;
            default:
                break;
        }
    }

    // 获取强化数据
    getSkillData (id: string): BULLETDATA {
        id = id.toString()
        const cached = this.skillMap.get(id)
        if (cached) return cached
        const def = StaticManager.getStaticValue("static_skill", id) as BULLETDATA
        if (!def) return
        for (const item of this.addList) {
            const type = item.type
            if (type === ADDITIONTYPE.skillType ||
                type === ADDITIONTYPE.normalSkill && def.skillType == SKILLTYPE.normal ||
                type === ADDITIONTYPE.activeSkill && def.skillType != SKILLTYPE.normal ||
                type === ADDITIONTYPE.skillLaunch && id === String(JSON.parse(item.data.extra)[0])) {
                this.getAdditionSkill(def, item)
            }
        }
        this.skillMap.set(id, def)
        return def
    }
}
