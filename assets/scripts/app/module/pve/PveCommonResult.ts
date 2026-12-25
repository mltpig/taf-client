import PveResult from "./PveResult"

@cc._decorator.ccclass
export default class PveCommonResult extends PveResult {
    protected get special() { return true }
}
