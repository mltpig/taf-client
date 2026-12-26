import {box} from "./BrushUi"
import {idleActor,PaperActor} from "./HuntPaper"
import {tables} from "./ModuTables"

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

@cc._decorator.ccclass
export default class ShanhaiArt extends cc.Component {
    sheet:cc.Texture2D
    filmId=0
    private actor:PaperActor
    private frame:cc.SpriteFrame
    private time=0

    static async raidPreview(parent:cc.Node,bossId:number){
        const species=Object.keys(films).map(Number).find(k=>films[k]===-bossId)
        if(species===undefined)throw new Error("Missing raid preview "+bossId)
        await this.draw(parent,-species-1,bossId===1||bossId===6?249:302,true)
    }

    static draw(parent:cc.Node,id:number,height:number,thumbnail=false,battle=false){
        const holder=box(parent,"stance"+id,0,0,1,1)
        const art=holder.addComponent(ShanhaiArt)
        return Promise.all([art.load(id,height,thumbnail,battle),
            battle&&crops[-id-1]?art.loadAction(-id):undefined])
    }

    private loadAction(species:number){
        return new Promise<void>((resolve,reject)=>{
            cc.resources.load<cc.Texture2D>("inkOriginals/shanhaiCast/"+species,cc.Texture2D,(err,texture)=>{
                if(err||!texture)return reject(err||new Error("Missing beast action "+species))
                if(cc.isValid(this,true)){
                    texture.addRef()
                    this.sheet=texture
                }
                resolve()
            })
        })
    }

    private async load(id:number,height:number,thumbnail:boolean,battle:boolean){
        const index=-id-1,crop=crops[index]
        const film=crop?0:id>0?id:films[index]
        if(crop||thumbnail){
            // The directory shows every boss at once. One first-frame PNG
            // per existing model keeps all its animation pages off that screen.
            const sheet=index<9?"":index<15?"2":index<21?"3":"4"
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
            s.spriteFrame=this.frame
        }else{
            this.filmId=film
            const actor=await idleActor(this.node,film,height,battle)
            if(!actor)return
            if(!cc.isValid(this,true)){actor.dispose();return}
            this.actor=actor
            actor.node.y=0
            this.time=Math.abs(id)*137
        }
    }

    update(dt:number){
        if(!this.actor)return
        const ms=tables.stage[0].breathMs
        this.time=(this.time+dt*1000)%ms
        this.actor.sample("breath",this.time/ms)
    }
    onDestroy(){
        this.sheet?.decRef()
        this.actor?.dispose()
        this.frame?.destroy()
    }
}
