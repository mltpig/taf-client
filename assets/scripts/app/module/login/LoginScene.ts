import {uiCopy,formatCopy,setCopy,tables} from "../pve/ModuTables"

import { box, button, text } from "../pve/BrushUi"
import { brushWash } from "../pve/BrushGlyph"
import { caption, cream, help, ink, plate, tone } from "../pve/AtlasUi"
import AssetManager from "../../manager/AssetManager";
import { CLOUDFUN } from "../../manager/CloundKey";
import HeroManager from "../../manager/HeroManager";
import PlayerManager from "../../manager/PlayerManager";
import StaticManager from "../../manager/StaticManager";
import VER from "../../manager/Ver";
import {connectJade,localJade} from "../pve/JadeService"
import { request } from "../../net/CloudCommand";
import { TIPSTYPE } from "../../other/Enum";
import { SCENETYPE } from "../../other/FightEnum";
import GameUtils from "../../other/GameUtils";
import GameView from "../GameView";

const {ccclass, property} = cc._decorator;

@ccclass
export default class LoginScene extends GameView {
    @property(cc.JsonAsset)
    private initialText:cc.JsonAsset
    private txtLoad: cc.Label;
    private loginBtn: cc.Node;
    private loginBg: cc.Node;
    private taptap: cc.Node;
    private updateBtn: cc.Node;
    private updateTxt: cc.Label;
    private lineBtn: cc.Node;
    private connectionHint: cc.Label;
    private titleGroup:cc.Node
    private offlinePlate:cc.Node

    onLoad () {
        setCopy(this.initialText.json,tables)
        super.onLoad()
        // Retire only the old costume preference, preserving local progress.
        try { cc.sys.localStorage.removeItem("modu.heroStyle") } catch {}
        this.txtLoad = this.getCpByType("txtLoad", cc.Label)
        this.loginBtn = this.getNode("loginBtn")
        this.loginBg = this.getNode("loginBg")
        this.taptap = this.getNode("taptap")
        this.updateBtn = this.getNode("updateBtn")
        this.updateTxt = this.getCpByType("updateTxt", cc.Label)
        this.lineBtn = this.getNode("lineBtn")
        this.connectionHint = this.getCpByType("connectionHint", cc.Label)

        this.loginBtn.active = false
        this.updateBtn.active = false
        this.lineBtn.active = false
        this.txtLoad.string = uiCopy.LoginScene.loading
    }

    start () {
        this.addMaskUse()
        const seal = this.getNode("brandSeal")
        const mark = text(seal, uiCopy.LoginScene.seal, 0, 0, 29, 19, "#FFEBC6")
        mark.lineHeight = 23
        mark.node.height = 101
        const root=this.titleGroup=box(this.node,"PineTitle",0,0,520,720)
        const attach=(name:string,x:number,y:number)=>{
            const n=this.getNode(name)
            n.parent=root
            n.setPosition(x,y)
            n.setScale(1)
            return n
        }
        const title=attach("New Label",-21,112)
        title.color=tone(ink)
        title.setContentSize(410,225)
        attach("brandSeal",191,112)
        const genre=attach("subtitle",0,-27)
        genre.color=tone(ink)
        const label=genre.getComponent(cc.Label)
        label.fontSize=32
        label.string=uiCopy.LoginScene.genre
        for(const x of [-128,128])plate(box(root,"line",x,-29,59,2),ink,null,1,120)
        const enter=attach("enterPlate",0,-154)
        enter.getComponent(cc.Sprite).enabled=false
        enter.setContentSize(355,86)
        this.onlinePlate=box(enter,"online",0,0,355,86)
        attach("txtLoad",0,-154).setContentSize(329,67)
        this.txtLoad.fontSize=35
        this.txtLoad.enableBold=true
        this.loginBtn.setContentSize(355,86)
        const offline=this.lineBtn
        offline.getComponentInChildren(cc.Sprite).enabled=false
        const offlineText=offline.getComponentInChildren(cc.Label)
        offlineText.fontSize=28
        offlineText.string=uiCopy.LoginScene.offline
        this.offlinePlate=box(offline,"offline",0,0,296,68)
        this.offlinePlate.setSiblingIndex(0)
        offline.setContentSize(296,68)
        attach("connectionHint",0,-306).color=tone("#71432C")
        this.connectionHint.fontSize=23
        this.styleEntry(false)
        const how=button(root,"startGuide",202,296,133,66,()=>{
            const n=box(this.node,"pineHelp",0,0,1,1)
            n.setScale(Math.min(this.node.width/1440,this.node.height/720))
            help(n)
            n.once(cc.Node.EventType.CHILD_REMOVED,()=>n.destroy())
        })
        plate(how,"#EEE9DB",null,7,238)
        caption(how,uiCopy.LoginScene.instructions,0,0,123,25,ink,true)
        this.fitTitle()
        this.scheduleOnce(this.fitTitle,0)
        this.node.on(cc.Node.EventType.SIZE_CHANGED, this.fitTitle, this)
        // Old splash nodes are inactive in the ink scene. Never delay loading for them.
        if (this.loginBg.active) {
            cc.tween(this.taptap).delay(1).to(.5, {opacity: 80}).start()
            cc.tween(this.loginBg).delay(1.6).removeSelf().start()
        }
        this.loadFile()
    }

