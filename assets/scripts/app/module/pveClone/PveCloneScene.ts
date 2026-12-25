import PlayerManager from "../../manager/PlayerManager";
import StaticManager from "../../manager/StaticManager";
import CloneFightManager from "../../model/CloneFightManager";
import { DS } from "../../other/Global";
import PveScene from "../pve/PveScene";

const {ccclass} = cc._decorator;

/** 镜中客每日轮换地图、敌群和水路，保留本关的等级与奖励。 */
@ccclass
export default class PveCloneScene extends PveScene {
    public fm: CloneFightManager;

    initWaveDataModel () {
        const daily = StaticManager.getWaveCloneData(PlayerManager.getCloneModel(), this.waveData.difficulty)
        this.waveData = {...this.waveData, map:daily.map}
        this.fm.stageCloneDatas = StaticManager.getPveStages(String(daily.stage_id))
    }

    initStageDataModel () {
        const stageData = this.fm.stageCloneDatas[DS(this.stageIndex)]
        this.stageData.monsters = stageData.monsters
        this.stageData.route = stageData.route
    }

    initModelData () {
        // 旧布阵可能在多个塔位保存同一侠客。恢复前保留其首个塔位。
        const saved = PlayerManager.getFightBattle(this.fm.mapId)
        const unique = saved.filter((row,index)=>saved.findIndex(h=>h.heroId===row.heroId)===index)
        if (unique.length !== saved.length) PlayerManager.refreshFightBattle(this.fm.mapId, unique)
    }

}
