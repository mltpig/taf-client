import { hideArt, ink, inputField, lettering, muted, paperButton } from "../main/PaperMenu"
import {uiCopy} from "../pve/ModuTables"
import { glyph } from "../pve/BrushGlyph"
import { UIACT } from "../../../framework/utils/Enumer";
import { setClipText } from "../../../sdk/native/NativeUtils";
import { box, button, inkStroke, plaque, text } from "../pve/BrushUi"
import { CLOUDFUN } from "../../manager/CloundKey";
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

const {ccclass} = cc._decorator;

/**
 * 玩家数据
 */
@ccclass
export default class PlayLayer extends GameView {
    private nameTxt: cc.Label;
    private uidTxt: cc.Label;
    private verTxt: cc.Label;
    private codeBox: cc.EditBox;

    onLoad () {
        super.onLoad()

        this.nameTxt = this.getCpByType("nameTxt", cc.Label)
        this.uidTxt = this.getCpByType("uidTxt", cc.Label)
        this.verTxt = this.getCpByType("verTxt", cc.Label)
        this.codeBox = this.getCpByType("codeBox", cc.EditBox)
        
        const bg=this.getNode("bg")
        hideArt(bg)
        bg.setContentSize(1050,496)
        plaque(bg,0,0,bg.width,bg.height,"paper")
        text(this.node,uiCopy.PlayLayer.onLoad,0,185,352,43,ink,true)
        glyph(button(this.node,"dismissSettings",458,183,84,86,()=>this.close_()),"close",0,0,43,ink)
        for(const y of [140,-26]){
            const divider=box(this.node,"rule",0,y,911,2)
            inkStroke(divider,911,2,muted)
            divider.opacity=97
        }
        this.node.children.filter(n=>["uidImage","codeImage"].includes(n.name)).forEach(n=>n.active=false)
        const place=(key:string,x:number,y:number,w:number,size=27,color=ink)=>{
            const l=lettering(this.getNode(key),x,y,w,size,color)
            l.horizontalAlign=cc.Label.HorizontalAlign.LEFT
        }
        const action=(id:string,y:number,primary=false)=>{
            const n=this.getNode(id)
            n.setPosition(363,y)
            n.setContentSize(163,62)
            paperButton(n,primary?"red":"ink",24)
        }
        place("nameDesTxt",-378,96,124)
        place("nameTxt",-16,96,555,28,muted)
        action("nameBtn",96)
        place("uidDesTxt",-378,21,124)
        place("uidTxt",-16,21,555,26,muted)
        action("uidBtn",21)
        place("codeTxt",-375,-80,132)
        const field=this.codeBox.node
        field.setPosition(-49,-80)
        field.setContentSize(490,60)
        inputField(this.codeBox)
        action("codeBtn",-80,true)
        place("verBgTxt",-62,-204,124,22,muted)
        place("verTxt",65,-204,124,22,muted)
        const offline=PlayerManager.isOutLine
        const message=offline?uiCopy.PlayLayer.onLoad2:uiCopy.PlayLayer.onLoad3
        text(this.node,message,0,-150,908,24,muted)
        if(offline){
            for(const key of ["uidBtn","codeBtn"]){
                this.getNode(key).opacity=161
            }
        }
        this.nameTxt.string = PlayerManager.playerData.name
        this.uidTxt.string = PlayerManager.uid || uiCopy.PlayLayer.onLoad5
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
            case "uidBtn":
                if (!PlayerManager.uid) return GameUtils.messageHint(uiCopy.PlayLayer.onTouchEnd2)
                setClipText(this.uidTxt.string)
                GameUtils.messageHint(uiCopy.PlayLayer.onTouchEnd3)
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
