// The new inked reactions share the actor's own pages and foot pivot. The
// first two impact cels are also the opening of a lethal hit. No bones or
// interpolation between poses, just uniform scaling to the idle artwork.
const fs=require('node:fs'),{PNG}=require('pngjs')
const {draw}=require('./jade-film-render.cjs')
const plates={
    1:{height:234,rows:[0,252,503,768,1024],
        feet:[[270,244],[244,244],[236,244],[259,239],[253,239],[244,239],
              [258,236],[250,236],[242,234],[267,234],[247,234],[240,234]]},
    4:{height:237,rows:[0,249,510,768,1024],
        feet:[[271,240],[246,240],[225,240],[259,240],[251,240],[239,240],
              [264,240],[258,240],[256,240],[290,240],[263,240],[245,240]]},
    5:{height:235,rows:[0,256,510,768,1024],
        feet:[[246,247],[237,247],[228,248],[244,237],[241,238],[232,238],
              [255,241],[225,240],[206,238],[260,229],[235,229],[225,228]]},
    6:{height:214,rows:[0,248,506,768,1024],
        feet:[[287,231],[270,231],[245,231],[282,231],[263,231],[257,231],
              [281,232],[250,232],[240,232],[290,231],[249,232],[230,233]]},
    7:{height:238,rows:[0,260,515,768,1024],
        feet:[[274,252],[242,252],[228,252],[267,243],[238,243],[231,243],
              [259,242],[227,241],[215,241],[262,234],[243,234],[234,234]]}
}
module.exports=function reactions(style,stage,animate,onInk){
    const id=-style.id,{height,rows,feet}=plates[id]
    const atlas=PNG.sync.read(fs.readFileSync('docs/modu/brush/jade/deities/recoil'+id+'.png'))
    const scale=style.filmHeight/height
    const frames=feet.map(([x,y],i)=>{
        const row=Math.floor(i/3),u=i%3*512,v=row*256
        const pin=(a,b)=>({x:(a-u-x)*scale,y:(b-v-y)*scale,u:a,t:b})
        const top=rows[row],bottom=rows[row+1]
        const points=[pin(u,top),pin(u+512,top),pin(u,bottom),pin(u+512,bottom)]
        const cel=draw([{points,faces:[0,1,2,2,1,3]}],atlas,[0,0,null,null,null,null])
        // Body landmarks for the elemental gods. Pick the closest painted
        // points on the torso and leading silhouette at the same level.
        if(onInk){
            const {width:w,height:h,marks}=cel
            marks.splice(2,4,...onInk(cel,w*.4,h*.52),...onInk(cel,w*.14,h*.52))
        }
        return cel
    })
    const [,hit,out]=stage.restFrames
    animate('flinch',hit,t=>frames[Math.round(t*5)])
    const fall=[0,1,6,7,8,9,10,11]
    animate('fall',out,t=>frames[fall[Math.round(t*7)]])
}
