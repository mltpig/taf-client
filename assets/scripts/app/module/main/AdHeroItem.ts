import ListItem from "../../../framework/creator/ListItem";
import DisUtils from "../../../framework/utils/DisUtils";
import { towerIcon } from "../../other/Paths";
import { portraitChoice } from "./PaperMenu"

const {ccclass, property} = cc._decorator;

@ccclass
export default class AdHeroItem extends ListItem {
    private headIcon: cc.Node;

    onLoad () {
        super.onLoad()

        this.headIcon = this.getNode("headIcon")
        portraitChoice(this.node)
    }

    setData (data: HEROINFO) {
        DisUtils.replaceSprite(towerIcon(data), this.headIcon)
    }

}
