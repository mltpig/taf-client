// Work at the original 348 px costume resolution. Cut on the cuff, under
// the fingers and along the printed trim. A throw must remove the object,
// never the hand. Coordinates are in the uncropped, resting ink drawing.
const {createCanvas,Path2D}=require('../../medium-roster/deps.cjs')('@napi-rs/canvas')
const {draw}=require('../../jade-film-render.cjs')
const cuts={
    needle:{
        hip:[106,147],neck:[94,71],shoulder:[117,90],grip:[132,57],wrist:[139,84],
        trim:['#19182e','#283963','#ffe5ba'],
        sleeve:'M125 95L133 84L145 80L182 105V275H130L128 147L131 142L128 132Z',
        hand:'M133 87L137 75L126 61L128 52L135 55L148 65L143 86Z',
        prop:'M123 28H150L144 61L135 55L128 52L123 54Z',
        hem:[78,180]
    },
    wheel:{
        hip:[139,144],neck:[125,70],shoulder:[152,91],grip:[189,67],wrist:[174,84],
        trim:['#481728','#89252a','#ffcd8b'],
        sleeve:'M161 94L170 79L181 74L212 107V244L161 244L159 190L158 113Z',
        hand:'M170 85L175 67L188 58L194 61L204 58L208 66L197 78L180 84Z',
        prop:'M150 -1H232V62L206 66L203 60L194 62L186 59L177 65H150Z',
        hem:[88,203]
    },
    seal:{
        hip:[173,171],neck:[155,108],shoulder:[181,126],grip:[190,68],wrist:[203,99],
        trim:['#141c26','#0b3848','#ffe3be'],
        sleeve:'M191 86L209 86L285 125L275 190L232 196L223 195Q217 181 201 175L198 148Z',
        hand:'M198 101L180 75L182 67L181 54L186 55L204 70L205 87L211 99Z',
        prop:'M165 23H212V80L200 88L198 65L184 54L180 66L186 80H177L158 49Z',
        hem:[102,191]
    },
    arrow:{
        hip:[143,150],neck:[136,60],shoulder:[159,85],grip:[36,193],wrist:[55,178],
        trim:['#180f19','#322425','#f2bc61'],
        sleeve:'M171 109L190 72H206L224 140V257H188L174 207L181 205L174 163L173 136Z',
        hand:'M194 79L189 50L199 47L212 55L202 81Z',
        prop:'M175 5L203 5L200 49L191 51Z',
        front:'M42 182L94 111L126 81L111 193L61 239Z',
        bow:'M0 50H50L60 83L51 95Q19 140 38 160L42 177L55 171L59 182L43 205L51 218L40 237L46 261L67 302V350H46L51 309L24 246L16 209L0 175Z',
        hem:[70,246]
    }
}
function cut(actor,art){
    const {layers,texture,anchors,scale}=actor.rest()
    for(const layer of layers)for(const p of layer.points){p.x/=scale;p.y/=scale}
    const {pixels,width,height,marks}=draw(layers,texture,anchors)
    const spec=cuts[art],make=()=>createCanvas(width,height).getContext('2d')
    const photo=make(),im=photo.createImageData(width,height)
    im.data.set(pixels)
    photo.putImageData(im,0,0)
    const base=make(),parts={}
    base.drawImage(photo.canvas,0,0)
    for(const key of ['hand','prop','sleeve','front','bow']){
        if(!spec[key])continue
        const path=new Path2D(spec[key]),part=make()
        part.save();part.clip(path);part.drawImage(base.canvas,0,0);part.restore()
        base.globalCompositeOperation='destination-out'
        base.fill(path)
        if(key!=='front'){
            base.lineWidth=key==='sleeve'?2:1.5
            base.stroke(path)
        }
        if(art==='seal'&&key==='hand'){
            const img=part.getImageData(0,0,width,height),p=img.data
            for(let i=0;i<p.length;i+=4)if(p[i]-p[i+1]>54)p[i+3]=0
            part.putImageData(img,0,0)
        }
        if(art==='arrow'&&key==='bow'){
            part.clearRect(43,166,27,41)
            part.clearRect(29,146,4,4)
        }
        if(art==='wheel'&&key==='sleeve')part.clearRect(156,242,8,4)
        parts[key]=part.canvas
    }
    // Restore the silk behind the bow and the seams hidden in the original
    // picture. The fingers, bow and loose arrow now move independently.
    base.globalCompositeOperation='source-over'
    if(art==='arrow'){
        base.clearRect(0,168,55,82)
        base.clearRect(169,0,53,60)
        base.clearRect(14,95,34,21)
        base.clearRect(178,73,28,27)
        base.clearRect(111,160,6,9)
        base.clearRect(0,235,62,90)
        // The belt tails pass *behind* the idle bow. Continue the ribbon
        // right through the occluded strip before the bow lifts clear.
        base.fillStyle='#f3bd66';base.strokeStyle='#201819';base.lineWidth=2.5
        const sash=new Path2D('M104 198Q73 239 42 245Q8 252 1 280L22 269Q2 294 18 316Q18 285 50 269Q86 251 104 222')
        base.fill(sash);base.stroke(sash)
        base.globalCompositeOperation='destination-over'
        base.fillStyle='#302123'
        base.fill(new Path2D('M72 308L87 318L105 305L85 295Z'))
        base.fill(new Path2D('M162 96L175 120L176 184L169 205L159 178Z'))
        base.fillStyle='#f3bd66'
        base.fill(new Path2D('M165 133L172 148L178 205H172Z'))
    }
    if(art==='wheel')base.clearRect(164,52,50,31)
    if(art==='needle')base.clearRect(124,34,28,47)
    if(art==='seal')base.clearRect(179,63,5,6)
    const {data}=base.getImageData(0,0,width,height)
    return {...spec,...parts,origin:marks.slice(0,2),base:{data,width,height}}
}
module.exports=cut
