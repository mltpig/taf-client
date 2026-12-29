// Project a settled game report onto the same two transparent planes used by
// scripts/combat11/field. Timing and outcomes belong to the report, not Cocos.
import type {BattleAction, BattleHit} from "./JadeService"
import {fieldArt, fieldData} from "./CinemaFieldArt"
import {tables} from "./ModuTables"
import {skillFx,skillFocus} from "./SkillFx"
import CinemaCurrent from "./CinemaCurrent"

// The nearest duel seat is at y=-221, 541 px below the plane origin.
// Give its brush marks and awakening strokes room below the feet.
const W=1280,H=632
type Seat={unit:{id:number},height:number,foot:cc.Vec2,hp:number,face:number}
type Point={id:number,x:number,y:number,height:number}
type DrawCast=(view:any,front:boolean)=>void
const gains=["act","guard","crit","rage","heal","focus","danger"]
const kinds:Record<string,string>={
    drain:"drain",herb:"heal",spring:"heal",shield:"shield",light:"status",extinguish:"status"
}

// The canvas remains the sprite's image for its whole lifetime. Only the pixels
// change. In Canvas mode the image is already live and needs no GPU upload.
class Plane {
    private canvas=document.createElement("canvas")
    private ctx:CanvasRenderingContext2D
    private sprite:cc.Sprite
    private frame:cc.SpriteFrame
    private texture:cc.Texture2D
    constructor(root:cc.Node,z:number,width:number,height:number){
        this.canvas.width=width
        this.canvas.height=height
        this.ctx=this.canvas.getContext("2d")
        if(!this.ctx||!this.ctx.ellipse)throw Error("Canvas 2D unavailable")
        const node=new cc.Node("cinemaField")
        node.active=false
        node.parent=root
        node.zIndex=z
        node.setAnchorPoint(0,1)
        this.sprite=node.addComponent(cc.Sprite)
        this.sprite.sizeMode=cc.Sprite.SizeMode.CUSTOM
        node.setContentSize(width,height)
    }
    hide(){this.sprite.node.active=false}
    render(view:any,front:boolean,drawCast:DrawCast,x:number,y:number,left=0,top=0){
        const {canvas,ctx,sprite}=this
        ctx.setTransform(1,0,0,1,0,0)
        ctx.clearRect(0,0,canvas.width,canvas.height)
        ctx.translate(-left,-top)
        view.c=ctx
        if(front)fieldArt.foreground(view)
        else fieldArt.background(view)
        // Attenuate the finished field once. Multiplying individual strokes
        // leaves overlapping motifs bright enough to compete with a strike.
        if(view.fieldGain<1){
            ctx.save()
            ctx.globalCompositeOperation="destination-in"
            ctx.globalAlpha=view.fieldGain
            ctx.fillStyle="#000"
            ctx.fillRect(left,top,canvas.width,canvas.height)
            ctx.restore()
        }
        if(drawCast)drawCast(view,front)
        if(!this.texture){
            this.texture=new cc.Texture2D()
            this.texture.initWithElement(canvas)
            // initWithElement marks small canvases as atlas candidates.
            this.texture.packable=false
            if(!this.texture.loaded)throw Error("Canvas texture unavailable")
            this.frame=new cc.SpriteFrame(this.texture)
            sprite.spriteFrame=this.frame
        }else if(cc.game.renderType!==cc.game.RENDER_TYPE_CANVAS){
            // Match initWithElement. On WebGL the default update for an HTML
            // canvas flips Y, unlike the first upload. The typings omit flipY.
            this.texture.update({image:canvas,flipY:false,premultiplyAlpha:false} as any)
        }
        sprite.node.setPosition(x+left,y-top)
        sprite.node.active=true
    }
    dispose(){
        if(cc.isValid(this.sprite,true)){
            this.sprite.spriteFrame=null
            this.sprite.node.destroy()
        }
        this.frame?.destroy()
        this.texture?.destroy()
        this.canvas.width=this.canvas.height=0
    }
}

// The server uses signed IDs for teams. Cinema signs describe the on-screen
// side instead. Mirror heroes, hits, gain sides and feedback as a single unit.
function event(e:BattleAction,dir:number){
    const {frame,at,end,kind}=e
    const hits=e.hits.map(h=>({...h,target:h.target*dir}))
    const changes=(frame.changes||[]).map(c=>({...c,source:c.source*dir,target:c.target*dir,
        side:dir>0?c.side:1-c.side}))
    const effects=changes.filter(c=>!gains.includes(c.reason)).map(c=>({...c,
        at:end,field:c.reason!=="herb",kind:kinds[c.reason]||"damage",amount:Math.abs(c.amount)}))
    return {hero:e.hero*dir,target:e.target*dir,at,end,kind,hits,effects,
        gains:changes.filter(c=>gains.includes(c.reason))}
}
type Action=ReturnType<typeof event>

export default class CinemaField {
    private x:number
    private y:number
    private dir:number
    private mediums=[0,0]
    private party:Record<number,Point>={}
    private state:Record<number,{hp:number}>={}
    private current:Action
    private recent:Action[]=[]
    private charge=[0,0]
    private open=[false,false]
    private opened:number[]=[]
    private back:Plane
    private front:Plane
    private local:Plane[]=[]
    private river:CinemaCurrent
    private last=-1
    get ready(){return this.available}
    private available=typeof document!=="undefined"&&typeof Path2D!=="undefined"

