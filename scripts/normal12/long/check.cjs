// Inspect the complete exposed cels before packing them into the live atlas.
const art=require('./index.cjs'),assert=require('node:assert/strict'),fs=require('node:fs')
const {createCanvas,ImageData}=require('../../medium-roster/deps.cjs')('@napi-rs/canvas')
const rows=require('../../../assets/resources/json/modu_styles.json').filter(s=>[10018,10019,10023].includes(s.id))
const [stage]=require('../../../assets/resources/json/modu_stage.json')
const samples=[2,6,9,11,16,20,23]
function hasInk({width,height,pixels},px,py){
    for(let y=Math.max(0,Math.floor(py)-2);y<Math.min(height,py+3);y++){
        for(let x=Math.max(0,Math.floor(px)-2);x<Math.min(width,px+3);x++){
            if(pixels[4*(y*width+x)+3]>64)return true
        }
    }
    return false
}
async function check(){
    await art.prepare(rows)
    const sheet=createCanvas(7*258,6*248),draw=sheet.getContext('2d')
    draw.fillStyle='#102633'
    draw.fillRect(0,0,sheet.width,sheet.height)
    const list=[]
    for(const style of rows)for(const clip of style.routine){
        const actor=require('../actor.cjs')(style)
        const exp=['in','hit','out'].flatMap((phase,i)=>{
            const count=stage.normalFrames[i]
            return Array.from({length:count},(_,index)=>art({actor,style,clip,phase,t:index/(count-1),count,index}))
        })
        assert.equal(exp.length,27)
        let prev
        assert.deepEqual(exp[0],actor.frame('idle',0))
        assert.deepEqual(exp.at(-1),exp[0])
        for(const cel of exp.slice(1,-1)){
            assert(cel.marks.every(Number.isFinite))
            assert.equal(cel.pixels.length,cel.width*cel.height*4)
            const [x,y,gx,gy,tx,ty]=cel.marks
            assert(y>=cel.height-2,clip+' passes through the floor')
            assert(hasInk(cel,gx,gy)&&hasInk(cel,tx,ty),clip+' mark outside weapon')
            if(prev)assert(Math.hypot(tx-x-prev[0],ty-y-prev[1])<style.filmHeight*.65,clip+' blade jumps')
            prev=[tx-x,ty-y]
        }
        assert.deepEqual(exp[11],exp[12])
        assert.deepEqual(exp[16],exp[17])
        const frame=exp[12], [fx,fy,gx,gy,tx,ty]=frame.marks
        assert(tx>gx&&gx>fx)
        assert(Math.abs((fy-ty)/style.filmHeight-.55)<.012)
        list.push({clip,x:tx-fx,y:fy-ty})
        if(!process.argv[2])continue
        const row=list.length-1
        for(const [j,n] of samples.entries()){
            const cel=exp[n],{width:w,height:h,pixels,marks:[x,y]}=cel
            const dst=258*j+89,base=248*row+242
            draw.fillStyle='#38626c';draw.fillRect(dst-89,base,258,1)
            const p=createCanvas(w,h)
            p.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(pixels),w,h),0,0)
            draw.drawImage(p,dst-x,base-y)
            draw.fillStyle='#f5d895';draw.font='15px sans-serif'
            draw.fillText(clip+' #'+n,dst-82,base-219)
        }
    }
    if(process.argv[2])fs.writeFileSync(process.argv[2],sheet.toBuffer('image/png'))
    console.log(list)
}
check().catch(e=>{console.error(e);process.exitCode=1})
