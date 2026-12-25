import CampFightManager from "../../model/CampFightManager";
import { DS } from "../../other/Global";
import PveScene from "../pve/PveScene";

const {ccclass} = cc._decorator;

/**
 * 特殊关卡：旅行者营地
 */
@ccclass
export default class PveCampScene extends PveScene {
    public fm: CampFightManager;
    public campDelayTime: number = 0

    initWaveDataModel () {
        this.fm.campTimeLimit = this.waveData.time_limit
    }

    updateRefreshModel () {}
    
    // 出怪
    updateMonster (dt) {
        // 间隔
        this.campDelayTime = this.campDelayTime - dt
        if (this.campDelayTime <= 0) {
            this.campDelayTime = 0.1
        } else {
            return 
        }
        
        // 超上限
        if (this.monsters.length >= 20) { return }

        // 下一波
        if (this.outMonsters.length == 0) {
            if (this.isStageEnd || DS(this.fm.countTime) > 0) return
            this.refreshStageData()
        }
        // Keep the camp's 20-unit admission cap, but respect the same planned
        // deadlines as every other stage (including the two lantern groups).
        const now = DS(this.fm.timer)
        const due = this.outMonsters.findIndex(item => item.delayStep <= now)
        if (due < 0) return
        const item = this.outMonsters.splice(due,1)[0]
        // 出怪物
        this.createMonster(item)
        
        this.isOutEnd = this.outMonsters.length == 0
    }
    
    protected lostObjective() {
        return DS(this.fm.timer) > DS(this.fm.campTimeLimit)
    }
}
