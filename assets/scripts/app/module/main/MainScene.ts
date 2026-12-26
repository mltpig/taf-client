import {uiCopy,formatCopy} from "../pve/ModuTables"
import { button,plaque,surface,text,theme } from "../pve/BrushUi"
import { glyph } from "../pve/BrushGlyph"
import { ink } from "../pve/AtlasUi"
import FerryMap from "./FerryMap"
import BrushBook from "../pve/BrushBook"
import { books, BrushPlan } from "../pve/BrushTypes"
import { SCENETYPE } from "../../other/FightEnum"
import WorldChat from "./WorldChat";
import { UIACT } from "../../../framework/utils/Enumer";
import GameManager from "../../manager/GameManager";
import HeroManager from "../../manager/HeroManager";
import LayerManager from "../../manager/LayerManager";
import PlayerManager from "../../manager/PlayerManager";
import { REDDOTTYPE, SELECTBTNTYPE } from "../../other/Enum";
import Events from "../../other/Events";
import GameUtils from "../../other/GameUtils";
import { DS, numStr } from "../../other/Global";
import { PATHS } from "../../other/Paths";
import GameView from "../GameView";

const {ccclass, property} = cc._decorator;

@ccclass
export default class MainScene extends GameView {
    private atlas:FerryMap
    private entering=false
    private chat: WorldChat;
    private coinLabel: cc.Label;
    private awardRed: cc.Node;
    private moreMenu: cc.Node;

    onLoad () {
        super.onLoad()

        this.coinLabel = this.getCpByType("coinLabel", cc.Label)
        this.awardRed = this.getNode("awardRed")
        this.moreMenu = this.getNode("moreMenu")

        PlayerManager.refreshReddotData()       // 刷新

        this.refreshGold()
        this.refreshRed()
        this.refreshProfile()

        this.addEventListener_(Events.game_gold_change_event, this.refreshGold.bind(this))
        this.addEventListener_(Events.game_reddot_event, this.refreshRed.bind(this))
        this.addEventListener_(Events.hero_update_event, this.refreshProfile.bind(this))
    }

    start() {
        this.node.on("open-brush", () => this.openBook("home"), this)
        this.addMaskUse()
        this.chat = new WorldChat(this.node)
        this.arrangeStage()
        this.dockMenu()
        this.scheduleOnce(this.dockMenu,0)
        this.node.on(cc.Node.EventType.SIZE_CHANGED, this.dockMenu, this)

    }

    onDestroy() {
        this.node.off(cc.Node.EventType.SIZE_CHANGED, this.dockMenu, this)
        if (this.chat) this.chat.stop()
        super.onDestroy()
    }   
    
    refreshGold () {
        this.coinLabel.string = numStr(DS(PlayerManager.playerData.gold))
    }

    private arrangeStage() {
        this.getNode("inkTitle").active=false
        this.atlas=new FerryMap(this.node,id=>this.getNode(id),plan=>this.enter(plan),
            ()=>this.openBook("manuals"),()=>this.onTouchEnd("setBtn"))
        const sheet=this.getNode("morePaper")
        sheet.setContentSize(800,416)
        sheet.getComponent(cc.Sprite).enabled=false
        plaque(sheet,0,0,800,416,"paper").setSiblingIndex(0)
        text(sheet,uiCopy.FerryMap.more,-190,138,330,39,ink,true,true)
        glyph(button(sheet,"closeMenu",330,138,88,86,()=>this.moreMenu.active=false),"close",0,0,36,ink)
        const entries=["exchangeBtn","rankBtn","ruleBtn","setBtn"]
        entries.forEach((id,i)=>{
            const n=this.getNode(id),locked=PlayerManager.isOutLine&&id==="rankBtn"
            const title=n.getComponentInChildren(cc.Label).string
            n.children.forEach(child=>child.active=false)
            n.setPosition(i%2?185:-185,i<2?20:-112)
            n.setContentSize(350,112)
            surface(n,0,0,350,112,theme.white,14,theme.line)
            glyph(n,["swap","trophy","info","tune"][i],-118,0,38,theme.jade)
            text(n,title,29,locked?17:0,210,28,ink,true,true)
            if(locked)text(n,uiCopy.MainScene.arrangeStage,29,-20,210,22,theme.muted,false,true)
        })
    }

