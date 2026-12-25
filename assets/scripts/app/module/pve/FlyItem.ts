import type ActorBase from "../../model/ActorBase"

const {ccclass, property} = cc._decorator
const spacing = .112
const life = .72

// One independent ink trail per hit, driven by the combat clock.
@ccclass
export default class FlyItem extends cc.Component {
    @property(cc.Font) hurtFont: cc.Font = null
    @property(cc.Font) critFont: cc.Font = null
    private label: cc.Label
    private waiting: ActorBase
    private lane: number
    private drift: number
    private startSpread: number
    private row: number
    private lift: number
    private below: boolean
    owner: string
    age: number
    crit: boolean
    x: number
    y: number

    onLoad () {
        this.label = this.node.getChildByName("numTxt").getComponent(cc.Label)
    }

    show (word:string, crit:boolean, pos:{x:number,y:number,immediate?:boolean}, target:ActorBase, previous:FlyItem, ceiling:number) {
        const size=crit ? 25 : 21
        this.label.font = crit ? this.critFont : this.hurtFont
        this.label.fontSize = this.label.lineHeight = size
        this.label.string = word
        this.label.node.scaleX=Math.min(1,44/(size*word.length*39/64))
        this.owner = target?.uid
        this.crit = crit
        this.x = pos.x
        const height = target?.nsize?.height || 0
        this.y = pos.y-height/2
        this.lane=previous ? (previous.lane+1)%3 : 0
        this.drift=this.lane===0 ? 0 : (this.lane===1 ? -1 : 1)*50
        this.below=previous ? previous.below : ceiling-this.y<height+95
        this.lift=this.below ? 8 : height*.78
        // Simultaneous basic hits open into three lanes at once. Keep the
        // staggered paths for spell volleys and reset offsets on pool reuse.
        const crowded=pos.immediate && previous && previous.age<spacing
        this.startSpread=crowded ? .58 : 0
        this.row=crowded ? (previous.row+Number(this.lane===0))%3 : 0
        this.age = !pos.immediate && previous ? Math.min(0,previous.age-(previous.age<-.5 ? .06 : spacing)) : 0
        this.waiting=this.age<0 ? target : null
        this.advance(0)
    }

    advance (dt:number) {
        this.age+=dt
        const m=this.waiting
        if (m) {
            // Snapshot the feet on release so old hits never follow a recycled enemy.
            if (cc.isValid(m,true) && m.uid===this.owner && !m.isDead && m.node?.activeInHierarchy) {
                this.x=m.node.x
                this.y=m.node.y-(m.nsize?.height || 0)/2
                if (this.age>=0) this.waiting=null
            } else this.waiting=null
        }
        const t=Math.max(0,this.age/life)
        if(t>=1)return true
        const u=1-t
        const spread=1-u**8
        const rise=this.row*21+this.lift*spread+152*t
        const lateral=this.startSpread+(1-this.startSpread)*spread
        this.node.setPosition(this.x+this.drift*lateral,this.y+(this.below ? -rise : rise))
        this.node.scale=.44+.68*(1-u*u)
        this.node.opacity=this.age<0 ? 0 : Math.min(255,172+t*1200,u*720)
        return false
    }

    onDisable () { this.waiting=null }
}
