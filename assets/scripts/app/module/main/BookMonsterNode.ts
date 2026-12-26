import { lettering, rust } from "./PaperMenu"
import {uiCopy} from "../pve/ModuTables"
import ListItem from "../../../framework/creator/ListItem";
import { BOOKLOCKTYPE } from "../../other/Enum";
import BookMonsterItem from "./BookMonsterItem";

const {ccclass, property} = cc._decorator;

@ccclass
export default class BookMonsterNode extends ListItem {
    @property(cc.Prefab)
    bookMonsterItem: cc.Prefab = null;

    private bookNode: cc.Node;
    private lockNode: cc.Node;
    private lockTxt: cc.Label;

    private data: Array<BOOKOPENDATA>; 

    onLoad () {
        super.onLoad()

        this.bookNode = this.getNode("bookNode")
        this.lockNode = this.getNode("lockNode")
        this.lockTxt = lettering(this.getNode("lockTxt"),0,0,420,28,rust)
    }

    setData (data: Array<BOOKOPENDATA>) {
        this.data = data

        this.bookNode.destroyAllChildren()
        this.bookNode.opacity = 0
        this.lockNode.opacity = 0
        let index: number = 0;
        for (let i = 0; i < data.length; i++) {
            let m = parseInt(data[i].id)
            if (m <= BOOKLOCKTYPE.open) {
                index = m
                break
            }
        }

        if (index < 0) {
            this.lockNode.opacity = 255
            this.node.setContentSize(this.node.getContentSize().width, 34)
            let str = index == BOOKLOCKTYPE.open ? uiCopy.BookMonsterNode.setData : uiCopy.BookMonsterNode.setData2
            this.lockTxt.string = str
            return
        }

        this.node.height=this.bookNode.height=200
        this.bookNode.opacity = 255
        for (let i = 0; i < data.length; i++) {
            let item = cc.instantiate(this.bookMonsterItem)
            item.height=this.node.height
            item.getChildByName("clickBtn").height=item.height
            this.bookNode.addChild(item)

            let script = item.getComponent(BookMonsterItem)
            script.setData(data[i])
        }
    }
}