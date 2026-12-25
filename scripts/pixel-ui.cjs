// Rebuild nearest-neighbour panels and battle portraits with pngjs from the repository root.
const {PNG}=require('pngjs'),fs=require('node:fs'),crypto=require('node:crypto')
const dir='assets/resources/pixelUi/'
const ink=0x19171a,gold=0xe6ad58,bronze=0x986039,light=0xffdf93
function tile(n=40,rows=n){
    const a=new PNG({width:n,height:rows})
    const set=(x,y,c)=>{
        if(x>=0&&x<n&&y>=0&&y<rows)a.data.writeUInt32BE(c*256+255,4*(x+n*y))
    }
    const rect=(x,y,w,h,c)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)set(i,j,c)}
    const line=(p,q,c)=>{
        let m=Math.max(1,Math.abs(q[0]-p[0]),Math.abs(q[1]-p[1]))
        for(let j=0;j<=m;j++)set(Math.round(p[0]+(q[0]-p[0])*j/m),Math.round(p[1]+(q[1]-p[1])*j/m),c)
    }
    const save=(name,k,border=0)=>{
        const f=dir+name+'.png',w=n*k,h=rows*k
        const out=new PNG({width:w,height:h})
        for(let j=0;j<h;j++)for(let i=0;i<w;i++){
            const source=4*(Math.floor(i/k)+n*Math.floor(j/k))
            out.data.writeUInt32BE(a.data.readUInt32BE(source),4*(j*w+i))
        }
        fs.writeFileSync(f,PNG.sync.write(out))
        const meta=JSON.parse(fs.readFileSync(dir+'battle-erase.png.meta'))
        const id=x=>crypto.createHash('sha256').update('modu:pixel-ui:'+name+x).digest('hex').slice(0,32)
            .replace(/^(........)(....).(...).(...)(............)$/,'$1-$2-5$3-a$4-$5')
        const sub=Object.values(meta.subMetas)[0]
        Object.assign(meta,{width:w,height:h,filterMode:'point',uuid:id('atlas'),subMetas:{[name]:sub}})
        Object.assign(sub,{uuid:id('frame'),rawTextureUuid:meta.uuid,rawWidth:w,rawHeight:h,width:w,height:h,
            borderRight:border,borderTop:border,borderLeft:border,borderBottom:border})
        fs.writeFileSync(f+'.meta',JSON.stringify(meta,null,2)+'\n')
    }
    return {set,rect,line,save}
}
for(const [name,bg,rim,hi] of [
    ['lacquer',0x251f20,0x714535,gold],['jade',0x18323a,0x7b5035,0xeac481],
    ['confirm',0x9d3122,0x611d1d,0xffbd72],['cinnabar',0xb33d2b,0x6d261c,0xffaf66],
    ['paper',0xefd7a8,0x865532,0xb67d40],['simple',0xffe8bc,0xab6d35,0xca9355],
    ['pixelFrame',0x141d22,0xa26432,0xffcf77],['soot',0x241d1b,0x48342a,0x865532]]){
    const {set,rect,save}=tile()
    for(let j=0;j<40;j++)for(let i=0;i<40;i++){
        const x=Math.min(i,39-i),y=Math.min(j,39-j),d=Math.min(x,y)
        if(x+y<3)continue
        let c=d===0?ink:d===1?rim:d===2?hi:d===3?rim:bg
        if(x+y===3)c=ink
        if(x+y===4)c=rim
        if(x+y===5&&d>=1)c=hi
        if(d===2&&i>9&&i<30&&name!=='pixelFrame'&&j>20)c=bronze
        if(d>=4&&x+y<12&&name!=='pixelFrame'){
            if((x===4&&y<9)||(y===4&&x<9))c=rim
            if(x===5&&y===5||x===6&&y===6)c=hi
            if(x===5&&y===7||x===7&&y===5)c=rim
        }
        if(name==='soot'&&d>1)c=bg
        set(i,j,c)
    }
    save(name,2,18)
}
// A frame belongs to a named cut of an original sheet, never to a lineup slot.
// Measured in the full-resolution painting: left, top, width and the two
// coordinates of the eye glint in the finished 56x47 tile.
const framing={
    'paper1#1': [219,-8,224, 28,19], // 沈照红
    'paper1#2': [950,92,260, 30,16], // 陆横舟
    'paper1#3': [222,651,199, 29,12], // 秦听雨
    'paper1#4': [774,672,222, 31,17], // 迟星野
    'paper2#1': [253,40,170, 26,18], // 石千叠
    'paper2#2': [820,23,211, 28,18], // 祝飞焰
    'paper2#3': [239,632,230, 25,18], // 顾雁行
    'paper2#4': [816,641,218, 26,17], // 雷引秋
    'paper3#1': [218,50,231, 27,22], // 巫青篆
    'mist-selected#1': [315,126,435, 26,19], // 白凝霜
    'paper3#3': [173,634,217, 28,19], // 晏无咎
    'paper3#4': [876,689,206, 28,16], // 苏长明
    'paper4#1': [263,-4,212, 32,18], // 凌逐浪
    'paper4#2': [855,-1,203, 30,12], // 金砺
    'paper4#3': [242,630,217, 29,16], // 洛飞雪
    'paper4#4': [850,613,206, 31,16], // 燕北川
    'paper5#1': [217,37,205, 28,22], // 骆乘风
    'paper5#2': [905,34,190, 27,22], // 闻九章
    'paper5#3': [215,711,212, 30,19], // 机衡
    'paper5#4': [865,640,192, 31,15], // 墨连丝
    'paper6#1': [215,13,222, 28,18], // 许抱瓮
    'paper6#2': [878,11,254, 28,18], // 裴止戈
    'paper6#3': [211,637,214, 27,19], // 温含烟
    'paper6#4': [840,698,219, 28,18], // 唐小满
    'paper7#1': [278,113,217, 30,15], // 贺三更
    'paper7#2': [880,2,225, 29,19], // 桑寄舟
    'paper7#3': [197,730,229, 32,16], // 常青山
    'paper7#4': [868,640,213, 28,17], // 棠惊蛰
    'paper8#1': [175,53,235, 26,13], // 柳十音
    'paper8#2': [811,4,225, 31,18], // 汐问潮
    'paper8#3': [186,739,218, 32,17], // 瞿照水
    'paper8#4': [822,727,216, 28,18], // 卓忘年
}
const castDir='docs/modu/cast/'
const sources=require('../docs/modu/cast/cast.json')
const icons=require('../docs/modu/cast/icons.json')
const motion=require('../docs/modu/cast/motion.json')
const roster=Object.values(require('../assets/resources/json/static_hero.json'))
const seen=new Set()
for(const {id,res} of roster){
    const [source,,owner]=icons['assets/resources/icon/hero/'+res+'.png']
    if(owner!==id||source!==sources[id]||source!==motion[id].source||!framing[source]||seen.has(source))
        throw Error('Ambiguous portrait for '+res+': '+source)
    seen.add(source)
}

