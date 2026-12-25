import { PATHS } from "../other/Paths";

/**
 * 资源管理类
 */
class AssetManager {
    // 预制体
    prefabs: Map<string, cc.Prefab> = new Map();
    
    init (ready: (err?: Error) => void) {
        if (this.prefabs.has("awardPanel")) return ready()
        cc.resources.load(PATHS.common + "/awardPanel", cc.Prefab, (err, prefab) => {
            if (err || !prefab) return ready(err || new Error("awardPanel"))
            this.prefabs.set("awardPanel", prefab.addRef() as cc.Prefab)
            ready()
        })
    }

    getPrefab (name: string) {
        return this.prefabs.get(name)
    }

    /***************************** 资源加载全部放到缓存中 切换场景时清除 *****************************/

    clipSpriteAtlas: Map<string, cc.SpriteAtlas> = new Map();
    iconSpriteFrame: Map<string, cc.SpriteFrame> = new Map();

    addClipSpriteAtlas (name: string, sp: cc.SpriteAtlas) {
        this.clipSpriteAtlas.set(name, sp)
    }

    getClipSpriteAtlas (name: string) {
        return this.clipSpriteAtlas.get(name)
    }

    addIconSpriteFrame (name: string, sp: cc.SpriteFrame) {
        this.iconSpriteFrame.set(name, sp)
    }

    getIconSpriteFrame (name: string) {
        return this.iconSpriteFrame.get(name)
    }

    clearAll () {
        this.clipSpriteAtlas.forEach((value , key) =>{
            cc.resources.release(key, cc.SpriteAtlas)
        });
        this.clipSpriteAtlas.clear()

        // this.iconSpriteFrame.forEach((value , key) =>{
            // cc.resources.release(key, cc.SpriteFrame)
            // value.decRef()  // 减少引用次数
        // });
        this.iconSpriteFrame.clear()
    }
}

export default new AssetManager()