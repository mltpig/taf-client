import { CLOUDFUN } from "../manager/CloundKey"
import GameManager from "../manager/GameManager"
import PlayerManager from "../manager/PlayerManager"
import GameUtils from "../other/GameUtils"
import {tables} from "../module/pve/ModuTables"

export const apiBase = "http://127.0.0.1:18080/api/v1"
const accountStorage = "due.account." + apiBase
type Session = {account:string, uid?:string, token?:string, expiry?:number, renew?:Promise<void>}
let session: Session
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

export function validAccount(value:string) {
    const rule = tables.account[0]
    return typeof value === "string" && value.length >= rule.minLength && value.length <= rule.maxLength &&
        !/[^A-Za-z0-9]/.test(value) && /[A-Za-z]/.test(value) && /[0-9]/.test(value)
}

export function lastAccount() {
    try {
        const value = cc.sys.localStorage.getItem(accountStorage)
        if (validAccount(value)) return value
    } catch (_) {}
    return ""
}

export function resetLogin() {
    session = undefined
    pendingCodes.clear()
    PlayerManager.uid = ""
}

// Only the explicitly selected account may renew its session. Another tab
// can change the prefilled field, but cannot redirect an in-flight command.
async function authenticate(s:Session) {
    const data = await post("login", {account:s.account}, "")
    if (s !== session || PlayerManager.isOutLine) throw new Error("登录已取消")
    if (!data.uid || data.account !== s.account.toLowerCase() || !data.token ||
        !(data.expiresAt > data.time) || (s.uid && s.uid !== data.uid)) {
        throw new Error("登录信息无效")
    }
    s.token = data.token
    s.expiry = Date.now() + (data.expiresAt - data.time)
    if (!s.uid) {
        s.uid = data.uid
        PlayerManager.uid = data.uid
        try { cc.sys.localStorage.setItem(accountStorage, s.account) } catch (_) {}
    }
}

async function ensureToken(s:Session) {
    if (s.token && Date.now() < s.expiry) return
    const task = s.renew || (s.renew = authenticate(s))
    try { await task } finally { if (s.renew === task) s.renew = undefined }
}

export async function loginAccount(account:string) {
    if (!validAccount(account)) throw new Error("账号格式不正确")
    resetLogin()
    const next:Session = {account}
    session = next
    try { await ensureToken(next) } catch (error) {
        if (session === next) resetLogin()
        throw error
    }
}

export async function request(path: string, body: any = {}) {
    const selected = session
    let renewed = false
    let retries = 0
    while (!PlayerManager.isOutLine) {
        if (!selected || selected !== session) throw new Error("请先登录")
        let bearer = ""
        try {
            await ensureToken(selected)
            if (PlayerManager.isOutLine || selected !== session) break
            bearer = selected.token
            const data = await post(path, body, bearer)
            if (PlayerManager.isOutLine || selected !== session) break
            GameManager.setServerTime(data.time)
            PlayerManager.refreshNaturalDay(data.time)
            return data
        } catch (e) {
            if (selected !== session) break
            if (bearer && e.status === 401 && !renewed) {
                renewed = true
                if (bearer === selected.token) selected.token = ""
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