// Reduce the original dyes before shrinking. Skin disappears into the ink,
// leaving the contour and the original ornaments to identify each silhouette.
const shadow=0x13121a, face=0x211a23, silver=0xf4f4e6, navy=0x164364
function dye(source,r,g,b,x,y){
    if(source==='mist-selected#1'){
        if(r>155&&r-g<17)return silver
        if(b>r&&b>98)return 0x92b4cd
        if(b-r>23)return g>65?0x387b91:navy
        if(r>134&&g-b>28&&r<226)return gold
        return r>220?face:shadow
    }
    if(r>218&&g>193&&b>158&&g>b&&r>=g-5){
        if(source==='paper7#3'&&(x<29||y>20||x>38))return silver
        if(source==='paper8#4'&&(x<22||y>20||x>35))return silver
        if(source==='paper4#3'&&(x<23||x>32||y<10||y>23))return silver
        if(source==='paper6#2'&&y>25)return silver
        return face
    }
    if(r>162&&r>g*1.48&&g>b*1.45&&g>70)return 0xd76626
    if(r>144&&g>91&&r>b+45&&g>b+17)return gold
    if(r>155&&r>g*1.15&&b>=g)return 0xe56783
    if(r>93&&r>g*1.65&&r>b*1.32)return 0xc42c33
    if(b>82&&b>g*1.14&&r>=g*.97)return b>143?0xb3a4cc:0x754981
    if(r>62&&g<r*.72&&b>g*1.18)return 0x754981
    if(g>50&&g>r*1.18&&b<g*1.3)return 0x168183
    if(b>56&&b>g*1.22&&b>r*1.2)return b>140?0x527caa:0x244475
    if(r>85&&r>g*1.2&&g>b*1.15)return bronze
    return shadow
}

function portrait({id,res},img){
    const source=sources[id]
    const [left,top,width,ex,ey]=framing[source]
    // Paper sheets hold four people. A crop can reach past the seam, but
    // the eye must stay in the same quadrant as the reference portrait.
    if(source.startsWith('paper')){
        const col=Number(left+width*ex/56>=img.width/2)
        const row=Number(top+width*ey/56>=img.height/2)
        if(Number(source.split('#')[1])!==1+col+2*row)throw Error('Misplaced eye for '+res)
    }
    const {set,line,save}=tile(56,47)
    const pixels=[]
    const edge=i=>Math.round(width*i/56)
    for(let y=0;y<47;y++)for(let x=0;x<56;x++){
        const counts=new Map()
        let total=0,color=shadow,best=0
        for(let j=top+edge(y);j<top+edge(y+1);j++)for(let i=left+edge(x);i<left+edge(x+1);i++){
            const p=4*(i+img.width*j),d=img.data
            if(i<0||i>=img.width||j<0||j>=img.height||d[p+3]<90)continue
            const c=dye(source,d[p],d[p+1],d[p+2],x,y)
            const count=(counts.get(c)||0)+1
            counts.set(c,count)
            const weight=count*(c===gold?1.75:c===face?1:1.05)
            if(weight>best){color=c;best=weight}
            total++
        }
        const area=(edge(y+1)-edge(y))*(edge(x+1)-edge(x))
        pixels.push(total<area*.4?null:color)
    }
    for(let y=0;y<47;y++)for(let x=0;x<56;x++){
        const i=x+56*y,c=pixels[i]
        const prev=x>0?pixels[i-1]:c, up=y>0?pixels[i-56]:c
        const border=prev||up||x<55&&pixels[i+1]||pixels[i+56]
        if(c===face&&(prev===shadow||up===shadow)&&y>ey+6){
            set(x,y,bronze)
            continue
        }
        set(x,y,c||(border&&border!==face&&border!==shadow?shadow:0xe4c599))
    }
    const direction=source==='paper2#1'||source==='paper2#3'?-1:1
    set(ex,ey,light);set(ex+direction,ey,light);set(ex,ey+1,gold)
    for(const x of [0,55])for(const y of [0,46]){
        const dx=x?-1:1,dy=y?-1:1
        for(let k=0;k<5;k++)line([x+dx*k,y],[x,y+dy*k],ink)
        set(x+dx,y+dy,gold)
    }
    save(res,1)
}
const sheets=new Map()
for(const hero of roster){
    const file=sources[hero.id].split('#')[0]
    if(!sheets.has(file))sheets.set(file,PNG.sync.read(fs.readFileSync(castDir+file+'.png')))
    portrait(hero,sheets.get(file))
}
