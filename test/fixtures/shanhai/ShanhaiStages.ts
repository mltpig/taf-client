import type {Battle,Order,Rules,Unit} from "../../../assets/scripts/app/module/pve/DuelService"

export type Beast=Unit & {normalDamage:number,ultimateDamage:number,beats:number,fx:string}

// The passive template shares the duel's actual condition, threshold and charge
// rules. The beast has its own name, speed and attack rather than a hero ID.
type Species=[string,string,number,boolean,string,number,number,string]
const species:Species[]=[
    // name, ultimate, speed, ranged, effect, hits, passive template, passive name
    ["九尾狐","九尾夺魄",168,true,"chord",3,10007,"狐影"],
    ["毕方","焚羽燎原",153,true,"wildfire",4,10006,"燎羽"],
    ["当康","五谷丰登",133,false,"echo",2,10019,"厚土"],
    ["旋龟","玄甲震地",120,false,"river",2,10023,"缩甲"],
    ["刑天","干戚裂岳",149,false,"venom",3,10029,"执干"],
    ["夔牛","震鼓崩霄",137,false,"storm",2,10001,"雷蹄"],
    ["穷奇","穷追噬影",170,false,"cross",4,10003,"掠风"],
    ["共工","怒决天河",155,true,"river",4,10004,"回水"],
    ["烛龙","昼夜轮转",161,true,"echo",3,10030,"衔烛"],
    ["朱厌","赤足撼山",145,false,"wildfire",3,10024,"连拳"],
    ["狰","五尾裂石",144,false,"cross",5,10019,"石骨"],
    ["蛊雕","啼血穿云",166,true,"venom",4,10018,"斜飞"],
    ["驳","虎踞金戈",140,false,"shatter",3,10029,"角盾"],
    ["猰貐","食魂咆哮",164,false,"venom",2,10006,"逐血"],
    ["蠃鱼","振鳍翻潮",146,true,"river",4,10027,"潜鳞"],
    ["赤鱬","赤鳞分浪",156,true,"river",3,10017,"贯浪"],
    ["巴蛇","吞象",124,false,"venom",2,10023,"蜕皮"],
    ["相柳","九首蚀骨",154,true,"venom",6,10025,"毒幕"],
    ["狌狌","疾步惊林",169,false,"cross",5,10003,"疾行"],
    ["鹿蜀","长歌入云",152,true,"chord",3,10030,"和鸣"],
    ["天狗","吞月",163,false,"echo",2,10010,"掩月"],
    ["讙","百声齐鸣",157,true,"chord",5,10024,"追音"],
    ["肥遗","赤地千里",130,true,"wildfire",3,10011,"旱甲"],
    ["长右","四耳听潮",148,false,"river",4,10004,"浪隐"],
    ["酸与","六目凶光",158,true,"echo",6,10021,"凶兆"],
    ["狍鸮","巨口吞山",134,false,"venom",2,10006,"贪食"],
    ["帝江","六足踏歌",165,true,"chord",6,10018,"振翼"],
    ["陆吾","九尾巡天",143,false,"shatter",4,10002,"镇山"],
    ["开明兽","九首照幽",139,false,"echo",3,10009,"明鉴"],
    ["应龙","行云布雨",160,true,"storm",5,10001,"天威"]
]
export const beasts=species.map(s=>s[0])

interface Stage {
    name:string
    foes:number[]
    cells:number[]
    spirit:number
    mechanic:string
    hint:string
    tip:string
    open?:(battle:Battle,lord:Unit)=>void
    reveal?:(battle:Battle,lord:Unit,order:Order)=>void
    prefer?:(battle:Battle,lord:Unit,ultimate:boolean)=>Unit
    damage?:(battle:Battle,lord:Unit,actor:Unit,target:Unit,ultimate:boolean)=>number
}

