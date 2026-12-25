import {shades} from './SmithFrames'
import {toneOf} from './InkRepertoire'
import { Breath, score } from "./InkBreath"

// The actor receives the exact emitting skill's colour. The fourth channel
// chooses only the geometry of the highlight, never a secondary hue.
const colors=new Map<number,cc.Vec4>()
const sources=new WeakMap<cc.Vec4,Breath>()
export const imprint=(color:cc.Vec4)=>sources.get(color)
export function pigment (id:number) {
    id%=900000000
    const old=colors.get(id)
    if(old)return old
    const b=score(id),color=shades[toneOf(id)][3]
    const v=new cc.Vec4((color>>16)/255,((color>>8)&255)/255,(color&255)/255,response(id))
    colors.set(id,v)
    if(b)sources.set(v,b)
    return v
}
function response(id:number){
    switch(id){
        case 100031: case 100032: case 100151: case 100171: case 100172:
        case 100211: case 100212: case 100280: case 100201: case 100502: case 110004: case 910001:return 1
        case 100101: case 100102: case 100161: case 100162:return 2
        case 100061: case 100062: case 100111: case 100601: case 110001:
        case 110002: case 610002: case 610006: case 120001: case 100241: case 100242:return 3
        case 100081: case 100291: case 100292: case 110003: case 610003:return 4
        case 100192: case 100181: case 110008: case 100041: case 100042: case 100091:
        case 100092: case 100121: case 100401: case 100409:return 5
        default:return 0
    }
}

type Part = {sprite: cc.RenderComponent, saved: cc.Material, applied: cc.Material}
type Surface = {
    art: cc.Node, parts: Part[], material: cc.Material, age: number, life: number,
    axis: cc.Vec4, wave: cc.Vec4
}

// One source material per struck rig. All its parts inherit the same
// uniforms via Creator's sprite variants, irrespective of UVs and facing.
export default class InkSurface {
    effect: cc.EffectAsset
    private live = new Map<cc.Node,Surface>()
    private spare: cc.Material[] = []
    private origin = new cc.Vec2()

    start (root: cc.Node, art: cc.Node, color: cc.Vec4, angle: number, heavy: boolean, variation: number) {
        if (!this.effect || cc.game.renderType === cc.game.RENDER_TYPE_CANVAS) return
        let s = this.live.get(root)
        if (s && s.art !== art) {
            this.release(root)
            s = null
        }
        if (!s) {
            if (this.live.size >= 24) return
            const material = this.spare.pop() || cc.Material.create(this.effect)
            const parts: Part[] = []
            for (const part of art.children) {
                if (!part.active) continue
                const sprite = part.getComponent(cc.Sprite) || part.getComponent(dragonBones.ArmatureDisplay)
                if (!sprite || (sprite instanceof cc.Sprite && !sprite.spriteFrame)) continue
                const saved = sprite.getMaterial(0)
                const applied = sprite.setMaterial(0,material)
                parts.push({sprite,saved,applied})
            }
            s = {art,parts,material,age:1,life:1,axis:new cc.Vec4(),wave:new cc.Vec4()}
            this.live.set(root,s)
        }
        // Let the existing wave pass through the core before another can
        // replace it. Dense contacts still carry momentum and shed paint.
        if (s.age < Math.min(.105,s.life*.35) && (!heavy || s.wave.z >= 1.1)) {
            s.wave.z = Math.min(1.28, s.wave.z + .075)
            return
        }
        s.age = 0
        s.life = color.w===2 ? .263 : color.w===3 ? .24 : color.w===1 ? .135 : heavy ? .197 : .16
        s.life *= .92+.17*variation
        const r = color.w===3 ? Math.PI*.5 + (variation-.5)*.72 : angle
        s.axis.z = Math.cos(r)
        s.axis.w = Math.sin(r)
        const head = art.parent
        s.wave.x = 2.1/Math.max(16,Math.abs(s.axis.z)*head.width + Math.abs(s.axis.w)*head.height)
        s.wave.z = (heavy ? 1.12 : .91)*(color.w===3 ? .74 : 1)
        s.wave.w = variation
        s.material.setProperty("dye",color)
        this.sample(s)
    }

    private sample (s: Surface) {
        const origin = s.art.convertToWorldSpaceAR(cc.Vec2.ZERO,this.origin)
        const shift = (s.wave.w-.5)*.53/s.wave.x
        s.axis.x = origin.x - shift*s.axis.w
        s.axis.y = origin.y + shift*s.axis.z
        s.wave.y = s.age / s.life
        s.material.setProperty("axis",s.axis)
        s.material.setProperty("wave",s.wave)
    }

    tick (dt: number, visible: boolean) {
        if (this.live.size) this.live.forEach((s,root)=>{
            s.age += dt
            if (!visible || s.age >= s.life || !cc.isValid(s.art,true) ||
                !s.art.activeInHierarchy || s.art.parent.parent !== root) this.release(root)
            else if (dt) this.sample(s)
        })
    }

    release (root: cc.Node) {
        const s = this.live.get(root)
        if (!s) return
        for (const {sprite,saved,applied} of s.parts) {
            if (cc.isValid(sprite,true) && sprite.getMaterial(0)===applied) sprite.setMaterial(0,saved)
        }
        this.spare.push(s.material)
        this.live.delete(root)
    }

    clear () {
        this.live.forEach((s,root)=>this.release(root))
        for (const m of this.spare) m.destroy()
        this.spare.length = 0
    }
}
