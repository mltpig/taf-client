import TowerFigure from "./hero/TowerFigure"

export type InkHand = dragonBones.ArmatureDisplay | TowerFigure

export function windHand(actor:cc.Node,seconds:number){
    actor.getChildByName("headIcon")?.getChildByName("inkRig")?.getComponent(TowerFigure)?.wind(seconds)
}

// The visible hand lives on the turned skin, not on the idle silhouette.
// The battle has already waited out actTime. Sample the release pose now
// without advancing the simulation, any other armature or the hit clock.
export function raiseHand(actor: cc.Node): InkHand {
    const rig = actor.getChildByName("headIcon")?.getChildByName("inkRig")
    const handoff = rig?.getComponent(TowerFigure)?.release()
    if (handoff) return handoff
    const display = rig?.getComponentInChildren(dragonBones.ArmatureDisplay)
    const arm: dragonBones.Armature = display?.armature()
    const state = arm?.animation.lastAnimationState
    const hand = arm?.getSlot("turnHand")
    if (!state || !hand) return
    // An active ultimate may already be using this arm. Never rewind it.
    if (state.name !== "strike" && state.name !== "returnCut" && state.name !== "cast") return
    const fps = arm.armatureData.frameRate
    if (!fps) return
    const elapsed = state.currentTime * fps
    if (elapsed < 2 && (!state.isFadeComplete || hand.displayIndex < 0)) {
        // A tiny margin avoids rounding a slot change down by one frame.
        arm.advanceTime((2.001 - elapsed) / fps)
    }
    // Support costumes use their cast action, with a longer opening.
    if (state.name === "cast" && hand.displayIndex < 0 && elapsed < 4) {
        for (let i=0; i<2 && hand.displayIndex<0; ++i) arm.advanceTime(1.001 / fps)
    }
    return hand.displayIndex >= 0 ? display : undefined
}

// The prop pivot is the grip (fingertips for unarmed characters).
// CCSlot already converts DragonBones to the engine's Y-up coordinates.
const keys = ["v0_Prop","v1_Prop","v2_Prop"]
const local = cc.v2(), world = cc.v2()
export function gripPosition(display: InkHand, plane: cc.Node) {
    if (!cc.isValid(display,true) || !display.node?.activeInHierarchy) return
    if ("grip" in display) return display.grip(plane)
    const arm: dragonBones.Armature = display.armature()
    const index = arm?.getSlot("turnHand")?.displayIndex
    if (!(index >= 0)) return
    const pin = arm.getBone(keys[index])?.globalTransformMatrix
    if (!pin) return
    local.x = pin.tx
    local.y = pin.ty
    display.node.convertToWorldSpaceAR(local,world)
    return plane.convertToNodeSpaceAR(world,local)
}
