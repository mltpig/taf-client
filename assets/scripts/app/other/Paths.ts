import {tables} from "../module/pve/ModuTables"

/**
 * 资源路径管理
 */
let PATHS = {
    hero: "icon/hero",
    lord: "icon/lord",
    prop: "icon/prop",
    monster: "icon/monster",
    json: "json",
    map: "map",
    plist: "plist",
    fight: "prefab/fight",
    common: "prefab/common",
    main: "prefab/main",
    set: "prefab/set",
    rune: "icon/rune",
    big: "icon/big",
}

/**
 * ui界面路径管理
 */
let UIPATHS = {
}

// A tower slot keeps its costume key, including Jin Li's hero10015 on
// slot 10002. The new paintings are indexed by the active slot.
export function towerArtId(hero:Pick<HEROINFO,"id"|"res">){
    const id=+hero.id,slot=tables?.roster?.[id]
    if(slot?.ultimate&&hero.res==="hero"+(slot.costume??id))return id
}

export function towerIcon(hero:Pick<HEROINFO,"id"|"res">){
    const id=towerArtId(hero),path=PATHS.hero+"/cast"+id
    return id&&cc.resources.getInfoWithPath?.(path,cc.SpriteFrame)?path:PATHS.hero+"/"+hero.res
}

export {
    PATHS,
    UIPATHS,
}
