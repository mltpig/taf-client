import { ES } from "../other/Global";
import FightManager from "./FightManager";

/** 镜中客保留两次开局选符机会。 */
class CloneFightManager extends FightManager {
    public stageCloneDatas: Array<WAVESTAGEDATA>;

    initModel () {
        this.curRandom = ES(2)
    }
}

export default CloneFightManager
