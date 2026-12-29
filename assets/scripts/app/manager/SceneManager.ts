import CampFightManager from "../model/CampFightManager"
import CloneFightManager from "../model/CloneFightManager"
import DefendFightManager from "../model/DefendFightManager"
import FightManager from "../model/FightManager"
import LordFightManager from "../model/LordFightManager"
import MoreFightManager from "../model/MoreFightManager"
import PossessFightManager from "../model/PossessFightManager"
import RepeatFightManager from "../model/RepeatFightManager"
import SelectFightManager from "../model/SelectFightManager"
import SuperFightManager from "../model/SuperFightManager"
import BrushScene from "../module/pve/BrushScene"
import PveScene from "../module/pve/PveScene"
import PveCampScene from "../module/pveCamp/PveCampScene"
import PveCloneScene from "../module/pveClone/PveCloneScene"
import PveDefendScene from "../module/pveDefend/PveDefendScene"
import PveLordScene from "../module/pveLord/PveLordScene"
import PvePossessScene from "../module/pvePossess/PvePossessScene"
import { SCENETYPE } from "../other/FightEnum"
import { TSCENE } from "../other/Tool"
import GameManager from "./GameManager"
import StaticManager from "./StaticManager"
import {uiCopy} from "../module/pve/ModuTables"

// Keep each rule set next to its matching screen. Resolve lazily because
// Creator screen components also import GameManager through their base classes.
function mode(type: SCENETYPE): [typeof FightManager, typeof PveScene] {
    switch (type) {
        case SCENETYPE.pveDefend: return [DefendFightManager, PveDefendScene]
        case SCENETYPE.clone: return [CloneFightManager, PveCloneScene]
        case SCENETYPE.select: return [SelectFightManager, PveScene]
        case SCENETYPE.camp: return [CampFightManager, PveCampScene]
        case SCENETYPE.more: return [MoreFightManager, PveScene]
        case SCENETYPE.possess: return [PossessFightManager, PvePossessScene]
        case SCENETYPE.lord: return [LordFightManager, PveLordScene]
        case SCENETYPE.super: return [SuperFightManager, PveScene]
        case SCENETYPE.repeat: return [RepeatFightManager, PveScene]
        default: return [FightManager, PveScene]
    }
}

export default class SceneManager {
    static loadPveScene (data: SCENEDATA, callback: Function) {
        const [Manager, Scene] = mode(data.type)
        cc.director.loadScene("load", () => {
            const fm = Manager.getInstance()
            GameManager.setFM(fm)
            fm.initData(data)
            cc.director.preloadScene(data.name)
            const label = cc.find("Canvas/desTxt")?.getComponent(cc.Label)
            const caption = label?.string
            const waitForTables = () => {
                StaticManager.prepareStages().then(() => callback(), error => {
                    cc.warn("pveTables", error)
                    if (!label || !cc.isValid(label, true)) return
                    label.string = uiCopy.LoginScene.ready
                    label.node.once(cc.Node.EventType.TOUCH_END, () => {
                        label.string = caption
                        waitForTables()
                    })
                })
            }
            StaticManager.prepareStages().catch(() => {}) // Join or retry below.
            fm.loadPrefabs(waitForTables, (done, total) => {
                if (label && cc.isValid(label, true)) label.string = caption + "  " + done + "/" + total
            })
        })
        return () => TSCENE().addComponent(data.customData && data.customData.brush ? BrushScene : Scene)
    }
}
