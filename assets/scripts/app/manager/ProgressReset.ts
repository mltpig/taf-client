import VER from "./Ver"

// Advance only for a deliberate progress reset, independently of app releases.
const epoch=5
const marker="modu.progress.reset"

type Index={chapters:{id:number}[],trials:{id:number}[]}
type Store=Pick<Storage,"getItem"|"setItem"|"removeItem">&Partial<Pick<Storage,"length"|"key">>

export function resetOldProgress(storage:Store,index:Index){
    if(Number(storage.getItem(marker))>=epoch)return
    const k=VER.LOCALSTORAGEKEY
    const keys=new Set([
        k.playData,k.signData,k.mapData,k.bookData,k.heroData,k.dailyData,k.achieveData,
        k.codeData,k.soulNumber,k.adLimit,k.adData,k.fightBattle,k.fightBack,
        "due.account.http://127.0.0.1:18080/api/v1","modu.lamp.team","modu.lamp.chapter","modu.ink.1","modu.jade.1",
        "modu.hunt.formation.1","modu.hunt.strategy.1","modu.heroStyle"
    ])
    // Native storage adapters do not always implement key() and length.
    for(const row of index.chapters.concat(index.trials))keys.add("modu.brush.1."+row.id)
    if(typeof storage.key==="function"){
        for(let i=0;i<storage.length;i++){
            const key=storage.key(i)
            if(/^modu\.player\.[a-f0-9]{32}\./.test(key)||/^modu\.(brush\.1\.\d+|shanhai\.1\.user\.[a-zA-Z0-9_-]+)$/.test(key))keys.add(key)
        }
    }
    // The former account field was not namespaced. Only recognize the exact
    // GameManager payload alongside this project's player record.
    if(storage.getItem(k.playData)!=null){
        let value
        try{value=JSON.parse(storage.getItem("_ACCOUNT_KEY_"))}catch{}
        if(typeof value?.account==="string"&&typeof value?.password==="string"&&Object.keys(value).length===2)
            storage.removeItem("_ACCOUNT_KEY_")
    }
    keys.forEach(key=>storage.removeItem(key))
    // A partial failure must remain retryable before the player can start.
    storage.setItem(marker,String(epoch))
}
