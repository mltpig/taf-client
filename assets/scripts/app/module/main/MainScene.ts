import {uiCopy,formatCopy} from "../pve/ModuTables"
import { button,text } from "../pve/BrushUi"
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
    private moreRed: cc.Node;

    onLoad () {
        super.onLoad()

        this.coinLabel = this.getCpByType("coinLabel", cc.Label)
        this.awardRed = this.getNode("awardRed")
        this.moreMenu = this.getNode("moreMenu")
        this.moreRed = this.getNode("moreRed")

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
        this.atlas=new FerryMap(this.node,id=>this.getNode(id),plan=>this.enter(plan),()=>this.openBook("evolution"))
        // Keep the original chat, profile and account controls on the same dismissible sheet.
        const sheet=this.getNode("morePaper")
        sheet.setContentSize(716,631)
        text(button(sheet,"closeMenu",295,254,86,84,()=>this.moreMenu.active=false),"×",0,0,72,47,"#243732",true)
        const move=(id:string,x:number,y:number)=>{
            const n=this.getNode(id)
            n.parent=sheet
            n.setPosition(x,y)
        }
        move("playerName",-129,252)
        move("countLabel",125,252)
        move("coin",-234,193)
        move("goldTitle",-184,193)
        move("coinLabel",-102,193)
        move("soulIcon",10,193)
        move("soulTitle",81,193)
        move("soulLabel",194,193)
        move("bookBtn",-102,99)
        move("chatPanel",103,99)
        move("talkIcon",103,118)
        for(const id of ["exchangeBtn","awardBtn","adBtn","ruleBtn","rankBtn","setBtn"]){
            this.getNode(id).y-=117
        }
        if(PlayerManager.isOutLine){
            for(const id of ["rankBtn","awardBtn"])text(this.getNode(id),uiCopy.MainScene.arrangeStage,0,-68,143,21,"#87331A")
        }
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

    private openBook(page:"home"|"chapters"|"trials"|"evolution",rivers=true) {
        if(this.node.getChildByName("BrushBook"))return
        const selected=this.atlas.plan()
        new BrushBook(this.node,plan=>this.enter(plan),{chapter:selected.chapter,party:selected,page,rivers,classic:dream=>{
            GameManager.runeType=1
            LayerManager.pop({script:"MapLayer",prefab:PATHS.main+"/mapLayer",
                opacity:255,fit:true,data:dream ? SELECTBTNTYPE.model_dream : SELECTBTNTYPE.model_normal})
        }})
    }

    refreshRed () {
        this.awardRed.active = !PlayerManager.isOutLine && PlayerManager.getReddot(REDDOTTYPE.award)
        this.moreRed.active = this.awardRed.active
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
