// Build-time only. Rasterise each whole figure in its authored draw order.
// No mesh, per-part sprites or animation runtime are shipped in a film.
const fs=require('node:fs'),assert=require('node:assert/strict'),{PNG}=require('pngjs')
const {bindPaper,matrices,poseMatrices,brace}=require('./jade-ritual.cjs')
const db=require(process.env.DRAGONBONES_RUNTIME||'/Applications/CocosCreator.app/Contents/Resources/engine/extensions/dragonbones/lib/dragonBones.js')
const proxy={dbInit(){},dbClear(){},dbUpdate(){},hasDBEventListener(){return false}}
class ArtSlot extends db.Slot { static toString(){return 'ArtSlot'} }
class Factory extends db.BaseFactory{
    constructor(){super();this._dragonBones=new db.DragonBones(proxy)}
    _buildArmature(pkg){
        const a=db.BaseObject.borrowObject(db.Armature)
        a.init(pkg.armature,proxy,{},this._dragonBones)
        return a
    }
    _buildSlot(pkg,data,arm){
        const slot=db.BaseObject.borrowObject(ArtSlot),display={}
        for(const k of ['_initDisplay','_onUpdateDisplay','_addDisplay','_replaceDisplay','_disposeDisplay',
            '_removeDisplay','_updateZOrder','_updateVisible','_updateBlendMode','_updateColor','_updateFrame',
            '_updateMesh','_updateTransform','_identityTransform','_updateTransformAndMatrix'])slot[k]=()=>{}
        slot.init(data,arm,display,display)
        return slot
    }
    _getSlotDisplay(){return null}
    _buildTextureAtlasData(){return {returnToPool(){}}}
}

// Read the indexed 5.5 mesh, using the joint matrices evaluated by the
// authoring tool. Runtime DragonBones in Creator uses upward-positive Y.
function mesh(matrix,display,atlas,X,Y){
    const {offset,data,weight}=display.vertices,{intArray:i,floatArray:f}=data
    const sub=atlas.parts[display.name]
    assert(weight&&sub,display.name)
    const bones=weight.bones.map(b=>matrix(b.name))
    const count=i[offset],uv=(i[offset+2]&65535)+2*count
    let k=weight.offset+2+bones.length,v=i[weight.offset+1]&65535
    const points=[]
    for(let p=0;p<count;p++){
        let x=0,y=0
        for(let n=i[k++];n;n--){
            const m=bones[i[k++]],w=f[v++],a=f[v++],b=f[v++]
            x+=w*(m.a*a+m.c*b+m.tx)
            y+=w*(m.b*a+m.d*b+m.ty)
        }
        const u=sub.x+sub.width*f[uv+2*p],t=sub.y+sub.height*f[uv+2*p+1]
        points.push({x:X(x),y:Y(y),u,t})
    }
    return {points,faces:i.subarray(offset+4,offset+4+i[offset+1]*3)}
}

// Four subpixels per output pixel. Keep triangle shared edges within one
// layer, and average alpha-weighted colour so there is no dark fringe.
function draw(layers,texture,anchors){
    const points=layers.flatMap(l=>l.points)
    const left=Math.floor(Math.min(...points.map(p=>p.x)))-1,top=Math.floor(Math.min(...points.map(p=>p.y)))-1
    const W=2*(Math.ceil(Math.max(...points.map(p=>p.x)))+1-left)
    const H=2*(Math.ceil(Math.max(...points.map(p=>p.y)))+1-top)
    assert(W>0&&H>0&&W<3000&&H<3000,'invalid bounds '+W+' x '+H)
    const buffer=new Uint32Array(W*H),source=new Uint32Array(texture.data.buffer,texture.data.byteOffset,texture.width*texture.height)
    for(const p of points){p.x=2*(p.x-left)-.5;p.y=2*(p.y-top)-.5}
    for(const {faces,points} of layers){
        for(let j=0;j<faces.length;j+=3){
            const a=points[faces[j]],b=points[faces[j+1]],c=points[faces[j+2]]
            const x0=Math.ceil(Math.min(a.x,b.x,c.x)),x1=Math.floor(Math.max(a.x,b.x,c.x))
            const y0=Math.ceil(Math.min(a.y,b.y,c.y)),y1=Math.floor(Math.max(a.y,b.y,c.y))
            const bx=b.x-a.x,by=b.y-a.y,cx=c.x-a.x,cy=c.y-a.y,det=bx*cy-by*cx
            if(Math.abs(det)<1e-7)continue
            for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
                const u=((x-a.x)*cy-(y-a.y)*cx)/det
                const v=((y-a.y)*bx-(x-a.x)*by)/det
                if(u< -1e-7||v< -1e-7||u+v>1.0000001)continue
                const tx=Math.floor(a.u+u*(b.u-a.u)+v*(c.u-a.u))
                const ty=Math.floor(a.t+u*(b.t-a.t)+v*(c.t-a.t))
                const color=source[ty*texture.width+tx]
                if(color>>>24)buffer[y*W+x]=color
            }
        }
    }
    const w=W/2,h=H/2,data=Buffer.alloc(w*h*4)
    let l=w,t=h,r=-1,b=-1
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        let alpha=0,R=0,G=0,B=0
        for(let j=0;j<4;j++){
            const c=buffer[(2*y+(j>>1))*W+2*x+(j&1)],a=c>>>24
            alpha+=a;R+=(c&255)*a;G+=(c>>8&255)*a;B+=(c>>16&255)*a
        }
        if(alpha<8)continue
        const o=(y*w+x)*4
        data[o]=Math.round(R/alpha);data[o+1]=Math.round(G/alpha);data[o+2]=Math.round(B/alpha);data[o+3]=Math.round(alpha/4)
        l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y)
    }
    assert(r>=l&&b>=t,'empty frame')
    const width=r-l+1,height=b-t+1,pixels=Buffer.alloc(width*height*4)
    for(let y=0;y<height;y++)data.copy(pixels,y*width*4,((y+t)*w+l)*4,((y+t)*w+r+1)*4)
    const marks=anchors.map((v,i)=>v==null?null:+(v-(i%2?top+t:left+l)).toFixed(2))
    return {width,height,pixels,marks}
}

