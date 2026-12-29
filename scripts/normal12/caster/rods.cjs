// The original spear and writing brush run through a painted sleeve. Lift
// the rigid object out of the rest mesh, mend the silk behind it, then
// rotate both the hand and the shaft around the travelling grip.
const {createCanvas,ImageData,Path2D}=require('../../medium-roster/deps.cjs')('@napi-rs/canvas')
const {draw}=require('../../jade-film-render.cjs')
const cache=new WeakMap()
const rad=Math.PI/180,clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const W=288,H=384,ox=144,oy=370
const paths={
    spear:'M-65 -180H-22V-142L-31 -137L-31 -121L-27 -120L-27 -111L-31 -111L-22 -1H-28L-35 -110L-39 -111L-39 -120L-35 -120L-36 -125L-40 -124L-42 -93H-65Z',
    brush:'M-17 -121L-13 -126L-2 -113L5 -111L9 -105L16 -96L19 -99L24 -98L28 -90L28 -85L65 -51V-28H35L18 -80L5 -101L-5 -104Z'
}
function split(actor,spear){
    const {layers,texture}=actor.rest()
    for(const l of layers)for(const p of l.points){p.x*=2;p.y*=2}
    const cel=draw(layers,texture,[0,0])
    const src=createCanvas(W,H),g=src.getContext('2d')
    g.putImageData(new ImageData(Uint8ClampedArray.from(cel.pixels),cel.width,cel.height),ox-cel.marks[0],oy-cel.marks[1])
    const sheet=createCanvas(W*2+100,H),c=sheet.getContext('2d')
    const piece=new Path2D(spear?paths.spear:paths.brush)
    c.save();c.translate(ox+W,oy);c.scale(2,2)
    c.clip(piece);c.drawImage(src,-ox/2,-oy/2,W/2,H/2);c.restore()
    // These seams are measured on the neutral pose, in foot coordinates.
    c.save();c.drawImage(src,0,0);c.translate(ox,oy);c.scale(2,2)
    c.save();c.clip(piece);c.clearRect(-ox/2,-oy/2,W/2,H/2);c.restore()
    function patch(d,color){c.fillStyle=color;c.fill(new Path2D(d))}
    if(spear){
        patch('M-36 -105L-30 -112L-25 -55L-33 -49Z','#173c38')
        patch('M-34 -83L-27 -91L-27 -89L-34 -81ZM-33 -58L-26 -71L-26 -68L-32 -56Z','#dfaa58')
        // Two separate tails cross behind the pole below the sleeve.
        patch('M-39 -36Q-32 -37 -21 -48L-22 -36Q-24 -33 -39 -36ZM-40 -18L-17 -33L-17 -24L-40 -17Z','#183630')
        patch('M-35 -37L-21 -44L-21 -43L-35 -36Z','#ffe8bc')
    }else{
        // Remove the far outline of the brush where it touched the cuff.
        c.clearRect(24,-102,40,56)
        patch('M11 -108Q23 -106 24 -93L20 -68L11 -78Z','#731922')
        patch('M14 -95Q19 -102 24 -96V-94Q19 -99 14 -93Z','#ebba6d')
        patch('M-18 -124L-10 -124L8 -111L11 -104L20 -99L22 -86L20 -78L5 -99L-8 -102Z','#731922')
        patch('M-7 -119L10 -118L10 -116L-6 -116ZM-5 -110L5 -108L5 -106L-6 -108Z','#ebba6d')
        patch('M11 -101L16 -98L15 -83L12 -87ZM-9 -112L-8 -111L-13 -96L-14 -97Z','#ecb76b')
    }
    c.restore()
    const width=W*2+100
    c.fillStyle=spear?'#173c38':'#771620';c.fillRect(W*2+1,2,98,20)
    c.fillStyle='#eabb68';c.fillRect(W*2+3,4,94,3);c.fillRect(W*2+80,2,4,20)
    const out={width,height:H,data:c.getImageData(0,0,width,H).data}
    cache.set(actor,out)
    return out
}
function transform(x,y,a,X,Y){
    const c=Math.cos(a*rad),s=Math.sin(a*rad)
    return (u,v)=>[X+(u-x)*c-(v-y)*s,Y+(u-x)*s+(v-y)*c]
}
// Time, grip X/Y and rotation from vertical (spear) or from the resting
// diagonal (brush). The spear clears the face before the horizontal cut.
const keys={
    spearSweep:[[0,-33,-115,0],[4,-40,-107,-17],[8,-33,-90,-34],[10,-12,-91,44],[11,6,-98,91],[14,13,-109,116],[17,1,-102,74],[21,-33,-109,-8],[24,-33,-115,0]],
    spearReturn:[[0,-33,-115,0],[4,-36,-121,8],[8,-16,-123,58],[10,-4,-112,93],[11,11,-114,117],[14,14,-109,80],[17,-7,-94,48],[21,-36,-111,-16],[24,-33,-115,0]],
    brushDot:[[0,1,-106,0],[5,-5,-118,-29],[8,-6,-124,-65],[10,5,-112,-40],[11,12,-104,-31],[13,13,-95,-17],[15,10,-100,-29],[20,-2,-108,6],[24,1,-106,0]],
    brushReturn:[[0,1,-106,0],[4,-7,-100,8],[8,-10,-95,11],[10,5,-99,-19],[11,14,-110,-57],[13,13,-116,-68],[16,6,-118,-51],[21,-3,-104,4],[24,1,-106,0]]
}
module.exports=(actor,clip,f,x,y,lean,drag)=>{
    const spear=clip.startsWith('spear'),track=keys[clip]
    const texture=cache.get(actor)||split(actor,spear)
    const index=track.findIndex(k=>k[0]>=f),a=track[index-1],b=track[index]
    const [,gx,gy,angle]=a.map((v,i)=>v+(b[i]-v)*(f-a[0])/(b[0]-a[0]))
    const [,hx,hy]=track[0],held=transform(hx,hy,angle,gx,gy)
    const tip=spear?held(-36,-171):held(56,-42)
    const torso=transform(0,-97,lean*.8,x,y-97),[px,py]=torso(hx,hy)
    const layers=[]
    function place(offset,cols,rows,map){
        const points=[],faces=[]
        for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
            const u=i/cols*W,v=j/rows*H,k=points.length
            const [X,Y]=map((u-ox)/2,(v-oy)/2)
            points.push({u:offset+u,t:v,x:X,y:Y})
            if(i&&j)faces.push(k-cols-2,k-cols-1,k,k,k-1,k-cols-2)
        }
        layers.push({points,faces})
    }
    place(0,36,48,(u,v)=>{
        const [X,Y]=torso(u,v)
        const w=smooth((-v-13)/85)
        // Raise the free cuff with the second hand, leaving the boots planted.
        const forward=smooth((v+135)/23)*smooth((-v-46)/41)
        const sleeve=spear?smooth((-u-5)/23):smooth((u+19)/20)
        const tug=forward*sleeve
        const hair=smooth((-v-121)/22)*smooth(((spear?u:-u)-18)/26)
        const dx=spear?Math.min(gx-px,12):gx-px
        return [u+(X-u)*w+tug*dx,v+(Y-v)*w+tug*(gy-py)*(spear?.63:.72)+hair*drag*.44]
    })
    if(!spear||gx-px>8){
        // A bent forearm becomes visible on the far side of the cuff.
        const [u,v]=spear?torso(-20,-113):torso(11,-114)
        const [hx,hy]=spear?[gx,gy]:held(20,-91)
        const c=Math.atan2(hy-v,hx-u),dx=6*Math.sin(c),dy=-6*Math.cos(c)
        layers.push({points:[[u+dx,v+dy],[hx+dx,hy+dy],[hx-dx,hy-dy],[u-dx,v-dy]].map(([x,y],i)=>({x,y,u:2*W+(i===1||i===2?100:0),t:i>1?24:0})),faces:[0,1,2,0,2,3]})
    }
    place(W,1,1,held)
    return draw(layers,texture,[0,0,gx,gy,...tip])
}
