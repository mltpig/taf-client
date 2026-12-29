// Creator 2.4's WebGL Sprite.Type.MESH reads these channels from the frame.
// Frames passed to apply must belong to this sprite, never a shared atlas
// cache. All of our battle sheets use fixed, unpackable texture coordinates.
type Grid={
    x:number[],y:number[],u:number[],v:number[],
    nu:number[],nv:number[],triangles:number[]
}
type MeshFrame=cc.SpriteFrame&{vertices?:Grid}
type MeshSprite=cc.Sprite&{setVertsDirty?:()=>void}
type Solve=(x:number,y:number,out:{x:number,y:number})=>void

export class PaperMesh {
    private readonly grid:Grid={x:[],y:[],u:[],v:[],nu:[],nv:[],triangles:[]}
    private readonly point={x:0,y:0}
    private frame:MeshFrame
    private width=0
    private height=0
    private left=0
    private top=0

    constructor(private readonly steps=12){
        const pitch=steps+1
        for(let y=0;y<steps;y++)for(let x=0;x<steps;x++){
            const i=y*pitch+x
            this.grid.triangles.push(i,i+pitch,i+1,i+1,i+pitch,i+pitch+1)
        }
    }

    // Input and output are normalised to the crop. The top left is (0,0).
    // Maintain one fixed buffer per performer across drawings and turns.
    apply(sprite:MeshSprite,solve:Solve){
        const frame:MeshFrame=sprite.spriteFrame
        if(!cc.game||cc.game.renderType!==cc.game.RENDER_TYPE_WEBGL||
            cc.Sprite.Type.MESH==null||!sprite.setVertsDirty||!frame||!frame.textureLoaded()||
            frame.getTexture().packable||frame.vertices&&frame.vertices!==this.grid){
            this.clear(sprite)
            return false
        }
        if(this.frame!==frame)this.bind(frame)
        const {grid,steps,point}=this
        let i=0
        for(let y=0;y<=steps;y++)for(let x=0;x<=steps;x++){
            solve(x/steps,y/steps,point)
            grid.x[i]=this.left+point.x*this.width
            grid.y[i++]=this.top+point.y*this.height
        }
        sprite.type=cc.Sprite.Type.MESH
        sprite.setVertsDirty()
        return true
    }

    private bind(frame:MeshFrame){
        if(this.frame)this.frame.vertices=null
        const rect=frame.getRect(),tex=frame.getTexture(),turn=frame.isRotated()
        // Creator can set originalSize to the entire page when a new frame
        // is created from a sub-rect. Its mesh assembler subtracts this trim.
        const size=frame.getOriginalSize(),offset=frame.getOffset()
        this.width=rect.width
        this.height=rect.height
        this.left=(size.width-rect.width)/2+offset.x
        this.top=(size.height-rect.height)/2-offset.y
        const {steps,grid}=this
        let i=0
        for(let y=0;y<=steps;y++)for(let x=0;x<=steps;x++){
            const u=grid.u[i]=rect.x+(turn?(1-y/steps)*rect.height:x/steps*rect.width)
            const v=grid.v[i]=rect.y+(turn?x/steps*rect.width:y/steps*rect.height)
            grid.nu[i]=u/tex.width
            grid.nv[i++]=v/tex.height
        }
        this.frame=frame
        frame.vertices=grid
    }

    clear(sprite:cc.Sprite){
        if(!this.frame)return
        this.frame.vertices=null
        this.frame=undefined
        if(cc.isValid(sprite,true))sprite.type=cc.Sprite.Type.SIMPLE
    }
}
