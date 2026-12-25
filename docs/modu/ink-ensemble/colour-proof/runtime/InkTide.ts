import {waveFrame,waveSizes} from './SmithWave'
import {Breath} from './InkBreath'
import {pixelFrame,showPixel,installSheets,releasePigment} from './PixelClips'
import {Clip,clips,autoClips} from './SmithFrames'

// Numeric compatibility with the scene's event layer. All art comes from
// VFXSmith. Unused procedural layers are rejected before any frame is shown.
export enum TideKind { Spirit, Gate, Wind, Thunder, Comet, Cinder, Wheel, Lion, Palm, Jet, Beam, Link, Cold, Spark, Veil, Gilded, Formation, Jian, Burst }
export const flights:{[id:number]:[Clip,number]}={
    100032:['brush',64],100152:['brush',91],100172:['fletch',147],
    100262:['edge',71],100302:['cross',54],100409:['star',60]
}
for(const id of Object.keys(autoClips).map(Number)){
    const {jet}=autoClips[id]
    flights[id]=[jet,waveSizes[jet].width]
}
export const links:{[id:number]:Clip}={100211:'laserCore',100502:'laserMist'}
type Layer={sprite:cc.Sprite,clip:Clip,rate:number,oldTrim:boolean,wave:boolean}
export default class InkTide {
    effect:cc.EffectAsset
    breathEffect:cc.EffectAsset
    private tex:cc.Texture2D
    private extra:cc.Texture2D
    private live=new Map<cc.Node,Layer>()
    get ready(){return !!this.tex}
    get flowing(){return !!this.tex}
    get sword(){return pixelFrame(this.tex,'lance',.2)}
    install(t:cc.Texture2D){this.extra=t}
    installBreath(t:cc.Texture2D){this.tex=t;installSheets(t,this.extra)}
    mask(key:string){
        return this.tex&&(key.indexOf('breath-')===0||key==='jet')?pixelFrame(this.tex,'spark',.3):null
    }
    bind(sprite:cc.Sprite,kind:TideKind,seed:number,b?:Breath){
        const id=b?b.skill:0,n=sprite.node
        const wave=kind===TideKind.Jet&&!!autoClips[id]
        let clip:Clip,rate=0
        if(kind===TideKind.Jet){
            const [key,width]=flights[id]||['star',51]
            clip=key
            const c=clips[key]
            // waveFrame installs the native aspect ratio and tip anchor.
            if(!wave)n.setContentSize(width,Math.max(11,Math.min(70,width*c.h/c.w)))
            const lead=id===100172?100:id===100031||id===100032?29:0
            // Local -X is forward. Long penetrating colliders enter at
            // their front face, whereas single-target shots arrive at x=0.
            n.x=wave?-lead:width*.39-lead
            if(key==='edge')n.angle=270
            rate=c.fps/c.frames.length
        }else if(kind===TideKind.Beam){
            clip=links[id]||'silverLine'
            rate=5
        }else if(kind===TideKind.Link&&!autoClips[id]){
            clip='silverLine';n.height=6
        }else return false
        this.live.set(n,{sprite,clip,rate,wave,oldTrim:sprite.trim})
        return this.sample(n,0)
    }
    handDrawn(n:cc.Node){return this.live.has(n)}
    sample(node:cc.Node,t:number){
        const l=this.live.get(node)
        if(!l)return false
        if(l.wave){
            waveFrame(l.sprite,this.tex,l.clip,t)
            return true
        }
        let phase=l.rate?t*l.rate%1:t
        if(l.clip==='cross')phase=.10+.21*phase
        if(l.clip==='brush')phase=.11+.11*phase
        showPixel(l.sprite,this.tex,l.clip,phase)
        return true
    }
    release(n:cc.Node){
        const l=this.live.get(n)
        if(l&&cc.isValid(l.sprite,true)){
            releasePigment(l.sprite)
            l.sprite.trim=l.oldTrim
            if(l.wave)n.setAnchorPoint(.5,.5)
        }
        this.live.delete(n)
    }
    clear(){this.live.forEach((_,node)=>this.release(node))}
    close(){this.clear();this.extra=this.tex=null;this.effect=this.breathEffect=null}
}
