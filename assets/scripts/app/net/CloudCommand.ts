import { CLOUDFUN } from "../manager/CloundKey"
import GameManager from "../manager/GameManager"
import PlayerManager from "../manager/PlayerManager"
import GameUtils from "../other/GameUtils"

export const apiBase = "http://127.0.0.1:18080/api/v1"
const guestStorage = "due.guestKey." + apiBase
let token = ""
let expiry = 0
let loginTask: Promise<void>
let pending = 0
let redeeming = false
const pendingCodes = new Map<string, string>()
let sequence = 0

function post(path: string, body: any, bearer: string): Promise<any> {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest()
        let done = false
        const timer = setTimeout(() => {
            if (done) return
            done = true
            reject({status: 0, message: "连接超时"})
            xhr.abort()
        }, 6000)
        function finish() {
            if (done) return
            done = true
            clearTimeout(timer)
            let result
            try { result = JSON.parse(xhr.responseText) } catch (_) {}
            const data = result && result.data
            if (xhr.status === 200 && result && result.status === 0 && data &&
                typeof data.time === "number" && data.time > 0 && isFinite(data.time)) {
                resolve(data)
            } else {
                reject({status: xhr.status || 0, message: (data && data.error) || "网络或服务器响应异常"})
            }
        }
        xhr.onload = xhr.onerror = xhr.ontimeout = finish
        xhr.open("POST", apiBase + "/" + path, true)
        xhr.setRequestHeader("Content-Type", "application/json")
        if (bearer) xhr.setRequestHeader("Authorization", "Bearer " + bearer)
        xhr.send(JSON.stringify(body))
    })
}

async function login() {
    const storage = cc.sys.localStorage
    const guestKey = storage.getItem(guestStorage)
    const data = await post("login", guestKey ? {guestKey} : {}, "")
    if (PlayerManager.isOutLine) throw new Error("已离线")
    if (!data.uid || !data.guestKey || !data.token || !(data.expiresAt > data.time)) {
        throw new Error("登录信息无效")
    }
    storage.setItem(guestStorage, data.guestKey)
    PlayerManager.uid = data.uid
    token = data.token
    expiry = Date.now() + (data.expiresAt - data.time)
}

export async function request(path: string, body: any = {}) {
    let renewed = false
    let retries = 0
    while (!PlayerManager.isOutLine) {
        let bearer = ""
        try {
            if (!token || Date.now() >= expiry) {
                if (!loginTask) loginTask = login()
                const task = loginTask
                try { await task } finally { if (loginTask === task) loginTask = null }
            }
            if (PlayerManager.isOutLine) break
            bearer = token
            const data = await post(path, body, bearer)
            if (PlayerManager.isOutLine) break
            GameManager.setServerTime(data.time)
            PlayerManager.refreshNaturalDay(data.time)
            return data
        } catch (e) {
            if (bearer && e.status === 401 && !renewed) {
                renewed = true
                if (bearer === token) token = ""
                continue
            }
            if (!(e.status === 0 || e.status >= 500) || retries >= 1) throw e
            retries++
            await new Promise(resolve => setTimeout(resolve, 500))
        }
    }
    throw new Error("已离线")
}

export default class CloudCommand {
    constructor(path: string, body: any, success: Function, failure?: Function) {
        const code = path === CLOUDFUN.getCode
        if (code) {
            if (redeeming) return
            redeeming = true
            if (!pendingCodes.has(body.code)) {
                const random = Math.floor(Math.random() * 1e15).toString(36)
                pendingCodes.set(body.code, Date.now() + "_" + (++sequence) + "_" + random)
            }
            body.requestId = pendingCodes.get(body.code)
        }
        if (++pending === 1) GameManager.addLoading()
        function finish() {
            if (code) redeeming = false
            if (--pending === 0) GameManager.delLoading()
        }
        request(path, body).then(data => {
            finish()
            if (code) pendingCodes.delete(body.code)
            success(data)
        }, e => {
            finish()
            if (code && e.status >= 400 && e.status < 500) pendingCodes.delete(body.code)
            if (failure) failure()
            if (!PlayerManager.isOutLine) GameUtils.messageHint(e.message || "请求失败，请重试")
        })
    }
}
