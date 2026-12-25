import StaticManager from "../../manager/StaticManager";
import { CAMPTYPE } from "../../other/FightEnum";

// atkRange controls preview eligibility. Targeting uses the normal skill's radius.
export function attackRadius (hero: HEROINFO): number {
    if (!hero || !(hero.atkRange > 0) || !Number(hero.normalSkill)) return 0
    const skill = StaticManager.getStaticValue("static_skill", hero.normalSkill) as BULLETDATA
    if (!skill || !(skill.range > 0) || JSON.parse(skill.campType).indexOf(CAMPTYPE.monster) < 0) return 0
    return skill.range
}

// Draw at full scale so the outline stays thin even for a long-range attacker.
export function setAttackRange (root: cc.Node, hero: HEROINFO, show: boolean, brief = false) {
    let ring = root.getChildByName("attackRange")
    const radius = show ? attackRadius(hero) : 0
    if (ring) {
        ring.stopAllActions()
        ring.active = radius > 0
    }
    if (!radius) return
    if (!ring) {
        ring = new cc.Node("attackRange")
        root.addChild(ring, -1)
        ring.addComponent(cc.Graphics)
    }
    if (ring.width !== radius * 2) {
        ring.setContentSize(radius * 2, radius * 2)
        const pen = ring.getComponent(cc.Graphics)
        pen.clear()
        pen.lineWidth = 2
        pen.strokeColor = cc.color(47, 68, 64, 103)
        pen.circle(0, 0, radius)
        pen.stroke()
    }
    if (brief) {
        cc.tween(ring).delay(.95).call(() => { ring.active = false }).start()
    }
}
