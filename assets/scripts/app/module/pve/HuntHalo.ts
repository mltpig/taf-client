import {box} from "./BrushUi"

// Atlas order in scripts/jade-halos.cjs. The second number is the angular
// velocity in degrees per second. A seal drifts, a fire wheel spins.
const halos:Record<number,[number,number]>={
    10001:[0,14],10002:[1,-8],10003:[2,47],10004:[3,-21],10006:[4,94],
    10007:[5,-62],10009:[6,6],10010:[7,-16],10011:[8,38],10017:[9,-29],
    10018:[10,36],10019:[11,-12],10021:[12,17],10023:[13,-9],10024:[14,26],
    10025:[15,-21],10027:[16,12],10029:[17,-54],10030:[18,9]
}
const smooth=(n:number)=>{const k=Math.min(1,Math.max(0,n));return k*k*(3-2*k)}

// The paper and its light share a parent and use the same report time.
// A missing or late atlas must never hold up combat or reveal another hero.
export default class HuntHalo {
    readonly root:cc.Node
    readonly ring:cc.Sprite
    private readonly silk:cc.Sprite
    private readonly glints:cc.Sprite[]
    private readonly clips:cc.SpriteFrame[]=[]
    private tex:cc.Texture2D
    private disposed=false
    id=0
    constructor(parent:cc.Node,private enabled=true){
        this.root=box(parent,"heroHalo",0,0,1,1)
        this.root.zIndex=-1
        this.root.active=false
        if(!enabled)return
        const sprite=(name:string)=>{
            const s=box(this.root,name,0,0,1,1).addComponent(cc.Sprite)
            s.sizeMode=cc.Sprite.SizeMode.CUSTOM
            return s
        }
        this.ring=sprite("sigil")
        this.silk=sprite("filament")
        this.glints=[sprite("north"),sprite("south")]
        cc.resources.load<cc.Texture2D>("inkPortrait/heroHalo",cc.Texture2D,(err,tex)=>{
            if(err||!tex||this.disposed||!cc.isValid(this.root,true))return
            tex.addRef()
            this.tex=tex
            this.silk.spriteFrame=this.frame(19)
            this.glints[0].spriteFrame=this.glints[1].spriteFrame=this.frame(20)
        })
    }
    get ready(){return !this.disposed&&(!this.enabled||!!this.tex)}

    private frame(i:number){
        const slot=Math.min(19,i),inset=i===20?300:0,size=i===20?84:i===19?300:384
        return this.clips[i]||(this.clips[i]=new cc.SpriteFrame(this.tex,
            cc.rect(slot%5*384+inset,Math.floor(slot/5)*384+inset,size,size)))
    }

    hide(){
        this.root.active=false
        this.id=0
    }

    paint(id:number,x:number,y:number,radius:number,age:number){
        const style=halos[id]
        if(!style||!this.tex||this.disposed)return this.hide()
        const [cell,speed]=style
        if(this.id!==id){
            this.ring.spriteFrame=this.frame(cell)
            this.id=id
        }
        const enter=smooth((age+(id===10001?225:450))/136)
        const power=smooth((age+290)/215)*(1-smooth((age+20)/185))
        const release=smooth((age+48)/108)
        const root=this.root,r=this.ring.node,s=this.silk.node
        root.active=true
        root.setPosition(x,y)
        root.opacity=Math.round(enter*(186+69*power-36*release))
        const rad=radius*(id===10001?1:.97+.03*enter-.016*power+.018*release)
        const d=rad*384/129
        const rotation=speed*(age*.001+.18*(release-1))
        r.setContentSize(d,d)
        r.angle=rotation
        // The counter-rotating gold wisps catch up to the rim at release.
        s.setContentSize(d*300/384,d*300/384)
        s.angle=-rotation-age*.127+cell*67
        s.opacity=Math.round(86+130*power)
        for(let j=0;j<2;j++){
            const a=cell*.72+age*.0024+release*.73+j*3.35
            const pulse=.5+.5*Math.cos(3.7*a+j)
            const n=this.glints[j].node,side=rad*(.44+.27*pulse+.16*power)
            n.setPosition(rad*Math.cos(a),rad*Math.sin(a))
            n.setContentSize(side,side)
            n.opacity=Math.round(115+106*pulse+34*power)
        }
    }
    dispose(){
        if(this.disposed)return
        this.disposed=true
        if(this.enabled&&cc.isValid(this.root,true)){
            for(const s of [this.ring,this.silk,...this.glints])s.spriteFrame=null
        }
        this.clips.forEach(f=>f.destroy())
        this.clips.length=0
        if(this.tex){this.tex.decRef();this.tex=null}
        if(cc.isValid(this.root,true))this.root.destroy()
    }
}
