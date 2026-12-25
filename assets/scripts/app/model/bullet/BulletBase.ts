import {swift} from '../InkRepertoire'
import PlayerManager from "../../manager/PlayerManager"
import CCAnimation from "../../../framework/creator/CCAnimation";
import { NODEPOOLTYPE } from "../../other/FightEnum";
import ActorBase from "../ActorBase";
import UnitBase from "../UnitBase";

/**
 * base
 */
const {ccclass, menu, property} = cc._decorator;

@ccclass
export default class BulletBase extends UnitBase {
    public data: BULLETDATA;
    public target: ActorBase;
    public targetPos: cc.Vec2;
    public realFight: ATTRDATA;
    public hited: boolean = false;
    public attacker: ActorBase;

    public inkFinal = false
    public aniNode: cc.Node;

    onLoad () {
        super.onLoad()
        this.aniNode = this.getNode("aniNode")
        this.dealNodePool()
    }

    // 处理对象池的节点
    dealNodePool () {
        this.node.angle = 0
        this.node.scale = 1

        // 子弹碰撞块
        this.node.removeComponent(cc.BoxCollider)
        this.node.removeComponent(cc.CircleCollider)
    }

    setData (data: BULLETDATA) {
        this.data = data
        
        let size = JSON.parse(data.size)
        
        // 设置最小子弹大小，减少穿透概率
        if (size[1]) {
            size[0] = size[0] < 30 ? 30 : size[0]
            size[1] = size[1] < 30 ? 30 : size[1]
            let collider: cc.BoxCollider = this.node.addComponent(cc.BoxCollider)
            collider.size = cc.size(size[0], size[1])
        } else {
            size[0] = size[0] < 15 ? 15 : size[0]
            let collider: cc.CircleCollider = this.node.addComponent(cc.CircleCollider)
            collider.radius = size[0]
        }

        // 子弹样式
        this.showFlight()
    }

    private frames: cc.SpriteFrame[]
    private rate = 1
    private elapsed = 0
    private tailX: number
    private tailY: number
    private brushed = false

    protected showFlight () {
        this.aniNode.setPosition(0,0)
        this.aniNode.setAnchorPoint(.5,.5)
        this.aniNode.angle = 180 * this.data.res_dir
        this.aniNode.scale = 1
        this.aniNode.opacity = PlayerManager.isForbidEffect ? 0 : 255
        const sprite = this.aniNode.getComponent(cc.Sprite)
        sprite.type = cc.Sprite.Type.SIMPLE
        sprite.sizeMode = cc.Sprite.SizeMode.TRIMMED
        sprite.spriteFrame = null
        // A delayed area or instant wave has a single visual on the
        // stage. Leave the original, invisible simulation node intact.
        const id=+this.data.id%900000000
        if(id===100012||swift.has(id))return
        this.brushed = this.fm.ink.dress(this.data, this.aniNode)
        // Target and velocity are assigned after setData. Never flash a
        // default left-facing image on the first frame of a pooled shot.
        if(this.brushed)this.aniNode.opacity=0
        if (this.brushed || !parseInt(this.data.res)) return
        const [key, rate] = this.data.res.split(",")
        const atlas = this.fm.inkBullets.get(key)
        if (!atlas) return
        this.rate = +rate || 1
        this.frames = atlas.getSpriteFrames()
        sprite.spriteFrame = this.frames[0]
    }

    update2 (dt: number) {
        super.update2(dt)
        this.elapsed += dt
        if (this.frames && this.frames.length > 1) {
            const i = Math.floor(this.elapsed * this.rate * this.frames.length) % this.frames.length
            this.aniNode.getComponent(cc.Sprite).spriteFrame = this.frames[i]
        }
    }
    
    // 设置角度
    setAngle (angle: number) {
        this.node.angle = -angle

        let scaley = Math.abs(angle) >= 90 && Math.abs(angle) <= 270 ? -1 : 1
        this.aniNode.scaleY = scaley
        if (this.elapsed > 0) {
            if (this.brushed) this.aniNode.angle=+this.data.id%900000000===100262?270:180
            if (this.brushed) this.fm.ink.flight(+this.data.id,this.node,this.node.angle+180,this.elapsed,this.aniNode)
            const x = this.node.x, y = this.node.y
            const dx = x-this.tailX, dy = y-this.tailY
            const gap = this.brushed ? 19 : 37
            if (dx*dx+dy*dy >= gap*gap) {
                if ((this.brushed || this.frames) && !this.fm.ink.tide.handDrawn(this.aniNode)) {
                    this.fm.ink.trail(+this.data.id, this.node, this.node.angle+180, dx, dy)
                }
                this.tailX=x
                this.tailY=y
            }
        }
    }

    setAttacker (attacker: ActorBase) {
        this.attacker = attacker
    }
    
    setStartPos (pos: cc.Vec2) {
        this.node.setPosition(pos)
        this.tailX=pos.x
        this.tailY=pos.y
    }

    setTarget (target: ActorBase) {
        this.target = target
        this.setTargetPos(cc.v2(target.node.x, target.node.y))
    }
    
    setTargetPos (pos: cc.Vec2) {
        this.targetPos = pos
    }

    setRealFight (realFight: ATTRDATA) {
        this.realFight = realFight
    }

    bulletStart () {
    }

    bulletEnd () {
    }

    // 检测存在范围伤害
    checkHurtRect (pos: cc.Vec2) {
        let size: Array<number> = JSON.parse(this.data.hurtRect)
        if (size.length == 0) { return }

        const field = {
            pos: pos,
            fight: this.realFight,
            bAttr: this.data,
            origin: this.node
        }
        const area = this.fm.pveScene.createHurtRects(field)
        area.inkFinal = this.inkFinal
    }
    
    onCollisionEnter (other, self) {
    }

    pauseEffect () {
        this.aniNode.getComponent(CCAnimation).pause()
    }

    resumeEffect () {
        this.aniNode.getComponent(CCAnimation).resume()
    }

    clear () {
        this.fm.ink.tide.release(this.aniNode)
        this.fm.ink.blade.release(this.aniNode)
        this.aniNode.getComponent(CCAnimation).clear()
        this.node.removeComponent(this)
        this.fm.putPool(NODEPOOLTYPE.bullet, this.node)
    }
}
