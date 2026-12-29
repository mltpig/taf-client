// In-place spell choreography, baked against the original weighted paper rigs.
// Each row is a set of three keys: gathering, turning, and directing the spell.
// Angles in the picture plane, clockwise in degrees, relative to the resting
// pose. Columns: torso, upper arm, forearm, prop, free arm, free forearm.
// The weapon's angle is independent so a staff can stay upright as the elbow
// bends. Feet and pelvis keep their original world transforms throughout.
const forms={
    rain:    [[-5, 13,  7, 11,  8, -9],[-7,  5,-12,  4, 15,-16],[ 6,-13,-23,-38,-13, 14]], // rising edge
    hammer:  [[ 4,-10,  6, -6,  5,  8],[-6, 16, 12,  8, -6,-15],[ 6, -5, -2, -4, 13, 15]], // plant the hammer
    needle:  [[-4, 10, -8,-19, -7,  8],[-2, -9, -5, -3,-13, -6],[ 4,-12, 26, 43,  7, 11]], // flick two fingers
    moon:    [[ 2, 18, 13, 19, -5,-10],[-4,-14, -9,-24, 10, 16],[ 3, -6, 23, 22, 16, 24]], // circle the crescent
    wheel:   [[ 3, 10, 13,  6,  8, -4],[-6,-11,  3,-19, 13, 12],[ 5,-15, 24, 24,-14, -9]], // roll off the palm
    spear:   [[-3, 14, 10,-11,  3, -8],[-6, 10,-11, -8, 10,-17],[ 5,-12, -9,  9,-17,-11]], // check and turn the pole
    seal:    [[ 5, 10,  6,  6, -8, -9],[-5,-11,  2,-14,  8,-18],[ 6,  6, 21, 22, -9, 12]], // close and press
    frost:   [[ 2,  5, -4,  5, -8,-14],[-3, -4,  1, -6,  7, 11],[ 4, 16, 14, 13, 16, 18]], // open the fan hand
    brush:   [[-3,  4,-16,-12, -8,-14],[-6,  8,-21,-19,-16,-10],[ 7,-11, 12, 12,  8, 14]], // downstroke
    arrow:   [[ 3,  4, 11, 16,  6,  9],[-6, 12, -8,-12, 16, 12],[ 4,-15, 21, 35, -7,-15]], // draw and loose
    lance:   [[-5, 11,  6, -9, 14,  9],[-7, 14, -9,-11,  6, 14],[ 6,-20,  8, 13,-11,-14]], // send the spear point forward
    halberd: [[ 3,  7, -3,  9,-12, -6],[-5, 13, 11, -7,-14,-21],[ 5, -6, -4,  5,  6, 12]], // lift and stamp
    mirror:  [[-4,  8, -5,-11,  4,-12],[ 2,-11, 15,  3, 10,-11],[ 4, -9, 24, 32,-13, 21]], // turn the mirror out
    sheath:  [[ 3,  6, 13,  9,  9,  4],[-6,  3,-13,-18,  9, 16],[ 5,-13, -6,-10,-19,-12]], // cut with two fingers
    smoke:   [[-4,-12, -8,-15,  7,  6],[ 1,  7, 15, 12,  3, -8],[ 5,-13,  4,-23, -9,-14]], // pendulum
    lotus:   [[ 4, 11, 10,  4, 10, 12],[-4,  4,  3,  0,  5,  2],[-2,-14,-12, -5,-13,-12]], // both hands carry the lamp
    string:  [[-2, -8,-14,  9,-12,  8],[-3, 11, 19, -9, 14,-14],[ 4, 14,  4,  7,-17, 18]], // pull the strings
    fist:    [[ 3,  4,-13, -9, -9, -5],[-7, 14,-14,-13,  5, -7],[ 8,-16, 24, 26, 12,  6]], // short punch
    lute:    [[ 2, -7, 12,  3,  5,  5],[-4,  4,-17, -4,  2, -4],[ 3,-12, 19,  5, -4,  5]]  // one sweep of the strings
}

const ease=x=>x*x*(3-2*x)
// Delayed wrist, fabric and hair settle after the hand. No second wind-up
// on follow-up hits. Plucked strings and puppet threads get a finger return.
function directed(art,step){
    const [gather,coil,send]=forms[art]
    const sharp=['fist','needle','sheath','arrow'].includes(art)
    const heavy=['hammer','halberd','lance'].includes(art)
    function sample(j,lag=0){
        const a=gather[j],b=coil[j],c=send[j]
        const t=step-lag
        if(t<=0||t>=23)return 0
        const apex=sharp?10:heavy?8:9
        const keys=[[0,0],[4,a],[apex,b],[13,c],[15,c*(heavy?1.11:.92)],[18,c*.69],[21,-a*.16],[23,0]]
        for(let n=1;n<keys.length;n++)if(t<=keys[n][0]){
            const [x,y]=keys[n-1],[end,v]=keys[n]
            return y+(v-y)*ease((t-x)/(end-x))
        }
    }
    const lean=sample(0,-.3),hand=sample(3,.7)
    const breath=Math.sin(step*Math.PI/23)
    const shiver=['lute','string','needle'].includes(art)?Math.sin((step-13)*1.9)*Math.max(0,1-Math.abs(step-16)/3):0
    return (name,parent)=>{
        switch(name){
            case 'ribs':return lean
            case 'head':return .28*sample(0,-1)+breath*(step<8?3:-1)
            case 'leadShoulder':return sample(1)
            case 'leadElbow':return sample(2,.34)+shiver*6
            case 'leadWrist':return (art==='lute'?sample(2,.95):hand)+shiver*9
            case 'leadThumb':case 'leadIndex':return parent+sample(2,1)*.22
            case 'supportShoulder':return sample(4,.42)
            case 'supportElbow':return sample(5,.78)
            case 'supportWrist':return sample(5,1.06)
            case 'pipa0':return hand
            case 'bow0':return sample(4,.8)*.7
            case 'arrow0':return hand
            case 'doll0':case 'censer0':return sample(3,1.4)
        }
        const link=Number(name.slice(-1))||0
        if(/^(hair|ponytail|scarf|plume|ribbon|cape|tail|wing|train|sash|belt|skirt|coat|hem|panel|robe)/.test(name)){
            const delay=1.33+link*.88
            const hair=/^(hair|ponytail|ribbon|plume|wing|cape|tail|scarf)/.test(name)
            const drag=sample(0,delay)-sample(0,delay-2.1)
            return (hair?.93:.49)*(drag+.49*sample(0,delay)-3.4*breath)
        }
        if(/^(knot|pendant|tassel|chain|flare|doll)/.test(name))return .41*parent+sample(3,1.7+link)*.44
        if(/^sleeve/.test(name))return .61*parent+sample(0,link+1)
        return parent
    }
}

