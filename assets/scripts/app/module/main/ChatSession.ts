import PlayerManager from "../../manager/PlayerManager"
import { apiBase, request } from "../../net/CloudCommand"

export interface ChatMessage {
    id: string
    uid: string
    name: string
    text: string
    time: number
}

// IDs can exceed Number.MAX_SAFE_INTEGER.
function compare(a: string, b: string) {
    return a.length - b.length || (a < b ? -1 : a > b ? 1 : 0)
}

let sequence = 0

export default class ChatSession {
    messages: ChatMessage[] = []
    status = ""
    error = ""
    online = false
    sending = false
    loading = false
    hasMore = false
    unread = 0
    opened = false
    reading = false
    private latest = ""
    private generation = 0
    private socket: WebSocket
    private timer: any
    private delay = 1000
    private stopped = false
    private pending: {name: string, text: string, requestId: string}

    constructor(private render: () => void) {}

    private disconnect() {
        this.generation++
        clearTimeout(this.timer)
        if (this.socket) this.socket.close()
        this.socket = null
        this.online = false
        this.loading = false
    }

    stop() {
        this.stopped = true
        this.disconnect()
    }

    async connect() {
        if (this.stopped) return
        this.disconnect()
        if (PlayerManager.isOutLine) {
            this.status = "离线模式，联网登录后可聊天"
            this.render()
            return
        }
        const version = this.generation
        this.status = "正在连接…"
        this.render()
        const retry = () => {
            if (version !== this.generation) return
            this.disconnect()
            this.status = "连接中断，自动重连中"
            this.render()
            this.timer = setTimeout(() => this.connect(), this.delay)
            this.delay = Math.min(30000, this.delay * 2)
        }
        try {
            const { ticket } = await request("chat/ticket", {})
            if (version !== this.generation) return
            const ws = this.socket = new WebSocket(apiBase.replace(/^http/, "ws") +
                "/chat/ws?ticket=" + encodeURIComponent(ticket))
            this.timer = setTimeout(retry, 10000)
            ws.onclose = ws.onerror = retry
            ws.onmessage = e => {
                if (version !== this.generation) return
                try {
                    const frame = JSON.parse(e.data)
                    if (!this.online && frame.type === "history") {
                        clearTimeout(this.timer)
                        this.delay = 1000
                        this.online = true
                        this.status = "已连接"
                        // A long disconnection may leave a gap. Restart pagination from this snapshot.
                        this.messages = []
                        this.hasMore = frame.hasMore
                        this.merge(frame.list, !!this.latest)
                    } else if (this.online && frame.type === "message") {
                        this.merge([frame.message], true)
                    } else retry()
                } catch (_) { retry() }
            }
        } catch (_) { retry() }
    }

    private merge(list: ChatMessage[], notify: boolean) {
        const seen = new Set(this.messages.map(m => m.id))
        for (const m of list) {
            if (seen.has(m.id)) continue
            seen.add(m.id)
            this.messages.push(m)
            if (compare(m.id, this.latest) > 0) {
                if (notify && !this.reading && m.uid !== PlayerManager.uid) this.unread++
                this.latest = m.id
            }
        }
        this.messages.sort((a, b) => compare(a.id, b.id))
        if (!this.opened && this.messages.length > 300 && !this.loading) {
            this.messages = this.messages.slice(-300)
            this.hasMore = true
        }
        this.render()
    }

    async older() {
        if (!this.online || this.loading || !this.hasMore || !this.messages.length) return
        const version = this.generation
        this.loading = true
        this.error = ""
        this.render()
        try {
            const page = await request("chat/history", {beforeId: this.messages[0].id, limit: 50})
            if (version !== this.generation) return
            this.hasMore = page.hasMore
            this.merge(page.list, false)
        } catch (_) {
            if (version === this.generation) this.error = "加载失败，请重试"
        } finally {
            if (version === this.generation) {
                this.loading = false
                this.render()
            }
        }
    }

    async send(raw: string) {
        if (!this.online || this.sending) return false
        const text = raw.trim()
        const name = PlayerManager.playerData.name.trim()
        this.error = ""
        if (!name || Array.from(name).length > 32 || /[\r\n]/.test(name)) this.error = "请设置 1～32 字的单行昵称"
        else if (!text || Array.from(text).length > 200 || /[\r\n]/.test(text)) this.error = "请输入 1～200 字的单行消息"
        if (this.error) {
            this.render()
            return false
        }
        if (!this.pending || this.pending.name !== name || this.pending.text !== text) {
            this.pending = {name, text, requestId: Date.now() + "_chat_" + (++sequence) + "_" +
                Math.floor(Math.random() * 1e15).toString(36)}
        }
        this.sending = true
        this.render()
        try {
            const data = await request("chat/send", this.pending)
            this.pending = null
            if (!this.stopped) this.merge([data.message], false)
            return true
        } catch (e) {
            this.error = e.status === 429 ? "每秒可发一条，请稍后重试" : "发送失败，请重试"
            return false
        } finally {
            this.sending = false
            if (!this.stopped) this.render()
        }
    }
}
