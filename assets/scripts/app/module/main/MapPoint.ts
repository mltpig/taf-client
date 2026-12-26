import { hideArt, ink, lettering, muted } from "./PaperMenu"
import {uiCopy,formatCopy} from "../pve/ModuTables"
import DisUtils from "../../../framework/utils/DisUtils";
import GameView from "../GameView";

const {ccclass, property} = cc._decorator;

@ccclass
export default class MapPoint extends GameView {
    private data: MAPDATA;
    private mapName: cc.Label;
    private mapDes: cc.Label;
    private bossImage: cc.Node;

    private callback_: Function;
    set callback (callback: Function) {
        this.callback_ = callback
    }

    onLoad () {
        super.onLoad()

        this.bossImage = this.getNode("bossImage")
        this.mapName = this.getCpByType("mapName", cc.Label)
        this.mapDes = this.getCpByType("mapDes", cc.Label)
        hideArt(this.getNode("bg"))
        this.getNode("heading").active=false
        lettering(this.mapName.node,0,198,276,32,ink)
        lettering(this.mapDes.node,0,-123,277,24,muted,5)
    }

    setData (data: MAPDATA) {
        this.data = data
        this.mapName.string = data.name
        const intro = data.des.split("。")[0]
        this.mapDes.string = formatCopy(uiCopy.MapPoint.setData, intro)

        DisUtils.replaceSprite("inkStage/crossing" + data.index, this.bossImage)
    }

    onTouchEnd (name: string) {
        switch (name) {
            case "mapBtn":
                if (this.callback_) {
                    this.callback_(this.data)
                }
                break;
            default:
                break;
        }
    }
}
