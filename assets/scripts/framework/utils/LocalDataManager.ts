import { decodeData, packageData } from "../../app/other/Global";

// Empty until a named account is loaded. Both storage formats keep the
// original unprefixed keys for offline play.
export let progressPrefix = ""

// 本地数据记录
export default class LocalDataManager {
    private static shared = new Set<string>()
    static selectPlayer(uid: string, shared: string[]) {
        progressPrefix = uid ? "modu.player." + encodeURIComponent(uid) + "." : ""
        this.shared = new Set(shared)
    }

    static playerKey(key: string) {
        return this.shared.has(key) ? key : progressPrefix + key
    }
    
    // 设置
    static set (key: string, value: any) {
        let str: string = packageData(value)
        cc.sys.localStorage.setItem(this.playerKey(key), str);
    }

    // 获取 
    static get (key: string) {
        let str: string = cc.sys.localStorage.getItem(this.playerKey(key));
        if (str == null || str == undefined) {
            return null
        }

        let data = decodeData(str)
        return data
    }

    // 清除
    static clear (key: string) {
        cc.sys.localStorage.removeItem(this.playerKey(key));
    }

    static getItem(key: string, defaultValue: any = null): any {
        return this.getGlobalItem(key, defaultValue);
    }

    static setItem(key: string, value: any) {
        this.setGlobalItem(key, value);
    }

    static removeItem(key: string) {
        this.removeGlobalItem(key);
    }

    static setGlobalItem(key: string, value: any) {
        var obj: any[] = [value];
        cc.sys.localStorage.setItem(key, JSON.stringify(obj));
    }

    static getGlobalItem(key: string, defaultValue: any = null) {
        var str: string = cc.sys.localStorage.getItem(key);
        if (str == null || str == undefined) {
            return defaultValue;
        }

        var value: any;
        try {
            value = JSON.parse(str)[0];
        } catch (err) {
            value = str;
        }

        return value;
    }

    static removeGlobalItem(key: string) {
        cc.sys.localStorage.removeItem(key);
    }


}
