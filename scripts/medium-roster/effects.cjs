// node scripts/medium-roster/effects.cjs [--check] [--proof]
// Bake the three pure RGBA flipbooks per hero. No game or database dependencies.
const fs = require('node:fs'), path = require('node:path')
const assert = require('node:assert/strict')
const {randomUUID, createHash} = require('node:crypto')
const {PNG} = require('pngjs')
const paint = require('./effects-art')
const dir = path.resolve(__dirname,'../../assets/resources/inkOriginals/field')
const evidence = path.resolve(__dirname,'../../docs/modu/journey/10-evidence/fx')
const readJSON = file => JSON.parse(fs.readFileSync(file))
const check = process.argv.includes('--check')
const atlas = {circle:[512,256],ward:[192,192],wave:[192,256]}
const heroes = [
    ['凤离歌','焚羽阵','千翎燎原','#2a2423'],
    ['夜无眠','锁夜阵','夜幕沉钟','#292735'],
    ['苏长生','回春阵','千叶回风','#292735'],
    ['楚惊雷','奔雷阵','九霄雷动','#292735'],
    ['洛九幽','渡魂阵','百灯照夜','#292735']
]
const ids = new Set(), poses = new Set(), clipped = []
function inspect(name, img, w, h, cols, rows) {
    assert.equal(img.width,cols*w)
    assert.equal(img.height,rows*h)
    const bounds = [], cells = []
    const pigment={
        '10034-wave':(r,g,b)=>b>r+35&&g>r+12,
        '10036-wave':(r,g,b)=>b>r+29&&b>g+60,
        '10038-wave':(r,g,b)=>r>b+40&&g>b+20,
        '10035-wave':(r,g,b)=>r>g+26&&g>b,
        '10037-wave':(r,g,b)=>g>r+25&&g>b,
        '10039-wave':(r,g,b)=>r>g+20&&r>b+18
    }[name]
    let tinted=0
    for(let i=0;i<cols*rows;i++){
        const bytes = Buffer.alloc(w*h*4)
        let opacity = 0, border = Infinity
        for(let y=0;y<h;y++){
            const row = ((Math.floor(i/cols)*h+y)*img.width+(i%cols)*w)*4
            img.data.copy(bytes,y*w*4,row,row+w*4)
            for(let x=0;x<w;x++){
                const j=row+x*4,alpha=img.data[j+3]
                if(pigment&&alpha>65){
                    if(pigment(img.data[j],img.data[j+1],img.data[j+2]))tinted++
                }else if(alpha>120){
                    const r=img.data[j],g=img.data[j+1],b=img.data[j+2]
                    assert(Math.max(r,g,b)-Math.min(r,g,b)<22,name+' saturated ink in cel '+i)
                }
                if(alpha){
                    opacity += alpha
                    border = Math.min(border,x,w-1-x,y,h-1-y)
                }
            }
        }
        const digest = createHash('sha256').update(bytes).digest('hex')
        assert(!poses.has(digest),name+' duplicate cel '+i)
        poses.add(digest)
        assert(opacity>255*35,name+' empty cel '+i)
        if(border<2)clipped.push(name+' #'+i+' margin '+border)
        bounds.push(border)
        cells.push(bytes)
    }
    if(pigment)assert(tinted>140,name+' missing pigment')
    if(cells.length>1&&name.endsWith('-circle')){
        // A visible pop at the loop boundary should not hide behind a valid
        // frame count. Compare the same alpha channel at every transition.
        const change = cells.map((cell,index)=>{
            const next = cells[(index+1)%cells.length]
            let delta = 0
            for(let j=3;j<cell.length;j+=4) delta += Math.abs(cell[j]-next[j])
            return delta
        })
        const seam = change.pop()
        assert(seam<Math.max(...change)*1.15,name+' loop jump')
    }
    return Math.min(...bounds)
}
async function proof(page, sheets) {
    const results = await page.evaluate(async ({sheets,heroes,atlas})=>{
        const bitmaps = []
        for(const row of sheets){
            const b = {}
            for(const [kind,src] of Object.entries(row)){
                const img = new Image()
                img.src = 'data:image/png;base64,'+src
                await img.decode()
                b[kind] = img
            }
            bitmaps.push(b)
        }
        const canvas = document.createElement('canvas')
        const c = canvas.getContext('2d')
        function setup(w,h){
            canvas.width = w; canvas.height = h
            c.fillStyle = '#f1ead9'; c.fillRect(0,0,w,h)
            c.imageSmoothingQuality = 'high'
        }
        function label(text,x,y,sz,col,align='left'){
            c.fillStyle = col;c.textAlign = align
            c.font = '600 '+sz+'px "Kaiti SC","STKaiti","PingFang SC",serif'
            c.fillText(text,x,y)
        }
        function draw(i,kind,n,x,y,scale=1){
            const [w,h] = atlas[kind]
            c.drawImage(bitmaps[i][kind],n%4*w,Math.floor(n/4)*h,w,h,x-w*scale*.5,y-h*scale*.5,w*scale,h*scale)
        }
        setup(1500,1390)
        label('墨渡     /     通灵墨谱',44,51,31,'#302920')
        for(const [x,text] of [[446,'常驻笔迹'],[840,'触发印记'],[1180,'绝招落点']]){
            label(text,x,51,22,'#635b52','center')
        }
        heroes.forEach(([name,field,attack,col],i)=>{
            const y = 218+i*257
            c.fillStyle = i%2?'#efe8d5':'#e1d9c7'
            c.fillRect(28,y-127,1444,254)
            label(name,59,y-16,34,col)
            label(field,60,y+27,23,'#5c5246')
            label(attack,1348,y+7,23,col)
            draw(i,'circle',4,452,y)
            draw(i,'ward',5,839,y,1.22)
            draw(i,'wave',4,1088,y)
            draw(i,'wave',7,1240,y)
        })
        const save = () => canvas.toDataURL().split(',')[1]
        const summary = save()
        setup(1536,1280)
        for(let i=0;i<5;i++){
            const y = 256*i
            c.fillStyle = i%2?'#efe8d5':'#e1d9c7'; c.fillRect(0,y,1536,256)
            for(let j=0;j<12;j++){
                draw(i,'ward',j,64+j*128,y+60,.58)
                draw(i,'wave',j,64+j*128,y+178,.58)
            }
        }
        return [summary,save()]
    },{sheets,heroes,atlas})
    fs.mkdirSync(evidence,{recursive:true})
    for(const [i,name] of ['fields','sequence'].entries()){
        const img = PNG.sync.read(Buffer.from(results[i],'base64'))
        fs.writeFileSync(path.join(evidence,name+'.png'),PNG.sync.write(img))
    }
}
// The first standalone trial used two single images and one eight-cel
// sheet. Keep those dimensions, file names and raw texture UUIDs intact.
const tideAtlas={circle:[1024,1024,1,1],ward:[512,512,1,1],wave:[384,512,4,2]}
async function bake(tideOnly=false) {
    const sheets=[]
    for(let i=0;i<(tideOnly?1:heroes.length);i++){
        const id=tideOnly?10034:10035+i
        sheets.push({})
        for(const [kind,[w,h,cols=4,rows=3]] of Object.entries(tideOnly?tideAtlas:atlas)){
            const name=id+'-'+kind,file=path.join(dir,name+'.png'),meta=file+'.meta'
            const img=PNG.sync.read(await paint({id,kind,w,h,cols,rows}))
            const margin=inspect(name,img,w,h,cols,rows)
            if(check){
                const disk=PNG.sync.read(fs.readFileSync(file))
                assert.equal(disk.width,img.width)
                assert.equal(disk.height,img.height)
                assert(disk.data.equals(img.data),name+' needs a rebake')
            }else{
                const info=fs.existsSync(meta)?readJSON(meta):{...readJSON(path.join(dir,'sigil.png.meta')),uuid:randomUUID()}
                fs.writeFileSync(file,PNG.sync.write(img))
                if(info.width!==img.width||info.height!==img.height||!fs.existsSync(meta))
                    fs.writeFileSync(meta,JSON.stringify({...info,width:img.width,height:img.height},null,2))
            }
            const info=readJSON(meta)
            assert(info.uuid&&!ids.has(info.uuid)&&info.width===img.width&&info.height===img.height&&info.type==='raw'&&!info.packable,meta)
            ids.add(info.uuid)
            if(process.argv.includes('--proof'))sheets[i][kind]=fs.readFileSync(file).toString('base64')
            console.log(name,cols*rows+' frames',margin+'px min margin')
        }
    }
    if(!tideOnly&&process.argv.includes('--proof')){
        const {chromium}=require('./deps.cjs')('playwright-core')
        const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']})
        try{await proof(await browser.newPage(),sheets)}finally{await browser.close()}
    }
    assert.deepEqual(clipped,[],'Insufficient atlas padding: '+clipped.join(', '))
    console.log(poses.size+' distinct RGBA cels verified in '+ids.size+' atlases')
}
module.exports=bake
if(require.main===module)bake().catch(err=>{console.error(err);process.exitCode=1})