    constructor(private root:cc.Node,private team:Seat[],private ground:number,private top:number,
                private drawCast?:DrawCast,abyss=false){
        this.x=-W/2-(abyss?218:0)
        this.y=abyss?295:320
        this.dir=team[0].unit.id*team[0].face<0?-1:1
        for(const seat of team){
            const id=this.dir*seat.unit.id
            this.party[id]={id,x:0,y:0,height:seat.height}
            this.state[id]={hp:seat.hp}
            if(fieldData.themes[Math.abs(id)])this.mediums[Number(id<0)]=id
        }
    }
    private hide(){
        this.last=-1
        this.front?.hide()
        this.back?.hide()
        this.river?.hide()
        this.local.forEach(layer=>layer.hide())
    }
    reset(){
        this.current=undefined
        this.recent=[]
        this.opened=[]
        this.charge=[0,0]
        this.open=[false,false]
        this.hide()
    }
    begin(e:BattleAction){
        const frame=e.frame
        if(!frame||!this.available)return
        this.last=-1
        this.current=event(e,this.dir)
        this.opened=[]
        this.open=this.mediums.map(id=>!!id&&!!frame.active?.includes(this.dir*id))
        if(frame.previousValue)this.charge=this.pair(frame.previousValue)
    }
    finish(e:BattleAction){
        if(!e.frame||!this.available)return
        this.last=-1
        this.recent=this.recent.filter(a=>a.end>e.end-600)
        this.recent.push(this.current||event(e,this.dir))
        this.current=undefined
        this.charge=this.pair(e.frame.value)
        this.opened=(e.frame.opened||[]).map(id=>id*this.dir)
    }
    private pair(values:number[]){return this.dir>0?values:[values[1],values[0]]}

    private sample(ms:number){
        const tail=this.recent[this.recent.length-1]
        const feedback:Action["effects"]=[]
        for(const a of this.recent)if(ms>=a.end&&ms-a.end<600)feedback.push(...a.effects)
        const open=this.open.slice()
        let e:Action|{kind:"awaken",hero:number,target:number,at:number,end:number,hits:BattleHit[]}=this.current
        let prev=tail
        // Multiple owners can awaken at one action boundary. The second
        // expansion starts at zero, while the first stays fully open.
        const span=tables.channel[0].openMs
        for(let i=0;i<this.opened.length;i++){
            const id=this.opened[i],at=tail.end+i*span
            if(ms<at)break
            if(ms<at+span){
                e={kind:"awaken",hero:id,target:id,at,end:at+span,hits:[]}
                break
            }
            open[Number(id<0)]=true
            prev=undefined
        }
        const ratio=e?Math.max(0,Math.min(1,(ms-e.at)/(e.end-e.at))):1
        const f={e:e||tail,done:!e,ratio,prev,open,charge:this.charge,state:this.state,feedback,contacts:{}}
        for(const seat of this.team){
            const id=seat.unit.id*this.dir,p=this.party[id]
            p.x=seat.foot.x-this.x
            p.y=this.y-seat.foot.y
            this.state[id].hp=seat.hp
        }
        const fieldGain=e?.kind==="ultimate"
            ?1-(1-skillFx(e.hero).fieldGain)*skillFocus(e,ms):1
        if(e?.kind==="ultimate"&&Math.abs(e.hero)===10034&&!this.river)
            this.river=new CinemaCurrent(this.root,this.x,this.y,this.ground,this.top)
        return {W,H,ms,f,river:this.river,fieldGain,party:this.party,battle:{mediums:this.mediums,events:this.recent},
            cfg:tables,data:fieldData,intensity:2}
    }

    // Prior to awakening only the charge ring follows each owner. Avoid uploading
    // two full stage textures until a transformation, field or cast needs them.
    private gather(view:ReturnType<CinemaField["sample"]>){
        this.front?.hide()
        this.back?.hide()
        this.mediums.forEach((id,side)=>{
            if(!id||!this.state[id].hp||!this.charge[side]){
                this.local[side]?.hide()
                return
            }
            const p=this.party[id]
            const layer=this.local[side]||(this.local[side]=new Plane(this.root,this.ground,256,280))
            layer.render(view,false,null,this.x,this.y,Math.round(p.x)-128,Math.round(p.y)-148)
        })
    }
    paint(now:number,enabled:boolean){
        if(!this.available)return false
        if(!enabled||(!this.current&&!this.recent.length)){
            this.hide()
            return true
        }
        if(now===this.last)return true
        this.last=now
        try{
            const view=this.sample(now)
            const {e,done,open,feedback}=view.f
            const normal=e.kind==="normal"&&e.hits.length&&now>=e.at+(e.hits[0].at-e.at)*.45
            const cast=this.drawCast&&(!done&&(e.kind==="ultimate"||normal)&&this.mediums.includes(e.hero)||feedback.length)
            if(!cast&&!open.some(Boolean)&&e.kind!=="awaken")this.gather(view)
            else{
                this.local.forEach(layer=>layer.hide())
                if(!this.back)this.back=new Plane(this.root,this.ground,W,H)
                if(!this.front)this.front=new Plane(this.root,this.top,W,H)
                this.back.render(view,false,cast?this.drawCast:null,this.x,this.y)
                this.front.render(view,true,cast?this.drawCast:null,this.x,this.y)
            }
            this.river?.finishFrame()
            return true
        }catch(error){
            cc.warn("Using sprite field effects",error)
            this.dispose()
            return false
        }
    }
    dispose(){
        this.available=false
        this.river?.dispose()
        this.river=undefined
        this.back?.dispose()
        this.front?.dispose()
        this.back=this.front=undefined
        this.local.forEach(layer=>layer.dispose())
        this.local=[]
    }
}
