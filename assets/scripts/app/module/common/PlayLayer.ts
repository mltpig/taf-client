import {uiCopy} from "../pve/ModuTables"
import { UIACT } from "../../../framework/utils/Enumer";
import { addQQ, setClipText } from "../../../sdk/native/NativeUtils";
import { text } from "../pve/BrushUi"
import { CLOUDFUN } from "../../manager/CloundKey";
import GameManager from "../../manager/GameManager";
import LayerManager from "../../manager/LayerManager";
import PlayerManager from "../../manager/PlayerManager";
import StaticManager from "../../manager/StaticManager";
import VER from "../../manager/Ver";
import CloudCommand from "../../net/CloudCommand";
import { ITEMTYPE } from "../../other/Enum";
import GameUtils from "../../other/GameUtils";
import { checkArrayIn } from "../../other/Global";
import { PATHS } from "../../other/Paths";
import GameView from "../GameView";

const {ccclass, property} = cc._decorator;

/**
 * 玩家数据
 */
@ccclass
export default class PlayLayer extends GameView {
    private nameTxt: cc.Label;
    private uidTxt: cc.Label;
    private qqTxt: cc.Label;
    private verTxt: cc.Label;
    private codeBox: cc.EditBox;

    onLoad () {
        super.onLoad()

        this.nameTxt = this.getCpByType("nameTxt", cc.Label)
        this.uidTxt = this.getCpByType("uidTxt", cc.Label)
        this.qqTxt = this.getCpByType("qqTxt", cc.Label)
        this.verTxt = this.getCpByType("verTxt", cc.Label)
        this.codeBox = this.getCpByType("codeBox", cc.EditBox)
        
        text(this.node,uiCopy.PlayLayer.onLoad,0,288,261,36,"#FFE9C9",true)
        const offline=PlayerManager.isOutLine
        const message=offline?uiCopy.PlayLayer.onLoad2:uiCopy.PlayLayer.onLoad3
        text(this.node,message,0,-230,908,24,"#FFDA90")
        text(this.node,uiCopy.PlayLayer.onLoad4,0,-296,477,23,"#DDDFEA")
        if(offline){
            for(const key of ["uidBtn","qqBtn","qqBtn2","commentBtn","codeBtn"]){
                this.getNode(key).opacity=161
            }
        }
        this.nameTxt.string = PlayerManager.playerData.name
        this.uidTxt.string = PlayerManager.uid || uiCopy.PlayLayer.onLoad5
        this.qqTxt.string = "1004630344"
        this.verTxt.string = VER.ver
    }

    onTouchEnd (name: string) {
        switch (name) {
            case "nameBtn":
                // 修改角色名称
                let cb = ()=> {
                    this.nameTxt.string = PlayerManager.playerData.name
                }
                LayerManager.pop({
                    script: "NameLayer",
                    prefab: PATHS.set + "/nameLayer",
                    backClick: true,
                    type: UIACT.center,
                    data: {
                        callback: cb,
                    }
                })   
                break;
            case "qqBtn":
                if (PlayerManager.isOutLine) {
                    GameUtils.messageHint(uiCopy.PlayLayer.onTouchEnd)
                    return 
                }

                addQQ(0)
                break;
            case "qqBtn2":
                if (PlayerManager.isOutLine) {
                    GameUtils.messageHint(uiCopy.PlayLayer.onTouchEnd)
                    return 
                }
                
                addQQ(1)
                break;
            case "uidBtn":
                if (!PlayerManager.uid) return GameUtils.messageHint(uiCopy.PlayLayer.onTouchEnd2)
                setClipText(this.uidTxt.string)
                GameUtils.messageHint(uiCopy.PlayLayer.onTouchEnd3)
                break;
            case "commentBtn":
                if (PlayerManager.isOutLine) {
                    GameUtils.messageHint(uiCopy.PlayLayer.onTouchEnd)
                    return 
                }

                // 评论
                cc.sys.openURL("https://www.taptap.com/app/222245")

                // 解决图鉴未记录问题(保留隐藏功能)
                for (const hero of PlayerManager.heroData) PlayerManager.recordBookHero(hero.id)
                PlayerManager.refreshLocalStorage(VER.LOCALSTORAGEKEY.bookData)
                break;
            case "codeBtn":
                // 离线模式
                if (PlayerManager.isOutLine) {
                    GameUtils.messageHint(uiCopy.PlayLayer.onTouchEnd)
                    return
                }

                // 未输入兑换
                let code: string = this.codeBox.textLabel.string
                if (code == "") {
                    GameUtils.messageHint(uiCopy.PlayLayer.onTouchEnd4)
                    return
                }
                
                // 兑换码已领取
                if (checkArrayIn(PlayerManager.codeData, code)) {
                    GameUtils.messageHint(uiCopy.PlayLayer.onTouchEnd5)
                    return
                }

                // 检测是否存在无法领取的奖励 给予提示
                let checkCode = function (award: Array<AWARDDATA>) {
                    for (let i = 0; i < award.length; i++) {
                        if (award[i].type == ITEMTYPE.patch) {
                            let d = StaticManager.getStaticValue("static_item", award[i].bid.toString()) as PROPDATA
                            if (!d) {
                                return true
                            }
                        }
                    }
                    return false
                }

                // 处理兑换码数据
                let getCode = (data) => {
                    let hasBad: boolean = false

                    // 全量兑换码
                    if (data.totalCode && typeof data.totalCode === "object") {
                        let rewards: Array<AWARDDATA> = []
                        let strs: string[] = []
                        for (const key in data.totalCode) {
                            if (!PlayerManager.exchangeCode(key)) {

                                // 可领取
                                let award = JSON.parse(data.totalCode[key])
                                if (checkCode(award)) {
                                    hasBad = true
                                } else {
                                    award.forEach(element => {
                                        rewards.push(element)
                                    });
                                    strs.push(key)
                                }

                            }
                        }

                        // 奖励拿到
                        if (rewards.length > 0) {
                            PlayerManager.addProp(rewards)
                            for (let j = 0; j < strs.length; j++) {
                                PlayerManager.addExchangeCode(strs[j])
                            }
                        }

                        // 存在版本不契合奖励
                        if (hasBad) {
                            GameUtils.messageHint(uiCopy.PlayLayer.getCode)
                        }

                        if (rewards.length == 0 && !hasBad) {
                            GameUtils.messageHint(uiCopy.PlayLayer.getCode2)
                        }

                        return
                    }

                    // 单兑换码
                    if (PlayerManager.exchangeCode(code)) return
                    let awards: string = data.code && data.code[code]
                    if (awards) {
                        let award = JSON.parse(awards)
                        if (checkCode(award)) {
                            GameUtils.messageHint(uiCopy.PlayLayer.getCode3)
                            return
                        } else {
                            PlayerManager.addProp(award)
                            PlayerManager.addExchangeCode(code)
                            return       
                        }
                    } else {
                        GameUtils.messageHint(uiCopy.PlayLayer.getCode4)
                    }
                }

                new CloudCommand(CLOUDFUN.getCode, {
                    uid: PlayerManager.uid,
                    code: code,
                    ver: VER.version        // 根据版本判断
                }, getCode)
                
                break;
            default:
                break;
        }
    }

}
