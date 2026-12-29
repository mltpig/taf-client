// Run from ta: node scripts/normal12/close/review.cjs /tmp/normal-close
// Render directly from the same synchronous bake callback as jade-films.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict')
const {createCanvas,ImageData}=require('../../medium-roster/deps.cjs')('@napi-rs/canvas')
const styles=require('../../../assets/resources/json/modu_styles.json')
const stage=require('../../../assets/resources/json/modu_stage.json')[0]
const render=require('./index.cjs')
const out=process.argv[2]
assert(out,'supply a separate output directory')
async function main(){
    const createActor=require('../actor.cjs')
    fs.mkdirSync(out,{recursive:true})
    const results={}
    const heroes=styles.filter(s=>[10001,10002,10029].includes(s.id))
    const board=createCanvas(8*199,heroes.reduce((sum,h)=>sum+h.routine.length,0)*186)
    const gallery=board.getContext('2d')
    gallery.fillStyle='#112430';gallery.fillRect(0,0,board.width,board.height)
    gallery.font='13px sans-serif'
    let line=0
    for(const style of heroes){
        const actor=createActor(style)
        for(const clip of style.routine){
            const frames=['in','hit','out'].flatMap((phase,i)=>{
                const count=stage.normalFrames[i]
                return Array.from({length:count},(_,index)=>render({actor,style,clip,phase,index,count,t:index/(count-1)}))
            })
            const max=fn=>Math.max(...frames.map(fn))
            const dx=max(f=>f.marks[0]),dy=max(f=>f.marks[1])
            const w=dx+max(f=>f.width-f.marks[0]),h=dy+max(f=>f.height-f.marks[1])
            const canvas=createCanvas(6*(w+6),Math.ceil(frames.length/6)*(h+24))
            const c=canvas.getContext('2d')
            c.fillStyle='#112430';c.fillRect(0,0,canvas.width,canvas.height)
            c.textBaseline='top';c.font='14px sans-serif'
            const countIn=stage.normalFrames[0],endHit=countIn+stage.normalFrames[1]
            for(const [a,b] of [[countIn-1,countIn],[endHit-1,endHit],[0,frames.length-1]]){
                const prev=frames[a],next=frames[b]
                assert(prev.width===next.width&&prev.height===next.height&&prev.pixels.equals(next.pixels),clip+' disconnected at '+a)
                assert.deepEqual(prev.marks,next.marks,clip+' pin mismatch at '+a)
            }
            const hit=frames[countIn].marks
            assert(hit[4]>hit[2]&&hit[2]>hit[0])
            const yRatio=(hit[1]-hit[5])/style.filmHeight
            assert(Math.abs(yRatio-.55)<.01)
            for(const [i,f] of frames.entries()){
                assert(f.pixels.length===4*f.width*f.height)
                if(!i||i===frames.length-1){
                    const rest=actor.frame('idle',0)
                    assert(f.pixels.equals(rest.pixels),clip+' costume change at '+i)
                    assert.deepEqual(f.marks,rest.marks)
                }else{
                    assert(f.marks.length===6&&f.marks.every(Number.isFinite))
                    assert(f.marks.slice(2).every((v,k)=>v>=0&&v<(k%2?f.height:f.width)),clip+' pin outside cel '+i)
                }
                const col=i%6,row=Math.floor(i/6)
                const x=col*(w+6)+3,y=row*(h+24)+2
                c.fillStyle=i===countIn?'#315856':'#152930'
                c.fillRect(x,y,w,h+20)
                c.fillStyle='#346862';c.fillRect(x,y+dy,w,1)
                c.fillStyle='#ebd69c';c.fillText(clip+'   '+i,x+3,y+h+2)
                const pic=createCanvas(f.width,f.height)
                pic.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(f.pixels),f.width,f.height),0,0)
                const left=x+dx-f.marks[0],top=y+dy-f.marks[1]
                c.drawImage(pic,left,top)
                c.fillStyle='#63fff4';c.fillRect(x+dx-1,y+dy-1,3,3)
                if(i===countIn){
                    c.strokeStyle='#63fff4';c.beginPath();c.arc(left+hit[4],top+hit[5],4,0,Math.PI*2);c.stroke()
                }
            }
            const samples=[0,.36,.55,.64,.82].map(t=>Math.round((countIn-1)*t))
            samples.push(countIn,endHit-1,endHit+Math.floor((frames.length-endHit-1)/2))
            const scale=Math.min(196/w,162/h)
            samples.forEach((index,i)=>{
                const x=199*i,y=186*line
                gallery.drawImage(canvas,index%6*(w+6)+3,Math.floor(index/6)*(h+24)+2,w,h,x+(199-w*scale)/2,y+164-h*scale,w*scale,h*scale)
                gallery.fillStyle='#ebd69c'
                gallery.fillText(clip+' '+index,x+8,y+179)
            })
            line++
            const unique=frames.filter((f,i)=>!frames.slice(0,i).some(other=>other.pixels.equals(f.pixels))).length
            assert(unique>=Math.min(24,frames.length-3),clip+' repeated cels')
            results[clip]={count:frames.length,unique,reach:+((hit[4]-hit[0])/style.filmHeight).toFixed(4),height:+yRatio.toFixed(4)}
            fs.writeFileSync(path.join(out,clip+'.png'),canvas.toBuffer('image/png'))
        }
    }
    fs.writeFileSync(path.join(out,'close.png'),board.toBuffer('image/png'))
    console.table(results)
    fs.writeFileSync(path.join(out,'pins.json'),JSON.stringify(results,null,2)+'\n')
}
main().catch(e=>{console.error(e);process.exitCode=1})
