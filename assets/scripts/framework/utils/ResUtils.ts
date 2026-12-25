export default class ResUtils {
    static loadSpriteFrame(url:string, callback:Function|null) {
        const load=(attempts:number)=>cc.resources.load<cc.SpriteFrame>(url,cc.SpriteFrame,(err,frame)=>{
            if(!err)callback?.(frame)
            else if(attempts)load(attempts-1)
            else {cc.warn("Unable to load sprite",url,err);callback?.()}
        })
        load(2)
    }

    static loadPreb(url:string,callback:Function,instantiate=true){
        cc.resources.load<cc.Prefab>(url,cc.Prefab,(err,prefab)=>{
            if(err)cc.warn("Unable to load prefab",url,err)
            else callback(instantiate?cc.instantiate(prefab):prefab)
        })
    }
}