const cache=new Map()
function source(skel,tex,name,height,edges){
    const factory=new Factory(),rig=require('../assets/resources/'+skel+'_ske.json')
    factory.parseDragonBonesData(rig)
    const arm=factory.buildArmature(name,rig.name)
    arm.clock=null
    if(!cache.has(tex)){
        const data=require('../assets/resources/'+tex+'_tex.json')
        const image='assets/resources/'+tex.slice(0,tex.lastIndexOf('/')+1)+data.imagePath
        cache.set(tex,{parts:Object.fromEntries(data.SubTexture.map(s=>[s.name,s])),texture:PNG.sync.read(fs.readFileSync(image))})
    }
    const atlas=cache.get(tex),hero=name[0]==='h'
    const scale=height/(hero?arm.armatureData.aabb.height:400)
    const X=x=>x*scale,Y=y=>-y*scale-(hero?height/2:0)
    const clips=arm.animation.animations
    let previous='',state
    function layersAt(matrix){
        const layers=[]
        for(const slot of arm.getSlots()){
            if(slot.displayIndex<0)continue
            const d=slot.rawDisplayDatas[slot.displayIndex]
            if(d)layers.push({name:d.name,slot:slot.name,...mesh(matrix,d,atlas,X,Y)})
        }
        return layers
    }
    const base=key=>arm.getBone(key).globalTransformMatrix
    function seek(clip,ratio){
        const time=Math.min(.9999999,Math.max(0,ratio)+1e-7)*clips[clip].duration
        if(previous!==clip){state=arm.animation.gotoAndStopByTime(clip,time);previous=clip}
        else state.currentTime=time
        arm.advanceTime(0)
    }
    // Normals are built from a fresh copy of the weighted idle drawing.
    // Angles are clockwise deltas in image space, not local joint rotations.
    function pose(ratio=0,angles){
        seek('idle',ratio)
        const layers=layersAt(angles?poseMatrices(arm,angles):base)
        return {layers,texture:atlas.texture,anchors:[0,0,null,null,null,null],arm,scale}
    }
    function frame(clip,ratio){
        seek(clip,ratio)
        const layers=layersAt(base)
        const id=arm.getSlot(hero?'turnHand':'paper').displayIndex
        const point=(key,x=0,y=0)=>{
            const m=arm.getBone(key)?.globalTransformMatrix
            return m?[X(m.tx+m.a*x+m.c*y),Y(m.ty+m.b*x+m.d*y)]:[null,null]
        }
        const prop='v'+id+'_Prop'
        const grip=point(hero?prop:'p'+id+'_weapon')
        const tip=hero?(edges[id]?point(prop,...edges[id]):[null,null]):point('p'+id+'_edge')
        return draw(layers,atlas.texture,[0,0,...grip,...tip])
    }
    function ritual(art,pins,rest){
        frame('idle',rest)
        const layers=layersAt(base)
        const grip=bindPaper(layers,atlas.texture,pins[0],pins[1])
        const tip=bindPaper(layers,atlas.texture,pins[2],pins[3])
        return ratio=>{
            const pose=layersAt(matrices(arm,art,ratio*23))
            brace(art,layers,pose,grip,tip)
            return draw(pose,atlas.texture,[0,0,...grip(pose),...tip(pose)])
        }
    }
    return {clips,frame,ritual,rest:pose,pose}
}
module.exports=source
module.exports.draw=draw
