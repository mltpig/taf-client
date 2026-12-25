import { UI_ZORDER } from "../../../framework/utils/Enumer"
import InkResidue from "../InkResidue"
import FightManager from "../FightManager"
import { inkBones } from "./InkBones"

const {ccclass, property} = cc._decorator
const hovering = new Set([50000, 90000, 50013, 50021, 50022, 50031, 50032, 50033, 90031, 90032, 90081,
    100001, 100002, 100003, 100004])

function layer (canvas: cc.Node, name: string, z: number) {
    let group = canvas.getChildByName(name)
    if (!group) {
        group = new cc.Node(name)
        canvas.addChild(group, z)
    }
    return group
}

// Keep the washes and health strips in their own runs. Interleaving either
// texture between two enemies breaks the shared DragonBones atlas batch.
@ccclass
export default class InkFootprint extends cc.Component {
    @property(cc.SpriteFrame)
    wash: cc.SpriteFrame = null

    private head: cc.Node
    private mark: cc.Node
    private rig: cc.Node
    private blood: cc.Node
    private gauge: cc.Node
    private depth: number
    private airborne: boolean
    private residue: InkResidue
    private footX: number
    private footY: number

    onLoad () {
        this.head = this.node.getChildByName("headIcon")
        this.mark = new cc.Node("footprint")
        const sprite = this.mark.addComponent(cc.Sprite)
        sprite.sizeMode = cc.Sprite.SizeMode.CUSTOM
        sprite.spriteFrame = this.wash
        this.mark.active = false
    }

    onEnable () {
        const canvas = this.node.parent
        this.mark.parent = layer(canvas, "inkGround", UI_ZORDER.hitDownZoder - 1)
        if (this.gauge) this.gauge.parent = layer(canvas, "inkHealth", UI_ZORDER.heroZoder - 1)
    }

    private bind (rig: cc.Node) {
        this.rig = rig
        const monster = this.getComponent("MonsterActor") as cc.Component & {readonly pid: string, fm: FightManager}
        const id = monster ? Number(monster.pid) : 0
        if (monster && !this.gauge) {
            // Keep the actor's local anchor and its ProgressBar instance. Only
            // the visible strip moves; its owner still updates hp and opacity.
            this.blood = this.node.getChildByName("bloodItem")
            this.gauge = new cc.Node("gauge")
            this.gauge.parent = layer(this.node.parent, "inkHealth", UI_ZORDER.heroZoder - 1)
            this.blood.getChildByName("hpLoad").parent = this.gauge
        }
        const art = inkBones[id]
        const width = art ? art[0] * Math.abs(rig.scaleX) : this.head.width
        const height = art ? art[1] * rig.scaleY : this.head.height
        this.airborne = hovering.has(id)
        this.depth = this.airborne ? this.head.height * .5 + 5 : height * .46
        if (monster && id !== 50000 && id !== 90000) {
            this.residue = monster.fm?.ink.residue
            this.footX = this.node.x
            this.footY = this.node.y - this.depth
        }
        const span = Math.min(width * .95, 142)
        this.mark.setContentSize(span, Math.max(16, span * .42))
    }

    lateUpdate () {
        const rig = this.rig && this.rig.parent === this.head ? this.rig : this.head.getChildByName("inkRig")
        if (!rig || !rig.active || !this.head.active) {
            this.mark.active = false
            if (this.gauge) this.gauge.active = false
            return
        }
        if (this.rig !== rig) this.bind(rig)
        if (this.gauge) {
            this.gauge.active = this.blood.active
            this.gauge.setPosition(this.node.x + this.blood.x, this.node.y + this.blood.y)
            this.gauge.opacity = this.node.opacity * this.blood.opacity / 255
        }
        const gap = Math.min(1, Math.max(0, ((this.airborne ? 12 : 0) + rig.y) / 18))
        this.mark.setPosition(this.node.x, this.node.y - this.depth)
        if (this.residue) {
            const dx = this.mark.x - this.footX, dy = this.mark.y - this.footY
            const d2 = dx*dx + dy*dy
            if (d2 >= 196) {
                if (d2 < 1600 && this.node.opacity) this.residue.trail(this.footX,this.footY,dx,dy,this.airborne)
                this.footX = this.mark.x
                this.footY = this.mark.y
            }
        }
        this.mark.opacity = Math.round((118 - 78 * gap) * this.node.opacity / 255)
        this.mark.scale = 1 - gap * .21
        this.mark.active = true
    }

    onDisable () {
        this.residue = null
        this.rig = null
        if (cc.isValid(this.mark)) this.mark.active = false
        if (cc.isValid(this.gauge)) this.gauge.active = false
    }

    onDestroy () {
        if (cc.isValid(this.mark, true)) this.mark.destroy()
        if (cc.isValid(this.gauge, true)) this.gauge.destroy()
    }
}
