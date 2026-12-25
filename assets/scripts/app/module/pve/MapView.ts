import Contants from "../../other/Contants"
import GameView from "../GameView"

@cc._decorator.ccclass
export default class MapView extends GameView {
    private tiledMap: cc.TiledMap
    readonly roads: number[] = []
    readonly towers: number[] = []

    init () {
        this.tiledMap = this.node.getComponent(cc.TiledMap)
        const stride = this.tiledMap.getMapSize().width
        this.roads.length = this.towers.length = 0
        for (let i = 1; i <= Contants.MAX_ROAD_NUM; i++) {
            const layer = this.tiledMap.getLayer("road" + i)
            if (!layer) break
            layer.node.opacity = 178
            this.read(layer, this.roads, stride)
        }
        this.read(this.tiledMap.getLayer("tower"), this.towers, stride)
    }

    // Only GIDs are needed. Creating a TiledTile per cell also creates nodes
    // for empty squares, which would remain on the scene tree for the battle.
    private read (layer: cc.TiledLayer, indices: number[], stride: number) {
        const {width, height} = layer.getLayerSize()
        for (let x = 0; x < width; x++) {
            for (let y = 0; y < height; y++) {
                if (layer.getTileGIDAt(x, y)) indices.push(x * stride + y)
            }
        }
    }

    hideTiles () {
        for (const layer of this.tiledMap.getLayers()) layer.enabled = false
    }
}
