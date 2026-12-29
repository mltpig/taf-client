import { installTables,tables } from "../module/pve/ModuTables"
import { resetOldProgress } from "./ProgressReset"
import {playable} from "../model/SmithRoster"
import {ITEMTYPE} from "../other/Enum"
import { JOBTYPE, SEASONTYPE } from "../other/FightEnum";
import { clone, random2, sortByKey } from "../other/Global";
import { PATHS } from "../other/Paths";
import GameManager from "./GameManager";
import SecretManager from "./SecretManager";
// 静态数据表格

class StaticManager {
    // 表格
    private file = {};
    private byId = new WeakMap<any[], Map<string, any>>()
    
    loadFile (callback) {
        let self = this
        cc.resources.loadDir(PATHS.json, function (err, jsonAsset) {
            if (err) return callback(err)
            try {
                const raw = Object.create(null)
                for (const asset of jsonAsset as cc.JsonAsset[]) {
                    if (asset.name === "bootTables") Object.assign(raw, asset.json)
                    else raw[asset.name] = asset.json
                }
                installTables(raw)
                // Both online and offline startup wait for this before PlayerManager.init.
                resetOldProgress(cc.sys.localStorage,tables)
                for (const name of Object.keys(raw)) {
                    if (!name.startsWith("modu_")) self.file[name] = SecretManager.secret(name, raw[name])
                }
            } catch (error) {
                return callback(error)
            }
            callback()
        });
    };

    // Editor builds include these in json/. Web builds request them only
    // when entering a mode that uses the tiled battlefield.
    private stageLoad: Promise<void>
    prepareStages(): Promise<void> {
        if (this.file["static_pve_stage"]) return Promise.resolve()
        if (!this.stageLoad) {
            this.stageLoad = new Promise<void>((resolve, reject) => {
                cc.resources.load<cc.JsonAsset>("pveTables", cc.JsonAsset, (err, asset) => {
                    if (err || !asset) return reject(err || new Error("pveTables"))
                    try {
                        const rows = {}
                        for (const name of ["static_pve_stage","static_special_pve_stage","static_special_pve_stage_2"]) {
                            if (!asset.json[name]) throw new Error("Missing " + name)
                            rows[name] = SecretManager.secret(name, asset.json[name])
                        }
                        Object.assign(this.file, rows)
                        resolve()
                    } catch (error) { reject(error) }
                })
            }).catch(error => { this.stageLoad = undefined; throw error })
        }
        return this.stageLoad
    }

    // 获取静态表数据
    getStaticValue (name: string, key: string) {
        const table = this.file[name]
        if (!table) return null
        // Keep table order for list/rand calls and isolate callers that mutate rows.
        let index = this.byId.get(table)
        if (!index) {
            index = new Map<string, any>()
            for (const row of table) {
                const id = String(row.id)
                if (!index.has(id)) index.set(id, row)
            }
            this.byId.set(table, index)
        }
        const row = index.get(String(key))
        return row ? clone(row) : null
    }

    getStaticValues (name: string) {
        let table = this.file[name]
        return clone(table)
    }

    private boxList: Map<string, Map<number, Array<BOXDATA>>> = new Map()
    // 宝箱随机处理
    getBoxRandData (id: string, type: number, num: number): Array<AWARDDATA> {
        id = id.toString()
        if (this.boxList.size == 0) {
            let t = this.getStaticValues("static_box") as Array<BOXDATA>
            for (let i = 0; i < t.length; i++) {
                const reward=JSON.parse(t[i].item)
                if (reward.type===ITEMTYPE.patch) {
                    const item=this.getStaticValue("static_item",String(reward.bid)) as PROPDATA
                    if(item && !playable(JSON.parse(item.value)[0])) continue
                }
                let box = t[i].box.toString()
                if (!this.boxList.get(box)) {
                    this.boxList.set(box, new Map())
                }
                let map = this.boxList.get(box)
                if (!map.get(t[i].type)) {
                    map.set(t[i].type, [])
                }
                map.get(t[i].type).push(t[i])
            }
        }

        let list: Array<BOXDATA> = this.boxList.get(id).get(type)
        let max: number = 0
        for (let i = 0; i < list.length; i++) {
            max = max + list[i].weight
        }

        let boxData: Array<AWARDDATA> = [];
        for (let i = 0; i < num; i++) {
            let rm = random2(0,max)
            let m: number = 0
            for (let i = 0; i < list.length; i++) {
                m = m + list[i].weight
                if (m >= rm) {
                    let randomNum: string = JSON.parse(list[i].num)
                    let item = JSON.parse(list[i].item)
                    let box: AWARDDATA = {
                        bid: item.bid,
                        type: item.type,
                        num: random2(randomNum[0], randomNum[1])
                    }
                    boxData.push(box)
                    break
                }
            }
        }
        return boxData
    }

    private heroLevels<T extends {hero: string | number, level: number}> (name: string) {
        const groups = new Map<string, T[]>()
        for (const row of this.getStaticValues(name) as T[]) {
            const id = String(row.hero)
            if (!groups.has(id)) groups.set(id, [])
            groups.get(id).push(row)
        }
        return groups
    }

    private heroUpData_: Map<string, HEROUPDATA[]>
    get heroUpData () {
        if (!this.heroUpData_) this.heroUpData_ = this.heroLevels<HEROUPDATA>("static_hero_level")
        return this.heroUpData_
    }
    getHeroUpData (id: string, lv: number) {
        return this.heroUpData.get(String(id)).find(row => row.level == lv)
    }

