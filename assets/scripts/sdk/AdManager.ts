import EventDispatcher from "../framework/utils/EventDispatcher"
import PlayerManager from "../app/manager/PlayerManager"
import { COMMONLOGICTYPE } from "../app/other/Enum"
import Events from "../app/other/Events"

// 免费领取仍累计原来的每日任务与成就。
export default class AdManager {
    static grant(rewards: AWARDDATA[]) {
        PlayerManager.addProp(rewards, true)
        EventDispatcher.dispatchEvent(Events.game_logic_event, {type: COMMONLOGICTYPE.ad})
    }
}
