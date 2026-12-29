// Coordinates run from 0 to 100 across the original, unmirrored drawing.
// The root is planted at the base. Each branch extends from its attachment
// to the indicated tip. The second branch can move against the first one.
type Branch=[number,number,number,number]
type Body="hound"|"brute"|"wing"|"coil"|"fin"|"caster"
type Rig=[Body,Branch,Branch,Branch?]
const rigs:Record<number,Rig>={
    // Body, neck to muzzle, wing root / tail base to tip, second limb.
    3:["hound",[43,52,15,72],[40,38,81,15]],                    // 当康
    4:["brute",[37,51,10,61],[89,42,71,7]],                    // 旋龟
    7:["hound",[38,55,11,62],[41,46,86,22],[31,42,16,24]],     // 穷奇
    9:["coil",[54,40,18,43],[50,36,89,27],[52,67,90,62]],      // 烛龙
    10:["brute",[46,45,25,29],[42,31,80,19],[71,46,61,83]],    // 朱厌
    11:["hound",[36,62,12,67],[65,55,36,20],[71,56,87,12]],    // 狰
    12:["wing",[39,47,14,40],[58,52,88,17],[47,43,85,66]],     // 蛊雕
    13:["hound",[29,49,13,33],[32,30,65,16],[74,53,91,36]],    // 驳
    14:["brute",[43,44,21,37],[37,26,72,23],[76,52,93,39]],    // 猰貐
    15:["fin",[41,65,15,71],[46,54,86,6],[72,67,97,73]],       // 蠃鱼
    16:["fin",[43,61,18,77],[82,47,73,10],[40,56,62,89]],      // 赤鱬
    17:["coil",[57,26,23,28],[48,58,76,29]],                   // 巴蛇
    18:["coil",[46,57,44,15],[40,66,11,38],[57,64,87,35]],     // 相柳
    19:["brute",[47,51,29,40],[46,32,79,17],[71,49,76,75]],    // 狌狌
    20:["hound",[30,49,12,38],[29,26,61,18],[76,51,91,67]],    // 鹿蜀
    21:["hound",[41,52,12,48],[36,30,80,15],[53,46,86,50]],    // 天狗
    22:["hound",[39,59,16,67],[68,51,46,13],[71,55,89,22]],    // 讙
    23:["coil",[38,43,13,41],[42,44,81,8],[52,55,92,38]],      // 肥遗
    24:["brute",[46,42,41,29],[51,29,78,11],[70,43,82,72]],    // 长右
    25:["wing",[46,51,34,41],[49,29,86,17],[40,32,9,19]],      // 酸与
    26:["brute",[46,50,32,43],[48,30,80,18],[69,51,71,76]],    // 狍鸮
    27:["wing",[49,58,48,32],[58,26,92,29],[39,27,8,30]],      // 帝江
    28:["brute",[37,54,16,48],[64,47,48,15],[68,49,90,27]],    // 陆吾
    29:["brute",[42,43,16,33],[45,26,81,25],[43,37,43,63]],    // 开明兽
    30:["coil",[35,44,14,36],[47,49,91,13],[74,68,95,58]],     // 应龙
    31:["fin",[43,62,19,73],[78,40,65,10],[37,61,56,87]],      // 虎蛟
    32:["hound",[32,53,12,55],[60,43,52,10],[68,49,94,26]],    // 猼訑
    33:["wing",[39,51,32,38],[62,36,89,65],[23,39,7,68]],      // 颙
    34:["hound",[35,53,11,59],[86,51,82,12],[37,33,65,14]],    // 类
    35:["wing",[29,54,11,39],[49,49,88,63],[43,32,78,8]],      // 凤凰
    36:["wing",[34,50,19,36],[60,42,85,13],[38,52,73,67]],     // 凫徯
    37:["brute",[42,58,18,71],[41,46,72,9],[54,55,87,36]],     // 毫彘
    38:["hound",[36,49,14,42],[78,41,86,13],[31,38,19,12]],    // 狡
    39:["wing",[43,46,16,38],[54,36,89,47],[29,28,11,49]],     // 数斯
    40:["hound",[29,49,14,38],[36,43,83,15],[68,53,90,66]],    // 英招
    41:["hound",[39,60,17,73],[85,49,53,12]],                  // 孟极
    42:["hound",[29,62,11,58],[72,58,50,16],[22,50,34,21]],    // 耳鼠
    43:["fin",[43,56,17,62],[45,46,76,14],[52,54,91,76]],      // 何罗鱼
    44:["brute",[41,50,23,52],[80,42,79,10],[39,37,45,12]],    // 蜚
    45:["coil",[38,38,13,39],[49,41,87,9],[52,64,89,53]],      // 鸣蛇
    46:["hound",[31,46,8,54],[15,39,55,14],[70,51,93,38]],     // 夫诸
    47:["wing",[36,55,13,51],[43,47,89,17],[69,59,89,77]],     // 化蛇
    48:["caster",[41,48,36,30],[16,44,27,57],[71,46,53,59]],   // 雷神
    49:["caster",[42,45,38,28],[43,19,81,13],[30,45,15,65]],   // 祝融
    50:["caster",[42,45,29,30],[28,42,7,34],[44,28,76,18]]     // 西王母
}

