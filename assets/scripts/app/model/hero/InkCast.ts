import { InkGesture } from "./InkGesture"
import { inkBones, inkFoes } from "./InkBones"
import { playable } from "../SmithRoster"
import TowerFigure from "./TowerFigure"

const {ccclass, property} = cc._decorator
const frames = new WeakMap<cc.Texture2D, {[key: string]: cc.SpriteFrame}>()
let seed = 0
export const brushHeroZoom = 1.5

// Lives on the permanent prefab root. The actor script itself is replaced on pool reuse.
@ccclass
export default class InkCast extends cc.Component {
    @property(cc.Texture2D)
    sheet: cc.Texture2D = null

    @property([dragonBones.DragonBonesAsset])
    players: dragonBones.DragonBonesAsset[] = []

    @property([dragonBones.DragonBonesAtlasAsset])
    costumes: dragonBones.DragonBonesAtlasAsset[] = []

    @property([dragonBones.DragonBonesAsset])
    foes: dragonBones.DragonBonesAsset[] = []

    @property(dragonBones.DragonBonesAtlasAsset)
    shadows: dragonBones.DragonBonesAtlasAsset = null

    private head: cc.Node
    private rig: cc.Node
    private parts: cc.Node[] = []
    private clock = 0
    private stride = 0
    private hurt = 0
    private surfacing = 0
    private gesture: InkGesture
    private tower: TowerFigure
    private size = 0
    private id = 0
    private facing = 1
    private boss = false
    private lamp = false
    private walking = false
    private battle: {isPause: boolean}

    onLoad () {
        this.head = this.node.getChildByName("headIcon")
        this.node.on("ink-hit", this.hit, this)
        if (this.node.name === "lordItem") this.dress("lord", cc.size(108, 102), null)
    }

    start () {
        if (this.node.name === "lordItem") {
            const lord = this.node.getComponent("LordActor") as any
            if (lord) this.battle = lord.fm
        }
    }

    dress (key: string, bounds: cc.Size, battle: {isPause: boolean, brush?:unknown}, boss = false) {
        this.battle = battle
        this.id = Number(key) || 0
        this.boss = boss
        this.lamp = this.id === 50000 || this.id === 90000
        this.walking = false
        this.hurt = this.surfacing = 0
        this.stride = 0
        this.clock = (++seed % 31) * 1.61
        this.facing = this.id >= 50000 ? -1 : 1
        if (!this.rig) {
            this.rig = new cc.Node("inkRig")
            this.head.addChild(this.rig)
        }
        if (this.gesture) {
            this.gesture.dispose()
            this.gesture = null
        }
        this.tower?.dispose()
        this.tower = null
        this.rig.active = true
        this.rig.setPosition(0,0)
        this.rig.angle = 0
        this.rig.opacity = 255
        if (this.id >= 10001 && this.id <= 10033 && this.id !== 10014) {
            for (const old of this.parts) old.active = false
            const zoom = battle?.brush ? brushHeroZoom : .9
            this.size = Math.min(bounds.width, bounds.height) * zoom
            if (playable(this.id)) {
                const tower = this.tower = this.rig.getComponent(TowerFigure) || this.rig.addComponent(TowerFigure)
                this.rig.setScale(1,1)
                tower.dress(this.id,this.size,this.clock).then(sprite=>{
                    if (sprite && this.tower === tower) this.node.emit("ink-body",sprite)
                },err=>{
                    if (this.tower !== tower || !cc.isValid(this,true)) return
                    cc.warn("Tower film unavailable",this.id,err)
                    tower.dispose()
                    this.tower = null
                    this.legacyHero()
                })
            } else this.legacyHero()
            return
        }
        const bones = inkBones[key]
        if (!bones) { this.rig.active = false; return }
        const w = bones[0], h = bones[1]
        const zoom = !battle?.brush || this.lamp || inkFoes[key] === undefined ? 1 :
            boss ? Math.max(1, Math.min(1.5, 126 / Math.max(bounds.width,bounds.height))) : 1.14
        const scale = Math.min(bounds.width / w, bounds.height / h) * zoom
        this.size = h * scale
        this.rig.setScale(scale, scale)
        if (inkFoes[key] !== undefined) {
            for (const old of this.parts) old.active = false
            this.gesture = new InkGesture(this.id, this.rig, this.foes, this.shadows, this.clock)
            return
        }
        let cache = frames.get(this.sheet)
        if (!cache) {
            cache = {}
            frames.set(this.sheet, cache)
        }
        for (let i = 0; i < bones.length - 2; ++i) {
            const [name, u, v, width, height, x, y, px, py] = bones[i + 2]
            const tag = key + "/" + name
            if (!cache[tag]) {
                cache[tag] = new cc.SpriteFrame(this.sheet, cc.rect(u, v, width, height))
            }
            let part = this.parts[i]
            if (!part) {
                part = new cc.Node()
                part.addComponent(cc.Sprite)
                this.rig.addChild(part)
                this.parts.push(part)
            }
            part.active = true
            part.name = name
            part.color = cc.Color.WHITE
            part.zIndex = 0
            part.scale = 1
            part.angle = 0
            part.setAnchorPoint((px - x) / width, 1 - (py - y) / height)
            part.setPosition(px - w / 2, h / 2 - py)
            part.getComponent(cc.Sprite).spriteFrame = cache[tag]
        }
        for (let i = bones.length - 2; i < this.parts.length; i++) this.parts[i].active = false
        this.pose()
    }

