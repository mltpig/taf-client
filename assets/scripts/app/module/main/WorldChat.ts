import PlayerManager from "../../manager/PlayerManager"
import ChatSession, { ChatMessage } from "./ChatSession"

const ink = "#FFF9D8", blue = "#114776", paper = "#091627"

function box(parent: cc.Node, name: string, x: number, y: number, w: number, h: number, fill?: string) {
    const node = new cc.Node(name)
    parent.addChild(node)
    node.setPosition(x, y)
    node.setContentSize(w, h)
    if (fill) {
        const g = node.addComponent(cc.Graphics)
        g.fillColor = new cc.Color().fromHEX(fill)
        g.strokeColor = new cc.Color().fromHEX("#71CDFF")
        g.lineWidth = 3
        g.roundRect(-w / 2, -h / 2, w, h, 6)
        g.fill()
        g.stroke()
    }
    return node
}

function label(parent: cc.Node, text: string, x: number, y: number, w: number, size: number, color = ink) {
    const node = box(parent, "label", x, y, w, size + 10)
    node.color = new cc.Color().fromHEX(color)
    const l = node.addComponent(cc.Label)
    l.fontSize = size
    l.lineHeight = size + 6
    l.overflow = cc.Label.Overflow.SHRINK
    node.setContentSize(w, size + 12)
    l.enableWrapText = false
    l.horizontalAlign = cc.Label.HorizontalAlign.CENTER
    l.verticalAlign = cc.Label.VerticalAlign.CENTER
    l.string = text
    return l
}

function button(parent: cc.Node, text: string, x: number, y: number, w: number, action: () => void, fill = blue) {
    const node = box(parent, text, x, y, w, 58, fill)
    node.addComponent(cc.Button)
    node.on("click", action)
    const title = label(node, text, 0, 0, w - 12, 28)
    title.enableBold = true
    return title
}

function timestamp(time: number) {
    const d = new Date(time)
    const pad = (n: number) => ("0" + n).slice(-2)
    return (d.getMonth() + 1) + "/" + d.getDate() + " " + pad(d.getHours()) + ":" + pad(d.getMinutes())
}

export default class WorldChat {
    private chat = new ChatSession(() => this.render())
    private badge: cc.Label
    private panel: cc.Node
    private status: cc.Label
    private older: cc.Label
    private retry: cc.Label
    private latest: cc.Label
    private submit: cc.Label
    private input: cc.EditBox
    private scroll: cc.ScrollView
    private rows = new Map<string, cc.Node>()
    private first = ""
    private last = ""

    constructor(private root: cc.Node) {
        const entry = button(root, "全服聊天", -185, 302, 198, () => this.open())
        entry.fontSize = 34
        this.badge = label(box(entry.node.parent, "unread", 94, 27, 58, 40, "#F44844"), "", 0, 0, 52, 24, "#FFFFFF")
        this.chat.connect()
    }

    stop() { this.chat.stop() }

    private open() {
        if (!this.panel) this.createPanel()
        this.panel.active = true
        this.chat.opened = true
        this.bottom()
        this.render()
    }

    private createPanel() {
        const mask = this.panel = box(this.root, "WorldChat", 0, 0, 5000, 5000)
        mask.addComponent(cc.BlockInputEvents)
        const shade = mask.addComponent(cc.Graphics)
        shade.fillColor = cc.color(10, 8, 30, 190)
        shade.rect(-2500, -2500, 5000, 5000)
        shade.fill()
        const panel = box(mask, "panel", 0, 0, 1000, 672, paper)
        label(panel, "全服聊天", -385, 286, 185, 38).enableBold = true
        this.status = label(panel, "", -53, 286, 450, 24, "#FFCF84")
        this.retry = button(panel, "重连", 245, 286, 112, () => this.chat.connect())
        button(panel, "关闭", 412, 286, 126, () => {
            this.chat.opened = this.chat.reading = false
            mask.active = false
        }, "#343855")

        this.older = button(panel, "加载更早", -348, 212, 244, () => this.chat.older(), "#125060")
        this.latest = button(panel, "回到最新", 347, 212, 244, () => this.bottom())
        const viewport = box(panel, "viewport", 0, -27, 940, 398)
        viewport.addComponent(cc.Mask)
        const content = box(viewport, "messages", 0, 199, 940, 398)
        content.anchorY = 1
        this.scroll = viewport.addComponent(cc.ScrollView)
        this.scroll.horizontal = false
        this.scroll.elastic = false
        this.scroll.content = content
        viewport.on("scrolling", () => {
            if (!this.chat.opened) return
            this.chat.reading = this.scroll.getMaxScrollOffset().y - this.scroll.getScrollOffset().y < 12
            if (this.chat.reading) this.chat.unread = 0
            this.indicators()
        })

        const field = box(panel, "input", -95, -280, 750, 70, "#051021")
        const edit = box(field, "editor", 0, 0, 720, 58)
        this.input = edit.addComponent(cc.EditBox)
        this.input.inputMode = cc.EditBox.InputMode.SINGLE_LINE
        this.input.returnType = cc.EditBox.KeyboardReturnType.SEND
        this.input.maxLength = 401
        this.input.placeholder = "和全服玩家聊聊（最多 200 字）"
        for (const l of [this.input.textLabel, this.input.placeholderLabel]) {
            l.fontSize = 28
            l.lineHeight = 34
            l.node.setContentSize(720, 58)
            l.node.setPosition(-360, 29)
        }
        this.input.placeholderLabel.node.color = new cc.Color().fromHEX("#94A9BD")
        this.input.textLabel.node.color = new cc.Color().fromHEX(ink)
        edit.on("editing-return", () => this.send())
        this.submit = button(panel, "发送", 385, -280, 170, () => this.send())
    }

