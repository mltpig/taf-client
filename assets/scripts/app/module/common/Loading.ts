import GameView from "../GameView";

const {ccclass, property} = cc._decorator;

@ccclass
export default class Loading extends GameView {
    start () {
        const light = this.getNode("load")
        cc.tween(light).repeatForever(cc.tween()
            .to(0.55, { opacity: 140 })
            .to(0.55, { opacity: 255 })).start()
    }
}
