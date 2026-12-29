import {box} from "./BrushUi"
import {idleActor,PaperActor} from "./HuntPaper"
import {tables} from "./ModuTables"
import {portraits,responses} from "./ShanhaiCels"
import {moves} from "./ShanhaiMoves"
import {PaperMesh} from "./PaperMesh"
import {beastPose,lordFrame,strikeFrame} from "./ShanhaiRig"
import type {Attack} from "./DuelService"

// Positive IDs are heroes. Negative IDs here are campaign species, never
// the IDs of the existing raid films. This is only an asset lookup.
const films:Record<number,number>={0:-7,1:-5,4:-1,5:-6,7:-4}
const crops:Record<number,number[]>={
    2:[27,51,587,538],3:[637,52,600,542],
    6:[11,644,614,595],8:[643,632,599,606],
    9:[15,26,481,462],10:[513,28,493,457],11:[1040,18,484,485],
    12:[11,526,501,482],13:[525,534,481,465],14:[1022,528,500,474],
    15:[1,18,497,486],16:[519,38,483,458],17:[1023,5,510,492],
    18:[10,527,483,489],19:[510,527,499,470],20:[1032,534,499,474],
    21:[15,26,384,375],22:[421,19,407,385],23:[843,12,402,397],
    24:[8,432,399,378],25:[422,429,401,380],26:[838,428,409,387],
    27:[12,840,397,398],28:[424,851,397,384],29:[822,836,430,402]
}
// The expansion's cel tables use chapter numbers, unlike the server's
// zero-based roster. Convert only at this boundary.
const pageOf=(chapter:number)=>5+Math.floor((chapter-31)/4)

@cc._decorator.ccclass
export default class ShanhaiArt extends cc.Component {
    sheet:cc.Texture2D
    strike:cc.Texture2D
    beats:cc.Texture2D
    filmId=0
    reaction=0
    private hurt:cc.Texture2D
    private sprite:cc.Sprite
    private poses:cc.SpriteFrame[]=[]
    private height=0
    private actor:PaperActor
    private frame:cc.SpriteFrame
    private time=0
    private chapter=0
    private mesh:PaperMesh
    private routine:string
    private idleFrame=-1
    private normalFrame=-1
    private flinch=0

    static async raidPreview(parent:cc.Node,bossId:number){
        const species=Object.keys(films).map(Number).find(k=>films[k]===-bossId)
        if(species===undefined)throw new Error("Missing raid preview "+bossId)
        await this.draw(parent,-species-1,bossId===1||bossId===6?249:302,true)
    }

    static draw(parent:cc.Node,id:number,height:number,thumbnail=false,battle=false){
        const holder=box(parent,"stance"+id,0,0,1,1)
        const art=holder.addComponent(ShanhaiArt)
        const chapter=-id,extra=battle&&portraits[chapter]
        return Promise.all([art.load(id,height,thumbnail,battle),
            battle&&(crops[chapter-1]||extra)?art.page("Cast/"+chapter,"sheet"):undefined,
            extra?art.page("Hit"+pageOf(chapter),"hurt"):undefined,
            extra&&moves[chapter].insert?art.page("Beats","beats"):undefined,
            extra?art.page("Strike","strike"):undefined])
    }

    private page(path:string,key:"sheet"|"hurt"|"strike"|"beats"){
        return new Promise<void>((resolve,reject)=>{
            cc.resources.load<cc.Texture2D>("inkOriginals/shanhai"+path,cc.Texture2D,(err,texture)=>{
                if(err||!texture)return reject(err||new Error("Missing beast page "+path))
                if(cc.isValid(this,true)){
                    texture.addRef()
                    this[key]=texture
                }
                resolve()
            })
        })
    }

