import { UI_ZORDER } from "../../framework/utils/Enumer"
import GameManager from "../manager/GameManager"
import { BULLETTYPE, LAUNCHTYPE, NODEPOOLTYPE } from "../other/FightEnum"
import BulletActor from "./bullet/BulletActor"
import BulletBase from "./bullet/BulletBase"
import BulletCellActor from "./bullet/BulletCellActor"
import BulletCoreActor from "./bullet/BulletCoreActor"
import BulletFullActor from "./bullet/BulletFullActor"
import BulletGunActor from "./bullet/BulletGunActor"
import BulletHalo from "./bullet/BulletHalo"
import BulletHcircle from "./bullet/BulletHcircle"
import BulletLaser from "./bullet/BulletLaser"
import BulletRangeActor from "./bullet/BulletRangeActor"
import BulletShootActor from "./bullet/BulletShootActor"
import HurtRect from "./bullet/HurtRect"
import HeroActor from "./hero/HeroActor"
import PossessHeroActor from "./hero/PossessHeroActor"
import ShieldActor from "./hero/ShieldActor"
import LaunchActor from "./launcher/LaunchActor"
import LaunchCircleActor from "./launcher/LaunchCircleActor"
import LaunchLineActor from "./launcher/LaunchLineActor"
import LaunchMultipleActor from "./launcher/LaunchMultipleActor"
import LaunchRandActor from "./launcher/LaunchRandActor"
import LordActor from "./lord/LordActor"
import DefendMonsterActor from "./monster/DefendMonsterActor"
import MonsterActor from "./monster/MonsterActor"

/**
 * 角色创建逻辑处理
 */
class UnitManager {
    /*************************************** monster ***************************************/

    private monster<T extends MonsterActor>(prefab: cc.Prefab, id: string, type: new () => T) {
        const node = GameManager.getFM().getPool(NODEPOOLTYPE.monster, prefab)
        GameManager.getFM().pveScene.canvas.addChild(node, UI_ZORDER.actorZoder)
        const actor = node.addComponent(type)
        actor.setId(id)
        return actor
    }

    createMonster (node: cc.Prefab, id: string) {
        return this.monster(node, id, MonsterActor)
    }

    createDefendMonster (node: cc.Prefab, id: string) {
        return this.monster(node, id, DefendMonsterActor)
    }

    /*************************************** lord ***************************************/

    createLord (node: cc.Prefab, data:LORDINFO): LordActor {
        let actor = cc.instantiate(node)
        GameManager.getFM().pveScene.canvas.addChild(actor, UI_ZORDER.actorZoder)

        let script = actor.addComponent(LordActor)
        script.setData(data)

        return script
    }

    /*************************************** hero ***************************************/

    private hero<T extends HeroActor>(prefab: cc.Prefab, data: HEROINFO, pos: cc.Vec2, type: new () => T) {
        const node = cc.instantiate(prefab)
        node.setPosition(pos)
        GameManager.getFM().pveScene.canvas.addChild(node, UI_ZORDER.heroZoder + pos.y)
        const script = node.addComponent(type)
        script.setData(data)
        return {script, node}
    }

    createHero (node: cc.Prefab, data: HEROINFO, pos: cc.Vec2) {
        return this.hero(node, data, pos, HeroActor)
    }

    createPossessHero (node: cc.Prefab, data: HEROINFO, pos: cc.Vec2) {
        return this.hero(node, data, pos, PossessHeroActor)
    }

    /*************************************** bullet ***************************************/

    private bullets: {[key: number]: typeof BulletBase} = {
        [BULLETTYPE.one]: BulletActor,
        [BULLETTYPE.cell]: BulletCellActor,
        [BULLETTYPE.shoot]: BulletShootActor,
        [BULLETTYPE.gun]: BulletGunActor,
        [BULLETTYPE.full]: BulletFullActor,
        [BULLETTYPE.range]: BulletRangeActor,
        [BULLETTYPE.core]: BulletCoreActor,
        [BULLETTYPE.hcircle]: BulletHcircle,
        [BULLETTYPE.laser]: BulletLaser,
        [BULLETTYPE.halo]: BulletHalo,
    }

    createBullet (node: cc.Prefab, data: BULLETDATA) {
        const fm = GameManager.getFM()
        const bullet = fm.getPool(NODEPOOLTYPE.bullet, node)
        fm.ink.layer(UI_ZORDER.bulletZoder).addChild(bullet)
        const script = bullet.addComponent(this.bullets[data.type])
        script.setData(data)
        return script
    }

    private launchers: {[key: number]: typeof LaunchActor} = {
        [LAUNCHTYPE.one]: LaunchActor,
        [LAUNCHTYPE.line]: LaunchLineActor,
        [LAUNCHTYPE.circle]: LaunchCircleActor,
        [LAUNCHTYPE.rand]: LaunchRandActor,
        [LAUNCHTYPE.multiple]: LaunchMultipleActor,
    }

    createLaunch (data: launchData) {
        const node = new cc.Node()
        GameManager.getFM().ink.layer(0).addChild(node)
        const type = JSON.parse(data.bAttr.launch)[0]
        const script = node.addComponent(this.launchers[type])
        script.setData(data)
        script.launch()
        return script
    }

    /*************************************** hurtRect ***************************************/

    createHurtRects (item: cc.Prefab, data: HURTRECTDATA) {
        let node = cc.instantiate(item)
        node.setPosition(data.pos)
        GameManager.getFM().ink.layer(0).addChild(node)

        let script: HurtRect = node.addComponent(HurtRect)
        script.setData(data)

        return script
    }

    /*************************************** shield ***************************************/

    createShield (node: cc.Prefab, data: SHIELDDATA, pos: cc.Vec2): ShieldActor {
        let actor = cc.instantiate(node)
        actor.setPosition(pos)
        GameManager.getFM().pveScene.canvas.addChild(actor, UI_ZORDER.actorZoder)

        let script = actor.addComponent(ShieldActor)
        script.setData(data)

        return script
    }

}

export default new UnitManager()
