import {uiCopy} from "../pve/ModuTables"
import StaticManager from "../../manager/StaticManager"
import GameManager from "../../manager/GameManager"
import { books, trials } from "../pve/BrushTypes"
import { picture, text } from "../pve/BrushUi"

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
                ?["moonPanel","moonTab","moonSeal","routeLamp"]
                :["moonWing","moonAction","moonPlate","moonRing","moonSword","moonDrum","moonScroll","routeLamp"]
            first.push("passage"+plan.chapter)
            cc.resources.preload(first.map(key=>"inkStage/"+key),cc.SpriteFrame)
        }
        const classic=!plan&&fm?.mapId?StaticManager.getStaticValue("static_map_data",fm.mapId):null
        const title=trial?.name||book?.name||classic?.name||uiCopy.NightPassage.start
        const hint=trial?.hint||(book?plan.chapter===1?
            (plan.rivers?uiCopy.NightPassage.start2:uiCopy.NightPassage.start3):book.hint:"")
        const chapter=plan?uiCopy.NightPassage.start4+"一二三四五六七八九"[plan.chapter-1]+uiCopy.NightPassage.start5:uiCopy.NightPassage.start6
        text(this.node,chapter,0,158,246,28,"#80341D")
        text(this.node,title,0,98,334,58,"#162342",true)
        picture(this.node,"moonRule",0,48,244,38)
        if(hint)text(this.node,hint,0,-278,1030,26,"#FFEED0")

        this.status=this.node.getChildByName("desTxt").getComponent(cc.Label)
        cc.tween(this.status.node).repeatForever(cc.tween().to(.62,{opacity:162}).to(.62,{opacity:255})).start()
        // Asset group sizes vary. Show the scene boundary, never a simulated percent.
        cc.director.on(cc.Director.EVENT_BEFORE_SCENE_LOADING,this.enter,this)
        this.node.on(cc.Node.EventType.SIZE_CHANGED,this.fit,this)
        this.fit()
    }

    private fit(){
        const bg=this.node.getChildByName("gameBg")
        bg.setScale(1)
        const {width,height}=this.node
        bg.setContentSize(Math.max(width,height*1.78),Math.max(height,width/2.16))
    }

    private enter(){
        this.status.string=uiCopy.NightPassage.enter
    }

    onDestroy(){
        cc.director.off(cc.Director.EVENT_BEFORE_SCENE_LOADING,this.enter,this)
        this.node.off(cc.Node.EventType.SIZE_CHANGED,this.fit,this)
    }
}