const heroes=(b:Battle)=>b.units.filter(u=>u.id>0&&u.hp>0)
const monsters=(b:Battle)=>b.units.filter(u=>u.id<0&&u.hp>0)
const prior=(b:Battle)=>b.rounds[b.round-2]
const lane=(u:Unit)=>Math.floor(u.cell/3)
const depth=(u:Unit)=>u.cell%3
const loss=(u:Unit)=>u.maxHp-u.hp
const speed=(u:Unit)=>u.speed
function rage(b:Battle,u:Unit,amount:number){
    u.rage=Math.min(b.rageMax,Math.max(0,u.rage+amount))
}
function highest(units:Unit[],score:(u:Unit)=>number){
    return units.reduce((a,u)=>{
        if(!a)return u
        const diff=score(u)-score(a)
        return diff>0||diff===0&&u.cell<a.cell?u:a
    },undefined as Unit)
}

// Cells are row-major on each side's own board. Every row runs rear to
// front. A stage's first species is its lord, regardless of initiative.
export const stages:Stage[]=[
    {
        name:"青丘迷阵",foes:[0,4,1,2,3],cells:[4,2,0,6,8],spirit:2,
        mechanic:"寻隙",hint:"九尾狐优先攻击气血最少的侠客。",tip:"让护卫守1号位，金钟保护伤员。",
        prefer:b=>highest(heroes(b),u=>-u.hp)
    },{
        name:"丹火阵",foes:[1,3,4,0,2],cells:[0,5,8,3,2],spirit:4,
        mechanic:"火雨",hint:"偶数回合，后排侠客多受35%伤害。",tip:"主力移到中排，后排留好金钟。",
        damage:(b,l,a,t)=>b.round%2===0&&t.id>0&&depth(t)===0?1.35:1
    },{
        name:"丰年阵",foes:[2,4,3,1,0],cells:[3,5,2,6,1],spirit:1,
        mechanic:"谷雨",hint:"每轮初，当康给失血最多的受伤同伴加260盾。",tip:"点杀当康，切断护盾来源。",
        open:(b,l)=>{
            if(!l.hp)return
            const friend=highest(monsters(b).filter(u=>u!==l&&loss(u)>0),loss)
            if(friend)friend.shield+=260
        }
    },{
        name:"玄甲阵",foes:[3,5,2,4,1],cells:[5,8,0,2,6],spirit:1,
        mechanic:"藏甲",hint:"旋龟受普攻减伤50%，受绝招增伤25%。",tip:"传功催出绝招，趁满怒点杀旋龟。",
        damage:(b,l,a,t,ult)=>t===l?(ult?1.25:.5):1
    },{
        name:"裂岳阵",foes:[4,3,6,0,1],cells:[4,5,2,0,7],spirit:1,
        mechanic:"孤勇",hint:"每轮初，刑天每少一名同伴便多得15怒。",tip:"先打刑天，留镇魂压低怒气。",
        open:(b,l)=>{if(l.hp)rage(b,l,(5-monsters(b).length)*15)}
    },{
        name:"流波雷阵",foes:[5,4,7,1,2],cells:[2,5,6,0,8],spirit:4,
        mechanic:"雷鼓",hint:"每3轮雷鼓一响，异兽全体加40怒。",tip:"鼓响前击倒异兽，响后用镇魂压怒。",
        open:b=>{if(b.round%3===0)for(const u of monsters(b))rage(b,u,40)}
    },{
        name:"逆风阵",foes:[6,5,1,7,4],cells:[8,2,3,6,5],spirit:4,
        mechanic:"猎影",hint:"穷奇优先追击后排速度最快的侠客。",tip:"让高速侠客前移，或给他金钟。",
        prefer:b=>highest(heroes(b).filter(u=>depth(u)===0),speed)
    },{
        name:"天河阵",foes:[7,3,6,2,5],cells:[1,2,8,7,5],spirit:2,
        mechanic:"逆流",hint:"每轮初，前排侠客减20怒，后排加20怒。",tip:"护卫挡在前排，主攻退后蓄怒。",
        open:b=>{for(const u of heroes(b))rage(b,u,(1-depth(u))*20)}
    },{
        name:"钟山夜阵",foes:[8,5,6,7,2],cells:[3,5,2,0,8],spirit:3,
        mechanic:"昼夜",hint:"我方奇数轮近战增伤25%，偶数轮远攻增伤25%。",tip:"按昼夜交替给近战和远攻传功。",
        damage:(b,l,a)=>a.id>0&&a.ranged===(b.round%2===0)?1.25:1
    },{
        name:"赤足阵",foes:[9,3,1,5,6],cells:[2,5,6,8,4],spirit:4,
        mechanic:"嗔战",hint:"我方每下点杀令，朱厌立即加40怒。",tip:"换用传功，或等朱厌满怒再点杀。",
        reveal:(b,l,o)=>{if(l.hp&&o.skill===1)rage(b,l,40)}
    },{
        name:"章莪阵",foes:[10,6,9,0,3],cells:[4,1,7,3,5],spirit:1,
        mechanic:"聚石",hint:"狰的上下左右每有一名同伴，便减伤15%。",tip:"先清狰身边的四只异兽。",
        damage:(b,l,a,t)=>t===l?1-.15*monsters(b).filter(u=>Math.abs(lane(l)-lane(u))+Math.abs(depth(l)-depth(u))===1).length:1
    },{
        name:"鹿吴阵",foes:[11,1,8,6,3],cells:[6,0,3,2,5],spirit:2,
        mechanic:"啼魂",hint:"每轮初，蛊雕削去最快侠客25怒。",tip:"让快手吸引啼声，传功给第二快的侠客。",
        open:(b,l)=>{
            const fast=highest(heroes(b),speed)
            if(l.hp&&fast)rage(b,fast,-25)
        }
    },{
        name:"辟兵阵",foes:[12,10,1,5,7],cells:[5,2,0,8,3],spirit:1,
        mechanic:"借盾",hint:"侠客出手时仍有护盾，伤害翻倍。",tip:"把金钟给即将出手的满怒侠客。",
        damage:(b,l,a)=>a.id>0&&a.shield>0?2:1
    },{
        name:"弱水阵",foes:[13,3,11,2,6],cells:[8,5,3,0,2],spirit:4,
        mechanic:"逐伤",hint:"气血不超过一半的侠客多受40%伤害。",tip:"给半血侠客套金钟，别让追击得手。",
        damage:(b,l,a,t)=>t.id>0&&t.hp*2<=t.maxHp?1.4:1
    },{
        name:"飞鳍阵",foes:[14,7,12,8,6],cells:[7,0,5,3,2],spirit:2,
        mechanic:"潮生",hint:"我方留手时额外恢复1灵，仍受上限限制。",tip:"灵力不足时留手，下一轮就能用点杀。",
        reveal:(b,l,o)=>{if(!o.skill)b.mana[0]=Math.min(b.manaMax,b.mana[0]+1)}
    },{
        name:"赤鳞阵",foes:[15,3,8,6,14],cells:[0,5,3,8,7],spirit:4,
        mechanic:"折光",hint:"同路侠客打赤鱬增伤50%，跨路伤害减半。",tip:"把主攻放在上路，点杀赤鱬。",
        damage:(b,l,a,t)=>t===l?(lane(a)===lane(l)?1.5:.5):1
    },{
        name:"吞象阵",foes:[16,11,12,10,9],cells:[4,0,5,2,8],spirit:1,
        mechanic:"吞灵",hint:"偶数轮揭令后，巴蛇吞我方1点余灵换25怒。",tip:"偶数轮用尽灵力，让巴蛇无灵可吞。",
        reveal:(b,l)=>{
            if(l.hp&&b.round%2===0&&b.mana[0]>0){b.mana[0]--;rage(b,l,25)}
        }
    },{
        name:"九首阵",foes:[17,16,4,11,15],cells:[6,2,5,1,3],spirit:3,
        mechanic:"余毒",hint:"上轮被绝招打伤的侠客，本轮初减40怒。",tip:"用金钟完全吸收绝招，或用镇魂打断。",
        open:b=>{
            const events=prior(b)?.events||[]
            for(const u of heroes(b))if(events.some(e=>e.target===u.id&&e.kind==="ultimate"&&e.hits.some(h=>h.damage>0)))rage(b,u,-40)
        }
    },{
        name:"招摇阵",foes:[18,6,10,15,17],cells:[2,8,5,0,6],spirit:4,
        mechanic:"识令",hint:"我方连续两轮下同种灵令，狌狌立即满怒。",tip:"轮换灵令，留手也能断开连令。",
        reveal:(b,l,o)=>{if(l.hp&&o.skill&&prior(b)?.orders[0].skill===o.skill)l.rage=b.rageMax}
    },{
        name:"杻阳阵",foes:[19,16,12,11,18],cells:[0,1,2,6,8],spirit:3,
        mechanic:"和鸣",hint:"每轮初，鹿蜀给同路的其他异兽各加30怒。",tip:"集火上路，先除鹿蜀。",
        open:(b,l)=>{if(l.hp)for(const u of monsters(b))if(u!==l&&lane(u)===lane(l))rage(b,u,30)}
    },{
        name:"吞月阵",foes:[20,3,14,15,16],cells:[8,5,3,0,2],spirit:3,
        mechanic:"食月",hint:"揭令后我方若无余灵，本轮绝招伤害减半。",tip:"绝招将至，至少留1灵。",
        damage:(b,l,a,t,ult)=>a.id>0&&ult&&!b.mana[0] ? .5 : 1
    },{
        name:"翼望阵",foes:[21,19,11,9,12],cells:[0,6,3,8,5],spirit:4,
        mechanic:"回声",hint:"讙优先追击上轮最后打伤它的在场侠客。",tip:"记住谁最后伤到讙，下轮用金钟保护。",
        prefer:(b,l)=>{
            const events=prior(b)?.events||[]
            for(let i=events.length-1;i>=0;i--){
                const e=events[i]
                if(e.target!==l.id||!e.hits.some(h=>h.damage>0))continue
                const u=b.units.find(v=>v.id===e.hero&&v.hp>0)
                if(u)return u
            }
        }
    },{
        name:"太华阵",foes:[22,9,4,15,10],cells:[3,8,5,0,2],spirit:1,
        mechanic:"大旱",hint:"从第3轮起，每轮初我方最多保留2灵。",tip:"前两轮尽早用灵，别囤到旱季。",
        open:b=>{if(b.round>=3)b.mana[0]=Math.min(2,b.mana[0])}
    },{
        name:"四耳阵",foes:[23,20,12,7,14],cells:[1,2,5,3,6],spirit:2,
        mechanic:"涨水",hint:"按上、中、下路轮流涨水，该路侠客多受40%伤害。",tip:"首轮护上路，次轮护中路，第三轮护下路。",
        damage:(b,l,a,t)=>t.id>0&&lane(t)===(b.round-1)%3?1.4:1
    },{
        name:"六目阵",foes:[24,11,16,22,13],cells:[7,0,5,3,2],spirit:4,
        mechanic:"凶鸣",hint:"上轮若有异兽阵亡，本轮初全体侠客减20怒。",tip:"集中一轮击倒多只异兽，只减一次怒。",
        open:b=>{
            if(prior(b)?.events.some(e=>e.target<0&&e.hits.some(h=>!h.hp)))for(const u of heroes(b))rage(b,u,-20)
        }
    },{
        name:"钩吾阵",foes:[25,12,17,6,19],cells:[2,5,6,8,3],spirit:4,
        mechanic:"贪食",hint:"狍鸮击倒侠客后，下一轮开始时满怒。",tip:"护住濒危侠客，满怒后用镇魂。",
        open:(b,l)=>{
            if(l.hp&&prior(b)?.events.some(e=>e.hero===l.id&&e.hits.some(h=>!h.hp)))l.rage=b.rageMax
        }
    },{
        name:"天山阵",foes:[26,13,18,20,3],cells:[4,8,2,6,5],spirit:2,
        mechanic:"乱步",hint:"每轮初，我方最快与最慢的在场侠客交换速度。",tip:"布阵时让慢速主攻借快手的速度抢攻。",
        open:b=>{
            const all=heroes(b)
            if(all.length<2)return
            const first=highest(all,speed),last=highest(all,u=>-u.speed)
            const saved=first.speed
            first.speed=last.speed
            last.speed=saved
        }
    },{
        name:"昆仑阵",foes:[27,21,24,23,26],cells:[5,0,6,2,7],spirit:1,
        mechanic:"守门",hint:"陆吾在场时，其他异兽受到的绝招伤害减少45%。",tip:"集中普攻和绝招，先击倒1号位陆吾。",
        damage:(b,l,a,t,ult)=>l.hp&&ult&&t.id<0&&t!==l ? .55 : 1
    },{
        name:"九门阵",foes:[28,12,22,24,21],cells:[4,5,0,6,1],spirit:3,
        mechanic:"洞察",hint:"上轮被我方点杀令选中的异兽，本轮初获得350盾。",tip:"轮换点杀目标，避开带盾异兽。",
        open:b=>{
            const order=prior(b)?.orders[0]
            if(order?.skill!==1)return
            const marked=b.units.find(u=>u.id===order.target&&u.hp>0)
            if(marked)marked.shield+=350
        }
    },{
        name:"云雨阵",foes:[29,27,28,24,26],cells:[3,5,2,6,0],spirit:4,
        mechanic:"风雷雨",hint:"三轮循环，异兽依次加180盾、加30怒、多受50%伤害。",tip:"首轮蓄灵，次轮镇魂，第三轮集火。",
        open:b=>{
            for(const u of monsters(b)){
                if(b.round%3===1)u.shield+=180
                if(b.round%3===2)rage(b,u,30)
            }
        },
        damage:(b,l,a,t)=>b.round%3===0&&t.id<0?1.5:1
    }
]