    private heroExpData_: Map<string, HEROEXPDATA[]>
    get heroExpData () {
        if (!this.heroExpData_) this.heroExpData_ = this.heroLevels<HEROEXPDATA>("static_hero_level_up")
        return this.heroExpData_
    }
    getHeroExpData (id: string, lv: number) {
        return this.heroExpData.get(String(id)).find(row => row.level == lv)
    }

    // 关卡相关
    getWaveData (id: string): WAVEDATA {
        let waveData: WAVEDATA = this.getStaticValue("static_wave_data", id)
        if (!waveData) {
            waveData = this.getStaticValue("static_special_wave_data", id)
        }
        return waveData
    }

    getPveStage (id: string): WAVESTAGEDATA {
        let stageData: WAVESTAGEDATA = this.getStaticValue("static_pve_stage", id)
        if (!stageData) {
            stageData = this.getStaticValue("static_special_pve_stage", id)
        }
        if (!stageData) {
            stageData = this.getStaticValue("static_special_pve_stage_2", id)
        }
        return stageData
    }

    /**
     * 一次性获取战斗中所有的关卡数据，减少战斗中的数据获取
     * @returns 
     */
    getPveStages (sid: string): Array<WAVESTAGEDATA> {
        sid = sid.toString()
        const stages: WAVESTAGEDATA[] = []
        for (let stage = this.getPveStage(sid); stage; stage = this.getPveStage(String(stage.next_id))) {
            stages.push(stage)
        }
        return stages
    }

    /**
     * 职业数据
     * @param type 
     * @returns 
     */
    getJobData (type: JOBTYPE): JOBDATA {
        let list: Array<JOBDATA> = this.getStaticValues("static_job")
        for (let i = 0; i < list.length; i++) {
            if (list[i].type == type) {
                return list[i]
            }
        }
        return undefined
    }

    /**
     * 根据heroId来获取对应的道具id
     * @param id 
     */
    getItemIdByHero (id: string): number {
        id = id.toString()
        let d: Array<PROPDATA> = this.getStaticValues("static_item")
        for (let i = 0; i < d.length; i++) {
            let t = JSON.parse(d[i].value)
            if (t && t[0] && t[0].toString() == id) {
                return parseInt(d[i].id) 
            }
        }
        return 14001
    }

    getWaveCloneData (index: number, difficulty: number): WAVEDATA {
        let mapDatas = this.getStaticValues("static_map_data") as Array<MAPDATA> 
        let mapData: MAPDATA;
        for (let i = 0; i < mapDatas.length; i++) {
            if (mapDatas[i].index == index) {
                mapData = mapDatas[i]
            }
        }
        
        let waveData: WAVEDATA;
        for (let i = 0; i < mapData.waveNormalNum + 1; i++) {
            if (i == 0 ) {
                waveData = this.getStaticValue("static_wave_data", mapData.waveNormal) as WAVEDATA
            } else {
                waveData = this.getStaticValue("static_wave_data", waveData.nextId) as WAVEDATA
            }
            if (waveData.difficulty == difficulty) {
                return waveData;
            }
        }
    }

    /**
     * 获取元素类型对应数据
     * @param index 
     * @param type 
     */
    private seasonData: Map<number, Array<SEASONDATA>> = new Map();
    initElementStage () {
        let defs = this.getStaticValues("static_element_stage") as Array<SEASONDATA>;
        for (let i = 0; i < defs.length; i++) {
            let v = defs[i];
            if (!this.seasonData.get(v.element)) {
                this.seasonData.set(v.element, [])
            }
            this.seasonData.get(v.element).push(v)
        }
        this.seasonData.forEach((value , key) =>{
            sortByKey(value, "element_lv")
        });
    }
    getElementStage (index: number, type: SEASONTYPE): SEASONDATA {
        if (this.seasonData.size == 0) {
            this.initElementStage()
        }
        return this.seasonData.get(type)[index-1];
    }

    /**
     * 获取符文变态版
     * @param data 
     */
    getSuperRuneData (data: RUNEDATA): RUNEDATA {
        let id = data.id.toString()
        let superData: RUNEDATA
        let runeDatas = this.getRuneSuper()
        for (let i = 0; i < runeDatas.length; i++) {
            if (runeDatas[i].old_rune_id.toString() == id) {
                superData = runeDatas[i]
                break
            }
        }
        if (!superData) { return data }

        data.super = true
        data.superData = superData
        data.img = superData.img
        data.name = superData.name
        data.des = superData.des
        data.des2 = superData.des2
        data.cdTime = superData.cdTime

        return data
    }


    private runeTable (name: string, type?: number) {
        return (type || GameManager.runeType) == 1 ? name : name + "2"
    }

    getRune (type?: number): RUNEDATA[] {
        return this.getStaticValues(this.runeTable("static_rune", type))
    }

    getRuneById (id: string, type?: number): RUNEDATA {
        return this.getStaticValue(this.runeTable("static_rune", type), id)
    }

    getRuneSuper (type?: number): RUNEDATA[] {
        return this.getStaticValues(this.runeTable("static_rune_super", type))
    }

    getRuneSuperById (id: string, type?: number): RUNEDATA {
        return this.getStaticValue(this.runeTable("static_rune_super", type), id)
    }

    getRuneSuperSamsaraById (id: string, type?: number): SUPERRUNEDATA {
        return this.getStaticValue(this.runeTable("static_special_wave_samsara", type), id)
    }

}

export default new StaticManager()
