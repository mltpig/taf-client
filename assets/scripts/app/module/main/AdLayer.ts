import {uiCopy} from "../pve/ModuTables"
import List from "../../../framework/creator/List";
import DisUtils from "../../../framework/utils/DisUtils";
import AdManager from "../../../sdk/AdManager";
import HeroManager from "../../manager/HeroManager";
import StaticManager from "../../manager/StaticManager";
import { DS } from "../../other/Global";
import { PATHS } from "../../other/Paths";
import GameView from "../GameView";
import AdHeroItem from "./AdHeroItem";
import { hideArt, lettering, paperButton, paperMenu, rust, muted } from "./PaperMenu"
import { plaque } from "../pve/BrushUi"

const {ccclass, property} = cc._decorator;

@ccclass
export default class AdLayer extends GameView {
    private adList: cc.Node;
    private heroList: List;
    private adItem: cc.Node;
    private lookBtn: cc.Button;
    private heroData: Array<HEROINFO>;
    private adData: Array<ADDATA>;
    private selectAdIndex: number;          // 所选档位
    private selectId: string;               // 选择的英雄id 
    private selections: cc.Node[] = []

    onLoad() {
        super.onLoad()

        this.adList = this.getNode("adList")
        this.adItem = this.getNode("adItem")
        this.heroList = this.getCpByType("heroList", List)
        this.lookBtn = this.getCpByType("lookBtn", cc.Button)
        this.getCpByType("lookTxt", cc.Label).string = uiCopy.AdLayer.onLoad
        this.getNode("tips4Txt").active = false
        this.lookBtn.interactable = true
        paperMenu(this.node)
        this.adList.y=107
        this.heroList.node.y=-58
        this.heroList.content.getComponent(cc.Layout).spacingX=11
        lettering(this.getNode("tips3Txt"),-433,238,232,28,rust).horizontalAlign=cc.Label.HorizontalAlign.LEFT
        lettering(this.getNode("tips2Txt"),-433,-23,232,28,rust).horizontalAlign=cc.Label.HorizontalAlign.LEFT
        lettering(this.getNode("tipsTxt"),-155,-294,785,25,muted).horizontalAlign=cc.Label.HorizontalAlign.LEFT
        this.lookBtn.node.setContentSize(238,86)
        this.lookBtn.node.setPosition(431,-294)
        paperButton(this.lookBtn.node,"red",30)

        this.addTitleLayer_({
            name: uiCopy.AdLayer.onLoad2,
            cb: this.close_.bind(this)
        })

        this.adData = StaticManager.getStaticValues("static_ad")
        this.heroData = HeroManager.heroData

        this.initView()
        this.showAdSelect(0)
    }

    initView () {
        // 灯市
        for (let i = 0; i < this.adData.length; i++) {
            let v = this.adData[i]
            let node: cc.Node
            if (i == 0) {
                node = this.adItem
            } else {
                node = cc.instantiate(this.adItem)
                this.adList.addChild(node)
            }
            
            node.name = "adItem_" + i
            node.on(cc.Node.EventType.TOUCH_END, this.clickAd, this)
            const mark=node.getChildByName("selectImage")
            this.selections.push(mark)
            node.getChildByName("proTxt").active = false

            DisUtils.replaceSprite(PATHS.prop + "/" + v.res, node.getChildByName("adIcon"))
            lettering(node.getChildByName("nameTxt"),0,80,192,29).string=v.name
            const icon=node.getChildByName("adIcon")
            icon.setPosition(0,16)
            icon.getComponent(cc.Sprite).sizeMode=cc.Sprite.SizeMode.CUSTOM
            icon.setContentSize(72,80)
            lettering(node.getChildByName("awardTxt"),0,-59,207,23,muted,2).string=v.des.replace(/\*/g," × ")
        }
        // Add the highlight after cloning, so the template has no extra children.
        for(const mark of this.selections){
            const n=mark.parent
            n.getChildByName("biankuang").active=false
            n.getChildByName("biankuangBg").active=false
            hideArt(mark)
            plaque(mark,0,-103,160,7,"red")
        }

        // 英雄
        this.heroList.numItems = this.heroData.length
        this.heroList.selectedId = 0
    }

    clickAd (event) {
        let name = event.currentTarget.name
        let str = name.split("_")
        this.showAdSelect(parseInt(str[1]))
    }

    // 档位选择
    showAdSelect (index: number) {
        this.selectAdIndex = index
        this.selections.forEach((node, i) => node.opacity = i === index ? 255 : 0)
    }

    onHeroListRender (item: cc.Node, idx: number) {
        let cell = item.getComponent(AdHeroItem)
        cell.setData(this.heroData[idx])
    }

    // 英雄选择
    onSelectHeroListItem (item: cc.Node, selectedId: number, lastSelectedId: number, val: number) {
        if (!item) { return }
        this.selectId = this.heroData[selectedId].id.toString()
    }
    
    onTouchEnd (name: string) {
        if (name !== "lookBtn" || !this.lookBtn.interactable) return
        const vd = this.adData[this.selectAdIndex]
        const hero = this.selectId || this.heroData[0].id.toString()
        let itemId: number = StaticManager.getItemIdByHero(hero)
        let reward: Array<AWARDDATA> = [
            {
                bid: itemId,
                type: 5,
                num: DS(vd.patch),
            },
            {
                bid: 14001,
                type: 4,
                num: DS(vd.gold),
            }
        ]
        // 合并同一次快速连点，不设领取次数限制。
        this.lookBtn.interactable = false
        this.scheduleOnce(() => this.lookBtn.interactable = true, 0.25)
        AdManager.grant(reward)
    }
}
