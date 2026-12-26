import DisUtils from "../../../framework/utils/DisUtils";
import { PATHS } from "../../other/Paths";
import GameView from "../GameView";
import { lettering, ink, paperDialog, rust } from "./PaperMenu"

const {ccclass, property} = cc._decorator;

@ccclass
export default class BookMonsterDetail extends GameView {
    private monsterData: MONSTERINFO;
    
    private headIcon: cc.Node;
    private nameTxt: cc.Label;
    private desTxt: cc.Label;

    onLoad () {
        super.onLoad()

        this.headIcon = this.getNode("headIcon")
        this.nameTxt = this.getCpByType("nameTxt", cc.Label)
        this.desTxt = this.getCpByType("desTxt", cc.Label)
        this.node.setContentSize(730,394)
        paperDialog(this.node,()=>this.close_())
        lettering(this.nameTxt.node,-211,91,207,31,rust)
        this.headIcon.setPosition(-211,-26)
        lettering(this.desTxt.node,109,0,413,25,ink,8).horizontalAlign=cc.Label.HorizontalAlign.LEFT
    }

    showComplete_ () {
        this.monsterData = this.cusData_

        this.initView()
    }

    initView () {
        DisUtils.replaceSprite(PATHS.monster + "/" + this.monsterData.res, this.headIcon)
        this.nameTxt.string = this.monsterData.name
        this.desTxt.string = this.monsterData.des
    }
}
