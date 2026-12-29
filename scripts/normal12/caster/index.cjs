// Reuse the weighted idle costume. Every exposure is relative to the same
// neutral pose, including the return stroke. No turn-sheet substitutions.
const score=require('./score.cjs')
const {draw}=require('../../jade-film-render.cjs')
const {bindPaper}=require('../../jade-ritual.cjs')
const rods=require('./rods.cjs')
const clamp=x=>Math.max(0,Math.min(1,x))
function at(keys,f){
    const j=keys.findIndex(k=>k[0]>=f)
    if(j<0||!j)return keys[0].map(()=>0)
    const a=keys[j-1],b=keys[j],r=(f-a[0])/(b[0]-a[0])
    const t=r*(.53+.47*r*(3-2*r))
    return b.map((v,i)=>a[i]+(v-a[i])*t-keys[0][i])
}

// The grip and emitter follow their original painted triangles. Solve these
// once per armature, before rasterisation changes the layer coordinates.
const bindings=new WeakMap()
function bind(actor,pins){
    if(!bindings.has(actor)){
        const {layers,texture}=actor.rest()
        const grip=bindPaper(layers,texture,...pins.slice(0,2))
        const tip=bindPaper(layers,texture,...pins.slice(2))
        bindings.set(actor,{layers,grip,tip})
    }
    return bindings.get(actor)
}
module.exports=({style,clip,phase,t,actor,pins})=>{
    const keys=score[clip],art=style.art
    const f=phase==='in'?11*t:phase==='hit'?11+4*t:15+9*t
    if(f===0||f===24)return actor.frame('idle',0)
    const [,x,y,lean,upper,lower,hand,prop,free,look]=at(keys,f)
    const drag=at(keys,f-1.6),late=at(keys,f-2.2)
    const settle=clamp((24-f)/4)
    if(art==='spear'||art==='brush')return rods(actor,clip,f,x,y,lean,(late[3]-lean)*settle)
    const rest=bind(actor,pins)
    const float=['moon','frost','lute'].includes(art)
    const shoulder=upper*.47,elbow=lower*.52,wrist=hand*.48
    const swing=prop*.68
    const angles={
        ribs:lean*.68,head:look*.7,
        leadShoulder:shoulder,leadElbow:elbow,leadWrist:wrist,
        supportShoulder:art==='lotus'?shoulder:free*.35,
        supportElbow:art==='lotus'?elbow:free*.57,
        supportWrist:art==='lotus'?wrist:free*.44,
        moon0:swing,mirror0:swing,
        flower0:wrist,lotus0:swing,rod0:swing,pipa0:swing,
        censer0:swing,tassel0:drag[7]*.44*settle,doll0:drag[7]*.72*settle
    }
    const {layers,texture}=actor.pose(0,(key,parent)=>{
        if(key in angles)return angles[key]
        if(/^(hair|plume|ribbon|cape|sash|train|skirt|hem|coat|robe)/.test(key)){
            const lag=key.endsWith('0')?drag:late
            return (lag[3]*.25+.37*(lag[3]-lean)+lag[9]*.24)*settle
        }
        if(/^sleeve/.test(key))return (drag[8]*.3+lean*.5)*settle
        return parent
    })
    for(const [i,layer] of layers.entries()){
        const origin=rest.layers[i].points
        // Average neighbouring displacements at stitched joints. Leave small
        // props free to turn, and avoid folding the wide, painted hems.
        const delta=layer.points.map((p,k)=>[p.x-origin[k].x,p.y-origin[k].y])
        for(const [j,p] of layer.points.entries()){
            const q=origin[j]
            const w=float?1:clamp((-q.y-8)/79)
            let [dx,dy]=delta[j],sum=1
            if(layer.slot==='body'||art==='frost')for(let k=0;k<origin.length;k++){
                const d=(origin[k].x-q.x)**2+(origin[k].y-q.y)**2
                if(d>900)continue
                const weight=(1-d/900)**3
                dx+=weight*delta[k][0];dy+=weight*delta[k][1];sum+=weight
            }
            const folds=float?clamp((-q.y-38)/66):1
            p.x=q.x+(dx/sum*(.45+.55*folds)+x)*w
            p.y=q.y+(dy/sum*(.32+.68*folds)+y)*w
        }
    }
    return draw(layers,texture,[0,0,...rest.grip(layers),...rest.tip(layers)])
}