    private async load(id:number,height:number,thumbnail:boolean,battle:boolean){
        const index=-id-1,crop=crops[index]||portraits[-id]
        const film=crop?0:id>0?id:films[index]
        if(crop||thumbnail){
            // The directory shows every boss at once. One first-frame PNG
            // per existing model keeps all its animation pages off that screen.
            const sheet=portraits[-id]?pageOf(-id):index<9?"":index<15?"2":index<21?"3":"4"
            const path=crop?"inkOriginals/shanhai"+sheet:"inkOriginals/idle"+film
            const texture=await new Promise<cc.Texture2D>((resolve,reject)=>{
                cc.resources.load<cc.Texture2D>(path,cc.Texture2D,(err,asset)=>{
                    if(err||!asset)reject(err)
                    else resolve(asset)
                })
            })
            if(!cc.isValid(this,true))return
            const [x,y,w,h]=crop||[0,0,texture.width,texture.height]
            const n=box(this.node,"beast",0,0,height*w/h,height)
            n.setAnchorPoint(.5,0)
            const s=n.addComponent(cc.Sprite)
            s.sizeMode=cc.Sprite.SizeMode.CUSTOM
            this.frame=new cc.SpriteFrame(texture,cc.rect(x,y,w,h))
            texture.addRef()
            s.spriteFrame=this.frame
            this.sprite=s
            this.height=height
            if(crop&&!thumbnail){
                this.chapter=-id
                this.mesh=new PaperMesh(14)
                this.time=Math.abs(id)*137%tables.stage[0].breathMs
                this.idle()
            }
        }else{
            this.filmId=film
            const actor=await idleActor(this.node,film,height,battle)
            if(!actor)return
            if(!cc.isValid(this,true)){actor.dispose();return}
            this.actor=actor
            if(battle&&film<0)this.routine=tables.styles.find(s=>s.id===film).routine[0]
            actor.node.y=0
            this.time=Math.abs(id)*137
        }
    }

    // One scale per row. The second drawing is the fully extended recoil.
    // Catching a blow low must actually shorten the silhouette.
    private stance(pose:number){
        if(!this.hurt||this.reaction===pose)return
        this.reaction=pose
        const row=responses[this.chapter]
        const [x,y,w,h]=pose?row[pose-1]:portraits[this.chapter]
        if(pose&&!this.poses[pose])this.poses[pose]=new cc.SpriteFrame(this.hurt,cc.rect(x,y,w,h))
        const scale=this.height/(pose?row[1][3]:h)
        this.sprite.node.setContentSize(w*scale,h*scale)
        this.sprite.spriteFrame=pose?this.poses[pose]:this.frame
    }

    // Sample the authored 16-pose strike against report time. Keep the
    // interrupted breath phase until recovery, including across hit stops.
    perform(action:Attack|undefined,now:number,hurt:number){
        const frame=action?strikeFrame(action.at,action.hits[0].at,action.end,now):-1
        const flinch=action||this.actor?0:hurt
        if(frame===this.normalFrame&&flinch===this.flinch)return
        this.normalFrame=frame
        this.flinch=flinch
        if(this.actor){
            if(frame<0)return this.idle()
            const {phase,ratio}=lordFrame(frame)
            this.actor.sample(this.routine+phase,ratio)
            return
        }
        // On the later chapters the original outstretched paw/wing is
        // preserved from release through the beginning of the recoil.
        this.stance(frame>=6&&frame<=9?4:flinch)
        if(frame<0&&!flinch)return this.idle(true)
        if(flinch&&this.hurt){
            this.mesh.clear(this.sprite)
            this.sprite.node.setScale(1,1)
            this.sprite.node.angle=0
            return
        }
        this.articulate()
    }

    private articulate(){
        const n=this.sprite.node
        const phase=this.idleFrame/tables.stage[0].restFrames[0]
        const solve=beastPose(this.chapter,n.width/n.height,phase,this.normalFrame,this.flinch)
        if(!this.mesh.apply(this.sprite,solve)){
            // Canvas has no mesh assembler. Keep the foot fixed and follow
            // the same shoulder arc, including the frame on real contact.
            const top={x:0,y:0}
            solve(.5,0,top)
            n.angle=(top.x-.5)*45
            n.scaleY=1-top.y
        }
    }

    private idle(force=false){
        const ratio=this.time/tables.stage[0].breathMs
        if(this.actor)return this.actor.sample("breath",ratio)
        const count=tables.stage[0].restFrames[0]
        const frame=Math.floor(ratio*count)
        if(frame===this.idleFrame&&!force)return
        this.idleFrame=frame
        this.articulate()
    }

    update(dt:number){
        if((!this.actor&&!this.mesh)||this.normalFrame>=0||this.flinch)return
        this.time=(this.time+dt*1000)%tables.stage[0].breathMs
        this.idle()
    }
    onDestroy(){
        this.mesh?.clear(this.sprite)
        this.sheet?.decRef()
        this.strike?.decRef()
        this.beats?.decRef()
        this.poses.forEach(p=>p.destroy())
        this.hurt?.decRef()
        this.actor?.dispose()
        this.frame?.getTexture().decRef()
        this.frame?.destroy()
    }
}