// The seventh interval ends at contact. Keep the next nine equally spaced
// intervals tied to the *reported* recovery, even with haste or a hold.
export function strikeFrame(start:number,hit:number,end:number,now:number){
    const phase=now<hit?7*(now-start)/Math.max(1,hit-start):7+9*(now-hit)/Math.max(1,end-hit)
    return Math.max(0,Math.min(15,Math.floor(phase)))
}

// The returning bosses have three existing sections of hand-painted motion.
// Resample independently so contact is always the first striking pose.
// Skip shared drawings in recovery (e.g. Gonggong repeats his coil at 5).
const lordRecovery=[2,3,4,6,8,9]
export function lordFrame(frame:number){
    return frame<7?{phase:0,ratio:frame/7}:frame<10?{phase:1,ratio:(frame-7)/2}:
        {phase:2,ratio:lordRecovery[frame-10]/9}
}

const relax=(u:number)=>u<=0?0:u>=1?1:u*u*(3-2*u)
const drive=[0,-.12,-.33,-.62,-.79,-.5,.34,1,.89,.63,.39,.19,.05,-.06,-.04,0]
const follow=[0,.14,.29,.41,.55,.51,.17,-.37,-.8,-.92,-.54,-.21,.11,.18,.09,.03]
const settle=[0,.12,.39,.72,.93,.85,.45,-.09,-.23,-.06,.16,.19,.13,.05,.01,0]

// A branch rotates around its base. Weight towards the distal half and
// taper across the limb, preventing a wing sweep from pulling the torso.
function joint([x0,y0,x1,y1]:Branch,angle:number,aspect:number){
    const px=.01*x0,py=.01*y0,dx=(x1-x0)*.01*aspect,dy=(y1-y0)*.01
    const length=Math.sqrt(dx*dx+dy*dy),ux=dx/length,uy=dy/length
    const breadth=.32+length*.22,s=Math.sin(angle),k=Math.cos(angle)-1
    return (x:number,y:number,out:{x:number,y:number})=>{
        const a=(x-px)*aspect,b=y-py
        const projection=a*ux+b*uy
        const along=relax(projection/(.8*length))*(1-relax((projection-length)/.48))
        const side=relax(1-Math.abs(a*uy-b*ux)/breadth)
        const w=along*side
        out.x+=(k*a-s*b)*w/aspect
        out.y+=(s*a+k*b)*w
    }
}

// Continuous idle phase, or a fixed attack index. Hit stop must freeze all
// joints including delayed feather and tail motion. The local axis points
// down. Handle the whole-actor mirror and foot travel only in DuelStage.
export function beastPose(chapter:number,aspect:number,phase:number,attack=-1,hurt=0){
    const [kind,face,branch,secondary]=rigs[chapter]
    const wing=kind==="wing",fin=kind==="fin",coil=kind==="coil",heavy=kind==="brute"
    const casting=kind==="caster"
    const airborne=fin||chapter===27
    const f=2*Math.PI*phase
    const rise=Math.sin(f),head=Math.sin(f-.54),tail=Math.sin(f-1.31)
    const quick=Math.sin(2*f+.37)
    const thrust=attack<0?0:drive[attack],trail=attack<0?0:follow[attack]
    const load=attack<0?0:settle[attack]
    const recoil=hurt===1?.68:hurt===2?1:hurt===3?.31:0
    const lean=thrust*(casting?.052:coil?.11:heavy?.069:.086)-recoil*.052
    const bob=(airborne?.026:heavy?.014:.018)*rise
    const squat=(heavy?.061:coil?.024:.044)*load
    const jaw=joint(face,.044*head+(wing?.16:casting?.07:.12)*thrust-.062*recoil,aspect)
    const swing=wing?.096:heavy?.046:fin?.105:.079
    const rear=joint(branch,swing*(tail+.21*quick)+trail*(wing?.25:.18),aspect)
    const far=secondary&&joint(secondary,swing*(.73*Math.sin(f-2.16)-.31*quick)+.17*trail,aspect)
    const pitch=lean-.008*head,s=Math.sin(pitch),k=Math.cos(pitch)-1
    return (x:number,y:number,out:{x:number,y:number})=>{
        out.x=x
        out.y=y
        jaw(x,y,out)
        rear(x,y,out)
        if(far)far(x,y,out)
        const a=(out.x-.55)*aspect,b=out.y-.82
        const weight=airborne?1:relax((.86-y)/.35)
        // Transform child coordinates about the body hinge, pinning feet
        // and coiled bases while the chest expands and the jaw winds up.
        out.x=x+weight*(out.x-x+(k*a+s*b+(.01*head-.028*thrust))/aspect)
        out.y=y+weight*(out.y-y+k*b-s*a-bob+squat+recoil*.031)
    }
}
