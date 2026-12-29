import {uiCopy,formatCopy,setCopy,tables} from "../pve/ModuTables"

import { bodyFont, box, button, paperCut, surface, text, theme } from "../pve/BrushUi"
import { help, tone } from "../pve/AtlasUi"
import { glyph } from "../pve/BrushGlyph"
import { ferryBoat, fitScenery, splitScreen } from "../main/HomeUi"
import AssetManager from "../../manager/AssetManager";
import { CLOUDFUN } from "../../manager/CloundKey";
import HeroManager from "../../manager/HeroManager";
import PlayerManager from "../../manager/PlayerManager";
import StaticManager from "../../manager/StaticManager";
import VER from "../../manager/Ver";
import {connectRoster,resetRoster} from "../pve/RosterService"
import {connectJade,localJade} from "../pve/JadeService"
import {connectStory,resetStory} from "../pve/ShanhaiService"
import { lastAccount, loginAccount, request, resetLogin, validAccount } from "../../net/CloudCommand";
import { TIPSTYPE } from "../../other/Enum";
import { SCENETYPE } from "../../other/FightEnum";
import GameUtils from "../../other/GameUtils";
import GameView from "../GameView";
import {startupCache} from "./StartupCache"

const {ccclass, property} = cc._decorator;
const panelX=396,enterY=-162,offlineY=-260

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
    private field:cc.Node
    private account:cc.EditBox
    private clear:cc.Node
    private busy=false

    onLoad () {
        setCopy(this.initialText.json,tables)
        super.onLoad()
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
        this.getNode("gameBg").active=false
        this.getNode("brandSeal").active=false
        const root=this.titleGroup=box(this.node,"PineTitle",0,0,1440,720)
        root.setSiblingIndex(1)
        splitScreen(root)
        ferryBoat(root,-286,-28)
        const panel=box(root,"entry",panelX,0,552,640)
        const attach=(name:string,y:number)=>{
            const n=this.getNode(name)
            n.parent=panel
            n.setPosition(0,y)
            n.setScale(1)
            return n
        }
        const title=attach("New Label",200)
        title.color=tone(theme.gold)
        title.setContentSize(415,210)
        const genre=attach("subtitle",79)
        genre.color=tone(theme.ink)
        const label=genre.getComponent(cc.Label)
        label.fontSize=30
        label.string=uiCopy.LoginScene.genre
        for(const side of [-1,1]){
            surface(genre,side*154,0,96,2,theme.line,0)
            surface(genre,side*103,0,9,9,theme.gold,0).angle=45
        }
        this.createAccountField(panel)
        const enter=attach("enterPlate",enterY)
        enter.getComponent(cc.Sprite).enabled=false
        enter.setContentSize(550,88)
        this.onlinePlate=paperCut(enter)
        attach("txtLoad",enterY).setContentSize(526,66)
        bodyFont(this.txtLoad)
        this.txtLoad.enableBold=true
        this.loginBtn.setContentSize(550,88)
        const offline=this.lineBtn
        offline.getComponentInChildren(cc.Sprite).enabled=false
        bodyFont(offline.getComponentInChildren(cc.Label))
        offline.setContentSize(550,80)
        surface(offline,0,0,550,80,theme.panel,10,theme.line).setSiblingIndex(0)
        this.offlinePlate=paperCut(offline)
        this.offlinePlate.setSiblingIndex(1)
        attach("connectionHint",-81).setContentSize(558,40)
        this.connectionHint.string=""
        bodyFont(this.connectionHint)
        this.connectionHint.fontSize=25
        this.connectionHint.lineHeight=33
        this.styleEntry(false)
        const how=button(root,"startGuide",-600,277,152,80,()=>{
            const n=box(this.node,"pineHelp",0,0,1,1)
            n.setScale(Math.min(this.node.width/1440,this.node.height/720))
            help(n)
            n.once(cc.Node.EventType.CHILD_REMOVED,()=>n.destroy())
        })
        surface(how,0,0,152,76,theme.deep,10,theme.line,228)
        glyph(how,"info",-37,0,29,theme.gold)
        text(how,uiCopy.LoginScene.instructions,18,0,80,27,theme.ink)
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

    private createAccountField(root:cc.Node) {
        const c=uiCopy.LoginScene
        const field=this.field=box(root,"accountField",0,-5,550,88)
        surface(field,0,0,550,88,theme.deep,10,theme.line)
        text(field,c.account,-209,0,98,30,theme.gold,true)
        surface(field,-147,0,2,40,theme.line,0)
        const node=box(field,"accountInput",37,0,338,72)
        // Creator chooses a native input or textarea on first activation.
        node.active=false
        const edit=this.account=node.addComponent(cc.EditBox)
        edit.inputMode=cc.EditBox.InputMode.SINGLE_LINE
        edit.inputFlag=cc.EditBox.InputFlag.DEFAULT
        edit.returnType=cc.EditBox.KeyboardReturnType.GO
        node.active=true
        edit.placeholder=c.placeholder
        if(edit.background)edit.background.enabled=false
        for(const l of [edit.textLabel,edit.placeholderLabel]){
            bodyFont(l)
            l.fontSize=31
            l.lineHeight=40
            l.node.color=tone(l===edit.textLabel?theme.ink:theme.muted)
            l.node.setAnchorPoint(0,1)
            l.node.setContentSize(node.width,node.height)
            l.node.setPosition(-node.width/2,node.height/2)
            l.verticalAlign=cc.Label.VerticalAlign.CENTER
            l.horizontalAlign=cc.Label.HorizontalAlign.LEFT
            l.enableWrapText=false
            l.overflow=cc.Label.Overflow.SHRINK
        }
        node.on("text-changed",()=>this.showHint())
        node.on("editing-return",()=>{if(this.loginBtn.active)this.onTouchEnd("loginBtn")})
        const clear=this.clear=button(field,"clearAccount",237,0,72,80,()=>{
            if(this.busy)return
            edit.string=""
            this.showHint()
            edit.focus()
        })
        text(clear,"×",0,0,62,32,theme.muted,true)
        field.active=false
        // The label and the empty margin are part of the touch target.
        field.on(cc.Node.EventType.TOUCH_END,()=>{if(!this.busy)edit.focus()})
    }

    private showHint(error="") {
        this.clear.active=!!this.account.string
        this.connectionHint.node.color=tone(error?"#FFC6AC":theme.pale)
        this.connectionHint.string=error||uiCopy.LoginScene.accountHint
    }

    private fitTitle () {
        fitScenery(this.titleGroup)
        const { width, height } = this.node
        this.titleGroup.setScale(Math.min(width/1440,height/720))
        // Both touch targets stay directly under Canvas for the scene bindings.
        for(const [control,y] of [[this.loginBtn,enterY],[this.lineBtn,offlineY]] as [cc.Node,number][]){
            control.setPosition(panelX*this.titleGroup.scale,y*this.titleGroup.scale)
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

    private retry: () => void

    private openGame(started?:number) {
        this.busy=true
        this.loginBtn.active=this.lineBtn.active=false
        // The reward panel is required by MainScene, not by account entry.
        // Wait here on both routes, without repeating a successful login.
        AssetManager.init(error=>{
            if(!cc.isValid(this,true))return
            if(error){
                this.busy=false
                this.retry=()=>this.openGame(started)
                this.txtLoad.string=uiCopy.LoginScene.ready
                this.loginBtn.active=true
                return
            }
            const enter=()=>{
                if(cc.isValid(this,true))GameUtils.loadScene({name:"main",type:SCENETYPE.none})
            }
            if(started===undefined)return enter()
            cc.director.preloadScene("main")
            startupCache(this.node,started).catch(error=>cc.warn("Battle cache",error)).then(enter)
        })
    }

    private resetSession() {
        resetLogin()
        resetStory()
        resetRoster()
        localJade()
    }

    private async connect() {
        if(this.busy)return
        const value=this.account.string,c=uiCopy.LoginScene,rule=tables.account[0]
        if(!validAccount(value)){
            this.showHint(value?formatCopy(c.accountError,rule.minLength,rule.maxLength):c.accountMissing)
            return
        }
        const started=Date.now()
        this.busy=true
        this.account.blur()
        this.account.enabled=false
        this.loginBtn.active=this.lineBtn.active=false
        this.styleEntry(false)
        this.showHint()
        this.txtLoad.string=c.connecting
        try{
            await loginAccount(value)
            if(!cc.isValid(this,true))return
            PlayerManager.init()
            const data=await request(CLOUDFUN.getServerTime)
            // Drain all profile reads before allowing a retry with another UID.
            const results=await Promise.all([connectRoster(),connectJade(),connectStory()]
                .map(task=>task.then(()=>true,()=>false)))
            if(!cc.isValid(this,true))return
            if(results.includes(false))throw Error(c.unavailable)
            PlayerManager.review=!!data.review
            PlayerManager.serverVer=data.ver
            PlayerManager.isNewVer=data.verNum<=VER.version
            if(data.verNum>VER.version){
                this.breathe(this.updateBtn)
                this.updateTxt.string=formatCopy(c.readyGame,data.ver,VER.ver)
                this.updateBtn.active=true
            }
            this.openGame(started)
        }catch(e){
            if(!cc.isValid(this,true))return
            this.resetSession()
            this.busy=false
            this.account.enabled=true
            this.txtLoad.string=c.reconnect
            this.loginBtn.active=this.lineBtn.active=true
            this.showHint(e.status===400?formatCopy(c.accountError,rule.minLength,rule.maxLength):c.accountFailed)
            this.styleEntry(true)
        }
    }

    // Emphasize the available route without moving a button under the player's finger.
    private onlinePlate:cc.Node
    private styleEntry(offline: boolean) {
        if(!this.onlinePlate)return
        this.onlinePlate.active=!offline
        this.offlinePlate.active=offline
        this.txtLoad.fontSize=offline?28:36
        this.txtLoad.node.color=tone(offline?theme.pale:theme.white)
        const label=this.lineBtn.getComponentInChildren(cc.Label)
        label.node.color=tone(offline?theme.white:theme.gold)
        label.string=offline?uiCopy.LoginScene.offlineStart:uiCopy.LoginScene.offline
        label.fontSize=offline?34:28
        label.enableBold=offline
    }

    loadFile () {
        this.loginBtn.active = false
        this.txtLoad.string = uiCopy.LoginScene.loading
        StaticManager.loadFile((error?:Error)=>{
            if(!cc.isValid(this,true))return
            if(error){
                cc.warn("Startup",error)
                this.retry=()=>this.loadFile()
                this.txtLoad.string=uiCopy.LoginScene.ready
                this.loginBtn.active=true
                return
            }
            this.resetSession()
            HeroManager.init()
            // Reject overlong input instead of logging in to its truncated prefix.
            this.account.maxLength=tables.account[0].maxLength+1
            this.account.string=lastAccount()
            this.field.active=true
            this.showHint()
            this.txtLoad.string=uiCopy.LoginScene.start
            this.lineBtn.active=this.loginBtn.active=true
            // Start the optional warm-up only after the form is interactive.
            AssetManager.init(()=>{})
        })
    }

    onTouchEnd (name: string) {
        if(this.busy)return
        switch (name) {
            case "loginBtn":
                if (this.retry) {
                    const retry = this.retry
                    this.retry = null
                    return retry()
                }
                this.connect()
                break;
            case "updateBtn":
                // 前往更新
                cc.sys.openURL("https://www.taptap.com/app/222245")
                break;
            case "lineBtn":
                // 离线模式
                GameUtils.addTips(uiCopy.LoginScene.onTouchEnd, (confirm)=> {
                    if (confirm && !this.busy) {
                        this.resetSession()
                        PlayerManager.initOutLine()
                        this.openGame()
                    }
                }, TIPSTYPE.all, 180, { title:uiCopy.LoginScene.onTouchEnd2, accept:uiCopy.LoginScene.offline, cancel:uiCopy.LoginScene.back })
                break;
            default:
                break;
        }
    }
}
