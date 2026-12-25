// Each row owns a seal, discipline and pair of attack phrases. Skill IDs deliberately come
// from the battle table: 31/32/33 use 40/50/60, and five actors have no auto.
export enum Flow { Cut, Spray, Wave, Coil, Rise, Draw, Flare, Root, Spiral, Leap, Echo }
const {Cut,Spray,Wave,Coil,Rise,Draw,Flare,Root,Spiral,Leap,Echo}=Flow
export enum School { Qi, Sword, Array }
const {Qi,Sword,Array:Circle}=School
// The names describe the cultivation practice behind each existing move.
// Number of rays and rotation direction are graphic properties only.
export const arts:[string,School,number,number][]=[
    ["红线渡厄剑诀",Sword,5,1],["逆水刀罡",Qi,2,-1],["听雨分光诀",Sword,7,1],["沧溟叠浪掌",Qi,5,1],
    ["负山真罡",Qi,4,-1],["三阳焚江阵",Circle,6,1],["天隼破云劲",Qi,3,1],["引霆护脉阵",Circle,4,-1],
    ["八方归潮阵",Circle,8,1],["寒潭剑莲阵",Circle,6,-1],["朱砂断契印",Circle,4,1],["长明养元功",Qi,5,1],
    ["江流行气诀",Qi,3,1],["双锋淬剑诀",Sword,2,-1],["霜棱御剑术",Sword,6,1],["雁行化剑诀",Sword,6,-1],
    ["白驹踏虚步",Qi,3,1],["镇江金身法",Qi,8,-1],["三才轮刃阵",Circle,3,1],["牵星织夜阵",Circle,7,-1],
    ["吞江吐纳功",Qi,4,-1],["匣中养剑诀",Sword,3,1],["四象青瘴阵",Circle,4,-1],["莲灯引魂法",Circle,8,1],
    ["鹤羽藏剑诀",Sword,3,-1],["八影遁符阵",Circle,8,-1],["青木回春功",Qi,5,1],["惊蛰伏雷阵",Circle,6,1],
    ["空谷传声功",Qi,5,-1],["江灵行水诀",Qi,3,1],["照影分光阵",Circle,8,-1],["薪火传元功",Qi,4,1]
]
export type Breath={
    skill:number, passive:boolean, school:School, art:cc.Vec4,
    owner:number, key:string, cell:number, tint:cc.Vec4, motion:Flow, major:boolean,
    size:number, life:number, drift:number, turn:number
}
const scores=new Map<number,Breath>()
export const patterns:Breath[]=[]
type Phrase=[Flow,number,number,number,number]
function add (owner:number, color:number, normal:Phrase, major:Phrase, passive:number[]=[]) {
    const cell=patterns.length
    const [,school,rays,spin]=arts[cell]
    const base=(owner>=10031 ? 100400+(owner-10031)*100 : owner*10)
    const auto=owner===10008 || owner===10021 || owner===10022 || owner===10025 || owner===10028 ? 0 : base+1
    const phrase=([motion,size,life,drift,turn]:Phrase,large:boolean):Breath=>({
        skill:large ? (owner===10021 ? 100211 : base+2) : auto,passive:!large && !auto,owner,key:'breath-'+owner,cell,school,art:new cc.Vec4(cell,school,rays,spin),motion,major:large,size,life,drift,turn,
        tint:new cc.Vec4((color>>16)/255,((color>>8)&255)/255,(color&255)/255,motion)
    })
    const small=phrase(normal,false), big=phrase(major,true)
    if (auto) scores.set(auto,small)
    scores.set(big.skill,big)
    for (const id of passive) scores.set(id,{...small,skill:id,passive:true})
    patterns.push(small)
}

