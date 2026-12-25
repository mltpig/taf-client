import { ES } from "../other/Global";
import FightManager from "./FightManager";

/**
 * 特殊模式：多人战斗(6)
 */
class MoreFightManager extends FightManager {
    initModel () {
        this.maxUp = ES(6)
    }

}

export default MoreFightManager