    private legacyHero () {
        this.gesture = new InkGesture(this.id, this.rig, this.players, this.costumes, this.clock)
        const scale = this.size / this.gesture.extent
        this.rig.setScale(scale, scale)
        this.node?.emit("ink-body",this.gesture.display)
    }

    walk (moving: boolean, distance = 0) {
        this.walking = moving
        if (moving) this.stride += distance / Math.max(16, this.size) * (this.boss ? 4 : 7)
    }

    strike (_jump: number, major = false) {
        if (this.tower) this.tower.strike(major)
        else if (this.gesture) this.gesture.strike(major)
    }

    get attackProgress () { return this.tower?.progress ?? this.gesture?.progress ?? 0 }

    hit () {
        if (this.tower) this.tower.hit()
        else if (this.gesture) this.gesture.hit()
        this.hurt = 1
    }

    surface () {
        if (!this.gesture || !this.gesture.monster || this.lamp || !this.rig) return
        this.surfacing = 1
        this.pose()
    }

    update (dt: number) {
        if (!this.rig || !this.rig.active || (this.battle && this.battle.isPause)) return
        this.clock += dt
        if (this.hurt) this.hurt = Math.max(0, this.hurt - dt / (this.boss ? .25 : .17))
        this.pose(dt)
    }

    private pose (dt = 0) {
        if (this.tower) {
            this.tower.sample(dt)
            return
        }
        if (this.gesture) {
            this.gesture.sample(dt, this.walking, this.stride)
            this.stride = 0
            if (this.surfacing) {
                this.surfacing = Math.max(0, this.surfacing - dt / .22)
                const rise = this.surfacing * this.surfacing
                this.rig.opacity = 255 - 137 * rise
                this.rig.y = -13 * rise
                this.rig.angle = 12 * rise
            }
            return
        }

        // The keeper and shields use their small shared sprite sheet.
        const recoil = this.hurt * this.hurt
        const sway = Math.sin(this.clock * 3.6)
        this.rig.setPosition(-this.size * this.facing * .073 * recoil, this.size * .012 * sway)
        this.rig.angle = this.facing * (recoil * 13 + sway * 1.4)
        if (this.parts[1]) this.parts[1].angle = 3.5 * sway + 7 * recoil
    }

    // Only the painted body survives the final state. No collider, script or bar leaves the pool.
    fall () {
        if (!this.rig || !this.node.parent) return
        const remnant = new cc.Node("inkFall")
        remnant.setPosition(this.node.x, this.node.y)
        remnant.scaleX = this.node.scaleX * this.head.scaleX
        remnant.scaleY = this.node.scaleY * this.head.scaleY
        this.node.parent.addChild(remnant, this.node.zIndex)
        const tower = this.tower
        if (this.gesture) this.gesture.depart()
        this.rig.parent = remnant
        this.rig = null
        this.tower = null
        this.gesture = null
        this.parts = []
        if (tower) {
            remnant.x += this.head.x * this.node.scaleX
            remnant.y += this.head.y * this.node.scaleY
            tower.depart()
            return
        }
        cc.tween(remnant).to(this.boss ? .28 : .16, {
            angle: this.facing * 32, opacity: 0, y: remnant.y - this.size * .22,
            scaleY: remnant.scaleY * .42
        }).call(() => remnant.destroy()).start()
    }

    retire () {
        if (this.rig) this.rig.active = false
        this.tower?.dispose()
        this.tower = null
        if (this.gesture) this.gesture.dispose()
        this.gesture = null
        this.battle = null
    }
}
