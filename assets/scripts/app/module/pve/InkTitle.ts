// The sheet follows the IDs in ascending order in inscriptions.cjs. Use
// one sprite per stage, never a new texture or a timed tween per hit.
import {box} from "./BrushUi"
import {tables} from "./ModuTables"
import type {BattleAction} from "./JadeService"

const clamp=(x:number)=>Math.max(0,Math.min(1,x))
export default class InkTitle {
    private sprite:cc.Sprite
    private frames=new Map<number,cc.SpriteFrame>()
    private page:cc.Texture2D
    constructor(root:cc.Node,z:number,private abyss=false){
        if(cc.Sprite?.Type?.FILLED==null)return
        const page=cc.resources.get<cc.Texture2D>("inkFx/inscriptions",cc.Texture2D)
        if(!page?.loaded)return
        this.page=page
        const node=box(root,"inkTitle",0,0,74,241)
        node.active=false
        node.zIndex=z
        const sprite=this.sprite=node.addComponent(cc.Sprite)
        sprite.sizeMode=cc.Sprite.SizeMode.CUSTOM
        sprite.type=cc.Sprite.Type.FILLED
        sprite.fillType=cc.Sprite.FillType.VERTICAL
        sprite.fillStart=1
    }
    paint(e:BattleAction,now:number,face:number){
        if(!this.sprite)return false
        const node=this.sprite.node
        if(!e||e.kind!=="ultimate"||!e.hits.length||now<e.at||now>=e.end){
            node.active=false
            return false
        }
        const id=Math.abs(e.hero)
        let frame=this.frames.get(id)
        if(!frame){
            if(!tables.medium.some(u=>u.id===id)){node.active=false;return false}
            const slot=tables.medium.filter(u=>u.id<id).length
            frame=new cc.SpriteFrame(this.page,cc.rect(slot*168,0,168,546))
            this.frames.set(id,frame)
        }
        const first=e.hits[0].at,last=e.hits[e.hits.length-1].at
        const reveal=1-(1-clamp((now-e.at)/Math.max(1,(first-e.at)*.62)))**3
        const t=clamp((Math.min(last+155,e.end)-now)/165)
        const strength=(.96-.31*clamp((now-first+60)/145))*t*t*(3-2*t)
        node.active=reveal*strength>.001
        if(node.active){
            if(this.sprite.spriteFrame!==frame)this.sprite.spriteFrame=frame
            this.sprite.fillRange=-reveal
            const scale=this.abyss?Math.min(cc.winSize.width/1440,cc.winSize.height/720):1
            node.scale=scale
            node.opacity=Math.round(255*strength)
            // Keep the strokes upright when the combatants swap sides.
            const x=this.abyss?-638:face>0?-511:579
            node.setPosition(x*scale,(72+12*reveal)*scale)
        }
        return true
    }
    dispose(){
        if(cc.isValid(this.sprite,true)){
            this.sprite.spriteFrame=null
            this.sprite.node.destroy()
        }
        this.frames.forEach(f=>f.destroy())
        this.frames.clear()
    }
}