    private dockMenu() {
        this.atlas.resize()
        const sheet=this.getNode("morePaper")
        sheet.setPosition(0,0)
        sheet.scale=Math.min(this.node.width/1440,this.node.height/720)
    }

    private refreshProfile() {
        this.getCpByType("playerName", cc.Label).string = PlayerManager.playerData.name
        this.getCpByType("countLabel", cc.Label).string =
            formatCopy(uiCopy.MainScene.refreshProfile, PlayerManager.bookData.length, HeroManager.heroData.length)
        this.getCpByType("soulLabel", cc.Label).string = numStr(DS(PlayerManager.soulNumber))
    }

    private enter(plan:BrushPlan) {
        if(this.entering)return
        this.entering=true
        const book=books[plan.chapter-1]
        GameUtils.loadScene({name:"pve",type:SCENETYPE.pve,mapId:String(book.mapId),
            waveId:String(book.waveId),customData:{brush:plan}})
    }

    private openBook(page:"home"|"chapters"|"trials"|"manuals",rivers=true) {
        if(this.node.getChildByName("BrushBook"))return
        const selected=this.atlas.plan()
        new BrushBook(this.node,plan=>this.enter(plan),{chapter:selected.chapter,party:selected,page,rivers,classic:(scene,runeType)=>{
            if(this.entering)return
            this.entering=true
            GameManager.runeType=runeType
            GameUtils.loadScene(scene)
        }})
    }

    refreshRed () {
        this.awardRed.active = !PlayerManager.isOutLine && PlayerManager.getReddot(REDDOTTYPE.award)
    }
    
    onTouchEnd (name: string) {
        if (name === "moreBtn") {
            this.moreMenu.active = true
            return
        }
        // A tap outside the sheet dismisses it without activating the controls behind it.
        this.moreMenu.active = false
        switch (name) {
            case "dismissMenuBtn":
                return
            case "brushBtn":
                this.openBook("home",false)
                return
            case "chapterBtn":
                this.openBook("home")
                return
            case "mapBtn":
            case "worldBtn":
                this.openBook(name==="mapBtn"?"chapters":"trials")
                return
            case "exchangeBtn":
                LayerManager.pop({
                    script: "ExchangeLayer",
                    prefab: PATHS.main + "/exchangeLayer",
                    backClick: true,
                })
                break;
            case "bookBtn":
                // 图鉴
                LayerManager.pop({
                    script: "BookLayer",
                    prefab: PATHS.main + "/bookLayer",
                    data: SELECTBTNTYPE.book_hero,
                    opacity: 255,
                    fit: true,
                })   
                break;
            case "rankBtn":
                if (PlayerManager.isOutLine) {
                    GameUtils.messageHint(uiCopy.MainScene.onTouchEnd)
                    return 
                }
                
                // 排行
                LayerManager.pop({
                    script: "RankLayer",
                    prefab: PATHS.main + "/rankLayer",
                    opacity: 255,
                    fit: true,
                })   
                break;
            case "awardBtn":
                if (PlayerManager.isOutLine) {
                    GameUtils.messageHint(uiCopy.MainScene.onTouchEnd2)
                    return 
                }

                // 奖励
                LayerManager.pop({
                    script: "AwardLayer",
                    prefab: PATHS.main + "/awardLayer",
                    opacity: 255,
                    fit: true,
                })   
                break;
            case "setBtn":
                // 设置
                LayerManager.pop({
                    script: "PlayLayer",
                    prefab: PATHS.set + "/playLayer",
                    callback: () => this.refreshProfile(),
                    backClick: true,
                    type: UIACT.drop_down,
                })   
                break;
            case "clearBtn":
                // 清除
                PlayerManager.clearLocalStorage()
                cc.game.end()
                break;
            case "adBtn":
                // 灯市
                LayerManager.pop({
                    script: "AdLayer",
                    prefab: PATHS.main + "/adLayer",
                    callback: () => this.refreshProfile(),
                    opacity: 255,
                    fit: true,
                })   
                break;
            default:
                break;
        }
    }
}
