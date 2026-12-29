// A single projected strip crosses the paper actors twice. Each triangle is
// submitted on exactly one side of the cast. UVs remain continuous at a split.
import {mediumSheet} from "./HuntPaper"

type Knot={x:number,y:number,nx:number,ny:number,u:number,front:boolean}
type Grid={x:number[],y:number[],u:number[],v:number[],nu:number[],nv:number[],triangles:number[]}
type Sprite=cc.Sprite&{setVertsDirty?:()=>void}
type Sheet={sprite:Sprite,frame:cc.SpriteFrame&{vertices?:Grid},grid:Grid}

// Texture wraps, draw order and time are supplied by the caller. Near
// and far triangles occupy separate slots on either side of the fighters.
export default class CinemaCurrent {
    private sheets:Sheet[]=[]
    private drawn=0
    constructor(private root:cc.Node,private x:number,private y:number,private ground:number,private top:number){}
    private sheet(front:boolean,texture:cc.Texture2D,name:string){
        if(cc.game.renderType!==cc.game.RENDER_TYPE_WEBGL||cc.Sprite.Type.MESH==null||
            !texture?.loaded||texture.packable)return null
        if(this.sheets[+front])return this.sheets[+front]
        const node=new cc.Node(name)
        node.active=false
        node.parent=this.root
        node.zIndex=front?this.top-1:this.ground+1
        node.setPosition(this.x,this.y)
        node.setAnchorPoint(0,1)
        const sprite:Sprite=node.addComponent(cc.Sprite)
        const frame=new cc.SpriteFrame(texture) as Sheet["frame"]
        sprite.spriteFrame=frame
        sprite.sizeMode=cc.Sprite.SizeMode.CUSTOM
        node.setContentSize(texture.width,texture.height)
        const grid:Grid={x:[],y:[],u:[],v:[],nu:[],nv:[],triangles:[]}
        frame.vertices=grid
        return this.sheets[+front]={sprite,frame,grid}
    }
    private submit(front:boolean,sprite:Sprite,alpha:number,indices:number[]){
        this.drawn|=1<<(+front)
        sprite.node.active=indices.length>0&&alpha>0
        if(sprite.node.active){
            sprite.node.opacity=Math.round(alpha*255)
            sprite.type=cc.Sprite.Type.MESH
            sprite.setVertsDirty()
        }
        return true
    }
    finishFrame(){
        this.sheets.forEach(({sprite},i)=>{
            if(!(this.drawn&(1<<i)))sprite.node.active=false
        })
        this.drawn=0
    }
    hide(){this.drawn=0;this.finishFrame()}
    dispose(){
        this.sheets.forEach(({sprite,frame})=>{
            if(cc.isValid(sprite,true)){
                sprite.spriteFrame=null
                sprite.node.destroy()
            }
            frame.vertices=null
            frame.destroy()
        })
        this.sheets=[]
    }

    // The Canvas path and WebGL strip share the same painted image. Never
    // cache a DOM element past its film's lifetime.
    get head(){return mediumSheet(10034,"dragon")?.getHtmlElementObj()}
    get texture(){return mediumSheet(10034,"current")?.getHtmlElementObj()}
    draw(points:Knot[],alpha:number,front:boolean,x:number,y:number,dir:number){
        const texture=mediumSheet(10034,"current")
        const layer=this.sheet(front,texture,front?"riverCrest":"riverWake")
        if(!layer)return false
        const {sprite,grid}=layer
        if(!sprite.setVertsDirty)return false
        const indices=grid.triangles
        indices.length=0
        for(let j=0;j<points.length;j++){
            const p=points[j],i=2*j
            grid.x[i]=x+dir*(p.x-p.nx)
            grid.x[i+1]=x+dir*(p.x+p.nx)
            grid.y[i]=y+p.y-p.ny
            grid.y[i+1]=y+p.y+p.ny
            grid.nu[i]=grid.nu[i+1]=p.u
            grid.nv[i]=0
            grid.nv[i+1]=1
            grid.u[i]=grid.u[i+1]=p.u*texture.width
            grid.v[i]=0
            grid.v[i+1]=texture.height
            if(j&&p.front===front)indices.push(i-2,i-1,i,i,i-1,i+1)
        }
        return this.submit(front,sprite,alpha,indices)
    }
}
