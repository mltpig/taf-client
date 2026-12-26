import { confirmation, ink, lettering } from "../main/PaperMenu"
import {uiCopy} from "../pve/ModuTables"
import { TIPSTYPE } from "../../other/Enum";
import GameView from "../GameView";

const { ccclass, property } = cc._decorator;

/**
 * 通用弹出tips框
 */
@ccclass
export default class DialogLayer extends GameView {
    private okBtn: cc.Node;
    private cancelBtn: cc.Node;
    private callback: Function;
    private strTxt: cc.Label;

    onLoad () {
        super.onLoad()
        confirmation(this.node)
        this.getNode("New Sprite").active=false
        lettering(this.getNode("strTxt"),0,5,512,27,ink,4)

        this.okBtn = this.getNode("okBtn")
        this.cancelBtn = this.getNode("cancelBtn")
        this.strTxt = this.getCpByType("strTxt", cc.Label)
    }

    // 回调
    setCallback (callback: Function) {
        this.callback = callback
    }

    /**
     * 显示： 确定 取消 关闭
     */
    showTips1 () {
    }

    /**
     * 显示: 确定
     */
    showTips2 () {
        this.cancelBtn.active = false
        this.okBtn.setPosition(0, this.okBtn.position.y)
    }

    showComplete_ () {
        this.setCallback(this.cusData_.callback)
        const actions = this.cusData_.actions
        this.strTxt.string = this.cusData_.word
        this.getCpByType("titleTxt", cc.Label).string = actions?.title || uiCopy.DialogLayer.showComplete_
        this.okBtn.getComponentInChildren(cc.Label).string = actions?.accept || uiCopy.DialogLayer.showComplete_2
        this.cancelBtn.getComponentInChildren(cc.Label).string = actions?.cancel || uiCopy.DialogLayer.cancel

        switch (this.cusData_.type) {
            case TIPSTYPE.ok:
                this.showTips2()
                break;
            case TIPSTYPE.all:
                this.showTips1()
                break;
            default:
                break;
        }
    }

    onTouchEnd (name: string) {
        switch (name) {
            case "okBtn":
                // 确定
                if (this.callback) {
                    this.callback(true)
                }
                this.close_()
                break;
            case "cancelBtn":
                // 取消
                if (this.callback) {
                    this.callback(false)
                }
                this.close_()
                break;
            default:
                break;
        }
    }
}
