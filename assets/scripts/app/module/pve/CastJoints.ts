import {InkScene,clamp,ease} from "./HuntInk"
import {PaperMesh} from "./PaperMesh"

// Neck / leading shoulder pivots on a 100 x 66 guide laid over each crop
// (not over the entire page). Follow the actual posture through crouches,
// airborne drawings, handstands and, for Dijiang, the central wing root.
// Keys below 100 are the chapter numbers used by ShanhaiCast.
const necks:Record<number,number[]>={
    10002:[54,18,54,26,51,27,60,21,54,23,45,32,42,28,39,29,51,30,44,34,54,35,54,18],
    10003:[50,19,51,17,43,18,56,18,52,19,46,18,48,17,51,19,46,16,49,27,51,18,50,19],
    10004:[51,24,53,21,50,26,50,22,50,23,46,22,47,22,47,24,48,23,49,25,47,22,51,24],
    10006:[51,20,46,27,55,28,54,25,48,22,46,28,48,23,46,31,46,25,47,22,48,22,51,20],
    10007:[56,19,52,17,54,22,56,23,46,20,43,24,40,18,39,22,47,36,47,22,48,19,56,19],
    10009:[55,21,50,22,50,25,52,26,49,21,46,23,49,26,48,24,51,24,49,21,48,24,55,21],
    10010:[54,21,53,23,52,25,53,27,55,24,52,23,51,23,51,23,53,24,49,25,50,25,54,21],
    10011:[51,19,51,20,50,20,52,20,55,22,53,27,55,33,57,33,55,25,51,21,50,20,51,19],
    10017:[56,17,55,18,55,18,56,24,51,27,48,28,48,24,50,34,50,23,47,21,49,24,54,17],
    10018:[54,21,47,23,52,30,65,41,55,30,49,28,51,26,50,23,53,27,49,32,51,24,54,21],
    10019:[55,20,56,24,57,30,54,31,51,25,54,28,54,39,49,28,50,25,52,32,54,27,55,20],
    10021:[52,20,52,19,56,18,54,19,52,19,51,19,50,19,51,20,49,20,55,21,50,19,52,20],
    10023:[53,20,53,24,55,29,57,28,54,30,52,30,51,23,50,22,51,21,51,21,52,21,52,20],
    10024:[50,20,47,20,53,20,54,25,52,22,47,22,48,20,43,20,45,18,45,22,45,20,47,20],
    10025:[47,21,46,21,47,21,58,30,56,29,53,25,50,25,45,24,42,23,39,23,46,23,47,21],
    10027:[56,19,54,19,55,19,54,20,51,19,40,18,44,20,37,20,40,20,36,20,39,21,44,20],
    10029:[53,21,54,22,54,25,54,26,53,26,50,26,50,25,49,25,51,26,51,23,50,22,52,21],
    10030:[52,19,52,19,54,19,55,21,54,19,53,21,55,21,57,19,55,19,56,19,54,20,52,19],
    [-1]:[53,22,51,29,56,22,56,22,55,23,55,26,60,24,56,28,54,27,54,32,57,30,53,22],
    [-4]:[53,20,52,22,55,24,53,22,58,24,59,28,61,24,58,24,61,25,56,31,52,24,53,21],
    [-5]:[54,23,48,28,47,38,54,27,47,30,54,28,56,26,51,30,55,28,53,29,48,29,54,23],
    [-6]:[55,28,55,31,50,42,56,24,53,25,52,42,54,40,53,21,54,21,52,42,53,35,54,26],
    [-7]:[46,27,43,39,47,39,49,39,41,30,48,35,53,26,54,26,54,28,60,46,45,41,46,27],
    3:[41,39,41,50,42,47,41,39,48,36,39,36,36,31,41,40],
    4:[31,42,34,45,38,46,42,49,46,35,47,33,41,47,31,42],
    7:[33,42,37,46,38,36,47,33,43,26,42,45,49,34,34,42],
    9:[35,27,40,22,35,28,38,38,48,33,40,22,45,38,35,27],
    10:[41,31,41,46,46,39,44,38,51,31,50,30,46,29,41,31],
    11:[34,42,33,50,36,41,43,49,42,39,52,46,60,53,34,42],
    12:[42,37,43,35,36,34,42,32,46,37,49,29,45,37,42,37],
    13:[37,36,45,47,48,26,45,39,42,31,43,45,46,34,37,36],
    14:[41,39,42,45,46,33,43,35,44,43,47,40,46,46,41,39],
    15:[34,40,37,27,39,42,43,29,43,30,42,31,36,42,34,40],
    16:[31,45,43,42,39,26,44,36,44,29,38,45,37,47,31,45],
    17:[43,22,46,31,52,18,45,24,42,36,44,33,49,20,43,22],
    18:[44,34,39,34,43,34,54,35,50,34,47,30,49,32,44,34],
    19:[43,35,38,34,47,41,53,34,48,33,56,36,50,39,43,35],
    20:[37,32,43,39,44,29,46,29,49,27,47,26,39,33,37,32],
    21:[38,39,40,39,39,33,43,32,42,32,37,44,45,25,38,39],
    22:[36,42,35,44,40,33,37,29,43,44,44,30,43,33,36,42],
    23:[35,36,39,37,44,28,42,36,45,37,43,31,49,34,35,36],
    24:[45,33,44,44,46,37,52,28,50,32,49,40,49,38,45,33],
    25:[47,34,44,34,46,31,43,39,45,32,42,32,48,36,47,34],
    26:[41,34,41,36,51,31,49,28,47,31,46,40,47,40,41,34],
    27:[48,34,48,38,46,34,46,37,48,33,47,34,47,31,48,34],
    28:[36,39,36,40,43,40,45,42,41,40,44,34,51,44,36,39],
    29:[35,38,40,39,49,37,43,39,47,41,51,31,51,35,35,38],
    30:[31,24,45,38,42,27,35,29,48,27,43,32,44,40,31,24],
    31:[36,45,43,43,47,30,38,36,49,44,47,38,45,47,36,45],
    32:[41,38,37,41,38,45,39,43,37,36,37,29,38,24,41,38],
    33:[37,38,36,36,35,36,44,36,57,37,49,37,50,36,37,38],
    34:[39,38,38,45,43,35,45,34,39,39,44,32,46,40,39,38],
    35:[33,35,30,40,35,44,35,32,34,30,48,34,41,25,33,35],
    36:[33,34,35,41,36,42,36,31,39,31,44,29,42,38,33,34],
    37:[35,40,36,47,47,50,38,35,41,34,38,46,37,45,35,40],
    38:[34,33,37,42,42,44,40,44,47,27,44,32,46,32,34,33],
    39:[37,38,40,41,37,34,45,31,43,31,45,32,43,36,37,38],
    40:[35,29,35,39,42,28,38,35,41,31,45,27,44,37,35,29],
    41:[42,41,41,46,41,46,39,36,44,32,41,44,42,31,42,41],
    42:[41,41,43,46,40,36,42,35,47,37,52,33,42,41,41,41],
    43:[35,42,34,41,36,43,35,39,37,40,37,39,34,34,35,42],
    44:[44,36,43,41,48,38,43,39,40,36,45,42,39,33,44,36],
    45:[35,34,40,34,43,31,45,30,45,31,48,27,43,32,35,34],
    46:[36,34,42,41,45,47,43,26,46,41,42,31,44,31,36,34],
    47:[36,45,35,42,43,35,45,30,45,32,41,45,39,43,36,45],
    48:[41,30,47,28,48,28,45,28,47,27,48,29,43,35,41,30],
    49:[43,32,46,34,48,30,51,30,49,32,51,32,49,34,43,32],
    50:[44,22,44,29,46,22,46,27,48,24,45,33,42,22,44,22]
}
// Paired supplemental drawings from shanhaiBeats.png.
const inserts=[40,35,38,41,42,43,43,37,48,33,48,31]

