import {uiCopy} from "../pve/ModuTables"
import HeroManager from "../../manager/HeroManager"
import List from "../../../framework/creator/List";
import SelectButton from "../../../framework/creator/SelectButton";
import LayerManager from "../../manager/LayerManager";
import PlayerManager from "../../manager/PlayerManager";
import StaticManager from "../../manager/StaticManager";
import { BOOKLOCKTYPE, SELECTBTNTYPE } from "../../other/Enum";
import Events from "../../other/Events";
import { checkArrayInKey, DS } from "../../other/Global";
import { PATHS } from "../../other/Paths";
import GameView from "../GameView";
import BookHeroNode from "./BookHeroNode";
import BookMonsterNode from "./BookMonsterNode";
import { hideArt, lettering, muted, paperButton, paperMenu, sideTabs } from "./PaperMenu"

const numIndex: number = 5

const {ccclass} = cc._decorator;

@ccclass
export default class BookLayer extends GameView {
    private heroBtn: SelectButton;
    private monsterBtn: SelectButton;
    private haveList1: List;
    private haveList3: List;
    private exchangeBtn: cc.Node;

    private heroLists: Array<Array<BOOKOPENDATA>> = [];
    private monstersLists: Array<Array<BOOKOPENDATA>> = [];
    
    private bookType: SELECTBTNTYPE;

    onLoad () {
        super.onLoad()

        this.heroBtn = this.getCpByType("heroBtn", SelectButton)
        this.monsterBtn = this.getCpByType("monsterBtn", SelectButton)

        this.heroBtn.selectCallback = this.showView.bind(this)
        this.monsterBtn.selectCallback = this.showView.bind(this)

        this.haveList1 = this.getCpByType("haveList1", List)
        this.haveList3 = this.getCpByType("haveList3", List)
        this.exchangeBtn = this.getNode("exchangeBtn")
        this.exchangeBtn.active = false
        paperMenu(this.node)
        sideTabs(this.node,[this.heroBtn,this.monsterBtn])
        for(const list of [this.haveList1,this.haveList3]){
            hideArt(list.node)
            list.node.y=244
            list.node.getChildByName("tips").active=false
            const hint=list.node.getChildByName("DesText")
            lettering(hint,666,-538,798,25,muted).horizontalAlign=cc.Label.HorizontalAlign.RIGHT
        }
        this.exchangeBtn.setPosition(-315,-294)
        this.exchangeBtn.setContentSize(202,78)
        paperButton(this.exchangeBtn,"red",27)

        this.addTitleLayer_({
            name: uiCopy.BookLayer.onLoad,
            cb: this.close_.bind(this)
        })

        this.addEventListener_(Events.hero_update_event, this.refreshHeroShow.bind(this))
    }

    start () {
        this.dealHeroData()
        this.dealMonsterData()
        if (this.popData_.data === SELECTBTNTYPE.book_monster) this.monsterBtn.clickFunc()
        else this.showView(SELECTBTNTYPE.book_hero)
    }

    // 处理数据
    addItem(list: Array<BOOKOPENDATA>, id: string, num: number = 1) {
        for (let i = 0; i < num; i++) {
            list.push({
                id: id,
                lock: true,
            })
        }
    }

    outList (list: Array<Array<BOOKOPENDATA>>, oldList: Array<BOOKOPENDATA>) {
        let index = 0
        list[index] = []
        for (let i = 0; i < oldList.length; i++) {
            if (Math.floor(i / numIndex) > index) {
                index = index + 1
                list[index] = []
            }
            list[index].push(oldList[i])
        }
    }

    dealHeroData () {
        let heroData = HeroManager.heroData
        let d = PlayerManager.bookData
        let heroLists: Array<BOOKOPENDATA> = [];

        // 排序 等阶=>等级=>id
        let newD: Array<SORTDATA> = []
        for (let i = 0; i < d.length; i++) {
            let hd = PlayerManager.getHeroData(d[i].id)
            newD.push({
                id: parseInt(d[i].id),
                level: DS(hd.level),
                exp: DS(hd.exp),
                patch: DS(hd.patch),
            })
        }

        let sort = (a: SORTDATA, b: SORTDATA) => {
            if (a.level == b.level) {
                if (a.exp == b.exp) {
                    if (a.patch == b.patch) {
                        return a.id - b.id
                    } else {
                        return b.patch - a.patch
                    }
                } else {
                    return b.exp - a.exp
                }
            } else {
                return b.level - a.level   
            }
        }
        newD.sort(sort)

        this.addItem(heroLists, BOOKLOCKTYPE.open.toString(), numIndex);

        // 已解锁
        for (let i = 0; i < newD.length; i++) {
            let v = newD[i];
            heroLists.push({
                id: v.id.toString(),
                lock: false,
            })
        }

        let num = heroLists.length % numIndex == 0 ? 0 : numIndex - heroLists.length % numIndex
        this.addItem(heroLists, BOOKLOCKTYPE.hide.toString(), num);

        this.addItem(heroLists, BOOKLOCKTYPE.lock.toString(), numIndex);

        // 未解锁
        let check = function (allt, t: Array<BOOKOPENDATA>) {
            for (let i = 0; i < allt.length; i++) {
                let v = allt[i];
                if (!checkArrayInKey(t, "id", v.id)) {
                    t.push({
                        id: v.id,
                        lock: true,
                    })
                }
            }
        }
        check(heroData, heroLists)

        this.outList(this.heroLists, heroLists)
    }

    dealMonsterData () {
        let monsterData = StaticManager.getStaticValues("static_monster") as Array<MONSTERINFO>
        let monstersLists: Array<BOOKOPENDATA> = [];
        
        for (let i = 0; i < monsterData.length; i++) {
            monstersLists.push({
                id: monsterData[i].id,
                lock: false
            })
        }

        this.outList(this.monstersLists, monstersLists)
    }

    showView (type: SELECTBTNTYPE) {
        if (this.bookType === type) { return }
        this.bookType = type

        const heroes = type === SELECTBTNTYPE.book_hero
        this.exchangeBtn.active = heroes
        this.haveList1.node.active = heroes
        this.haveList3.node.active = !heroes
        this.haveList1.numItems = heroes ? this.heroLists.length : 0
        this.haveList3.numItems = heroes ? 0 : this.monstersLists.length
    }

    onOpenListRender1 (item: cc.Node, idx: number) {
        let cell = item.getComponent(BookHeroNode)
        cell.setData(this.heroLists[idx])
    }

    onOpenListRender3 (item: cc.Node, idx: number) {
        let cell = item.getComponent(BookMonsterNode)
        cell.setData(this.monstersLists[idx])
    }

    refreshHeroShow () {
        this.bookType = null
        this.dealHeroData()
        this.showView(SELECTBTNTYPE.book_hero)
    }

    onTouchEnd (name: string) {
        switch (name) {
            case "exchangeBtn":
                LayerManager.pop({
                    script: "ExchangeLayer",
                    prefab: PATHS.main + "/exchangeLayer",
                    backClick: true,
                })   
                break;
            default:
                break;
        }
    }
}