    private fitTitle () {
        // Keep the controls in the open paper on the right, including 16:9 and wider screens.
        const { width, height } = this.node
        const bg = this.getNode("gameBg")
        bg.setScale(1)
        bg.setContentSize(Math.max(width, height * 1.64), Math.max(height, width / 2.22))
        this.titleGroup.setScale(Math.min(width/1440,height/720))
        this.titleGroup.setPosition(width*.27,0)
        for(const [control,y] of [[this.loginBtn,-154],[this.lineBtn,-241]] as [cc.Node,number][]){
            control.setPosition(this.titleGroup.x,y*this.titleGroup.scale)
            control.setScale(this.titleGroup.scale)
        }
        this.updateBtn.setPosition(-width/2+154,-height/2+77)
    }

    onDestroy () {
        this.node.off(cc.Node.EventType.SIZE_CHANGED, this.fitTitle, this)
        super.onDestroy()
    }

    private breathe (node: cc.Node) {
        cc.tween(node).repeatForever(cc.tween()
            .to(1, { scale: 1.1 }).to(1, { scale: 1 })).start()
    }

    // 初始化数据
    readyGame (data) {
        this.styleEntry(false)
        PlayerManager.review = !!data.review
        PlayerManager.serverVer = data.ver
        PlayerManager.isNewVer = data.verNum <= VER.version
        
        if (data.verNum > VER.version) {
            this.breathe(this.updateBtn)
            this.updateTxt.string = formatCopy(uiCopy.LoginScene.readyGame, data.ver, VER.ver)
            this.updateBtn.active = true
        }
        
        this.txtLoad.string = uiCopy.LoginScene.start
        this.loginBtn.active = true
    }

    private retry: () => void

    connect () {
        this.loginBtn.active = false
        this.styleEntry(false)
        this.connectionHint.string = ""
        this.txtLoad.string = uiCopy.LoginScene.connecting
        request(CLOUDFUN.getServerTime).then(async data=>{
            await connectJade()
            return data
        }).then(data => {
            if (cc.isValid(this, true) && !PlayerManager.isOutLine) this.readyGame(data)
        }, () => {
            if (!cc.isValid(this, true) || PlayerManager.isOutLine) return
            this.retry = () => this.connect()
            this.txtLoad.string = uiCopy.LoginScene.reconnect
            this.loginBtn.active = true
            this.connectionHint.string = uiCopy.LoginScene.unavailable
            this.styleEntry(true)
        })
    }

    // Emphasize the available route without moving a button under the player's finger.
    private onlinePlate:cc.Node
    private styleEntry(offline: boolean) {
        if(!this.onlinePlate)return
        for(const n of [this.onlinePlate,this.offlinePlate]){
            if(!n.getComponent(cc.Graphics))brushWash(n,n.width,n.height,"#A72F22")
        }
        this.onlinePlate.active=!offline
        this.offlinePlate.active=offline
        this.txtLoad.node.color=tone(offline?ink:cream)
        const label=this.lineBtn.getComponentInChildren(cc.Label)
        label.node.color=tone(offline?cream:ink)
        label.string=offline?uiCopy.LoginScene.offlineStart:uiCopy.LoginScene.offline
        label.enableBold=offline
    }

    loadFile () {
        this.loginBtn.active = false
        this.txtLoad.string = uiCopy.LoginScene.loading
        // Both routes into MainScene synchronously instantiate the reward panel.
        let pending = 2, failed = false
        const ready = (error?: Error) => {
            if (!cc.isValid(this, true)) return
            if (error) {
                failed = true
                cc.warn("启动资源加载失败", error)
            }
            if (--pending) return
            if (failed) {
                this.retry = () => this.loadFile()
                this.txtLoad.string = uiCopy.LoginScene.ready
                this.loginBtn.active = true
                return
            }
            PlayerManager.init()
            HeroManager.init()
            this.lineBtn.active = true
            this.connect()
        }
        AssetManager.init(ready)
        StaticManager.loadFile(ready)
    }

    onTouchEnd (name: string) {
        switch (name) {
            case "loginBtn":
                if (this.retry) {
                    const retry = this.retry
                    this.retry = null
                    return retry()
                }
                GameUtils.loadScene({
                    name: "main",
                    type: SCENETYPE.none,
                })
                break;
            case "updateBtn":
                // 前往更新
                cc.sys.openURL("https://www.taptap.com/app/222245")
                break;
            case "lineBtn":
                // 离线模式
                GameUtils.addTips(uiCopy.LoginScene.onTouchEnd, (confirm)=> {
                    if (confirm) {
                        PlayerManager.initOutLine()
                        localJade()
                        GameUtils.loadScene({
                            name: "main",
                            type: SCENETYPE.none,
                        })
                    }
                }, TIPSTYPE.all, 180, { title:uiCopy.LoginScene.onTouchEnd2, accept:uiCopy.LoginScene.offline, cancel:uiCopy.LoginScene.back })
                break;
            default:
                break;
        }
    }
}
