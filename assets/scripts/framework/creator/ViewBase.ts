import EventDispatcher from "../utils/EventDispatcher"

export default abstract class ViewBase extends cc.Component {
    private nodeDict_: {[key:string]:cc.Node} = Object.create(null)

    onLoad() {
        this.indexChildren(this.node)
    }

    // Depth-first lookup, retaining the first node of each name as in the prefabs.
    private indexChildren(parent:cc.Node) {
        for (const n of parent.children) {
            if (!this.nodeDict_[n.name]) {
                this.nodeDict_[n.name] = n
                if (n.getComponent(cc.Button)) n.on(cc.Node.EventType.TOUCH_END, this.onTouchEnded, this)
            }
            if (n.childrenCount) this.indexChildren(n)
        }
    }

    onDestroy() {
        EventDispatcher.removeEventByTarget(this)
    }

    addEventListener_(type:string, callback:Function) {
        EventDispatcher.addEventListener(type, callback, this)
    }

    dispatchEvent_(type:string, value?:any) {
        EventDispatcher.dispatchEvent(type, value)
    }

    onTouchEnded(event:cc.Event) {
        const target = event.target as cc.Node
        if (target.getComponent(cc.Button)?.interactable) this.onTouchEnd(target.name)
    }
    onTouchEnd(name:string) {}

    getCpByType<T extends cc.Component>(name:string, type:{ prototype:T }):T {
        return this.getNode(name).getComponent(type)
    }

    getNode(name:string) {
        return this.nodeDict_[name]
    }
}
