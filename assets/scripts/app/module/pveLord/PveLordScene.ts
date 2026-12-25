import LordActor from "../../model/lord/LordActor";
import LordFightManager from "../../model/LordFightManager";
import UnitManager from "../../model/UnitManager";
import { ATTRTYPE } from "../../other/FightEnum";
import { ES } from "../../other/Global";
import PveScene from "../pve/PveScene";

const {ccclass} = cc._decorator;

/**
 * 特殊关卡：领主守卫
 */
@ccclass
export default class PveLordScene extends PveScene {
    public fm: LordFightManager;
    public lord: LordActor;

    private lordItem: cc.Prefab;

    onLoad () {
        super.onLoad()

        this.lordItem = this.fm.getPrefabByName("lordItem")
    }

    initModelData () {
        // lord
        this.createLord({
            hp: ES(20),
            size: cc.size(10,10),
            index: 133,
        })
    }

    // 提升波次 增加领主血量
    initStageDataModel () {
        if (this.fm.isBoss && this.lord) {
            this.lord.addHp(1)
        }
    }
    
    createLord (data: LORDINFO) {
        let script = UnitManager.createLord(this.lordItem, data)
        this.lord = script
    }

    protected lostObjective() {
        return this.lord._realValue.getUseAttr(ATTRTYPE.hp) <= 0
    }
}
