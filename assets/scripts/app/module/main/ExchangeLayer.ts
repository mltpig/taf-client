import {uiCopy,formatCopy} from "../pve/ModuTables"
import List from "../../../framework/creator/List";
import HeroManager from "../../manager/HeroManager";
import PlayerManager from "../../manager/PlayerManager";
import Contants from "../../other/Contants";
import { TIPSTYPE } from "../../other/Enum";
import Events from "../../other/Events";
import GameUtils from "../../other/GameUtils";
import { DS } from "../../other/Global";
import GameView from "../GameView";
import ExchangeItem from "./ExchangeItem";

const {ccclass, property} = cc._decorator;

/**
 * 兑换界面
 */
@ccclass
export default class ExchangeLayer extends GameView {
    private heroList: List;
    private numTxt: cc.Label;
    private costTxt: cc.Label;

    private heroData: Array<HEROINFO>;
    private heroExchange: Map<string, number> = new Map();

    private exNum: number = 1;

    onLoad () {
        super.onLoad()

        this.heroList = this.getCpByType("heroList", List)
        this.numTxt = this.getCpByType("numTxt", cc.Label)
        this.costTxt = this.getCpByType("costTxt", cc.Label)

        this.heroData = HeroManager.heroData
        this.heroList.numItems = this.heroData.length
        this.showSoul()
        this.selectQuantity(1)
        this.costTxt.string = uiCopy.ExchangeLayer.onLoad
    }

    private selectQuantity (count: number) {
        this.exNum = count
        const price = count * DS(Contants.S2P)
        this.getCpByType("tipsTxt",cc.Label).string = formatCopy(uiCopy.ExchangeLayer.selectQuantity, count, price)
        const quantities=[1,10,100]
        quantities.forEach((n,i)=>{
            const label=this.getCpByType("num"+(i+1)+"Txt",cc.Label)
            label.string=n===count?formatCopy(uiCopy.ExchangeLayer.selectQuantity2, n):"×"+n
            label.enableBold=n===count
            label.node.color=new cc.Color().fromHEX(n===count?"#FFE4A3":"#D1D9E5")
        })
    }

    showSoul () {
        this.numTxt.string = formatCopy(uiCopy.ExchangeLayer.showSoul, DS(PlayerManager.soulNumber).toString())
    }   

    onHeroListRender (item: cc.Node, idx: number) {
        let cell = item.getComponent(ExchangeItem)
        let num = this.heroExchange.get(this.heroData[idx].id)
        num = num ? num : 0
        cell.setData(this.heroData[idx], this.addPath.bind(this), num)    
    }

    addPath (item: ExchangeItem) {  
        let soul = PlayerManager.soulNumber
        let m: number = 0
        this.heroExchange.forEach((value, key) => {
            m = m + value
        });
        let cost: number = (m + this.exNum)* DS(Contants.S2P)
        if (cost > DS(soul)) {
            //灵魂碎片不足
            GameUtils.messageHint(formatCopy(uiCopy.ExchangeLayer.addPath, (cost-DS(soul))))
            return 
        }

        let id: string = item.data.id
        let num = this.heroExchange.get(id)
        num = num ? num + this.exNum : this.exNum
        this.heroExchange.set(id, num)
        item.setNum(num)

        this.costTxt.string = formatCopy(uiCopy.ExchangeLayer.addPath2, (m+this.exNum), cost)
    }

    closeComplete_ () {
        super.closeComplete_()
        this.dispatchEvent_(Events.hero_update_event)
    }

    onTouchEnd (name: string) {
        switch (name) {
            case "resolveBtn":
                // 一键分解(满阶英雄可分解)
                let soul = PlayerManager.getHeroSoul()
                if (soul == 0) {
                    GameUtils.messageHint(uiCopy.ExchangeLayer.onTouchEnd)
                    return
                }

                let refresh = ()=> {
                    this.showSoul()
                    GameUtils.messageHint(uiCopy.ExchangeLayer.refresh)
                }
                let des: string = formatCopy(uiCopy.ExchangeLayer.onTouchEnd2, soul)
                GameUtils.addTips(des, (confirm)=> {
                    if (confirm) {
                        PlayerManager.heroSoul()
                        refresh()
                    }
                }, TIPSTYPE.all, 180, { title:uiCopy.ExchangeLayer.onTouchEnd3, accept:uiCopy.ExchangeLayer.onTouchEnd4 })
                break;
            case "exchangeBtn":
                // 兑换（非满阶英雄可选）
                if (this.heroExchange.size == 0) {
                    GameUtils.messageHint(uiCopy.ExchangeLayer.onTouchEnd5)
                    return
                }

                PlayerManager.heroSoul2Path(this.heroExchange)
                GameUtils.messageHint(uiCopy.ExchangeLayer.onTouchEnd6)

                // 刷新
                this.heroExchange.clear()
                this.heroList.updateAll()
                this.showSoul()
                this.costTxt.string = uiCopy.ExchangeLayer.onLoad
                break;
            case "num1Btn":
                this.selectQuantity(1)
                break;
            case "num2Btn":
                this.selectQuantity(10)
                break;
            case "num3Btn":
                this.selectQuantity(100)
                break;
            default:
                break;
        }
    }
}