    private async send() {
        const raw = this.input.string
        if (await this.chat.send(raw) && cc.isValid(this.panel)) {
            if (this.input.string === raw) this.input.string = ""
            if (this.chat.opened) this.bottom()
        }
    }

    private bottom() {
        this.chat.reading = true
        this.chat.unread = 0
        this.scroll.stopAutoScroll()
        this.scroll.scrollToBottom()
        this.indicators()
    }

    private indicators() {
        const count = this.chat.unread
        this.badge.node.parent.active = count > 0
        this.badge.string = count > 99 ? "99+" : String(count)
        if (this.latest) {
            this.latest.node.parent.active = !this.chat.reading
            this.latest.string = count ? count + " 条新消息 ↓" : "回到最新 ↓"
        }
    }

    private render() {
        this.indicators()
        const c = this.chat
        if (!c.opened) return
        this.status.string = !c.online ? c.status : c.error || (c.messages.length ? c.status : "还没有消息，来打个招呼吧")
        this.retry.node.parent.active = !c.online && !PlayerManager.isOutLine
        this.older.node.parent.active = c.hasMore && c.online
        this.older.string = c.loading ? "加载中…" : "加载更早"
        this.submit.string = c.sending ? "发送中…" : "发送"
        this.submit.node.parent.getComponent(cc.Button).interactable = c.online && !c.sending
        this.submit.node.parent.opacity = c.online && !c.sending ? 255 : 130
        const first = c.messages.length ? c.messages[0].id : ""
        const last = c.messages.length ? c.messages[c.messages.length - 1].id : ""
        if (first === this.first && last === this.last && this.rows.size === c.messages.length) return
        const offset = this.scroll.getScrollOffset().y
        const content = this.scroll.content
        const next = new Map<string, cc.Node>()
        let height = 0, added = 0
        for (const m of c.messages) {
            if (m.id === this.first) added = height
            const row = this.rows.get(m.id) || this.row(content, m)
            next.set(m.id, row)
            row.y = -height
            height += row.height
        }
        this.rows.forEach((row, id) => { if (!next.has(id)) row.destroy() })
        this.rows = next
        this.first = first
        this.last = last
        content.height = Math.max(398, height)
        if (c.reading && !added) this.bottom()
        else {
            this.scroll.stopAutoScroll()
            this.scroll.scrollToOffset(cc.v2(0, offset + added))
            c.reading = this.scroll.getMaxScrollOffset().y - this.scroll.getScrollOffset().y < 12
            this.indicators()
        }
    }

    private row(parent: cc.Node, m: ChatMessage) {
        const mine = m.uid === PlayerManager.uid
        const row = box(parent, m.id, 0, 0, 930, 0)
        const align = mine ? cc.Label.HorizontalAlign.RIGHT : cc.Label.HorizontalAlign.LEFT
        const who = (mine ? "我 · " : "") + m.name + "  #" + m.uid.slice(-6) + "    " + timestamp(m.time)
        const title = label(row, who, 0, -20, 920, 24, mine ? "#67F3DB" : "#7FC8FF")
        title.horizontalAlign = align
        title.enableBold = true
        const body = label(row, m.text, 0, -39, 920, 30, mine ? "#BDFFF3" : ink)
        body.node.anchorY = 1
        body.horizontalAlign = align
        body.enableWrapText = true
        body.overflow = cc.Label.Overflow.RESIZE_HEIGHT
        // Creator 2.4.6 normally measures wrapped labels at frame end. Measure before placing the next row.
        body["_forceUpdateRenderData"]()
        row.height = body.node.height + 56
        return row
    }
}
