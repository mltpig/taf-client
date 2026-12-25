import Adaptation from "../../framework/utils/Adaptation"
import DisUtils from "../../framework/utils/DisUtils"
import { UIACT, UI_ZORDER } from "../../framework/utils/Enumer"
import ResUtils from "../../framework/utils/ResUtils"
import GameView from "../module/GameView"
import { TSCENE } from "../other/Tool"

function animate(data: POPUPDATA, opening: boolean, done: () => void) {
    const node = data.node
    const action = cc.tween(node)
    const duration = opening ? .3 : .2
    const easing = opening ? "backOut" : "backIn"
    if (data.type === UIACT.center) {
        if (opening) node.scale = 0
        action.to(duration, {scale: opening ? 1 : 0}, {easing})
    } else if (data.type === UIACT.drop_down) {
        if (opening) node.y = cc.winSize.height / 2
        action.to(duration, {y: opening ? 0 : cc.winSize.height}, {easing})
    }
    action.call(done).start()
}

class LayerManager {
    // A custom z order is shared by several dialogs and cannot identify one.
    private dialogs = new Map<string, POPUPDATA>()
    private nextId = 0
    private order = UI_ZORDER.popupLayer

    clear() {
        this.dialogs.clear()
        this.order = UI_ZORDER.popupLayer
    }

    pop(data: POPUPDATA) {
        const node = data.node = new cc.Node()
        const uid = data.uid = String(++this.nextId)
        data.curZOrder = data.zOrder || ++this.order
        TSCENE().addChild(node, data.curZOrder)
        const dismiss = data.backClick ? () => this.close(uid) : null
        node.addChild(DisUtils.createMaskBg(node, dismiss, data.opacity ?? 180))
        ResUtils.loadPreb(data.prefab, (result: cc.Node) => {
            if (!cc.isValid(node, true)) return result.destroy()
            result.setPosition(0, 0)
            node.addChild(result)
            if (data.fit) result.addComponent(Adaptation)
            const script = data.scriptClass = result.getComponent(data.script) as GameView
            script.PopData = data
            this.dialogs.set(uid, data)
            animate(data, true, () => script.showComplete_())
        })
    }

    close(uid: string) {
        const data = this.dialogs.get(uid)
        if (!data) return
        this.dialogs.delete(uid)
        if (!data.zOrder && data.curZOrder === this.order) this.order--
        data.node.stopAllActions()
        animate(data, false, () => {
            data.scriptClass.closeComplete_()
            data.node.destroy()
        })
    }
}

export default new LayerManager()
