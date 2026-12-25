import { RUNESELECTTYPE } from "../other/FightEnum";
import FightManager from "./FightManager";

export default class SelectFightManager extends FightManager {
    protected readonly runeSelection = RUNESELECTTYPE.more
}
