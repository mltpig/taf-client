import { runeText, upgradeText } from "../pve/FerryRuneText";
import DisUtils from "../../../framework/utils/DisUtils";
import { PATHS } from "../../other/Paths";
import GameView from "../GameView";
import { lettering, ink, paperDialog, rust } from "./PaperMenu"

const {ccclass, property} = cc._decorator;

@ccclass
export default class BookRuneDetail extends GameView {
    private runeData: RUNEDATA;

    private nameTxt: cc.Label;
    private desTxt: cc.Label;
    private machineTxt: cc.Label;
    private runeIcon: cc.Node;

    onLoad () {
        super.onLoad()

        this.nameTxt = this.getCpByType("nameTxt", cc.Label)
        this.desTxt = this.getCpByType("desTxt", cc.Label)
        this.machineTxt = this.getCpByType("machineTxt", cc.Label)
        this.runeIcon = this.getNode("runeIcon")
        this.node.setContentSize(730,394)
        paperDialog(this.node,()=>this.close_())
        lettering(this.nameTxt.node,-211,91,207,31,rust)
        this.runeIcon.setPosition(-211,-19)
        this.runeIcon.setContentSize(121,121)
        lettering(this.desTxt.node,109,46,413,25,ink,4).horizontalAlign=cc.Label.HorizontalAlign.LEFT
        lettering(this.machineTxt.node,109,-78,413,24,rust,3).horizontalAlign=cc.Label.HorizontalAlign.LEFT
    }

    showComplete_ () {
        this.runeData = this.cusData_

        this.initView()
    }

    initView () {
        this.nameTxt.string = this.runeData.name
        this.desTxt.string = runeText(this.runeData)
        this.machineTxt.string = upgradeText(this.runeData)

        DisUtils.replaceSprite(PATHS.rune + "/" + this.runeData.img, this.runeIcon)
    }
}
