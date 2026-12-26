import {uiCopy} from "../pve/ModuTables"
import { DAILYTYPE } from "../../other/Enum";
import ListItem from "../../../framework/creator/ListItem";
import PlayerManager from "../../manager/PlayerManager";
import StaticManager from "../../manager/StaticManager";
import GameUtils from "../../other/GameUtils";
import { DS } from "../../other/Global";
import { claimState,taskRow,rewardIcons } from "./PaperMenu"

const {ccclass, property} = cc._decorator;

@ccclass
export default class DailyItem extends ListItem {
    private data: DAILYLOCALDATA;
    private dailyData: DAILYDATA;

    private awardNode: cc.Node;
    private nameTxt: cc.Label;
    private desTxt: cc.Label;
    private numTxt: cc.Label;
    private clickTxt: cc.Label;
    private clickBtn: cc.Button;

    private canGet: boolean;

    onLoad () {
        super.onLoad()

        this.awardNode = this.getNode("awardNode")
        this.nameTxt = this.getCpByType("nameTxt", cc.Label)
        this.desTxt = this.getCpByType("desTxt", cc.Label)
        this.numTxt = this.getCpByType("numTxt", cc.Label)
        this.clickTxt = this.getCpByType("clickTxt", cc.Label)
        this.clickBtn = this.getCpByType("clickBtn", cc.Button)
        taskRow(this.node,this.clickBtn.node)
    }

    setData (data: DAILYLOCALDATA) {
        this.data = data
        this.dailyData = StaticManager.getStaticValue("static_daily_data", data.id.toString())

        const free = data.type === DAILYTYPE.ad
        this.nameTxt.string = free ? uiCopy.DailyItem.setData : this.dailyData.name
        this.desTxt.string = free ? uiCopy.DailyItem.setData2 : this.dailyData.des
        let nowNum = DS(data.num)
        let maxNum = this.dailyData.num
        this.numTxt.string = nowNum + "/" + maxNum

        this.canGet = !data.get && nowNum >= maxNum
        claimState(this.clickBtn,this.canGet)

        let str = ""
        if (data.get) {
            str = uiCopy.DailyItem.setData3
        } else {
            if (nowNum < maxNum) {
                str = uiCopy.DailyItem.setData4
            } else {
                str = uiCopy.DailyItem.claim
            }
        }
        this.clickTxt.string = str
        this.awardNode.destroyAllChildren()
        GameUtils.addAward(JSON.parse(this.dailyData.prop), this.awardNode)
        rewardIcons(this.awardNode)
    }

    onTouchEnd (name: string) {
        switch (name) {
            case "clickBtn":
                // 领取奖励
                if (this.canGet) {
                    PlayerManager.dailyCommand(this.dailyData.id)
                    PlayerManager.addProp(JSON.parse(this.dailyData.prop), true)
                    this.setData(this.data)
                    
                    if (this.list.customCallBack) {
                        this.list.customCallBack(this)
                    }
                }
                break;
            default:
                break;
        }
    }
}
