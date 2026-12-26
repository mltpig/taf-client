import ViewBase from "../../../framework/creator/ViewBase";
import { ink, lettering, paperButton } from "../main/PaperMenu"

const {ccclass, property} = cc._decorator;

@ccclass
export default class TitledLayer extends ViewBase {
    private nameTxt: cc.Label;
    private callback: Function;

    onLoad () {
        super.onLoad()

        this.nameTxt = this.getCpByType("nameTxt", cc.Label)
        const classic=this.node.parent.name==="mapLayer"
        this.getNode("header").active=false
        const back=this.getNode("backBtn")
        for(const n of [back,this.nameTxt.node])n.getComponent(cc.Widget).enabled=false
        lettering(this.nameTxt.node,classic?562:0,302,classic?198:632,classic?36:42,ink)
        back.setPosition(-589,301)
        back.setContentSize(156,78)
        paperButton(back,"ink",29)
    }

    setData (data: TITLEDDATA) {
        this.nameTxt.string = data.name
        this.callback = data.cb
    }
    
    onTouchEnd (name: string) {
        switch (name) {
            case "backBtn":
                this.callback()
                break;
            default:
                break;
        }
    }
}
