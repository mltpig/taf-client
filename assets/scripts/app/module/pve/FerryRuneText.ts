import {uiCopy,formatCopy} from "./ModuTables"
// Classic river-lamp rewards. Read quantities from the selected table row so
// that the normal, alternate and enhanced editions keep their own values.
const amount=/\d+(?:\.\d+)?[KM]?/g
function numberText(raw:string){
    if(!/[KM]$/.test(raw))return raw
    const n=Number(raw.slice(0,-1))*(raw.endsWith("K")?1000:1000000)
    return n>=10000?formatCopy(uiCopy.FerryRuneText.numberText, n/10000):String(n)
}
export function runeText(row:RUNEDATA) {
    const source=row.des||""
    const id=Number(row.old_rune_id||row.id)
    const values=source.match(amount)||[]
    // NativeArts converts some control effects into a direct damage bonus.
    if(/^携带者造成的伤害提高 [0-9.]+%$/.test(source))return formatCopy(uiCopy.FerryRuneText.runeText, values[0])
    // The threshold in the original formula is written twice, once as a
    // percentage and once as points. Show how each extra point helps.
    if(id===11048&&values.length===4&&values[0]===values[3]&&values[2]==="100")
        return formatCopy(uiCopy.FerryRuneText.runeText2, values[0], values[1])
    const copy=uiCopy.FerryRuneText
    const template=copy[Number(row.superData?.id||row.id)]||copy[id>=115000&&id<116000?id-100000:id]
    if(!template||template.split("#").length!==values.length+1)return source
    let i=0
    return template.replace(/#/g,()=>numberText(values[i++]))
}

export function upgradeText(row:RUNEDATA) {
    return (row.des2||"").replace(/^点睛效果[:：]/,"点睛后，")
        .replace(/佩戴之后|携带之后/g,"").replace(/普通攻击/g,"普攻").replace(/主动技能/g,"绝招")
        .replace(/攻击速度/g,"攻速").replace(/暴击几率/g,"暴击率").replace(/\[包含秘籍\]/g,"（含秘籍）")
        .replace(/\*/g,"×").replace(/\[(.*?)\]/g,"$1").replace(amount,numberText)
}
