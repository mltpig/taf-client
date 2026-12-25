import {costumeId, playable} from "../SmithRoster"
import {tables,formatCopy} from "../../module/pve/ModuTables"
import {BUFFGROWTYPE, BUFFTYPE, SKILLTYPE} from "../../other/FightEnum"

// Work only on cloned rows. Never rewrite account IDs in inventory or saves.
export function inheritBlade(table:string,row:any,source:any) {
    const {legacyHero:hero,rename}=tables.native
    if(table==="static_hero"&&+row.id===hero.slot){
        const donor=source[costumeId(hero.slot)]
        row.name=donor.name
        row.res=donor.res
        row.des=donor.des.split("\n")[0]+"\n"+row.des.split("\n").slice(1).join("\n").split(hero.oldName).join(donor.name)
    }else if(table==="static_map_data"&&+row.id===hero.map){
        row.des=row.des.split(hero.oldName).join(hero.name)
    }
    if(rename[table]?.[row.id])Object.assign(row,rename[table][row.id])
}

export function nativeHero(h:{id:number,des?:string}){
    if(!playable(h.id))return
    Object.assign(h,tables.native.heroDefaults,tables.native.hero[h.id])
    if(!h.des)return
    // A few inherited biographies describe an old support target or volley.
    const section=tables.native.attack.heroSection
    h.des=h.des.replace(/<color=#B1FBED>\n特殊技能\n[^<]*普通攻击(?:和技能会造成2次伤害|默认以第一个上阵的侠客作为目标)<\/color>/,'')
        .replace(/<color=#81FFA7>\n普通攻击\n[^<]*<\/color>/,'')
        .replace('<color=#FEF56A>',section+'<color=#FEF56A>')
}
export function nativeSkill(id:string) {
    return playable(Math.floor(+id / 10))
}
export function prepareNativeSkill(s:BULLETDATA) {
    if (!nativeSkill(s.id)) return
    const {moves,skillDefaults,campType}=tables.native
    Object.assign(s,skillDefaults)
    if(moves[+s.id])Object.assign(s,moves[+s.id],{campType})
    if(s.skillType!==SKILLTYPE.normal)return
    // Do this after converting the former supports. Keep the original per-hit
    // coefficient, range, crit and attack clock even for former volleys.
    const {attack}=tables.native
    Object.assign(s,attack.fields,{
        campType,dragData:JSON.stringify([s.range]),
        des:formatCopy(attack.description,Math.round(s.atk*100))
    })
}
export function prepareClassicRune(table:string,row:any) {
    const {runeDamage,runes}=tables.native
    if (table === "static_buff") {
        const value = runeDamage[row.id]
        if (value) Object.assign(row,{name:"携带者伤害提高",type:BUFFTYPE.grow,
            key:BUFFGROWTYPE.hurt,value,percent:1,harmType:1,extra:"[]"})
    } else if (table.indexOf("static_rune") === 0) {
        const original = +row.old_rune_id || +row.id
        if (!runes[original]) return
        row.name = (row.old_rune_id?"咒·":"") + runes[original]
        row.des = "携带者造成的伤害提高 " + runeDamage[JSON.parse(row.value)[0]] + "%"
        const extra = runeDamage[JSON.parse(row.value2)[0]]
        if (extra) row.des2 = "点睛后携带者造成的伤害提高 " + extra + "%"
    }
}
