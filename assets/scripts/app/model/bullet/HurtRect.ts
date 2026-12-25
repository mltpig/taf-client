import CCAnimation from "../../../framework/creator/CCAnimation";
import { UI_ZORDER } from "../../../framework/utils/Enumer";
import Contants from "../../other/Contants";
import { HURTBUFFTYPE, STATETYPE } from "../../other/FightEnum";
import GameUtils from "../../other/GameUtils";
import { DS, spliceByValue } from "../../other/Global";
import ActorBase from "../ActorBase";
import UnitBase from "../UnitBase";
import InkTheatre from "../InkTheatre";

/**
 * 范围伤害
 * todo 对象池
 */
 const {ccclass, menu, property} = cc._decorator;

// Overlapping gardens and quick re-entry share a cooldown on each monster.
// The battle clock stops on pause. A recycled actor starts with a new uid.
const gardens = [0, 1].map(()=>new WeakMap<ActorBase, {uid: string, next: number}>())

 @ccclass
 export default class HurtRect extends UnitBase {
    public inkFinal = false
    public fight: ATTRDATA;
    public bAttr: BULLETDATA;
    private list: Array<ActorBase> = [];
    private hurtTime: Array<number>;
    private timer: number = 0;
    private hurtBuff: Array<number> = [];
    private attacker: ActorBase;
    private downEffect: cc.Node;
    private upEffect: cc.Node;
    private inkSize: number[];
    private flowerInterval = 0
    private endTimer: number;   // 结束时间

    setData (data: HURTRECTDATA & {origin?:cc.Node}) {
      this.fight = data.fight
      this.bAttr = data.bAttr
      this.hurtTime = JSON.parse(this.bAttr.hurtTime)
      this.flowerInterval = +this.bAttr.id % 900000000 === 100252 ? JSON.parse(this.bAttr.extra)[0] : 0
      this.hurtBuff = JSON.parse(this.bAttr.hurtBuff)
      this.endTimer = this.bAttr.effectDelay + this.hurtTime[this.hurtTime.length-1]
      this.endTimer = this.endTimer > 0.1 ? this.endTimer : 0.1
      this.attacker = this.fm.getHeroByid(this.fight.uid);

      let size = JSON.parse(this.bAttr.hurtRect)
      this.inkSize = size
      let collider;
      if (size[1]) {
         collider = this.node.addComponent(cc.BoxCollider)
         collider.size = cc.size(size[0], size[1])
      } else {
         collider = this.node.addComponent(cc.CircleCollider)
         collider.radius = size[0]
      }
      
      if (!this.fm.ink.field(+this.bAttr.id, this.node, size[0], this.hurtTime[0], this.endTimer, +this.bAttr.atk > 0)) {
          this.addhitUpEffect(this.bAttr.hitUpEffect)
      }
      if (this.fm.ink.visible)
          InkTheatre.cue(this.fm.ink,+this.bAttr.id,'field',this.node,
              +this.bAttr.id % 900000000 === 100022 ? data.origin : null,
              this.hurtTime[0] || 0,size[0],size[1])
      this.addHitDownEffect(this.bAttr.hitDownEffect)
    }

    // 上层特效
    addhitUpEffect (res: string) {
      if (parseInt(res) == 0) { return }

      this.upEffect = new cc.Node()
      this.upEffect.setPosition(this.node.x, this.node.y)
      this.fm.pveScene.canvas.addChild(this.upEffect, UI_ZORDER.hitUpZoder)

      let effect = this.upEffect.addComponent(CCAnimation)
      this.fm.playEffect(effect, "hitEffect/", res, cc.WrapMode.Loop)
    }

    // 下层特效
    addHitDownEffect (res: string) {
      if (parseInt(res) == 0) { return }

      this.downEffect = new cc.Node()
      this.downEffect.setPosition(this.node.x, this.node.y)
      this.fm.pveScene.canvas.addChild(this.downEffect, UI_ZORDER.hitDownZoder)

      let effect = this.downEffect.addComponent(CCAnimation)
      this.fm.playEffect(effect, "hitEffect/", res, cc.WrapMode.Loop)
    }

    update2 (dt: number) {
      super.update2(dt)

      if (this.flowerInterval) {
          const age = this.timer + 1e-6
          if (age >= this.endTimer) this.state = STATETYPE.finish
          else if (age >= this.hurtTime[0]) this.bloom()
          this.timer += dt
          return
      }

      // The hammer's 1.15 s wind-up is exactly 23 combat steps.
      const now = +this.bAttr.id % 900000000 === 100022 ? this.timer + 1e-6 : this.timer
      for (let i = 0; i < this.hurtTime.length; i++) {
          const element = this.hurtTime[i];
          if (now > element) {
              this.addHurt()
              this.hurtTime.splice(i,1)
              i--;
          }
      }

      if (this.timer > this.endTimer) {
          this.state = STATETYPE.finish
      }
      this.timer = this.timer + dt
    }

    private bloom () {
      const now = DS(this.fm.timer)
      const r = this.inkSize[0]
      const pollen = gardens[this.fight.inkDouble ? 1 : 0]
      let first = true
      for (const unit of this.list) {
          if (!unit || unit.isDead || !unit.node.activeInHierarchy) continue
          const mark = pollen.get(unit)
          if (mark && mark.uid === unit.uid && now + 1e-6 < mark.next) continue
          const dx = unit.node.x - this.node.x, dy = unit.node.y - this.node.y
          if (dx*dx + dy*dy > r*r || !GameUtils.checkTargetAttack(this.bAttr, unit)) continue
          pollen.set(unit, {uid:unit.uid, next:now + this.flowerInterval})
          if (first) {
              this.fm.ink.pulse(+this.bAttr.id, this.node, false, false, this.inkFinal)
              first = false
          }
          unit._hurtDeal.addHurt(this.bAttr, this.fight, 90)
      }
    }

    onCollisionEnter (other, self) {
      let unit: ActorBase = other.node.getComponent(ActorBase)
      this.list.push(unit)
    }

    onCollisionExit (other, self) {
      let unit: ActorBase = other.node.getComponent(ActorBase)
      spliceByValue(this.list, unit)
    }

    addHurt () {
      const id = +this.bAttr.id
      if (this.fm.ink.visible) InkTheatre.cue(this.fm.ink,id,'pulse',this.node,null,0,this.inkSize[0],this.inkSize[1])
      this.fm.ink.pulse(id, this.node, this.hurtTime.length === 1,
          id === 100021 && this.attacker && this.attacker.inkRapid(), this.inkFinal)
      let targets: Array<ActorBase> = []
      for (let i = 0; i < this.list.length; i++) {
         if (GameUtils.checkTargetAttack(this.bAttr, this.list[i])) {
            targets.push(this.list[i])
            const p = this.list[i].node
            const direction = id % 900000000 === 100022 ? Math.atan2(p.y-this.node.y,p.x-this.node.x)*180/Math.PI :
                id === 100012 || id === 100192 || id === 100102 || id === 100101 ? -90 :
                id === 100021 || (p.x === this.node.x && p.y === this.node.y) ? undefined :
                Math.atan2(p.y-this.node.y, p.x-this.node.x) * 180 / Math.PI
            this.list[i]._hurtDeal.addHurt(this.bAttr, this.fight, direction)
         }
      }
      this.checkHurtBuff(targets)
    }

    checkHurtBuff (targets: Array<ActorBase>) {
      if (!this.attacker || this.fight.inkDouble) { return }

      if (this.hurtBuff[0]) {
        switch (this.hurtBuff[0]) {
          case HURTBUFFTYPE.num:
            if (this.hurtBuff[2] <= targets.length) {
              this.attacker._buffs.addBuff(this.hurtBuff[1].toString(), this.fight, this.bAttr)
            }
            break;
          default:
            break;
        }
      }
    }
    
    inkOpacity (alpha: number) {
        if (this.upEffect) this.upEffect.opacity = alpha
        if (this.downEffect) this.downEffect.opacity = alpha
    }

    pauseEffect () {
        if (this.upEffect && this.upEffect.isValid) {
            this.upEffect.getComponent(CCAnimation).pause()
        }
        if (this.downEffect && this.downEffect.isValid) {
            this.downEffect.getComponent(CCAnimation).pause()
        }
    }

    resumeEffect () {
        if (this.upEffect && this.upEffect.isValid) {
            this.upEffect.getComponent(CCAnimation).resume()
        }
        if (this.downEffect && this.downEffect.isValid) {
            this.downEffect.getComponent(CCAnimation).resume()
        }
    }

    clear () {
        this.node.destroy()
        if (this.upEffect && this.upEffect.isValid) {
            this.upEffect.destroy()
        }
        if (this.downEffect && this.downEffect.isValid) {
            this.downEffect.destroy()
        }
    }
 }
