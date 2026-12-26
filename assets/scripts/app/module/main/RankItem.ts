import ListItem from "../../../framework/creator/ListItem";
import GameView from "../GameView";
import { lettering, rust } from "./PaperMenu"

const {ccclass, property} = cc._decorator;

@ccclass
export default class RankItem extends ListItem {
    private data: RANKDATA;

    private rankTxt: cc.Label;
    private nameTxt: cc.Label;
    private waveTxt: cc.Label;
    private scoreTxt: cc.Label;

    onLoad () {
        super.onLoad()

        this.rankTxt = this.getCpByType("rankTxt", cc.Label)
        this.nameTxt = this.getCpByType("nameTxt", cc.Label)
        this.waveTxt = this.getCpByType("waveTxt", cc.Label)
        this.scoreTxt = this.getCpByType("scoreTxt", cc.Label)
        this.node.children.filter(n=>n.name==="bg").forEach(n=>n.active=false)
        lettering(this.rankTxt.node,-412,0,132,27,rust)
        lettering(this.nameTxt.node,-146,0,306,27)
        lettering(this.waveTxt.node,122,0,174,27)
        lettering(this.scoreTxt.node,389,0,210,27)
    }

    setData (data: RANKDATA) {
        this.data = data

        this.rankTxt.string = data.rank.toString()
        this.nameTxt.string = data.name
        this.waveTxt.string = data.wave.toString()
        this.scoreTxt.string = data.score.toString()
    }
}
