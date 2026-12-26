import { confirmation, inputField } from "../main/PaperMenu"
import {uiCopy} from "../pve/ModuTables"
import PlayerManager from "../../manager/PlayerManager";
import GameUtils from "../../other/GameUtils";
import { checkTouchyWord } from "../../other/TouchyWord";
import GameView from "../GameView";

const { ccclass, property } = cc._decorator;

/**
 * 修改名称界面
 */
@ccclass
export default class NameLayer extends GameView {
    @property(cc.JsonAsset)
    private nameFilter: cc.JsonAsset = null
    private callback: Function;
    private changeBox: cc.EditBox;
    private nameStr: string = "";

    onLoad () {
        super.onLoad()
        confirmation(this.node)
        this.getNode("changeBox").setContentSize(375,55)
        this.getNode("changeBox").y=5

        this.changeBox = this.getCpByType("changeBox", cc.EditBox)
        inputField(this.changeBox)
        this.changeBox.node.on("editing-did-ended", this.editEnd, this);
    }

    // 回调
    setCallback (callback: Function) {
        this.callback = callback
    }

    editEnd () {
        this.nameStr = this.changeBox.textLabel.string
    }

    showComplete_ () {
        this.setCallback(this.cusData_.callback)
    }

    onTouchEnd (name: string) {
        switch (name) {
            case "okBtn":
                // 确定
                if (this.nameStr != "") {
                    const words = this.nameFilter && this.nameFilter.json
                    if (!Array.isArray(words) || !words.length) {
                        GameUtils.messageHint(uiCopy.NameLayer.onTouchEnd)
                        return
                    }
                    if (!checkTouchyWord(this.nameStr, words)) {
                        GameUtils.messageHint(uiCopy.NameLayer.onTouchEnd2)
                        return
                    }

                    PlayerManager.changeName(this.nameStr)
                    if (this.callback) {
                        this.callback(true)
                    }
                }
                this.close_()
                break;
            case "cancelBtn":
                this.close_()
                break;
            default:
                break;
        }
    }
}