export function enemies(stage:number,rules:Rules):Beast[]{
    const s=stages[stage]
    return s.foes.map((id,i)=>{
        const [name,ultimate,speed,ranged,fx,beats,template,passiveName]=species[id]
        const cell=s.cells[i],guard=rules.numbers[cell]===rules.guardSeat
        const passive={...rules.heroes.find(h=>h.id===template).passive,name:passiveName}
        const hp=(i===0?1560:1150)+stage*16+(ranged?0:130)+(guard?125:0)
        return {id:-1-id,name,ultimate,speed,ranged,guard,cell,maxHp:hp,hp,shield:0,rage:20,
            passive,meter:passive.initial,fx,beats,
            normalDamage:150+stage*2+(i===0?18:0),ultimateDamage:550+stage*5+(i===0?52:0)}
    })
}

function lord(stage:number,b:Battle){return b.units.find(u=>u.id===-1-stage)}

// Run once before choosing orders, then once after both orders have resolved.
// The replay records the resulting shield, speed and rage in its start frame.
export function prepare(stage:number,b:Battle){stages[stage].open?.(b,lord(stage,b))}
export function cast(stage:number,b:Battle,orders:Order[]){stages[stage].reveal?.(b,lord(stage,b),orders[0])}
export function aim(stage:number,b:Battle,actor:Unit,baseline:Unit,ultimate:boolean):Unit{
    return actor.id===-1-stage&&stages[stage].prefer?.(b,actor,ultimate)||baseline
}
export function scale(stage:number,b:Battle,actor:Unit,target:Unit,ultimate:boolean):number{
    return stages[stage].damage?.(b,lord(stage,b),actor,target,ultimate)??1
}
