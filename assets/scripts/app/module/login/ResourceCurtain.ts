import { ferryBoat } from "../main/HomeUi"
import { box, picture, surface, text, theme } from "../pve/BrushUi"

type CurtainCopy={title:string,hint:string,unit:string,failed:string}
const span=800

/** Shares the login scene's artwork. Only completed requests advance the bar. */
export class ResourceCurtain {
    private root:cc.Node
    private backdrop:cc.Node
    private sky:cc.Node
    private layout:cc.Node
    private fill:cc.Node
    private marker:cc.Node
    private stage:cc.Label
    private count:cc.Label
    private percent:cc.Label

    constructor(private parent:cc.Node, private copy:CurtainCopy){
        const root=this.root=box(parent,"resourceCurtain",0,0,parent.width,parent.height)
        root.zIndex=500
        root.addComponent(cc.BlockInputEvents)
        this.backdrop=surface(root,0,0,1440,720,theme.deep,0)
        this.sky=picture(root,"moonFerry",0,0,1440,720)
        this.sky.opacity=137
        const panel=this.layout=box(root,"crossing",0,0,960,720)
        const title=text(panel,copy.title,0,183,384,144,theme.gold)
        const brush=cc.resources.get("inkStage/MoDuBrush",cc.Font)
        if(brush)title.font=brush as cc.Font
        for(const side of [-1,1]){
            surface(panel,side*254,183,141,2,theme.line,0)
            surface(panel,side*178,183,10,10,theme.gold,0).angle=45
        }
        const boat=ferryBoat(panel,0,-24)
        cc.tween(boat).repeatForever(cc.tween()
            .to(2.2,{y:-17},{easing:"sineInOut"})
            .to(2.2,{y:-24},{easing:"sineInOut"})).start()

        const track=box(panel,"track",0,-219,span,12)
        surface(track,0,0,span+12,14,theme.line,0)
        surface(track,0,0,span+8,10,theme.deep,0)
        this.fill=box(track,"fill",-span/2,0,span,6)
        surface(this.fill,span/2,0,span,6,theme.gold,0)
        this.marker=box(track,"lantern",0,0,24,24)
        const halo=surface(this.marker,0,0,20,20,theme.gold,0,undefined,94)
        halo.angle=45
        surface(this.marker,0,0,12,12,theme.white,0).angle=45
        cc.tween(halo).repeatForever(cc.tween()
            .to(.7,{scale:1.4,opacity:100}).to(.7,{scale:1,opacity:255})).start()

        this.stage=text(track,"",-225,49,350,30,theme.ink,true,true)
        this.stage.node.name="stageText"
        this.count=text(track,"",121,49,310,25,theme.pale)
        this.count.horizontalAlign=cc.Label.HorizontalAlign.RIGHT
        this.count.node.name="countText"
        this.percent=text(track,"",345,49,110,32,theme.gold,true)
        this.percent.horizontalAlign=cc.Label.HorizontalAlign.RIGHT
        this.percent.node.name="progressText"
        text(track,copy.hint,0,-55,900,25,theme.pale)
        this.update("",0,0,0)
        this.fit()
        parent.on(cc.Node.EventType.SIZE_CHANGED,this.fit,this)
    }

    private fit(){
        const {width,height}=this.parent
        this.root.setContentSize(width,height)
        this.backdrop.setScale(width/1440,height/720)
        const cover=Math.max(width,height*2)
        this.sky.setContentSize(cover,cover/2)
        this.layout.setScale(Math.min(width/960,height/720))
    }

    update(stage:string,done:number,total:number,failed:number){
        if(!cc.isValid(this.root,true))return
        const n=Math.max(0,Math.min(done,total))
        const ratio=total>0?n/total:0
        this.stage.string=stage
        this.percent.string=(total>0?Math.floor(100*n/total):0)+"%"
        this.count.string=total>0?n+" / "+total+" "+this.copy.unit+
            (failed>0?"  ·  "+failed+this.copy.unit+this.copy.failed:""):""
        this.fill.scaleX=ratio
        this.marker.x=(ratio-.5)*span
    }

    close(){
        if(!cc.isValid(this.root,true))return
        if(cc.isValid(this.parent,true))this.parent.off(cc.Node.EventType.SIZE_CHANGED,this.fit,this)
        this.root.active=false
        this.root.destroy()
    }
}