const wings=new Set([-5,7,12,15,23,25,27,30,33,35,36,39,40,45,47])
const coils=new Set([-4,9,16,17,18,23,30,31,43,45,47])
const upright=new Set([-1,10,19,24,26,48,49,50])
const heavy=new Set([-1,-6,3,4,10,13,14,24,26,28,29,37,44,48,10002,10018,10019,10029])
const thrust=new Set([10017,10018,10023,10029])
const delicate=new Set([10003,10010,10021,10025,10027,10030])
const resolution=16

// A damped shoulder release. Close-together strikes add only the momentum
// recovered since the last one. The response uses delivered contacts only.
function impulse(s:InkScene,lag:number,duration:number){
    let value=0
    for(let i=s.index;i>=0;i--){
        const u=(s.age-s.hits[i]-lag)/duration
        if(u>=1)break
        if(u>0)value+=Math.sin(Math.PI*u)*(1-u)*1.65*(i?clamp((s.hits[i]-s.hits[i-1])/88):1)
    }
    return value
}

// Local joint rotations are in true picture aspect, then skinned back onto
// the unmodified source drawing. Only the active attack needs a vertex buffer.
export class CastJoints {
    private readonly mesh=new PaperMesh(resolution)

    draw(sprite:cc.Sprite,s:InkScene,pose:number,ratio:number,footX=.5,footY=1,markX?:number,markY?:number){
        const {id,age,startAge,finishAge}=s
        const hero=id>=10000,standing=hero||upright.has(id),wing=wings.has(id),coil=coils.has(id)
        const strong=heavy.has(id),fine=delicate.has(id)
        const extra=!hero&&id>0&&pose>=8
        const joints=extra?inserts:necks[id],i=2*(extra?pose-8:pose)
        const neckX=joints[i]/100,neckY=joints[i+1]/66
        const axis=hero?ratio:-ratio
        const backX=(footX-neckX)*axis
        const waistX=standing?backX*.72:coil?backX*.5:backX*.5-.14
        const waistY=(footY-neckY)*(standing?.50:coil?.58:.18)
        // The time base is shared with the actual painted attack. A hit
        // stop freezes all joints and a skipped frame needs no catch-up.
        const inTime=Math.max(1,-startAge),last=s.hits[s.hits.length-1]
        const recovery=Math.max(1,finishAge-last)
        const gather=clamp(1+age/inTime),returning=clamp(s.end/recovery)
        const shift=Math.sin(2*Math.PI*gather)*Math.sin(Math.PI*gather)
        const load=Math.sin(Math.PI*gather)
        const reach=ease((gather-.68)/.32)*(1-ease(returning/.65))
        const rest=Math.sin(Math.PI*returning)*(1-returning)*1.68
        const recoil=impulse(s,0,strong?184:128)*(1-ease(returning))
        const bend=(strong?.097:fine?.058:.078)*(shift+reach-.95*recoil-.46*rest)
        const drop=(strong?.043:fine?.021:.032)*(load+.56*recoil+.54*rest)
        const look=-bend*.62-.047*load+.065*recoil
        const sweep=(thrust.has(id)?.088:standing?.114:.093)*(load-shift*.55-.84*reach+recoil-.38*rest)
        // Hair, cloth, tails and wings trail the change in direction.
        const wind=clamp(1+(age-52)/inTime)
        const carry=impulse(s,48,strong?218:169)
        const settle=Math.sin(2*Math.PI*returning)*Math.sin(Math.PI*returning)
        const sweepBack=(wing?.145:coil?.12:.089)*
            (Math.sin(2*Math.PI*wind)*Math.sin(Math.PI*wind)-.76*carry+.77*settle)*(1-ease((returning-.74)/.26))
        const cos=Math.cos(bend),sin=Math.sin(bend),cx=(1-cos)*waistX+sin*waistY,cy=(1-cos)*waistY-sin*waistX+drop
        const headC=Math.cos(bend+look),headS=Math.sin(bend+look)
        const armC=Math.cos(bend+sweep),armS=Math.sin(bend+sweep)
        const tailC=Math.cos(bend+sweepBack),tailS=Math.sin(bend+sweepBack)
        const rootX=standing?0:waistX,rootY=standing?0:waistY
        // Lock all four grid corners enclosing the launch mark. Otherwise
        // even an exact pin in the evaluator can drift after interpolation.
        const pin=markX!=null&&markY!=null
        const wristX=pin?(markX-neckX)*axis:.34,wristY=pin?markY-neckY:.05
        const length=Math.max(.12,Math.hypot(wristX,wristY))
        return this.mesh.apply(sprite,(u,v,out)=>{
            const x=(u-neckX)*axis,y=v-neckY
            const feet=ease((footY-v-1/resolution)/.31)
            const lock=pin?ease((Math.max(Math.abs(u-markX),Math.abs(v-markY))-1/resolution)/.16):1
            // Blend the head and weapon chains only near their joint. The
            // leading muzzle of a quadruped pivots ahead of its shoulders.
            const head=ease((standing?.015-y:x+.02)/.16)
            const arm=ease(((x*wristX+y*wristY)/length-.02)/.26)*(1-head)
            const train=ease((-x-(standing?.03:.08))/.31)*(wing?ease((.24-y)/.33):1)
            const c=cos+(headC-cos)*head+(armC-cos)*arm
            const b=sin+(headS-sin)*head+(armS-sin)*arm
            const dx=(c-1)*x-b*y+cx
            const dy=(c-1)*y+b*x+cy
            const tailX=(tailC-1)*x-tailS*y+(cos-tailC)*rootX-(sin-tailS)*rootY+cx
            const tailY=(tailC-1)*y+tailS*x+(cos-tailC)*rootY+(sin-tailS)*rootX+cy
            // Limit travel smoothly to 1/12 of a cel height. Wide, swept
            // wings must not fold through the pinned foot on a short return.
            const mx=dx+(tailX-dx)*train,my=dy+(tailY-dy)*train
            const weight=feet*lock/Math.sqrt(1+144*(mx*mx+my*my))
            out.x=u+mx*weight/axis
            out.y=v+my*weight
        })
    }

    clear(sprite:cc.Sprite){this.mesh.clear(sprite)}
}