// Evaluate forward kinematics in the idle armature's space, preserving its
// original skin weights, submeshes and layer order. Rotate the chest at the
// waist and let the head counterbalance it. Pelvis and planted feet stay put.
function matrices(arm,art,step){
    return poseMatrices(arm,directed(art,step))
}
function poseMatrices(arm,pose){
    const map=new Map()
    function solve(bone){
        if(map.has(bone))return map.get(bone)
        const parent=bone.parent&&solve(bone.parent)
        const m=bone.globalTransformMatrix,base=bone.parent?.globalTransformMatrix
        const angle=pose(bone.name,parent?.angle||0)??parent?.angle??0
        const a=angle*Math.PI/180,c=Math.cos(a),s=-Math.sin(a)
        let tx=m.tx,ty=m.ty
        if(parent){
            const x=m.tx-base.tx,y=m.ty-base.ty
            const joint=bone.name==='ribs'?{c,s}:parent
            tx=parent.tx+joint.c*x-joint.s*y
            ty=parent.ty+joint.s*x+joint.c*y
        }
        const state={angle,c,s,tx,ty,matrix:{tx,ty,
            a:c*m.a-s*m.b,b:s*m.a+c*m.b,c:c*m.c-s*m.d,d:s*m.c+c*m.d}}
        map.set(bone,state)
        return state
    }
    return name=>solve(arm.getBone(name)).matrix
}

// ORIGIN of film marks at (0,0). Sample before draw() doubles the coordinates.
// Call once on the idle frame, then pin(layers) on each new frame.
function bindPaper(layers,texture,x,y){
    x+=.5; y=.5-y
    for(let l=layers.length-1;l>=0;l--){
        const {points,faces}=layers[l]
        for(let j=faces.length-3;j>=0;j-=3){
            const i=faces[j],k=faces[j+1],m=faces[j+2]
            const a=points[i],b=points[k],c=points[m]
            const bx=b.x-a.x,by=b.y-a.y,cx=c.x-a.x,cy=c.y-a.y,det=bx*cy-by*cx
            if(Math.abs(det)<1e-7)continue
            const u=((x-a.x)*cy-(y-a.y)*cx)/det,v=((y-a.y)*bx-(x-a.x)*by)/det
            if(u< -1e-7||v< -1e-7||u+v>1.0000001)continue
            const mix=(pts,key)=>pts[i][key]*(1-u-v)+pts[k][key]*u+pts[m][key]*v
            const tx=Math.floor(mix(points,'u')),ty=Math.floor(mix(points,'t'))
            if(!texture.data[(ty*texture.width+tx)*4+3])continue
            return next=>[mix(next[l].points,'x'),mix(next[l].points,'y')]
        }
    }
    throw Error('No visible triangle at '+x+', '+y)
}

// The rest costumes are bound for wind and breathing. A staff must not bend
// with the sleeve, nor a hammer head follow the nearby boot during a swing.
// Resolve the rigid length around the actual grip after solving the wrists.
function brace(art,base,pose,grip,tip){
    const pole=art==='spear'||art==='halberd'||art==='lance'
    const hammer=art==='hammer'
    if(!pole&&!hammer&&art!=='rain'&&art!=='brush')return
    const [x,y]=grip(base),[u,v]=grip(pose)
    const [a,b]=tip(base),[p,q]=tip(pose)
    const t=Math.atan2(q-v,p-u)-Math.atan2(b-y,a-x),c=Math.cos(t),s=Math.sin(t)
    for(let l=0;l<pose.length;l++){
        if(!l&&!hammer&&art!=='halberd')continue
        base[l].points.forEach(({x:X,y:Y},i)=>{
            const dx=X-x,dy=Y-y
            let w=1
            if(hammer){
                // The outer corner of the hammer is on the body cutout.
                w=Math.min((dy-6)/24,(x+24-X)/12)
            }else if(pole){
                if(!l&&Y>y-25)return
                const axis=(art==='lance'?.088:art==='spear'?-.045:0)
                w=(21-Math.abs(dx+axis*dy))/11
                if(art==='halberd'&&dy<-21)w=Math.max(w,(x+26-X)/12)
            }else if(art==='brush')w=(dx+dy)/38
            if(w<=0)return
            const vertex=pose[l].points[i]
            vertex.x+=(u+c*dx-s*dy-vertex.x)*Math.min(1,w)
            vertex.y+=(v+s*dx+c*dy-vertex.y)*Math.min(1,w)
        })
    }
}

module.exports={bindPaper,matrices,poseMatrices,brace}
