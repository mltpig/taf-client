import { STATETYPE } from "../../other/FightEnum";
import ActorBase from "../ActorBase";
import UnitBase from "../UnitBase";
import InkTheatre from "../InkTheatre";

/**
 * 发射器
 */
export default class LaunchActor extends UnitBase {
    public data: launchData;
    public isLaunch: boolean = false;
    public targetPos: cc.Vec2;

    setData (data: launchData) {
        this.data = data
        this.targetPos = this.data.targetPos
        // Both a hero and a brush echo enter here. Each launcher has its
        // own origin, even when it shares the caster and the same skill.
        if (this.fm.ink.visible)
            InkTheatre.cue(this.fm.ink,+data.bAttr.id,'release',data.startPos,data.targetPos)
    }

    createBullet () {
        let bullet = this.fm.pveScene.createBullet(this.data.bAttr)
        bullet.setRealFight(this.data.fight)
        bullet.setAttacker(this.data.attacker)
        bullet.setStartPos(this.data.startPos)
        if (this.data.target) {
            bullet.setTarget(this.data.target)
        } else {
            bullet.setTargetPos(this.data.targetPos)
        }
        bullet.bulletStart()
    }

    launch () {
        this.update2(0)
    }
    
    update2 (dt: number) {
        if (!this.isLaunch) {
            this.isLaunch = true
            this.createBullet()
            this.state = STATETYPE.finish
        }
    }
}
