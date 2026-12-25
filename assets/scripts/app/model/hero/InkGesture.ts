import { inkFoes } from "./InkBones"
import { costumeId } from "../SmithRoster"

// Eight heroes share a texture, two share a skeleton file. Multi-angle skins
// must keep the 5.5 parser's signed 16-bit offsets in range.
export class InkGesture {
    readonly armature: dragonBones.Armature
    readonly display: dragonBones.ArmatureDisplay
    readonly extent: number
    readonly monster: boolean
    private clock = 0
    private mode = ""
    private alternate = false
    private state: dragonBones.AnimationState
    private seed: number

    constructor(key: number, parent: cc.Node, actors: dragonBones.DragonBonesAsset[],
                atlas: dragonBones.DragonBonesAtlasAsset | dragonBones.DragonBonesAtlasAsset[], seed: number) {
        key = costumeId(key)
        const index = key - (key > 10014 ? 10002 : 10001)
        this.monster = inkFoes[key] !== undefined
        const node = new cc.Node((this.monster ? "foe" : "player") + key)
        parent.addChild(node)
        const display = node.addComponent(dragonBones.ArmatureDisplay)
        if (this.monster) display.enableBatch = true
        display.dragonAsset = actors[this.monster ? inkFoes[key] : Math.floor(index / 2)]
        display.dragonAtlasAsset = Array.isArray(atlas) ? atlas[Math.floor(index / 8)] : atlas
        display.armatureName = (this.monster ? "m" : "h") + key
        this.display = display
        this.armature = display.armature()
        this.extent = this.armature.armatureData.aabb.height
        this.seed = seed % 1
        // Actor time already includes the battle speed. Never advance the same
        // armature from both the global DragonBones clock and the fight update.
        this.armature.clock = null
        this.play("arrive", 0)
        this.armature.advanceTime(0)
    }

    private play(mode: string, fade = .05, loop = false) {
        this.mode = mode
        this.state = this.armature.animation.fadeIn(mode, fade, loop ? 0 : 1)
        if (loop) this.state.currentTime = this.state.totalTime * this.seed
    }

    strike(major: boolean) {
        if (this.monster || (this.mode === "cast" && this.progress > .23 && !major)) return
        this.alternate = !this.alternate
        const name = major ? "cast" : (this.alternate ? "strike" : "returnCut")
        // Possession can lend an attack to a support who normally never fires.
        this.play(this.armature.animation.hasAnimation(name) ? name : "cast", .035)
    }

    get progress () {
        if (this.mode !== "cast" && this.mode !== "strike" && this.mode !== "returnCut") return 0
        return this.state.isCompleted ? 0 : Math.max(0, 1-this.state.currentTime/this.state.totalTime)
    }

    hit () {
        if (this.mode !== "cast" && this.mode !== "hurt") this.play("hurt", .026)
    }

    sample (dt: number, walking: boolean, stride = 0) {
        this.clock += dt
        // Re-enabling a pooled parent may re-register its display with CCFactory.
        if (this.armature.clock) this.armature.clock = null
        if (this.state.isCompleted) {
            if (this.mode === "cast" || this.mode === "returnCut" || this.mode === "strike") {
                this.play("recover", .045)
            } else {
                this.play(walking ? "walk" : "idle", .085, true)
            }
        } else if (this.mode === "walk" && !walking) {
            this.play("idle", .12, true)
        } else if (this.mode === "idle" || this.mode === "poise") {
            if (walking) this.play("walk", .075, true)
            else if (!this.monster && this.state.currentPlayTimes >= 1) {
                this.seed = 0
                this.play(this.mode === "idle" ? "poise" : "idle", .16, true)
            }
        }
        // Pace feet from actual distance so slows and haste keep strides on the ground.
        const advance = this.mode === "walk" && stride > 0
            ? Math.min(dt * 2.5, Math.max(dt * .55, stride * this.state.totalTime / (2 * Math.PI)))
            : dt
        this.armature.advanceTime(advance)
    }

    depart () {
        this.play("depart", .025)
        // The dying puppet is reparented and completes on the engine clock.
        this.armature.clock = dragonBones.CCFactory.getInstance().clock
    }

    dispose () {
        this.display.node.active = false
        this.display.node.removeFromParent(false)
        this.display.node.destroy()
    }
}
