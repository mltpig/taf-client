import {uiCopy} from "../pve/ModuTables"
import StaticManager from "../../manager/StaticManager"
import GameManager from "../../manager/GameManager"
import { books, trials } from "../pve/BrushTypes"
import { bodyFont, picture, surface, text, theme } from "../pve/BrushUi"

const {ccclass} = cc._decorator

/** Tied to load.fire. Leaving this scene never waits for a cosmetic transition. */
@ccclass
export default class NightPassage extends cc.Component {
    private status:cc.Label

    start(){
        // The scene launch callback has already initialised the current fight.
        const fm=GameManager.getFM()
        const plan=fm?.customData?.brush
        const book=plan?books[plan.chapter-1]:null
        const trial=plan&&trials.find(t=>t.id===plan.trial)
        if(book){
            // Warm only this chapter's first frame. The combat loader still owns
            // scene entry, so cached games do not wait for optional art.
            const first=plan.rivers
                ?["moonTab","moonSeal","routeLamp"]
                :["moonWing","moonAction","moonPlate","moonRing","moonSword","moonDrum","moonScroll","routeLamp"]
            first.push("passage"+plan.chapter)
            cc.resources.preload(first.map(key=>"inkStage/"+key),cc.SpriteFrame)
        }
        const classic=!plan&&fm?.mapId?StaticManager.getStaticValue("static_map_data",fm.mapId):null
        const title=trial?.name||book?.name||classic?.name||uiCopy.NightPassage.start
        const hint=trial?.hint||(book?plan.chapter===1?
            (plan.rivers?uiCopy.NightPassage.start2:uiCopy.NightPassage.start3):book.hint:"")
        const chapter=plan?uiCopy.NightPassage.start4+"一二三四五六七八九"[plan.chapter-1]+uiCopy.NightPassage.start5:uiCopy.NightPassage.start6
        const bg=this.node.getChildByName("gameBg")
        surface(bg,0,0,6000,4000,theme.deep,0)
        // Reuse the login scenery only while resident. A transition must never
        // compete with the incoming battle for a texture download.
        if(cc.resources.get("inkStage/moonFerry",cc.SpriteFrame)){
            picture(bg,"moonFerry",0,0,bg.width,bg.height).opacity=64
        }
        text(this.node,chapter,0,131,340,30,theme.gold)
        for(const side of [-1,1])surface(this.node,side*139,131,118,2,theme.line,0)
        text(this.node,title,0,42,910,66,theme.ink,true)
        if(hint)text(this.node,hint,0,-59,1030,27,theme.white)

        this.status=this.node.getChildByName("desTxt").getComponent(cc.Label)
        bodyFont(this.status)
        this.status.node.color=new cc.Color().fromHEX(theme.pale)
        cc.tween(this.status.node).repeatForever(cc.tween().to(.62,{opacity:162}).to(.62,{opacity:255})).start()
        // Asset group sizes vary. Show the scene boundary, never a simulated percent.
        cc.director.on(cc.Director.EVENT_BEFORE_SCENE_LOADING,this.enter,this)
    }

    private enter(){
        this.status.string=uiCopy.NightPassage.enter
    }

    onDestroy(){
        cc.director.off(cc.Director.EVENT_BEFORE_SCENE_LOADING,this.enter,this)
    }
}
