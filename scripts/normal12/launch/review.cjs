// Run node scripts/normal12/launch/review.cjs /tmp/launch for contact sheets.
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const {createCanvas,ImageData}=require('../../medium-roster/deps.cjs')('@napi-rs/canvas')
const render=require('./index.cjs')
const makeActor=require('../actor.cjs')
const styles=require('../../../assets/resources/json/modu_styles.json').filter(s=>['arrow','needle','wheel','seal'].includes(s.art))
const counts=require('../../../assets/resources/json/modu_stage.json')[0].normalFrames
const target=process.argv[2],data={}
const relative=f=>f.marks.slice(2).map((v,i)=>+(v-f.marks[i%2]).toFixed(2))
function painted(f,radius){
    const [,,,,u,v]=f.marks
    for(let y=Math.max(0,Math.floor(v-radius));y<Math.min(f.height,v+radius);y++)
        for(let x=Math.max(0,Math.floor(u-radius));x<Math.min(f.width,u+radius);x++)
            if(f.pixels[4*(y*f.width+x)+3]>30)return true
    return false
}
if(target)fs.mkdirSync(target,{recursive:true})
for(const style of styles){
    const actor=makeActor(style),idle=actor.frame('idle',0)
    for(const clip of style.routine){
        const frames=['in','hit','out'].flatMap((phase,i)=>Array.from({length:counts[i]},(_,index)=>
            render({actor,style,phase,clip,t:index/(counts[i]-1)})))
        const [n,m]=counts,launch=frames[n]
        for(const [i,f] of frames.entries()){
            assert(f.pixels.length===4*f.width*f.height)
            // The idle drawing carries a foot but no grip or missile.
            if(i===0||i===frames.length-1)assert.deepEqual(f,idle,clip+' idle mismatch')
            else assert(f.marks.length===6&&f.marks.every(Number.isFinite))
        }
        const unique=new Set(frames.map(f=>f.pixels.toString('base64'))).size
        data[clip]={unique,x:relative(launch)[2],y:relative(launch)[3],tipOutside:+(launch.marks[4]-launch.width).toFixed(2)}
        assert.deepEqual(relative(launch),relative(frames[n-1]))
        // The tip remains registered beyond the hand when the projectile
        // disappears. Requiring visible paint before and empty space after
        // catches an arrow left behind or a missing launch cel.
        const before=frames[n-1]
        assert(before.marks[4] <= before.width+1)
        // The recurve may project beyond the departing arrow near the
        // upper limb. Check the actual tip region even inside that crop.
        const radius=style.art==='wheel'?8:3
        assert(painted(before,radius)&&!painted(launch,radius),clip+' release paint')
        assert((style.art==='arrow'||data[clip].tipOutside>0)&&data[clip].tipOutside<=24,clip+' release crop')
        assert(relative(launch)[2]>relative(launch)[0])
        assert(!launch.pixels.equals(before.pixels))
        assert(frames[n+m-1].pixels.equals(frames[n+m].pixels))
        assert(unique>=frames.length-2)
        if(!target)continue
        const max=fn=>Math.max(...frames.map(fn))
        const l=max(f=>f.marks[0]),top=max(f=>f.marks[1])
        const w=l+max(f=>Math.max(f.width,f.marks[4])-f.marks[0])+10,h=top+max(f=>f.height-f.marks[1])+19
        const sheet=createCanvas(w*6,Math.ceil(frames.length/6)*h),c=sheet.getContext('2d')
        for(const [i,f] of frames.entries()){
            const x=i%6*w,y=Math.floor(i/6)*h
            c.fillStyle=i===n?'#26545a':'#1d3042';c.fillRect(x,y,w-2,h-2)
            c.fillStyle='#71928f';c.fillRect(x,y+top+4,w-2,1)
            c.fillStyle='#fae3b3';c.font='12px sans-serif';c.fillText(clip+' '+i,x+5,y+h-4)
            const cel=createCanvas(f.width,f.height)
            cel.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(f.pixels),f.width,f.height),0,0)
            const u=x+4+l-f.marks[0],v=y+3+top-f.marks[1]
            c.drawImage(cel,u,v)
            if(i===n){
                c.strokeStyle='#7fffe0';c.beginPath();c.arc(u+f.marks[4],v+f.marks[5],3,0,Math.PI*2);c.stroke()
            }
        }
        fs.writeFileSync(path.join(target,clip+'.png'),sheet.toBuffer('image/png'))
    }
}
console.table(data)
