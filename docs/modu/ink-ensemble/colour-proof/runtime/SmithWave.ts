import {autoClips,clips,Clip} from './SmithFrames'
import {showPixel} from './PixelClips'

// Both the bullet child and the instant-shot layer use the same art and
// sampling. Keep the small travelling edge distinct from the full hit.
type Flight={width:number,height:number,slash:boolean}
export const waveSizes:{[key:string]:Flight}={}
for(const id of Object.keys(autoClips).map(Number)){
    const {style,jet}=autoClips[id],art=clips[jet]
    const scale=style==='brush'?.55:style==='voidCut'?.45:style==='arc'?1.1:1
    waveSizes[jet]={width:art.w*scale,height:art.h*scale,slash:style==='brush'||style==='voidCut'}
}

export function waveFrame(sprite:cc.Sprite,sheet:cc.Texture2D,key:Clip,age:number){
    const art=clips[key] as {tip?:number[],lipY?:number[],fps:number,w:number,h:number,frames:number[][]}
    const size=waveSizes[key],n=sprite.node,count=art.frames.length
    // A held blade can pierce several targets. Never loop its wind-up or
    // replay a second cutting motion while waiting for a collision.
    const frame=Math.floor(age*art.fps)
    const i=size.slash?Math.min(frame,count-1):frame%count
    const rise=Math.min(1,age/.062)
    const scale=.85+.15*rise*(2-rise)
    n.setContentSize(size.width*scale,size.height*scale)
    // The projectile parent already points along the trajectory. Preserve
    // the native slant instead of reflecting it at every vertical crossing.
    // Uniform scale also preserves the silhouette during the instant fade.
    if(n.scaleY!==n.scaleX)n.scaleY=n.scaleX
    // tip is the outer pixel edge, lipY its row from the top of the canvas.
    // Anchor before SpriteFrame trimming so transparent margins cannot pull
    // the tip off the path as it rotates, changes size or changes frames.
    const y=art.lipY?1-(art.lipY[i]+.5)/art.h:.5
    n.setAnchorPoint(art.tip[i]/art.w,y)
    showPixel(sprite,sheet,key,(i+.5)/count)
}
