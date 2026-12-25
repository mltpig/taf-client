// Bake the six stances into one DragonBones armature per enemy. This step
// emits only geometry, binds and animation curves. UVs reuse the original art.
const fs=require('fs'), ts=require('typescript'), assert=require('node:assert/strict')
const source=fs.readFileSync('assets/scripts/app/module/pve/FoeFrames.ts','utf8')
const api={}
new Function('exports',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(api)
const root='assets/resources/inkFoes/'
const emit=(name,content,importer)=>{
    const path=root+name+'.json',json=JSON.stringify(content)
    if(process.argv.includes('--check')){
        assert.equal(fs.readFileSync(path,'utf8')===json,true,path+' needs rebuilding')
        assert.equal(JSON.parse(fs.readFileSync(path+'.meta')).importer,importer)
    }else{
        fs.writeFileSync(path,json)
        if(!fs.existsSync(path+'.meta'))fs.writeFileSync(path+'.meta',JSON.stringify({
            ver:'1.0.3',uuid:require('crypto').randomUUID(),importer,subMetas:{}},null,2))
    }
}
// Points in atlas pixels, ordered by FoeFrames. Each row marks waist, face,
// shoulder, elbow, grip, tip, free hand, scarf tip, then both knee/foot pairs.
const pins={lord:[
  [254,290,248,176,185,216,150,258,142,309,50,422,393,275,470,214,182,365,159,438,343,365,365,438],
  [794,316,805,206,718,233,687,261,656,293,513,327,929,294,1015,219,700,370,649,439,898,379,947,439],
  [1273,317,1262,193,1219,230,1159,210,1163,139,1170,35,1407,303,1515,215,1167,354,1151,442,1400,385,1421,442],
  [259,820,224,713,169,751,146,777,126,806,27,890,389,735,480,681,161,848,124,937,376,851,421,937],
  [800,815,752,707,699,751,660,785,643,850,536,950,903,738,993,689,702,871,656,945,829,855,881,945],
  [1301,742,1304,655,1238,706,1187,763,1169,798,1063,915,1457,800,1510,660,1223,840,1178,938,1374,838,1407,938]
]}
const round=x=>Math.round(x*1000)/1000
function distance(x,y,a,b){
    const [u,v]=a,dx=b[0]-u,dy=b[1]-v
    const t=Math.max(0,Math.min(1,((x-u)*dx+(y-v)*dy)/Math.max(1,dx*dx+dy*dy)))
    return Math.hypot(x-u-dx*t,y-v-dy*t)
}
const leads=require('../docs/modu/brush/jade/leads.json')
const gestures=require('./jade-forms.cjs')
function armature(kind,sheet){
    const special=leads[kind],right=kind==='shen'
    const name='abyss_'+kind
    const bones=[{name:'root'}],display=[],SubTexture=[],animation=[]
    const positions=[[0,0]]
    for(const [i,[x,y,w,h,px,py,k]] of sheet.frames.entries()){
        const [hip,head,arm,elbow,hand,tip,off,tail,knee,foot,rear,heel]=Array.from({length:12},(_,n)=>(special?special.pins:pins[kind])[i].slice(n*2,n*2+2))
        const lerp=(a,b,t)=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]
        const chest=lerp(hip,head,.5),neck=lerp(hip,head,.73)
        const joints=[],prefix='p'+i+'_'
        function bind(key,parent,a,b,radius=1){
            const ref=parent?joints.find(j=>j.key===parent).index:0
            const [u,v]=[(a[0]-x-px)*k*400,(a[1]-y-py)*k*400]
            const index=bones.length
            positions.push([round(u),round(v)])
            bones.push({name:prefix+key,parent:bones[ref].name,length:round(Math.hypot(b[0]-a[0],b[1]-a[1])*k*400),
                transform:{x:round(u-positions[ref][0]),y:round(v-positions[ref][1])}})
            joints.push({index,key,a,b,radius})
        }
        bind('belt',null,hip,lerp(hip,[hip[0],foot[1]],.55),1.18)
        bind('ribs','belt',hip,neck,1.14)
        bind('head','ribs',neck,head,1.3)
        bind('plume','head',head,[head[0]+(right?-100:100),head[1]-35])
        bind('scarf','ribs',chest,lerp(chest,tail,.57))
        bind('tail','scarf',lerp(chest,tail,.57),tail,1.26)
        bind('arm','ribs',arm,elbow)
        bind('wrist','arm',elbow,hand)
        bind('weapon','wrist',hand,tip,1.35)
        // A marker at the distal end inherits the rigid weapon transform
        // without contributing a new influence to the texture mesh.
        bind('edge','weapon',tip,tip)
        joints.pop()
        if(right){
            bind('sleeve','wrist',hand,lerp(hand,hip,.58))
            bind('hem','belt',lerp(hip,heel,.35),lerp(hip,heel,.92))
        }
        bind('guard','ribs',chest,off,.92)
        bind('front',null,hip,knee)
        bind('shin','front',knee,foot,1.15)
        bind('back',null,hip,rear)
        bind('heel','back',rear,heel,1.15)
        const key=name+'_'+i
        SubTexture.push({name:key,x,y,width:w,height:h})
        const mesh={name:key,type:'mesh',width:w,height:h,vertices:[],triangles:[],uvs:[],weights:[],bonePose:[],slotPose:[1,0,0,1,0,0]}
        const nx=special?21:17,ny=special?21:17,used=new Set()
        for(let j=0;j<=ny;j++)for(let l=0;l<=nx;l++){
            const v=j/ny,Y=y+h*v
            const u=l/nx,X=x+w*u
            mesh.vertices.push(round((w*u-px)*k*400),round((h*v-py)*k*400))
            mesh.uvs.push(+u.toFixed(6),+v.toFixed(6))
            if(j<ny&&l<nx){
                const a=j*(nx+1)+l,b=a+nx+1
                mesh.triangles.push(a,a+1,b,b,a+1,b+1)
            }
            const ns=joints.map(({index,key,a,b,radius})=>{
                let d=distance(X,Y,a,b)/radius
                if(special||kind==='lord'){
                    // The head of the axe and the round shield are rigid.
                    const blade=distance(X,Y,hand,tip)
                    const l=Math.hypot(tip[0]-hand[0],tip[1]-hand[1])
                    const u=((X-hand[0])*(tip[0]-hand[0])+(Y-hand[1])*(tip[1]-hand[1]))/(l*l)
                    if(!right){
                        const r=Math.hypot(X-off[0],Y-off[1])
                        if(r<72)d=key==='guard'?0:d+90
                        if(u>.27&&blade<76)d=key==='weapon'?0:d+95
                    }
                    if(u>0&&blade<(right?23:47)){
                        if(key==='weapon')d*=.08
                        else d+=Math.min(50,u*130)
                    }
                    if(key==='sleeve'&&Y<hand[1])d+=28
                }
                if(key==='belt'&&Y>Math.max(knee[1],rear[1]))d+=30
                return {index,d}
            }).sort((a,b)=>a.d-b.d).slice(0,3)
            const weights=ns.map(n=>Math.exp(-(n.d*n.d-ns[0].d*ns[0].d)/820))
            const n=weights.filter(a=>a>.09).length,sum=weights.slice(0,n).reduce((a,b)=>a+b)
            mesh.weights.push(n)
            for(let a=0;a<n;a++){
                used.add(ns[a].index)
                mesh.weights.push(ns[a].index,+(weights[a]/sum).toFixed(6))
            }
        }
        for(const index of [...used].sort((a,b)=>a-b))mesh.bonePose.push(index,1,0,0,1,...positions[index])
        display.push(mesh)

        function score(clip,curves){
            const rows={}
            for(const [key,curve] of Object.entries(curves)){
                const [joint,channel='angle']=key.split('.')
                const line=rows[joint]||(rows[joint]={name:prefix+joint})
                line[channel==='angle'?'rotateFrame':'translateFrame']=curve.map((v,j)=>({
                    duration:j===curve.length-1?0:60/(curve.length-1),tweenEasing:0,
                    ...(Array.isArray(v)?{x:v[0],y:v[1]}:{rotate:v})
                }))
            }
            animation.push({name:clip,duration:60,playTimes:1,bone:Object.values(rows),
                slot:[{name:'paper',displayFrame:[{duration:60,value:i}]}]})
        }
        if(special){
            score('pose'+i,gestures[kind][i])
            continue
        }
        if(i===0){
            score('breath',{'ribs.xy':[[0,0],[-1,-4],[0,-6],[0,-2],[0,0]],head:[0,-2,0,2,0],
                plume:[0,5,0,-5,0],scarf:[0,-4,-1,3,0],tail:[3,-4,-6,4,3],
                wrist:[0,3,0,-3,0],weapon:[0,2,0,-2,0],guard:[0,-2,0,2,0]})
            score('settle',{ribs:[-7,2,0],head:[-5,-2,0],weapon:[12,-5,0],guard:[-4,3,0],scarf:[-7,6,0],tail:[6,-9,0]})
        }
        if(i===1){
            // Two foot plants per cycle. A boot lifts on its return stroke,
            // while the opposite boot travels along the ground.
            const range=25
            score('stride',{
                'front.xy':[[0,0],[range,0],[0,-26],[-range,0],[0,0]],
                'back.xy':[[0,-26],[-range,0],[0,0],[range,0],[0,-26]],
                shin:[0,-11,-15,8,0],heel:[-15,8,0,-11,-15],
                'belt.xy':[[0,7],[1,-4],[0,7],[-1,-4],[0,7]],ribs:[-2,2,-2,2,-2],head:[3,-1,2,-1,3],
                arm:[-7,1,7,1,-7],wrist:[-4,4,4,-3,-4],guard:[6,0,-6,0,6],
                weapon:[4,-7,3,-3,4],plume:[-6,0,6,0,-6],scarf:[-3,6,-3,6,-3],tail:[4,-8,4,-8,4]})
            score('ready',{'belt.xy':[[0,0],[0,5],[2,9]],ribs:[-2,3,6],head:[0,-2,-4],arm:[1,6,10],
                weapon:[-7,2,10],scarf:[-4,5,8],tail:[4,-2,8]})
            score('recover',{ribs:[-6,1,0],head:[-4,2,0],arm:[-8,-2,0],wrist:[-6,4,0],
                weapon:[9,-3,0],guard:[4,-5,0],scarf:[6,-3,0],tail:[-8,4,0]})
        }
        if(i===2||i===3){
            const raised=i===2
            score(raised?'coil':'drive',{
                'belt.xy':raised?[[0,2],[3,7],[2,3]]:[[3,0],[-3,2],[-6,0]],
                ribs:raised?[0,5,7,5,-4]:[4,0,-6],head:[0,-3,2],
                arm:raised?[1,7,11,5,-14]:[7,2,-5],
                wrist:[4,8,-8],weapon:raised?[2,7,8,0,-22]:[7,-2,-10],
                guard:[3,-5,-9],plume:[0,7,-7],scarf:[0,6,-6],tail:[-4,8,-7]})
        }
        if(i===4){
            for(const dir of [1,-1]){
                const q=x=>dir*x
                score(dir===1?'cut':'reverse',{
                    'belt.xy':[[0,0],[-3,3],[0,1]],ribs:[0,-3,2],head:[0,-2,4],plume:[-6,7,-3],
                    arm:[0,q(-3),q(3)],wrist:[0,q(-3),q(2)],weapon:[0,q(-6),q(-8),q(2),q(4)],
                    guard:[0,6,-2],scarf:[-8,-3,6],tail:[-6,9,4,-3,0]})
            }
        }
        if(i===5){
            score('flinch',{ribs:[0,7,1,-4,-7],head:[0,10,4,-3,-8],arm:[1,6,-4],guard:[0,9,-3],
                weapon:[-9,-2,12,6,0],scarf:[3,8,-5],tail:[4,-7,8]})
            score('fall',{'belt.xy':[[0,0],[8,12],[14,36]],ribs:[0,12,28],head:[0,16,6],arm:[1,-11,-18],
                weapon:[-5,-19,-32],guard:[0,12,27],front:[0,7,17],back:[0,-5,-12],tail:[0,-19,-12]})
        }
    }
    const rig={name,type:'Armature',frameRate:60,aabb:{x:-300,y:-440,width:600,height:460},bone:bones,slot:[{name:'paper',parent:'root'}],
        skin:[{name:'default',slot:[{name:'paper',display}]}],animation,defaultActions:[{gotoAndPlay:special?'pose0':'breath'}]}
    const floats=display.reduce((a,m)=>a+2*m.vertices.length+3*(m.weights.length-m.vertices.length/2)/2,0)
    assert(floats<32767)
    emit(kind+'_ske',{name,frameRate:60,version:'5.5',compatibleVersion:'5.5',armature:[rig]},'dragonbones')
    emit(kind+'_tex',{name,width:1536,height:1024,imagePath:(kind==='regent'?'lord':kind)+'.png',SubTexture},'dragonbones-atlas')
    console.log(kind,animation.length,'motions,',bones.length,'bones,',floats,'mesh floats')
}
for(const [kind,sheet] of Object.entries(api.foeFrames))armature(kind,sheet)


for(const [kind,sheet] of Object.entries(leads))armature(kind,sheet)