// Width, lifetime, travel and turn describe only the painted layer.
add(10001,0xe22d28,[Cut,76,.24,39,-48],[Cut,158,.43,87,-129])
add(10002,0xff9e31,[Cut,82,.19,23,74],[Coil,149,.58,0,261])
add(10003,0x1284a7,[Spray,72,.24,37,5],[Spray,158,.59,74,-21])
add(10004,0x13bd9b,[Wave,83,.34,27,11],[Wave,154,.53,58,-37])
add(10005,0x07a989,[Flare,73,.24,19,-8],[Root,150,.56,19,0])
add(10006,0xfd4312,[Rise,78,.3,26,-10],[Flare,132,.44,18,18])
add(10007,0x008f88,[Spray,72,.24,27,8],[Leap,201,.64,153,-13])
add(10008,0xb085fa,[Flare,136,.37,0,42],[Root,155,.68,34,-17],[100081])
add(10009,0xa66de1,[Spiral,78,.32,20,68],[Coil,172,.69,0,-146])
add(10010,0x309dfd,[Wave,86,.33,20,12],[Spray,154,.66,52,37])
add(10011,0xff4328,[Cut,61,.26,23,16],[Draw,112,.46,0,49])
add(10012,0x199cc9,[Rise,59,.36,14,6],[Echo,158,.68,24,-12],[100123])
add(10013,0x09a37f,[Wave,82,.32,21,10],[Echo,162,.64,24,0])
add(10015,0xffc35a,[Spray,85,.35,32,-5],[Cut,126,.52,31,91])
add(10016,0x2389dd,[Spray,98,.36,33,25],[Flare,139,.48,17,78])
add(10017,0xd3372e,[Cut,71,.21,24,9],[Spray,166,.41,56,-8])
add(10018,0xf5a353,[Wave,84,.35,28,14],[Leap,173,.72,91,-21])
add(10019,0xffad26,[Rise,63,.35,16,11],[Root,93,.45,17,-9])
add(10020,0x41cbd5,[Spiral,83,.29,0,79],[Coil,134,.6,0,235])
add(10021,0xe27c95,[Wave,68,.24,33,8],[Spray,149,.56,49,-24],[100212])
add(10022,0x37afbc,[Draw,75,.36,0,-78],[Draw,158,.73,0,-205])
add(10023,0xe9915a,[Cut,92,.27,31,-54],[Draw,126,.58,0,-108])
add(10024,0x6ba12a,[Spiral,84,.36,21,-35],[Coil,151,.65,0,151])
add(10025,0xff9845,[Echo,73,.53,14,0],[Rise,102,.92,64,9],[100253])
add(10026,0x43b9bf,[Wave,66,.34,19,10],[Leap,136,.55,72,-15],[100260])
add(10027,0x8270de,[Spray,94,.33,26,10],[Wave,162,.59,74,-7])
add(10028,0x50b973,[Root,106,.51,16,-7],[Root,176,.89,35,6],[100280])
add(10029,0x996bff,[Flare,98,.31,0,45],[Flare,157,.54,0,-69])
add(10030,0xf79987,[Echo,73,.33,7,0],[Echo,170,.72,21,-3],[100300])
add(10031,0x159abe,[Wave,97,.4,21,-14],[Leap,180,.72,112,-26],[100400,100409])
add(10032,0x80c7fe,[Draw,81,.34,0,-41],[Spiral,144,.62,0,149])
add(10033,0xff681c,[Rise,81,.31,19,10],[Wave,134,.59,36,-13])

export function score (id:number) { return scores.get(id) }
// Equipment can cast its own fire, mirror and wing shots with a prefixed
// row ID. Share the matching vapour without crediting the hero a new cast.
export function projectile (id:number) {
    switch (id % 900000000) {
        case 110001: case 110002: case 610002: return score(100061)
        case 110004: case 910001: return score(100502)
        case 610001: return score(100201)
        case 800012: return score(100152)
        case 800016: return score(100071)
        default: return score(id % 900000000)
    }
}
export function trait (owner:number) {
    return patterns[owner-(owner>10014 ? 10002 : 10001)]
}
