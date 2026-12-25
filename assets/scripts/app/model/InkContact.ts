// Short-lived transform on the painted layer only. The combat root, path,
// collider, rig and joint animation are never written by this filter.
export default class InkContact {
    private age = 1
    private vowAge = 1
    private vowX = 0
    private vowY = 0
    private x = 0
    private y = 0
    private vx = 0
    private vy = 0
    private lastX: number
    private lastAngle: number
    private baseX: number
    private baseY: number
    private baseAngle: number
    private weight: number

    constructor (private head: cc.Node, private art: cc.Node) {
        this.baseX = head.x
        this.baseY = head.y
        this.baseAngle = head.angle
        this.lastX = art.x
        this.lastAngle = art.angle
        this.weight = Math.min(1, Math.max(.58, 58/Math.max(1, head.height)))
    }

    push (direction: number, heavy: boolean, vow=false) {
        // A following cut adds momentum, never resets the displacement.
        const strength = (heavy ? 355 : 241) * this.weight * (.14 + .86*Math.min(1,this.age/.091))
        const r = direction*Math.PI/180
        if (vow) {
            this.vowAge=0
            this.vowX=Math.cos(r)*this.weight
            this.vowY=Math.sin(r)*this.weight
        }
        this.vx += strength*Math.cos(r)
        this.vy += strength*(.65*Math.sin(r)-.14)
        const cap = Math.max(1,Math.sqrt(this.vx*this.vx+this.vy*this.vy)/382)
        this.vx /= cap
        this.vy /= cap
        this.age = 0
    }

    advance (step: number) {
        const head=this.head, art=this.art
        if (!cc.isValid(head,true) || !cc.isValid(art,true) || art.parent!==head || !art.active) return false
        this.age+=step
        if (this.age>.29) return false
        // Exact damped oscillator, stable at high playback rates.
        // Maximum displacement in the first two ticks. The short rebound
        // dies out locally, including when a second blow arrives mid-swing.
        const drag=21+4*this.weight, omega=31+6*this.weight
        const fade=Math.exp(-drag*step), c=fade*Math.cos(omega*step), s=fade*Math.sin(omega*step)/omega
        const k=omega*omega+drag*drag
        const x=(c+drag*s)*this.x+s*this.vx, y=(c+drag*s)*this.y+s*this.vy
        this.vx=(c-drag*s)*this.vx-k*s*this.x
        this.vy=(c-drag*s)*this.vy-k*s*this.y
        this.x=x
        this.y=y

        // Smooth abrupt changes in the sampled silhouette. Mirroring belongs
        // to the walk cycle, whereas the strike vector is in world space.
        const blend=1-Math.exp(-step*32)
        this.lastX+=(art.x-this.lastX)*blend
        this.lastAngle+=(art.angle-this.lastAngle)*blend
        const mix=Math.min(1, (.29-this.age)/.095)
        const offset=(this.lastX-art.x)*head.scaleX
        const turn=(this.lastAngle-art.angle)*head.scaleX
        this.vowAge+=step
        const t=this.vowAge
        const recoil=t<.12 ? 7*Math.sin(Math.PI*t/.12) :
            t<.22 ? -1.7*Math.sin(Math.PI*(t-.12)/.10) : 0
        head.setPosition(this.baseX+mix*(offset+x+recoil*this.vowX),this.baseY+mix*(y+recoil*this.vowY))
        head.angle=this.baseAngle+mix*(turn-x*.93)
        return true
    }

    clear () {
        if (!cc.isValid(this.head,true)) return
        this.head.setPosition(this.baseX,this.baseY)
        this.head.angle=this.baseAngle
    }
}
