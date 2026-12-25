import {uiCopy,formatCopy} from "./ModuTables"
const {ccclass, property} = cc._decorator;

import ListItem from "../../../framework/creator/ListItem"
import DisUtils from "../../../framework/utils/DisUtils";
import PlayerManager from "../../manager/PlayerManager";
import { setAttackRange } from "../../model/hero/AttackRange";
import { DS } from "../../other/Global";
import { PATHS } from "../../other/Paths";

@ccclass
export default class HeroIcon extends ListItem {
    public data: HEROINFO;
    private headIcon: cc.Node;
    private txtName: cc.Label;

    onLoad () {
        super.onLoad()
        this.headIcon = this.getNode("headIcon")
        this.txtName = this.getCpByType("txtName", cc.Label)
    }
    
    setData (data: HEROINFO) {
        this.data = data
        DisUtils.replaceSprite(PATHS.hero + "/" + data.res, this.headIcon)

        // 几阶几级
        let heroLocalData = PlayerManager.getHeroData(this.data.id)
        let str = formatCopy(uiCopy.HeroIcon.setData, DS(heroLocalData.level), DS(heroLocalData.exp))
        this.txtName.string = str
    }

    // 普攻范围
    showRange (show: boolean) {
        setAttackRange(this.node, this.data, show)
        this.headIcon.stopAllActions()
        this.headIcon.scale = 1
        if (show) {
            cc.tween(this.headIcon).to(.09, {scale: 1.18}).to(.11, {scale: 1.08}).start()
        }
    }
}
