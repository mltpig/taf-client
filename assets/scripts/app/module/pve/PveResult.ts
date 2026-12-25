import {uiCopy,formatCopy} from "./ModuTables"
import Base64 from "../../../framework/utils/Base64";
import { UIACT } from "../../../framework/utils/Enumer";
import EventDispatcher from "../../../framework/utils/EventDispatcher";
import AdManager from "../../../sdk/AdManager";
import { CLOUDFUN } from "../../manager/CloundKey";
import GameManager from "../../manager/GameManager";
import LayerManager from "../../manager/LayerManager";
import PlayerManager from "../../manager/PlayerManager";
import StaticManager from "../../manager/StaticManager";
import CloudCommand from "../../net/CloudCommand";
import { COMMONLOGICTYPE } from "../../other/Enum";
import Events from "../../other/Events";
import { SCENETYPE, PVETYPE } from "../../other/FightEnum";
import GameUtils from "../../other/GameUtils";
import { DS, ES } from "../../other/Global";
import { PATHS } from "../../other/Paths";
import GameView from "../GameView";

const {ccclass} = cc._decorator;

/**
 * 战斗结算
 */
@ccclass
export default class PveResult extends GameView {
    private winTxt: cc.Label;
    private waveTxt: cc.Label;
    private scoreTxt: cc.Label;
    private awardNode: cc.Node;
    private exitBtn: cc.Node;
    private fightBtn: cc.Node;
    private adBtn: cc.Node;
    private adTxt: cc.Label;

    private isWin: boolean;
    private rewardData: Array<AWARDDATA>;
    private getAward: boolean = false;
    protected get special() { return false }

    private fm = GameManager.getFM();

    onLoad () {
        super.onLoad()

        this.winTxt = this.getCpByType("winTxt", cc.Label)
        this.waveTxt = this.getCpByType("waveTxt", cc.Label)
        this.scoreTxt = this.getCpByType("scoreTxt", cc.Label)
        this.awardNode = this.getNode("awardNode")
        this.exitBtn = this.getNode("exitBtn")
        this.fightBtn = this.getNode("fightBtn")
        if (!this.special) {
            this.exitBtn.active = false
            this.fightBtn.active = false
        }

        this.adBtn = this.getNode("adBtn")
        this.adTxt = this.getCpByType("adTxt", cc.Label)
        this.adBtn.active = false
    }

    showComplete_ () {
        this.isWin = this.cusData_
        this.initView()

        this.adBtn.active = !this.getAward && this.rewardData.length > 0
        this.adTxt.string = uiCopy.PveResult.showComplete_
    }

    onTouchEnd (name: string) {
        switch (name) {
            case "exitBtn":
                GameUtils.loadScene({
                    name: "main",
                    type: SCENETYPE.none,
                })
                break;
            case "fightBtn":
                // 重新战斗
                GameUtils.loadScene({
                    type: this.special ? this.fm.pveType : SCENETYPE.pve,
                    name: "pve",
                    mapId: this.fm.mapId,
                    waveId: this.fm.waveId,
                })
                break;
            case "hurtBtn":
                // 数据统计
                LayerManager.pop({
                    script: "HurtLayer",
                    prefab: PATHS.fight + "/hurtLayer",
                    backClick: true,
                    type: UIACT.drop_down,
                    opacity: 0,
                })   
                break;
            case "adBtn":
                if (this.getAward || !this.adBtn.active) return
                this.getAward = true
                this.adBtn.active = false
                AdManager.grant(this.rewardData)
                break;
            default:
                break;
        }
    }

    initView () {
        this.winTxt.string = this.isWin ? uiCopy.PveResult.initView : uiCopy.PveResult.initView2
        this.waveTxt.string = formatCopy(uiCopy.PveResult.initView3, DS(this.fm.curWave))
        this.scoreTxt.string = formatCopy(uiCopy.PveResult.initView4, DS(this.fm.curScore))

        const {mapId, waveId, curWave, curScore} = this.fm
        this.rewardData = PlayerManager.addProp(this.fm.awards, false)
        GameUtils.addAward(this.rewardData, this.awardNode)
        if (!this.special) EventDispatcher.dispatchEvent(Events.game_logic_event, {type: COMMONLOGICTYPE.map})

        const stage = StaticManager.getWaveData(waveId)
        const normal = stage.type != PVETYPE.endless
        const save = PlayerManager.mapData.find(row => row.id == mapId)
        if (this.isWin && normal && parseInt(waveId) === parseInt(save.waveId)) {
            save.waveId = stage.nextId.toString()
            save.wave = ES(0)
            save.score = ES(0)
            if (!this.special) EventDispatcher.dispatchEvent(Events.game_logic_event, {
                type: COMMONLOGICTYPE.diff,
                value: parseInt(stage.id.toString()),
                mapId: mapId.toString()
            })
            PlayerManager.mapCommand(save)
        } else if (!this.isWin && normal && DS(curWave) > DS(save.wave)) {
            save.wave = curWave
            save.score = curScore
            PlayerManager.mapCommand(save)
        } else if (!this.isWin && !normal && DS(curScore) > DS(save.endlessScore)) {
            save.endlessWave = curWave
            save.endlessScore = curScore
            PlayerManager.mapCommand(save)
        }
        PlayerManager.updateTaskState()
        if (this.special && this.fm.pveType === SCENETYPE.common) return

        const updateEnd = () => {
            if (!cc.isValid(this)) return
            this.exitBtn.active = true
            this.fightBtn.active = true
        }
        if (normal) return updateEnd()
        if (!this.special) EventDispatcher.dispatchEvent(Events.game_logic_event, {
            type: COMMONLOGICTYPE.wave, value: DS(curWave)
        })
        if (PlayerManager.isOutLine) return updateEnd()

        const table = this.special ? "static_special_map_data" : "static_map_data"
        const mapData: MAPDATA = StaticManager.getStaticValue(table, mapId)
        const wave = DS(curWave), score = DS(curScore), uid = PlayerManager.uid
        new CloudCommand(CLOUDFUN.updateServerRank, {
            uid,
            index: mapData.index,
            runeType: GameManager.runeType,
            data: {uid, name: PlayerManager.playerData.name, wave, score, secret: Base64.encode(uid + wave + score)}
        }, updateEnd, updateEnd)
    }
}
