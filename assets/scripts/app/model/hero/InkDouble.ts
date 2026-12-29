import { UI_ZORDER } from "../../../framework/utils/Enumer"
import type HeroActor from "./HeroActor"
import InkCast from "./InkCast"

const offsets = [[69,24],[53,55],[73,-22],[28,72],[56,-51],[25,-73]]

// Only the costume and gestures are shared. Never instantiate heroItem here:
// a second collider, health bar or auto-skill would affect the real roster.
export default class InkDouble {
    readonly node = new cc.Node("InkDouble")
    readonly uid: string
    private head = new cc.Node("headIcon")
    private source: cc.Node
    private cast: InkCast
    private material: cc.Material
    private count = 0

    constructor(private owner: HeroActor) {
        const n = this.node, original = owner.node.getComponent(InkCast)
        this.uid = owner.uid + "-ink"
        this.source = owner.node.getChildByName("headIcon")
        n.addChild(this.head)
        n.scale = .95
        n.opacity = 156
        owner.node.parent.addChild(n,UI_ZORDER.heroZoder - 360)
        this.head.setContentSize(owner.nsize)
        this.head.scaleX = this.source.scaleX
        const cast = this.cast = n.addComponent(InkCast)
        cast.players = original.players
        cast.costumes = original.costumes
        n.once("ink-body",this.tint,this)
        cast.dress(owner.pid,owner.nsize,owner.fm)

        this.place()
        owner.node.on(cc.Node.EventType.POSITION_CHANGED,this.place,this)
        this.source.on(cc.Node.EventType.SCALE_CHANGED,this.align,this)
        this.source.on(cc.Node.EventType.POSITION_CHANGED,this.align,this)
    }

    private tint(rig:cc.RenderComponent) {
        rig.node.color = cc.color(54,128,125)
        if (cc.game.renderType !== cc.game.RENDER_TYPE_CANVAS) {
            cc.resources.load("inkFx/double",cc.EffectAsset,(err,effect:cc.EffectAsset)=>{
                if (err || !this.cast || !cc.isValid(rig,true)) return
                this.material = cc.Material.create(effect)
                rig.setMaterial(0,this.material)
                rig.node.color = cc.Color.WHITE
            })
        }
    }

    // Choose once per placement. Turning toward a new target never swaps sides.
    private place() {
        const {node,fm} = this.owner, {heroes,boat} = fm.brush
        this.count = heroes.length
        let best = -Infinity, bestX = node.x, bestY = node.y
        for (const [dx,dy] of offsets) for (const side of [-1,1]) {
            const x = node.x + side*dx, y = node.y + dy
            if (x < -682 || x > 246 || y < -191 || y > 235) continue
            let gap = Math.min(76,Math.hypot(x-boat.x,y-boat.y)*.7)
            for (const hero of heroes) {
                if (hero===this.owner) continue
                const other = fm.brush.doubleOf(hero)?.node
                gap = Math.min(gap,Math.hypot(x-hero.node.x,y-hero.node.y))
                if (other) gap = Math.min(gap,Math.hypot(x-other.x,y-other.y))
            }
            const score = gap - Math.abs(24-dy)*.1 - side*this.source.scaleX
            if (score>best) {
                best = score
                bestX = x
                bestY = y
            }
        }
        this.node.setPosition(bestX,bestY)
        this.align()
    }

    // InkTerrace projects the original head late in the frame. Follow its
    // lift and foreshortening even during planning, without a second gauge.
    private align() {
        const p = this.source
        this.head.setPosition(p.x,Math.min(p.y,234-this.node.y))
        this.head.setScale((this.head.scaleX<0?-1:1)*Math.abs(p.scaleX),p.scaleY)
    }

    tick(dt:number) {
        const heroes = this.owner.fm.brush.heroes
        if (heroes.length!==this.count) this.place()
        else for (const h of heroes) {
            // Another ally can be relocated onto this silhouette.
            if (h!==this.owner && Math.abs(h.node.x-this.node.x)<43 && Math.abs(h.node.y-this.node.y)<52) {
                this.place()
                break
            }
        }
        if (this.node.opacity<218) this.node.opacity = Math.min(218,this.node.opacity+dt*420)
    }

    strike(major:boolean) {
        this.head.scaleX = this.source.scaleX
        this.cast.strike(0,major)
    }

    face(targetX:number) {
        if (targetX!==this.node.x) this.head.scaleX = (targetX<this.node.x?-1:1)*Math.abs(this.source.scaleX)
    }

    dispose() {
        if (!this.cast) return
        this.owner.node?.off(cc.Node.EventType.POSITION_CHANGED,this.place,this)
        this.source.off(cc.Node.EventType.SCALE_CHANGED,this.align,this)
        this.source.off(cc.Node.EventType.POSITION_CHANGED,this.align,this)
        if (cc.isValid(this.node,true)) {
            this.cast.retire()
            this.node.removeFromParent(false)
            this.node.destroy()
        }
        this.cast = null
        this.material?.destroy()
    }
}
